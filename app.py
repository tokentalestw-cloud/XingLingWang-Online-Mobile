import os
import json
import copy
import re
import shutil
import secrets
from pathlib import Path
from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
import deck_accounts
import match_history
from uuid import uuid4
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import List, Optional, Union

BASE = Path(__file__).parent
app = FastAPI(title="星靈王 Web Final")
app.include_router(deck_accounts.router)
app.include_router(match_history.router)
import battle_traces
app.include_router(battle_traces.router)

from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import Response

# 啟用全域高速 GZip 壓縮（體積 > 1000 bytes 自動壓縮，減少 80% 傳輸量）
app.add_middleware(GZipMiddleware, minimum_size=1000)

@app.middleware("http")
async def add_smart_cache_headers(request, call_next):
    response = await call_next(request)
    path = request.url.path

    # Shared catalog data may be revalidated across the game and editor.
    if path == "/api/cards" and request.method == "GET" and response.status_code in (200, 304):
        response.headers["Cache-Control"] = "no-cache" if deck_accounts.local_editor(request) else "public, max-age=60"
    elif path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
    elif path.endswith(".html") or path == "/":
        # HTML 頁面：絕不快取，確保即時取得最新代碼版號
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
    return response

class OptimizedStaticFiles(StaticFiles):
    """高效分級靜態資源快取：圖片/音效/字體長效快取，JS/CSS 與 JSON 依版號快取，消除 Render 網路延遲與卡頓"""
    def file_response(self, *args, **kwargs) -> Response:
        response = super().file_response(*args, **kwargs)
        path = str(args[0]) if args else ""
        ext = os.path.splitext(path)[1].lower()

        # 圖片、音效、字型資源：長效快取 30 天，秒開 0ms 記憶體讀取，徹底解決牌面無法立即顯示問題
        if ext in [".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".ico", ".mp3", ".wav", ".woff", ".woff2", ".ttf"]:
            response.headers["Cache-Control"] = "public, max-age=2592000, immutable"
            response.headers["Pragma"] = "public"
        # JavaScript 與 CSS 資源：搭配 query string (?v=...) 快取 24 小時
        elif ext in [".js", ".css"]:
            response.headers["Cache-Control"] = "public, max-age=86400, stale-while-revalidate=3600"
        # 靜態 JSON 牌庫資料
        elif ext == ".json":
            response.headers["Cache-Control"] = "public, max-age=300, stale-while-revalidate=60"
        # HTML 檔案
        elif ext == ".html":
            response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
            response.headers["Pragma"] = "no-cache"
            response.headers["Expires"] = "0"
        else:
            response.headers["Cache-Control"] = "public, max-age=3600"

        return response

app.mount("/static", OptimizedStaticFiles(directory=BASE / "static"), name="static")

import time
import asyncio
from sync_protocol import RoomDelivery

# ===== 線上雙人即時房間管理器 =====
class ConnectionManager:
    def __init__(self):
        # room_id -> {
        #   "player1": (player_id, ws_or_None),
        #   "player2": (player_id, ws_or_None),
        #   "players": { "player1": player_id, "player2": player_id },
        #   "decks": { "player1": dict, "player2": dict },
        #   "sync_decks": { "player1": dict, "player2": dict },
        #   "last_state": { "player1": dict, "player2": dict },
        #   "client_backups": { "player1": dict, "player2": dict },
        #   "game_active": bool,
        #   "last_active": float
        # }
        self.rooms = {}

    def _cleanup_expired_rooms(self):
        now = time.time()
        expired = []
        for rid, r in list(self.rooms.items()):
            p1_ws = r.get("player1", (None, None))[1] if "player1" in r else None
            p2_ws = r.get("player2", (None, None))[1] if "player2" in r else None
            if p1_ws is None and p2_ws is None:
                last_active = r.get("last_active", now)
                if now - last_active > 1800:  # 保留 30 分鐘供斷線重連
                    expired.append(rid)
        for rid in expired:
            self.rooms.pop(rid, None)
            print(f"Room {rid} expired after 30 mins of inactivity and was removed.")

    def _ensure_room_meta(self, room_id: str):
        self._cleanup_expired_rooms()
        if room_id not in self.rooms:
            self.rooms[room_id] = {}
        r = self.rooms[room_id]
        if "delivery" not in r:
            r["delivery"] = RoomDelivery()
            r["delivery_lock"] = asyncio.Lock()
            r["ready"] = {}
        if "players" not in r:
            r["players"] = {}
        if "decks" not in r:
            r["decks"] = {}
        if "sync_decks" not in r:
            r["sync_decks"] = {}
        if "last_state" not in r:
            r["last_state"] = {}
        if "client_backups" not in r:
            r["client_backups"] = {}
        if "game_active" not in r:
            r["game_active"] = False
        if "history_match_id" not in r:
            r["history_match_id"] = str(uuid4())
            r["history_started"] = time.time()
            r["history_room"] = room_id
            r["history_owners"] = {}
        r["last_active"] = time.time()
        return r

    async def connect(self, room_id: str, player_id: str, role: str, websocket: WebSocket, logged_owner=None):
        await websocket.accept()
        r = self._ensure_room_meta(room_id)
        
        is_reconnect = False
        role_assigned = role
        if role not in (None, "player1", "player2") or (role is not None and any(
            registered == player_id and registered_role != role
            for registered_role, registered in r["players"].items()
        )):
            await websocket.send_json({"type": "error", "message": "房間角色無效。"})
            await websocket.close(code=1008)
            return False
        if role and role in r["players"] and r["players"][role] != player_id:
            await websocket.send_json({"type": "error", "message": "此位置已由另一位玩家保留。"})
            await websocket.close(code=1008)
            return False
        
        if not role_assigned:
            # 決定玩家角色 (Player1 或 Player2) 並支援斷線重連
            if r["players"].get("player1") == player_id:
                role_assigned = "player1"
                is_reconnect = True
            elif r["players"].get("player2") == player_id:
                role_assigned = "player2"
                is_reconnect = True
            else:
                p1_ws = r.get("player1", (None, None))[1]
                p2_ws = r.get("player2", (None, None))[1]
                if "player1" not in r["players"]:
                    role_assigned = "player1"
                elif "player2" not in r["players"]:
                    role_assigned = "player2"
                else:
                    print(f"Room {room_id}: connection rejected for {player_id}.")
                    await websocket.send_json({
                        "type": "error",
                        "message": "房間已滿或您已在連線中！"
                    })
                    await websocket.close()
                    return
        else:
            # 若該角色曾在房間中登記過，視為斷線重連並接管該角色連線
            if role_assigned in r["players"]:
                is_reconnect = True
            elif r.get("game_active"):
                is_reconnect = True

        # Replace the active socket before closing the old one; its finalizer is fenced.
        old_socket = r.get(role_assigned, (None, None))[1]
        bound = r["history_owners"].get(role_assigned)
        if bound and bound != logged_owner:
            await websocket.send_json({"type":"error","message":"請登入原對戰帳戶後再重新連線。"})
            await websocket.close(code=1008)
            return False
        if role_assigned not in r["history_owners"]:
            r["history_owners"][role_assigned] = logged_owner
        r["players"][role_assigned] = player_id
        r[role_assigned] = (player_id, websocket)
        r["ready"][role_assigned] = not is_reconnect or websocket.query_params.get("protocol") != "2"
        if old_socket is not None and old_socket is not websocket:
            try:
                await old_socket.close()
            except Exception:
                pass
        print(f"Room {room_id}: {role_assigned} ({player_id}) connected. Is reconnect: {is_reconnect}, game_active: {r.get('game_active')}")
        
        await websocket.send_json({
            "type": "welcome",
            "match_context": match_history.issue_context(r),
            "match_id": r["history_match_id"],
            "sync_protocol": 2,
            "epoch": r["delivery"].epoch,
            "role": role_assigned,
            "player_id": player_id,
            "is_reconnect": is_reconnect,
            "game_active": r.get("game_active", False),
            "message": f"成功連接房間 {room_id}！角色為 {role_assigned}。"
        })
        
        other_role = "player2" if role_assigned == "player1" else "player1"
        other_ws = r.get(other_role, (None, None))[1]
        this_ws = websocket

        if websocket.query_params.get("protocol") == "2" and is_reconnect:
            # V2 resumes a checkpoint plus the ordered journal, never two stale snapshots.
            if other_ws is not None:
                try:
                    await other_ws.send_json({"type": "opponent_rejoined", "reliable": True,
                                              "message": "對手已重新連線，正在補齊操作紀錄。"})
                except Exception:
                    pass
            if not r.get("game_active") and len(r["players"]) == 2:
                await this_ws.send_json({"type": "opponent_joined", "message": "已重新連回房間，請選擇牌組。"})
            return True

        if is_reconnect:
            # 1. 先補發伺服器端備份的該玩家自身完整狀態（手牌、牌庫、戰場、對戰紀錄）
            if role_assigned in r.get("client_backups", {}):
                try:
                    await this_ws.send_json({
                        "type": "restore_client_backup",
                        "state": r["client_backups"][role_assigned]
                    })
                except Exception as e:
                    print(f"Error sending restore_client_backup to {role_assigned}: {e}")

            # 2. 若對手有發送過最新 sync_game_state，立即補發給重連方
            if other_role in r.get("last_state", {}):
                try:
                    flipped_state = self.flip_message_coordinates(r["last_state"][other_role])
                    await this_ws.send_json(flipped_state)
                except Exception as e:
                    print(f"Error sending cached last_state to {role_assigned}: {e}")

            # 3. 通知仍在線上的對手同步最新戰況
            if other_ws is not None:
                try:
                    await other_ws.send_json({
                        "type": "opponent_rejoined",
                        "message": "對手已重新連線！對決繼續。"
                    })
                except:
                    pass
            try:
                await this_ws.send_json({
                    "type": "opponent_rejoined_ack",
                    "game_active": r.get("game_active", False),
                    "message": "已成功重新連接到對決！"
                })
            except:
                pass

            # 若仍在選牌階段且對手已選過牌組，補發給重連方
            if not r.get("game_active") and other_role in r.get("decks", {}):
                try:
                    await this_ws.send_json(r["decks"][other_role])
                except:
                    pass
        else:
            # 初次雙人進房配對
            if "player1" in r["players"] and "player2" in r["players"]:
                p1_ws = r.get("player1", (None, None))[1]
                p2_ws = r.get("player2", (None, None))[1]
                if p1_ws is not None:
                    try:
                        await p1_ws.send_json({
                            "type": "opponent_joined",
                            "message": "對手已進入房間，遊戲即將開始！"
                        })
                    except:
                        pass
                if p2_ws is not None:
                    try:
                        await p2_ws.send_json({
                            "type": "opponent_joined",
                            "message": "已連接到房主，遊戲即將開始！"
                        })
                    except:
                        pass
                if other_role in r.get("decks", {}):
                    try:
                        await this_ws.send_json(r["decks"][other_role])
                    except:
                        pass

        return True

    def disconnect(self, room_id: str, player_id: str, websocket: WebSocket = None):
        if room_id in self.rooms:
            r = self.rooms[room_id]
            r["last_active"] = time.time()
            for role_key in ["player1", "player2"]:
                if role_key in r:
                    pid, ws_obj = r[role_key]
                    if pid == player_id and (websocket is None or ws_obj is websocket):
                        r[role_key] = (pid, None)
                        r["ready"][role_key] = False
                        print(f"Room {room_id}: {role_key} ({player_id}) disconnected (room & state preserved for reconnect).")
                        return True
        return False

    DELIVERY_SEND_TIMEOUT = 3.0

    async def _send_delivery_message(self, room, role, socket, message):
        try:
            await asyncio.wait_for(socket.send_json(message), timeout=self.DELIVERY_SEND_TIMEOUT)
            return True
        except Exception as error:
            # The operation is already journaled. A stuck writer must not hold
            # the room forever; reconnect will replay the same operation once.
            print(f"Delivery send failed for {role}: {type(error).__name__}")
            if room.get(role, (None, None))[1] is socket:
                room["ready"][role] = False
            try:
                await asyncio.wait_for(socket.close(code=1013), timeout=0.5)
            except Exception:
                pass
            return False

    async def broadcast_to_other(self, room_id: str, sender_id: str, message: dict, websocket=None):
        if room_id not in self.rooms:
            return
        async with self.rooms[room_id]["delivery_lock"]:
            await self._broadcast_to_other(room_id, sender_id, message, websocket)

    async def _broadcast_to_other(self, room_id: str, sender_id: str, message: dict, websocket=None):
        if room_id in self.rooms:
            r = self._ensure_room_meta(room_id)
            sender_role = None
            target_ws = None
            if r["players"].get("player1") == sender_id or (r.get("player1") and r["player1"][0] == sender_id):
                sender_role = "player1"
                if "player2" in r:
                    target_ws = r["player2"][1]
            elif r["players"].get("player2") == sender_id or (r.get("player2") and r["player2"][0] == sender_id):
                sender_role = "player2"
                if "player1" in r:
                    target_ws = r["player1"][1]

            if not sender_role:
                return
            active_ws = r.get(sender_role, (None, None))[1]
            if websocket is not None and active_ws is not websocket:
                return
            other_role = "player2" if sender_role == "player1" else "player1"
            delivery = r["delivery"]
            action = message.get("action")
            if action == "turn_clock":
                clock = message.get("clock")
                if (isinstance(clock, dict) and clock.get("owner") == sender_role
                    and isinstance(clock.get("turn"), int) and clock["turn"] >= 1
                    and all(isinstance(clock.get(key), (int, float)) and 0 <= clock[key] <= 180000
                            for key in ("remaining", "stageRemaining"))):
                    packet = {"action": "turn_clock", "clock": {key: clock.get(key) for key in
                              ("turn", "owner", "phase", "remaining", "stageRemaining", "paused")}}
                    peer = r.get(other_role, (None, None))[1]
                    if peer:
                        await self._send_delivery_message(r, other_role, peer, packet)
                return
            if action == "resume_delivery":
                epoch, cursor = message.get("epoch"), message.get("cursor", 0)
                backup = r["client_backups"].get(sender_role)
                if epoch is None and backup and (backup.get("sync_metadata") or {}).get("epoch") == delivery.epoch:
                    if not await self._send_delivery_message(r, sender_role, active_ws, {"type": "restore_client_backup", "state": backup}):
                        return
                    epoch = backup["sync_metadata"]["epoch"]
                    cursor = backup["sync_metadata"]["cursor"]
                try:
                    for event in delivery.replay(sender_role, epoch, cursor):
                        if not await self._send_delivery_message(r, sender_role, active_ws, event):
                            return
                    if not await self._send_delivery_message(r, sender_role, active_ws, {"type": "resume_complete", "epoch": delivery.epoch}):
                        return
                    r["ready"][sender_role] = True
                except ValueError as error:
                    await active_ws.send_json({"type": "sync_error", "message": str(error)})
                return
            if action == "delivery_applied":
                return
            if action == "duel_diagnostic_receipt":
                # Diagnostics are expendable: never journal, ACK, persist or delay gameplay.
                if not r["ready"].get(sender_role) or not r["ready"].get(other_role) or target_ws is None:
                    return
                sections = message.get("sections")
                skipped = message.get("skipped") == "interaction_in_progress"
                valid_sections = isinstance(sections, dict) and set(sections) == {"board", "scores", "zones", "energy", "counts"} and all(isinstance(v, str) and re.fullmatch(r"[0-9a-f]{8}", v) for v in sections.values())
                proof_id = message.get("id")
                if message.get("version") != "duel-diagnostics-v1" or not isinstance(proof_id, str) or not re.fullmatch(r"[A-Za-z0-9_.:-]{1,180}", proof_id) or not (skipped or valid_sections):
                    return
                clock = asyncio.get_running_loop().time()
                recent = r.setdefault("diagnostic_last", {})
                if clock - recent.get(sender_role, -1) < 0.1:
                    return
                recent[sender_role] = clock
                safe = {"action": action, "version": "duel-diagnostics-v1", "id": proof_id, "sections": None if skipped else sections, "skipped": "interaction_in_progress" if skipped else None}
                try:
                    await asyncio.wait_for(target_ws.send_json(safe), timeout=0.1)
                except Exception:
                    pass
                return
            message_id = message.get("message_id")
            if active_ws is not None and active_ws.query_params.get("protocol") == "2":
                if not r["ready"].get(sender_role) and action not in ("leave_room", "turn_order_pick", "turn_order_choice", "multi_deck_selected", "sync_deck", "mulligan_confirm", "end_turn"):
                    return
                if action not in ("backup_client_state",):
                    if not isinstance(message_id, str) or len(message_id) > 100:
                        await active_ws.send_json({"type": "sync_error", "message": "操作缺少確認編號，請重新整理。"})
                        return
                    if delivery.duplicate(sender_role, message_id):
                        await self._send_delivery_message(r, sender_role, active_ws, {"type": "delivery_ack", "message_id": message_id})
                        return
            if action in ("turn_order_pick", "turn_order_choice"):
                await self._handle_turn_order(r, sender_role, message, active_ws)
                return
            if sender_role:
                if action == "backup_client_state":
                    state_data = message.get("state")
                    if isinstance(state_data, dict):
                        r["client_backups"][sender_role] = state_data
                        if state_data.get("gameInProgress"):
                            r["game_active"] = True
                    return
                elif action == "multi_deck_selected":
                    r["decks"][sender_role] = json.loads(json.dumps(message))
                    if len(r["decks"]) >= 2:
                        r["game_active"] = True
                elif action == "sync_deck":
                    r["sync_decks"][sender_role] = json.loads(json.dumps(message))
                    r["game_active"] = True
                    for recipient in ("player1","player2"):
                        socket = r.get(recipient,(None,None))[1]
                        if socket and any(r["history_owners"].values()):
                            await self._send_delivery_message(r,recipient,socket,{"action":"match_context","match_id":r["history_match_id"],"match_context":match_history.issue_context(r)})
                elif action == "counter_summon_response" and isinstance(message.get("state"), dict):
                    r["last_state"][sender_role] = {**message, "action": "sync_game_state"}
                    r["game_active"] = True
                elif action == "sync_game_state":
                    r["last_state"][sender_role] = dict(message)
                    r["game_active"] = True
                elif action in ("coin_toss_roll", "coin_toss_choice", "mulligan_confirm", "summon", "end_turn"):
                    r["game_active"] = True
                elif action == "new_game":
                    r["turn_order"] = None
                    r["decks"].clear()
                    r["sync_decks"].clear()
                    r["last_state"].clear()
                    r["client_backups"].clear()
                    r["game_active"] = False
                    r["history_match_id"] = str(uuid4())
                    r["history_started"] = time.time()
                    message = {**message,"match_id":r["history_match_id"],"match_context":match_history.issue_context(r)}
                    await self._send_delivery_message(r,sender_role,active_ws,{"action":"match_context","match_id":r["history_match_id"],"match_context":match_history.issue_context(r)})
                elif action == "leave_room":
                    print(f"Room {room_id}: {sender_role} ({sender_id}) left the room.")
                    r["game_active"] = False
                    r["history_owners"].pop(sender_role,None)
                    if sender_role in r.get("players", {}):
                        r["players"].pop(sender_role, None)
                    if sender_role in r:
                        r[sender_role] = (None, None)
                    if sender_role in r.get("client_backups", {}):
                        r["client_backups"].pop(sender_role, None)
                    if sender_role in r.get("last_state", {}):
                        r["last_state"].pop(sender_role, None)
                    if sender_role in r.get("decks", {}):
                        r["decks"].pop(sender_role, None)
            
            # Commit to the replay journal before acknowledging the sender.
            flipped_message = delivery.append(other_role, self.flip_message_coordinates(message))
            sends = []
            if message_id:
                delivery.remember(sender_role, message_id)
                sends.append(self._send_delivery_message(r, sender_role, active_ws,
                             {"type": "delivery_ack", "message_id": message_id}))
            if target_ws is not None and r["ready"].get(other_role, True):
                sends.append(self._send_delivery_message(r, other_role, target_ws, flipped_message))
            # A slow sender ACK must not delay delivery to the other player.
            # Keep the room lock until both bounded writes finish, preserving order.
            if sends:
                await asyncio.gather(*sends)
            if action == "leave_room":
                self.rooms.pop(room_id, None)

    async def _handle_turn_order(self, r, role, message, socket):
        """Choose once on the server and journal the same event for BOTH clients."""
        message_id = message.get("message_id")
        action = message.get("action")
        state = r.get("turn_order")
        error = None
        event = None
        if action == "turn_order_pick":
            selected = message.get("selected")
            if role != "player1" or len(r["decks"]) < 2:
                error = "請等待雙方完成牌組選擇，再由房主抽卡。"
            elif type(selected) is not int or selected not in (0, 1):
                error = "請從兩張決定卡中選一張。"
            elif state is not None:
                error = "已抽出決定卡，不能重新抽取。"
            else:
                cards = ["player1", "player2"]
                if secrets.randbelow(2):
                    cards.reverse()
                state = {"draw_id": secrets.token_hex(12), "selected": selected,
                         "winner_role": cards[selected], "first_role": None}
                r["turn_order"] = state
                event = dict(action="turn_order_reveal", **state)
        else:
            choice = message.get("choice")
            if not state or role != state["winner_role"] or message.get("draw_id") != state["draw_id"]:
                error = "只有取得決定權的玩家可以選擇先後攻。"
            elif choice not in ("first", "second") or state["first_role"] is not None:
                error = "先後攻選擇無效，或已經確認。"
            else:
                state["first_role"] = role if choice == "first" else ("player2" if role == "player1" else "player1")
                event = dict(action="turn_order_confirmed", **state)
        events = []
        if event:
            r["game_active"] = True
            for recipient in ("player1", "player2"):
                events.append((recipient, r["delivery"].append(recipient, event)))
        if message_id:
            r["delivery"].remember(role, message_id)
            try:
                await socket.send_json({"type": "delivery_ack", "message_id": message_id})
            except Exception:
                pass
        if error:
            try:
                await socket.send_json({"type": "turn_order_error", "message": error})
            except Exception:
                pass
        for recipient, event in events:
            target = r.get(recipient, (None, None))[1]
            if target is not None and r["ready"].get(recipient, False):
                try:
                    await target.send_json(event)
                except Exception:
                    pass  # Already committed for replay on reconnect.


    def flip_message_coordinates(self, msg: dict) -> dict:
        # Preserve independent payloads without a redundant JSON encode/decode round trip.
        flipped = copy.deepcopy(msg)
        if flipped.get("action") in ("sync_game_state", "end_turn", "counter_summon_response"):
            return flipped

        zone_map = {
            "player_front": "enemy_front",
            "player_back": "enemy_back",
            "enemy_front": "player_front",
            "enemy_back": "player_back"
        }

        def flip_recursive(obj):
            if isinstance(obj, dict):
                for k, v in list(obj.items()):
                    if isinstance(v, str) and v in zone_map:
                        obj[k] = zone_map[v]
                    elif isinstance(v, (dict, list)):
                        flip_recursive(v)
            elif isinstance(obj, list):
                for item in obj:
                    if isinstance(item, (dict, list)):
                        flip_recursive(item)

        flip_recursive(flipped)
        return flipped

manager = ConnectionManager()
from selfplay_service import register as register_selfplay
register_selfplay(app,manager,deck_accounts.database_url)

@app.websocket("/ws/battle/{room_id}/{player_id}")
@app.websocket("/ws/battle/{room_id}/{player_id}/{role}")
async def websocket_endpoint(websocket: WebSocket, room_id: str, player_id: str, role: str = None):
    try:
        logged_owner = await asyncio.to_thread(deck_accounts.account, websocket) if getattr(websocket,"cookies",{}).get(deck_accounts.COOKIE) else None
    except HTTPException:
        await websocket.accept()
        await websocket.send_json({"type":"error","message":"帳戶驗證暫時無法連線，請稍後重試。"})
        await websocket.close(code=1013)
        return
    if not await manager.connect(room_id, player_id, role, websocket, logged_owner):
        return
    try:
        while True:
            try:
                data = await websocket.receive_text()
                message = json.loads(data)
                if not isinstance(message, dict):
                    continue
                if message.get("action") == "ping":
                    # 傳回 pong 以維持雙向活躍連線，防止 Render 50 秒閒置逾時斷線
                    await websocket.send_json({"action": "pong"})
                    continue
                await manager.broadcast_to_other(room_id, player_id, message, websocket)
            except json.JSONDecodeError:
                continue
            except WebSocketDisconnect:
                raise
            except Exception as e:
                # A closed socket raises immediately on every subsequent receive.
                # Retrying here creates a hot loop that can freeze ALL rooms.
                print(f"WebSocket ended for room {room_id}, player {player_id}: {e}")
                try:
                    await asyncio.wait_for(websocket.close(code=1011), timeout=0.5)
                except Exception:
                    pass
                raise WebSocketDisconnect(code=1011)
    except WebSocketDisconnect:
        disconnected = manager.disconnect(room_id, player_id, websocket)
        if disconnected and room_id in manager.rooms:
            r = manager.rooms[room_id]
            remaining_ws = None
            p1_ws = r.get("player1", (None, None))[1]
            p2_ws = r.get("player2", (None, None))[1]
            if p1_ws is not None:
                remaining_ws = p1_ws
            elif p2_ws is not None:
                remaining_ws = p2_ws
            if remaining_ws is not None:
                try:
                    await remaining_ws.send_json({
                        "type": "opponent_disconnected",
                        "temporary": True,
                        "message": "對手暫時離開或切換畫面，正在等待其返回對決..."
                    })
                except:
                    pass

def is_neutral_card(card_obj: dict, cid: str) -> bool:
    if not card_obj:
        return False
    id_upper = cid.upper()
    return (
        card_obj.get("faction") in ["中立", "中立單位"] or
        card_obj.get("race") in ["中立", "中立單位"] or
        card_obj.get("deck") in ["中立", "中立單位"] or
        id_upper.startswith("NEU-")
    )

def is_god_card(card):
    import re
    if not card or card.get("type") != "unit":
        return False
    return any("神族" in re.split(r"[，,、/／\s]+", "，".join(value) if isinstance(value, list) else str(value or "")) for value in [card.get("art_subtype"), card.get("race"), card.get("keywords")])

# 卡牌表單結構
class CardSaveSchema(BaseModel):
    id: str
    name: str
    deck: str
    type: str
    faction: str
    attack: str # 可以是數字字串，也可以是 "盾"
    score: Union[int, str] # 可以是數字，也可以是 "X" 或 "-X"
    tribute: int
    keywords: List[str]
    effect_text: str
    is_extra_deck: bool
    extra_deck_limit: int
    art_subtype: Optional[str] = ""
    original_file: str # 例如 "喵喵賊/IMG_5796.JPG"
    mana: int
    usable_phases: List[str]
    trigger_condition: Optional[str] = ""
    previous_id: Optional[str] = None
    force_overwrite: Optional[bool] = False

@app.get("/")
def index():
    response = FileResponse(BASE / "static" / "index.html")
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    response.headers["Pragma"] = "no-cache"
    response.headers["Expires"] = "0"
    return response

@app.get("/api/cards")
def get_cards(request: Request):
    cards_file = BASE / "data" / "cards.json"
    try:
        info = cards_file.stat()
    except FileNotFoundError:
        return []
    etag = f'W/"{info.st_mtime_ns:x}-{info.st_size:x}"'
    if etag in [value.strip() for value in request.headers.get("if-none-match", "").split(",")]:
        return Response(status_code=304, headers={"ETag": etag})
    return FileResponse(cards_file, stat_result=info, media_type="application/json", headers={"ETag": etag})

# Race-specific Little Traveler tokens are generated on the board.
TRAVELER_TOKEN_IDS = {
    "TOKEN-CND-001", "TOKEN-RBT-001", "TOKEN-SKT-001",
    "TOKEN-SPT-001", "TOKEN-SPT-002", "TOKEN-STP-001",
}


EWD_CARD_ALIASES = {
    "R-0RC-0044": "R-ORC-0044",
    "EWD-0056": "C-EWD-0056",
    "EWD-0057": "C-EWD-0057",
    "EWD-0023": "R-EWD-0023",
    "EWD-0023-泳裝": "R-EWD-0023-泳裝",
    "NY-EWD-0015": "R-EWD-0015-新年",
    "EWD-0020-ALT": "C-EWD-0020-ALT",
    "EWD-0023-ALT": "C-EWD-0023-ALT",
}

def without_traveler_tokens(decks):
    return {
        name: [EWD_CARD_ALIASES.get(card_id, card_id) for card_id in cards if card_id not in TRAVELER_TOKEN_IDS]
        for name, cards in decks.items()
    }


@app.get("/api/decks")
def get_decks(request: Request, personal: bool = False, editor: bool = False):
    if deck_accounts.local_editor(request):
        with deck_accounts.deck_store(deck_accounts.LOCAL_OWNER) as decks:
            result = without_traveler_tokens(decks)
        return {"local": True, "enabled": False, "decks": result} if editor else result
    decks_file = BASE / "data" / "decks.json"
    defaults = json.loads(decks_file.read_text(encoding="utf-8")) if decks_file.exists() else {}
    if editor:
        owner = deck_accounts.account(request)
        if not owner:
            return {"enabled": bool(deck_accounts.database_url()), "name": None}
        with deck_accounts.deck_store(owner) as decks:
            return {"enabled": True, "name": owner,
                    "decks": without_traveler_tokens({"中立單位": defaults.get("中立單位", []), **decks})}
    owner = deck_accounts.require_account(request) if personal else deck_accounts.account(request)
    if not owner:
        return without_traveler_tokens(defaults)
    with deck_accounts.deck_store(owner) as decks:
        if personal:
            return without_traveler_tokens({"中立單位": defaults.get("中立單位", []), **decks})
        return without_traveler_tokens({**defaults, **decks})


class ClientErrorLog(BaseModel):
    message: str
    source: str
    lineno: int
    colno: int
    stack: str

@app.post("/api/log_error")
def log_client_error(err: ClientErrorLog):
    print("---------------------------------------------")
    print(f"🛑 CLIENT-SIDE ERROR LOGGED:")
    print(f"Message: {err.message}")
    print(f"Source: {err.source}:{err.lineno}:{err.colno}")
    print(f"Stack Trace:\n{err.stack}")
    print("---------------------------------------------")
    return {"status": "ok"}

# 1. 取得未處理與已處理的照片列表
@app.get("/api/admin/unprocessed")
def get_unprocessed_images():
    src_dir = Path("C:/Users/a2132/Downloads/星靈王圖片")
    
    # 讀取目前資料庫中已經關聯的原始相片檔名，避免重複錄入
    cards_file = BASE / "data" / "cards.json"
    processed_files = set()
    cards_data = []
    if cards_file.exists():
        try:
            cards_data = json.loads(cards_file.read_text(encoding="utf-8"))
            for c in cards_data:
                orig = c.get("original_file")
                if orig:
                    processed_files.add(orig.replace('\\', '/').strip())
        except Exception as e:
            print("讀取 cards.json 失敗:", e)

    subdirs = [
        "中立單位", "喵喵賊", "妖怪村莊", "藝術品", "獸人", "虛擬世界",
        "勇者公會", "妖精", "山羊族", "機械軍團", "歡樂島", "特殊旅人",
        "甜點王國", "發電獸", "碳碳族", "蒸汽世界",
        "進化野人", "馬戲團", "骷髏人", "植物園", "種族宣言卡"
    ]
    unprocessed = []
    
    # 1. 掃描本機下載資料夾得到未處理圖片
    if src_dir.exists():
        for sub in subdirs:
            subpath = src_dir / sub
            if subpath.exists():
                for f in sorted(os.listdir(subpath)):
                    if f.lower().endswith(('.jpg', '.jpeg', '.png')):
                        rel_path = f"{sub}/{f}"
                        photo_obj = {
                            "subdir": sub,
                            "filename": f,
                            "rel_path": rel_path,
                            "size": os.path.getsize(subpath / f)
                        }
                        if rel_path not in processed_files:
                            unprocessed.append(photo_obj)

    # 2. 已入庫卡片：直接使用 cards.json 裡的所有卡片，即使本地 Downloads 照片已被刪除也可以進行編輯！
    processed = []
    for c in cards_data:
        orig = c.get("original_file") or ""
        # 推導 subdir 和 filename 供前端顯示與預覽
        subdir = "中立單位" if c.get("deck") == "中立" else c.get("deck")
        if "/" in orig:
            parts = orig.split("/")
            subdir = parts[0]
            filename = parts[1]
        else:
            filename = os.path.basename(c.get("image") or "") or f"{c.get('id')}.jpeg"

        processed.append({
            "id": c.get("id"),
            "name": c.get("name"),
            "subdir": subdir,
            "filename": filename,
            "rel_path": orig,
            "size": 0
        })
                        
    return {"status": "success", "unprocessed": unprocessed, "processed": processed}

# 2. 串流下載目錄中的卡牌原始照片
@app.get("/api/admin/image/{subdir}/{filename}")
def get_admin_image(subdir: str, filename: str):
    src_path = Path("C:/Users/a2132/Downloads/星靈王圖片") / subdir / filename
    if not src_path.exists():
        raise HTTPException(status_code=404, detail="圖片檔案不存在")
    return FileResponse(src_path)

# 3. 儲存卡牌、更新 JSON 並複製/重命名照片
@app.post("/api/admin/save")
def save_new_card(card: CardSaveSchema):
    # 1. 統一將 ID 轉為小寫，底線分隔，如 ART-0001 轉為 art_0001.jpeg，CAT-001 轉為 cat_001.jpeg
    clean_id = card.id.strip().lower().replace("-", "_")
    dest_filename = f"{clean_id}.jpeg"
    dest_dir = BASE / "static" / "card_images"
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest_path = dest_dir / dest_filename

    src_path = Path("C:/Users/a2132/Downloads/星靈王圖片") / card.original_file if card.original_file else None

    # 2. 讀取並更新 cards.json
    cards_file = BASE / "data" / "cards.json"
    cards_file.parent.mkdir(parents=True, exist_ok=True)
    cards = []
    if cards_file.exists():
        try:
            cards = json.loads(cards_file.read_text(encoding="utf-8"))
        except:
            cards = []

    # 衝突檢測：檢查是否有其他卡片（不同 original_file）已使用此 ID
    conflicting_card = next((c for c in cards if c.get("id") == card.id and c.get("original_file") != card.original_file), None)
    if conflicting_card and not getattr(card, 'force_overwrite', False):
        raise HTTPException(
            status_code=409, 
            detail=f"卡牌 ID 衝突！ID【{card.id}】已被《{conflicting_card.get('name')}》（來自相片「{conflicting_card.get('original_file')}」）佔用！若為印刷勘誤請改為正確陣營代碼，如確定要覆蓋原卡牌請勾選/確認強制覆蓋。"
        )

    # 尋找是否已有這張卡牌的已入庫資料
    existing_card = None
    if card.previous_id:
        existing_card = next((c for c in cards if c.get("id") == card.previous_id), None)
    elif card.original_file:
        existing_card = next((c for c in cards if c.get("original_file") == card.original_file), None)

    # 處理圖片拷貝/重命名
    old_clean_id = existing_card.get("id").strip().lower().replace("-", "_") if existing_card else None
    old_dest_filename = f"{old_clean_id}.jpeg" if old_clean_id else None
    old_dest_path = dest_dir / old_dest_filename if old_dest_filename else None

    if src_path and src_path.exists():
        try:
            shutil.copy2(src_path, dest_path)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"複製照片失敗: {str(e)}")
    elif old_dest_path and old_dest_path.exists():
        if old_dest_path != dest_path:
            try:
                shutil.copy2(old_dest_path, dest_path)
            except Exception as e:
                raise HTTPException(status_code=500, detail=f"複製快取照片失敗: {str(e)}")
    elif not dest_path.exists():
        raise HTTPException(status_code=400, detail=f"找不到原始照片且伺服器端無快取")

    # 如果修改了 ID 且舊圖片存在，檢查舊圖片是否未被其他卡牌引用，才刪除舊的圖片檔
    if old_dest_path and old_dest_path.exists() and old_dest_path != dest_path:
        still_used = any(c.get("id") != card.previous_id and c.get("image") == f"/static/card_images/{old_dest_filename}" for c in cards)
        if not still_used:
            try:
                os.remove(old_dest_path)
            except Exception as e:
                print(f"刪除舊圖片 {old_dest_path} 失敗:", e)

    # 刪除已存在的卡牌（覆寫）
    if card.previous_id:
        cards = [c for c in cards if c.get("id") != card.previous_id]
    cards = [c for c in cards if c.get("id") != card.id]

    # 建構卡牌對象，若勾選額外牌組，則 deck_eligible = false (不入一般牌組)
    new_card_obj = {
        "id": card.id,
        "name": card.name,
        "deck": "中立" if card.deck == "中立單位" else card.deck,
        "type": card.type,
        "faction": "中立" if card.faction == "中立單位" else card.faction,
        "race": "中立" if card.faction == "中立單位" else card.faction, # 種族與陣營名稱一致
        "attack": card.attack,
        "score": card.score,
        "tribute": card.tribute,
        "keywords": card.keywords,
        "effect_text": card.effect_text,
        "image": f"/static/card_images/{dest_filename}",
        "original_file": card.original_file,
        "deck_eligible": not card.is_extra_deck,
        "mana": card.mana,
        "usable_phases": card.usable_phases,
        "trigger_condition": card.trigger_condition,
    }
    
    if card.is_extra_deck:
        new_card_obj["extra_deck_limit"] = card.extra_deck_limit
    if card.art_subtype:
        new_card_obj["art_subtype"] = card.art_subtype

    cards.append(new_card_obj)
    
    # 依 ID 排序使資料庫整齊
    cards.sort(key=lambda x: x.get("id", ""))
    cards_file.write_text(json.dumps(cards, ensure_ascii=False, indent=2), encoding="utf-8")

    # 3. 讀取並更新 decks.json
    decks_file = BASE / "data" / "decks.json"
    decks_data = {}
    if decks_file.exists():
        try:
            decks_data = json.loads(decks_file.read_text(encoding="utf-8"))
        except:
            decks_data = {}

    # 移除舊 ID
    if card.previous_id:
        for dname in list(decks_data.keys()):
            if card.previous_id in decks_data[dname]:
                decks_data[dname].remove(card.previous_id)

    # 確保對應的牌組陣列存在
    deck_name = card.deck
    if deck_name not in decks_data:
        decks_data[deck_name] = []

    # 將卡牌 ID 加入陣列（避免重複）
    if card.id not in decks_data[deck_name]:
        decks_data[deck_name].append(card.id)
        decks_data[deck_name].sort()

    # 新增：若更新後的牌組是 "藝術品"，清除不屬於藝術品陣營的卡片 ID
    if deck_name == "藝術品":
        # 建立 id -> card mapping
        cards_file = BASE / "data" / "cards.json"
        card_map = {}
        if cards_file.exists():
            try:
                all_cards = json.loads(cards_file.read_text(encoding="utf-8"))
                for c in all_cards:
                    cid = c.get("id")
                    if cid:
                        card_map[cid] = c
            except:
                pass
        # 保留僅 faction 為 藝術品 或中立的卡片 ID
        valid_ids = []
        for cid in decks_data[deck_name]:
            card_obj = card_map.get(cid)
            if card_obj and (card_obj.get("faction") == "藝術品" or is_neutral_card(card_obj, cid)):
                valid_ids.append(cid)
        decks_data[deck_name] = valid_ids

    decks_file.write_text(json.dumps(decks_data, ensure_ascii=False, indent=2), encoding="utf-8")

    # 同步複製一份 decks.json 到 static/ 目錄，讓前端讀取
    static_decks = BASE / "static" / "decks.json"
    static_decks.write_text(json.dumps(decks_data, ensure_ascii=False, indent=2), encoding="utf-8")

    return {"status": "success", "message": f"成功建立卡牌 {card.name}，照片已命名為 {dest_filename}"}

