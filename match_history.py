"""Durable online results. Identities come from signed server room contexts, never browser names."""
import base64
import hashlib
import hmac
import math
import json
import time
from threading import Lock
from urllib.parse import urlsplit
from pathlib import Path
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
import deck_accounts

router = APIRouter(prefix="/api/match-history")


def migrate(db):
    db.execute("SELECT pg_advisory_xact_lock(79204184)")
    db.execute((Path(__file__).parent / "migrations/001_match_history.sql").read_text(encoding="utf-8-sig"))


_schema_ready = False
_schema_lock = Lock()

def ensure_schema():
    global _schema_ready
    if _schema_ready:
        return
    with _schema_lock:
        if _schema_ready:
            return
        import psycopg
        url=deck_accounts.database_url(direct=True)
        if not url:
            raise HTTPException(503,"雲端戰績尚未設定。")
        host=urlsplit(url).hostname or ''
        if host.endswith('.neon.tech'):
            url=url.replace(host,host.replace('-pooler.','.'),1)
        try:
            with psycopg.connect(url,connect_timeout=8,prepare_threshold=None) as db:
                migrate(db)
        except psycopg.Error as error:
            raise HTTPException(503,"雲端戰績暫時無法連線，請稍後重試。") from error
        _schema_ready=True


def _key():
    url = deck_accounts.database_url()
    if not url:
        raise HTTPException(503, "雲端戰績尚未設定。")
    return hashlib.sha256(("xlw-match-context-v1:" + url).encode()).digest()


def issue_context(room):
    if not deck_accounts.database_url() or len(room.get("sync_decks",{})) < 2:
        return None
    payload = {"id": room["history_match_id"], "room": room["history_room"],
               "started": room["history_started"], "owners": room.get("history_owners", {}),
               "decks": {r: str(d.get("deck_name", ""))[:120] for r,d in room.get("sync_decks", {}).items()}}
    raw = base64.urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode()).decode().rstrip("=")
    signature = hmac.new(_key(), raw.encode(), hashlib.sha256).hexdigest()
    return raw + "." + signature


