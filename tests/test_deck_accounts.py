from contextlib import contextmanager
from unittest import TestCase
from unittest.mock import patch

from fastapi import HTTPException
from starlette.requests import Request

import app
import deck_accounts


class PersonalDeckTests(TestCase):
    def test_owner_scopes_name_collision_rename_and_delete(self):
        owners = {"SF": {"山羊族_我的牌組": ["sf"], "山羊族_我的牌組_extra": ["extra"]},
                  "HY": {"山羊族_我的牌組": ["hy"]}}

        @contextmanager
        def store(owner, *, write=False):
            yield owners[owner]

        def request(owner, method="GET", tab=None):
            return Request({"type": "http", "method": method, "headers": [
                (b"x-deck-account", (tab or owner).encode()),
                (b"cookie", f"{deck_accounts.COOKIE}={owner}".encode()),
            ]})

        def resolve_owner(req):
            return req.cookies.get(deck_accounts.COOKIE)

        with patch.object(deck_accounts, "account", side_effect=resolve_owner), patch.object(deck_accounts, "deck_store", store):
            name = "山羊族_我的牌組"
            self.assertEqual(app.get_decks(request("SF"), personal=True)[name], ["sf"])
            self.assertEqual(app.get_decks(request("HY"), personal=True)[name], ["hy"])
            with self.assertRaises(HTTPException) as err:
                app.delete_deck(app.DeckDeleteSchema(deck_name=name), request("HY", "POST", tab="SF"))
            self.assertEqual(err.exception.status_code, 409)
            app.rename_deck(app.DeckRenameSchema(old_name=name, new_name="山羊族_改名"), request("SF", "POST"))
            self.assertEqual(owners["SF"]["山羊族_改名_extra"], ["extra"])
            app.delete_deck(app.DeckDeleteSchema(deck_name="山羊族_改名"), request("SF", "POST"))
            self.assertEqual(owners["SF"], {})
            self.assertEqual(owners["HY"][name], ["hy"])

    def test_public_decks_and_anonymous_writes(self):
        request = Request({"type": "http", "method": "GET", "headers": []})
        self.assertIn("中立單位", app.get_decks(request))
        with self.assertRaises(HTTPException) as err:
            app.delete_deck(app.DeckDeleteSchema(deck_name="中立單位"), request)
        self.assertEqual(err.exception.status_code, 401)

    def test_legacy_orc_hat_loads_and_saves_twenty_cards_at_fifteen_mana(self):
        ids = ["SR-ORC-0074", "C-ORC-0073", "C-ORC-0071", "ASSR-ORC-0070", "SR-ORC-0069", "SR-ORC-0065", "SSR-ORC-0057", "R-ORC-0015", "R-ORC-0040", "SR-ORC-0043", "R-0RC-0044", "R-ORC-0051", "R-ORC-0056", "SSR-ORC-0064", "R-NMG-0005", "SSSR-NMS-0025", "R-NMG-0031", "SSSR-NMG-0039", "SSR-NMG-0019", "R-ORC-0072"]
        name = "獸人_第七彈"
        decks = {name: ids.copy(), name + "_extra": ["R-ORC-0054"] * 3 + ["SSSR-NMS-0064"] * 3}
        @contextmanager
        def store(owner, *, write=False):
            self.assertEqual(owner, "SF")
            yield decks
        request = Request({"type": "http", "method": "GET", "headers": []})
        with patch.object(deck_accounts, "account", return_value="SF"), patch.object(deck_accounts, "require_account", return_value="SF"), patch.object(deck_accounts, "deck_store", store):
            loaded = app.get_decks(request, personal=True)[name]
            self.assertEqual(len(loaded), 20)
            self.assertIn("R-ORC-0044", loaded)
            self.assertNotIn("R-0RC-0044", loaded)
            app.save_deck(app.DeckSaveSchema(deck_name=name, card_ids=ids, extra_card_ids=decks[name + "_extra"]), request)
            self.assertEqual(decks[name], loaded)
            import json
            cards = {card["id"]: card for card in json.loads((app.BASE / "data/cards.json").read_text(encoding="utf-8"))}
            self.assertEqual(sum(cards[cid].get("mana") or 0 for cid in decks[name]), 15)