# 牌組儲存表單結構
class DeckSaveSchema(BaseModel):
    deck_name: str
    card_ids: List[str]
    extra_card_ids: Optional[List[str]] = None

# 新增：清理藝術品牌組中不屬於藝術品陣營的卡片 (可手動呼叫)
@app.post("/api/clean_art_deck")
def clean_art_deck():
    decks_file = BASE / "data" / "decks.json"
    if not decks_file.exists():
        raise HTTPException(status_code=404, detail="decks.json not found")
    decks_data = json.loads(decks_file.read_text(encoding="utf-8"))
    if "藝術品" not in decks_data:
        return {"status": "success", "message": "藝術品牌組不存在，無需清理"}
    # 讀取所有卡片資料以驗證陣營
    cards_file = BASE / "data" / "cards.json"
    card_map = {}
    if cards_file.exists():
        all_cards = json.loads(cards_file.read_text(encoding="utf-8"))
        for c in all_cards:
            cid = c.get("id")
            if cid:
                card_map[cid] = c
    # 只保留 faction 為 藝術品 或中立的卡片 ID
    valid_ids = [cid for cid in decks_data["藝術品"] if card_map.get(cid, {}).get("faction") == "藝術品" or is_neutral_card(card_map.get(cid), cid)]
    removed = len(decks_data["藝術品"]) - len(valid_ids)
    decks_data["藝術品"] = valid_ids
    # 寫回檔案
    decks_file.write_text(json.dumps(decks_data, ensure_ascii=False, indent=2), encoding="utf-8")
    # 同步 static
    static_decks = BASE / "static" / "decks.json"
    static_decks.write_text(json.dumps(decks_data, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"status": "success", "message": f"已移除 {removed} 張不屬於藝術品陣營的卡片"}

def validate_personal_name(name):
    if not re.fullmatch(r"[\w .()（）・★☆-]{1,100}", name) or name != name.strip() or name in {"中立單位", "__proto__", "constructor", "prototype"} or name.endswith("_extra"):
        raise HTTPException(400, "牌組名稱無效。")


# 4. 儲存/重構整套牌組
@app.post("/api/decks/save")
def save_deck(data: DeckSaveSchema, request: Request):
    owner = deck_accounts.require_account(request)
    if TRAVELER_TOKEN_IDS.intersection([*data.card_ids, *(data.extra_card_ids or [])]):
        raise HTTPException(400, "小旅人 Token 只能在對戰中召喚。")
    validate_personal_name(data.deck_name)
    if len(data.card_ids) > 20:
        raise HTTPException(400, "牌組張數超過上限。")

    # 嚴格後端陣營排他性過濾
    cards_file = BASE / "data" / "cards.json"
    card_map = {}
    if cards_file.exists():
        try:
            all_cards = json.loads(cards_file.read_text(encoding="utf-8"))
            for c in all_cards:
                cid = c.get("id")
                if cid:
                    card_map[cid] = c
        except:
            pass

    cleaned_ids = []
    deck_name = data.deck_name
    for cid in data.card_ids:
        cid = EWD_CARD_ALIASES.get(cid, cid)
        card_obj = card_map.get(cid)
        if not card_obj:
            continue
        
        id_upper = cid.upper()
        is_valid = True
        
        if not is_neutral_card(card_obj, cid):
            faction_prefixes = {
                "藝術品": ["ART"],
                "喵喵賊": ["CAT"],
                "妖怪村莊": ["VLG"],
                "獸人": ["ORC"],
                "虛擬世界": ["VRT", "CRP"],
                "勇者公會": ["BRV"],
                "妖精": ["EVL"],
                "山羊族": ["GOT"],
                "機械軍團": ["RBT"],
                "歡樂島": ["FMS"],
                "特殊旅人": ["SPT"],
                "甜點王國": ["CND"],
                "發電獸": ["ELE"],
                "碳碳族": ["CRB"],
                "蒸汽世界": ["STP"],
                "進化野人": ["EWD"],
                "馬戲團": ["CCS"],
                "骷髏人": ["SKT"],
                "植物園": ["PLT"]
            }
            deck_faction = None
            for fac in faction_prefixes.keys():
                if fac in deck_name:
                    deck_faction = fac
                    break
            if deck_faction:
                belongs_to_other = False
                for fac, prefixes in faction_prefixes.items():
                    if fac != deck_faction:
                        if any(p in id_upper for p in prefixes) or card_obj.get("faction") == fac or card_obj.get("race") == fac:
                            belongs_to_other = True
                            break
                if belongs_to_other:
                    is_valid = False
                else:
                    prefixes = faction_prefixes[deck_faction]
                    card_faction = card_obj.get("faction") or card_obj.get("deck") or ""
                    matches_faction = (card_faction == deck_faction) or any(id_upper.startswith(p) for p in prefixes)
                    if not matches_faction:
                        is_valid = False
                
        if is_valid:
            cleaned_ids.append(cid)

    # 覆寫該牌組（已過濾乾淨）
    total_mana = sum(int(card_map.get(cid, {}).get("mana") or 0) for cid in cleaned_ids if card_map.get(cid))
    if len(cleaned_ids) != 20:
        raise HTTPException(status_code=400, detail="主牌組必須剛好為 20 張才能儲存！")
    if sum(is_god_card(card_map.get(cid)) for cid in cleaned_ids) > 1:
        raise HTTPException(400, "主牌組只能放1張神族（含中立）（不同稀有度與異圖也合計）。")
    if total_mana > 15:
        raise HTTPException(status_code=400, detail="主牌組法力值總和不可超過 15 點！")

    cleaned_extra_ids = []

    # 處理並過濾額外牌組
    if data.extra_card_ids is not None:
        cleaned_extra_ids = []
        for cid in data.extra_card_ids:
            cid = EWD_CARD_ALIASES.get(cid, cid)
            card_obj = card_map.get(cid)
            if not card_obj:
                continue
            
            id_upper = cid.upper()
            is_valid = True
            
            if not is_neutral_card(card_obj, cid):
                faction_prefixes = {
                    "藝術品": ["ART"],
                    "喵喵賊": ["CAT"],
                    "妖怪村莊": ["VLG"],
                    "獸人": ["ORC"],
                    "虛擬世界": ["VRT", "CRP"],
                    "勇者公會": ["BRV"],
                    "妖精": ["EVL"],
                    "山羊族": ["GOT"],
                    "機械軍團": ["RBT"],
                    "歡樂島": ["FMS"],
                    "特殊旅人": ["SPT"],
                    "甜點王國": ["CND"],
                    "發電獸": ["ELE"],
                    "碳碳族": ["CRB"],
                    "蒸汽世界": ["STP"],
                    "進化野人": ["EWD"],
                    "馬戲團": ["CCS"],
                    "骷髏人": ["SKT"],
                    "植物園": ["PLT"]
                }
                deck_faction = None
                for fac in faction_prefixes.keys():
                    if fac in deck_name:
                        deck_faction = fac
                        break
                if deck_faction:
                    belongs_to_other = False
                    for fac, prefixes in faction_prefixes.items():
                        if fac != deck_faction:
                            if any(p in id_upper for p in prefixes) or card_obj.get("faction") == fac or card_obj.get("race") == fac:
                                belongs_to_other = True
                                break
                    if belongs_to_other:
                        is_valid = False
                    else:
                        prefixes = faction_prefixes[deck_faction]
                        card_faction = card_obj.get("faction") or card_obj.get("deck") or ""
                        matches_faction = (card_faction == deck_faction) or any(id_upper.startswith(p) for p in prefixes)
                        if not matches_faction:
                            is_valid = False
                    
            if is_valid:
                cleaned_extra_ids.append(cid)
        if len(cleaned_extra_ids) != len(data.extra_card_ids):
            raise HTTPException(400, "額外牌組有不符合陣營的卡牌。")

    with deck_accounts.deck_store(owner, write=True) as decks_data:
        if data.deck_name not in decks_data and sum(not key.endswith("_extra") for key in decks_data) >= 200:
            raise HTTPException(400, "個人牌組上限為 200 組。")
        decks_data[data.deck_name] = cleaned_ids
        if data.extra_card_ids is not None:
            decks_data[data.deck_name + "_extra"] = cleaned_extra_ids
        else:
            decks_data.setdefault(data.deck_name + "_extra", [])
    return {"status": "success", "message": f"成功儲存 {data.deck_name} 牌組！"}


class DeckDeleteSchema(BaseModel):
    deck_name: str


@app.post("/api/decks/delete")
def delete_deck(data: DeckDeleteSchema, request: Request):
    owner = deck_accounts.require_account(request)
    validate_personal_name(data.deck_name)
    with deck_accounts.deck_store(owner, write=True) as decks:
        if data.deck_name not in decks:
            raise HTTPException(404, "找不到你的牌組。")
        del decks[data.deck_name]
        decks.pop(data.deck_name + "_extra", None)
    return {"status": "success"}


class DeckRenameSchema(BaseModel):
    old_name: str
    new_name: str


@app.post("/api/decks/rename")
def rename_deck(data: DeckRenameSchema, request: Request):
    owner = deck_accounts.require_account(request)
    validate_personal_name(data.old_name)
    validate_personal_name(data.new_name)
    with deck_accounts.deck_store(owner, write=True) as decks:
        if data.old_name not in decks:
            raise HTTPException(404, "找不到你的牌組。")
        if data.new_name in decks:
            raise HTTPException(409, "此牌組名稱已存在。")
        decks[data.new_name] = decks.pop(data.old_name)
        old_extra = data.old_name + "_extra"
        if old_extra in decks:
            decks[data.new_name + "_extra"] = decks.pop(old_extra)
    return {"status": "success"}


class DeckReorderSchema(BaseModel):
    ordered_decks: list[str]


@app.post("/api/decks/reorder")
def reorder_decks(data: DeckReorderSchema, request: Request):
    owner = deck_accounts.require_account(request)
    with deck_accounts.deck_store(owner, write=True) as decks:
        ordered = {key: decks[key] for key in data.ordered_decks if key in decks}
        ordered.update({key: value for key, value in decks.items() if key not in ordered})
        decks.clear()
        decks.update(ordered)
    return {"status": "success"}



DEFAULT_FACTIONS = [
    "藝術品", "喵喵賊", "妖怪村莊", "獸人", "虛擬世界",
    "勇者公會", "妖精", "山羊族", "機械軍團", "歡樂島", "特殊旅人",
    "甜點王國", "發電獸", "碳碳族", "蒸汽世界", "進化野人", "馬戲團", "骷髏人", "植物園"
]


@app.get("/api/factions")
def get_factions():
    factions_file = BASE / "data" / "factions.json"
    if factions_file.exists():
        try:
            return json.loads(factions_file.read_text(encoding="utf-8"))
        except Exception:
            pass
    return DEFAULT_FACTIONS


class FactionReorderSchema(BaseModel):
    ordered_factions: list[str]


@app.post("/api/factions/reorder")
def reorder_factions(data: FactionReorderSchema):
    factions_file = BASE / "data" / "factions.json"
    static_file = BASE / "static" / "factions.json"
    
    cleaned = []
    seen = set()
    for fac in data.ordered_factions:
        if fac in DEFAULT_FACTIONS and fac not in seen:
            cleaned.append(fac)
            seen.add(fac)
    for fac in DEFAULT_FACTIONS:
        if fac not in seen:
            cleaned.append(fac)
            seen.add(fac)
            
    try:
        factions_file.write_text(json.dumps(cleaned, ensure_ascii=False, indent=2), encoding="utf-8")
        static_file.write_text(json.dumps(cleaned, ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"儲存種族順序失敗: {str(e)}")
        
    return {"status": "success", "message": "種族順序已成功更新！", "factions": cleaned}