def read_context(token):
    try:
        raw, signature = token.split(".", 1)
        expected = hmac.new(_key(), raw.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(signature, expected):
            raise ValueError()
        data = json.loads(base64.urlsafe_b64decode(raw + "=" * (-len(raw) % 4)))
        UUID(data["id"])
        if not isinstance(data["owners"], dict) or not 0 <= time.time()-data["started"] <= 30*86400:
            raise ValueError()
        return data
    except (ValueError, KeyError, TypeError, UnicodeError):
        raise HTTPException(400, "對戰驗證資料無效，請重新連線。") from None


class Result(BaseModel):
    context: str = Field(max_length=4096)
    role: str = Field(pattern="^player[12]$")
    winner: str = Field(pattern="^(player[12]|draw)$")
    player1_score: float = Field(ge=-100000, le=100000, multiple_of=0.5)
    player2_score: float = Field(ge=-100000, le=100000, multiple_of=0.5)
    turns: int = Field(ge=0, le=100000)
    reason: str = Field(max_length=160)


def result_status(reports, owners):
    values = list(reports.values())
    if len(values) == 2:
        signatures = {(r['winner'], r['player1_score'], r['player2_score']) for r in values}
        return 'confirmed' if len(signatures) == 1 else 'disputed'
    return 'confirmed' if not all(owners.get(r) for r in ('player1','player2')) else 'pending'


def save_result(data, owner):
    context = read_context(data.context)
    owners = context['owners']
    if owner == deck_accounts.LOCAL_OWNER or owners.get(data.role) != owner:
        raise HTTPException(403, "這場對戰不屬於目前帳戶。")
    if owners.get('player1') and owners.get('player1') == owners.get('player2'):
        raise HTTPException(409,"同一帳戶互相對戰不列入戰績。")
    ensure_schema()
    report = data.model_dump(exclude={'context','role'})
    with deck_accounts.connection() as db:
        db.execute("SET LOCAL statement_timeout='10s'")
        db.execute("""INSERT INTO xlw_match_history
          (match_id,player1_owner,player2_owner,room_name,started_at,player1_deck,player2_deck,reports,status,winner_role)
          VALUES (%s,%s,%s,%s,to_timestamp(%s),%s,%s,'{}','pending',NULL) ON CONFLICT DO NOTHING""",
          (context['id'],owners.get('player1'),owners.get('player2'),context['room'][:120],context['started'],
           context['decks'].get('player1',''),context['decks'].get('player2','')))
        row = db.execute("SELECT reports,player1_owner,player2_owner FROM xlw_match_history WHERE match_id=%s FOR UPDATE",(context['id'],)).fetchone()
        if row[1:] != (owners.get('player1'),owners.get('player2')):
            raise HTTPException(409, "對戰帳戶不一致。")
        reports = row[0]
        # Retries never overwrite a previously committed report or advance its end time.
        if data.role not in reports:
            reports[data.role] = report
        state = result_status(reports,owners)
        winner = next(iter(reports.values()))['winner'] if state != 'disputed' else None
        db.execute("UPDATE xlw_match_history SET reports=%s::jsonb,status=%s,winner_role=%s WHERE match_id=%s",
                   (json.dumps(reports,ensure_ascii=False),state,winner,context['id']))
    return {"saved": True, "match_id":context['id'], "status":state}


@router.post('/result')
def record(data: Result, request: Request):
    return save_result(data, deck_accounts.require_account(request))


@router.get('')
def history(request: Request, before: str | None = None):
    owner = deck_accounts.require_account(request)
    if owner == deck_accounts.LOCAL_OWNER:
        return {"name":None,"local":True,"items":[],"summary":{},"next":None}
    cursor = None
    if before:
        try:
            stamp, ident = json.loads(base64.urlsafe_b64decode(before + '='*(-len(before)%4)))
            cursor=(float(stamp),str(UUID(ident)))
            if not math.isfinite(cursor[0]) or abs(cursor[0])>1e12:raise ValueError()
        except (ValueError,TypeError,UnicodeError):
            raise HTTPException(400,'分頁資料無效。') from None
    ensure_schema()
    with deck_accounts.connection() as db:
        summary = db.execute("""SELECT count(*),
          count(*) FILTER (WHERE status='confirmed' AND winner_role=CASE WHEN player1_owner=%s THEN 'player1' ELSE 'player2' END),
          count(*) FILTER (WHERE status='confirmed' AND winner_role NOT IN ('draw',CASE WHEN player1_owner=%s THEN 'player1' ELSE 'player2' END)),
          count(*) FILTER (WHERE status='confirmed' AND winner_role='draw'),
          count(*) FILTER (WHERE status='pending'),count(*) FILTER (WHERE status='disputed')
          FROM xlw_match_history WHERE player1_owner=%s OR player2_owner=%s""",(owner,owner,owner,owner)).fetchone()
        params=[owner,owner]
        extra=''
        if cursor:
            extra=' AND (ended_at,match_id)<(to_timestamp(%s),%s::uuid)';params.extend(cursor)
        rows=db.execute("""SELECT match_id,player1_owner,player2_owner,player1_deck,player2_deck,
          extract(epoch FROM ended_at),extract(epoch FROM started_at),reports,status,winner_role
          FROM xlw_match_history WHERE (player1_owner=%s OR player2_owner=%s)"""+extra+" ORDER BY ended_at DESC,match_id DESC LIMIT 31",params).fetchall()
    items=[]
    for ident,p1,p2,d1,d2,end,start,reports,state,winner in rows[:30]:
        role='player1' if p1==owner else 'player2';other='player2' if role=='player1' else 'player1'
        report=reports.get(role) or next(iter(reports.values()))
        items.append({'id':str(ident),'opponent':(p2 if role=='player1' else p1) or '訪客',
          'deck':d1 if role=='player1' else d2,'opponent_deck':d2 if role=='player1' else d1,
          'ended_at':float(end),'duration':max(0,int(end-start)), 'turns':report['turns'],
          'score':report[role+'_score'],'opponent_score':report[other+'_score'],
          'result':'pending' if state=='disputed' else ('draw' if winner=='draw' else 'win' if winner==role else 'loss'),
          'status':state,'reason':report['reason']})
    next_page=None
    if len(rows)>30:
        r=rows[29];next_page=base64.urlsafe_b64encode(json.dumps([float(r[5]),str(r[0])]).encode()).decode().rstrip('=')
    return {'name':owner,'items':items,'summary':dict(zip(('total','wins','losses','draws','pending','disputed'),summary)),'next':next_page}
