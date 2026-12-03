from contextlib import contextmanager
from unittest import TestCase
from unittest.mock import patch
from fastapi import HTTPException
from starlette.requests import Request
import app,deck_accounts,json

class GodDeckTests(TestCase):
 def test_all_printed_gods_are_recognized(self):
  cards=json.loads((app.BASE/'data/cards.json').read_text(encoding='utf8'))
  for c in cards:
   if '神族' in str(c.get('art_subtype','')):self.assertTrue(app.is_god_card(c),c['id'])
 def test_server_rejects_multiple_gods_including_neutrals_and_rarity_variants(self):
  cards=json.loads((app.BASE/'data/cards.json').read_text(encoding='utf8'));m={c['id']:c for c in cards}
  ordinary=[c['id'] for c in cards if c.get('faction')=='獸人' and c.get('deck_eligible') is not False and c.get('type')=='unit' and not app.is_god_card(c)][:18]
  for gods in [['SSR-ORC-0064','SSSR-NMS-0041'],['SSSR-NMS-0030','SSSR-NMS-0041'],['SR-ORC-0026','SSR-ORC-0026']]:
   @contextmanager
   def store(*args,**kwargs):yield {}
   with patch.object(deck_accounts,'require_account',return_value='SF'),patch.object(deck_accounts,'deck_store',store):
    with self.assertRaises(HTTPException) as e:app.save_deck(app.DeckSaveSchema(deck_name='獸人_測試',card_ids=ordinary+gods,extra_card_ids=[]),Request({'type':'http','method':'POST','headers':[]}))
    self.assertIn('神族',str(e.exception.detail))
