import time,unittest
from unittest.mock import patch
from fastapi import HTTPException
from starlette.requests import Request
import match_history as h

class MatchHistoryTests(unittest.TestCase):
    def room(self):
        return dict(history_match_id='bb62b87f-0497-421a-b99a-9e45a28f7172',history_started=time.time(),history_room='room',history_owners={'player1':'SF','player2':'HY'},sync_decks={'player1':{'deck_name':'妖怪村莊','hand':['private']},'player2':{'deck_name':'藝術品'}})
    def test_signed_context_has_server_owners_and_deck_names_but_no_cards(self):
        with patch('deck_accounts.database_url',return_value='test-secret'):
            token=h.issue_context(self.room());data=h.read_context(token)
            self.assertEqual(data['owners']['player1'],'SF');self.assertEqual(data['decks']['player1'],'妖怪村莊');self.assertNotIn('hand',data['decks'])
    def test_tampered_or_expired_context_rejected(self):
        with patch('deck_accounts.database_url',return_value='test-secret'):
            room=self.room();token=h.issue_context(room)
            for bad in ('broken',token+'x'):
                with self.assertRaises(HTTPException):h.read_context(bad)
            room['history_started']=time.time()-31*86400
            with self.assertRaises(HTTPException):h.read_context(h.issue_context(room))
    def test_one_report_waits_for_other_account(self):
        self.assertEqual(h.result_status({'player1':{'winner':'player1','player1_score':20,'player2_score':5}},self.room()['history_owners']),'pending')
    def test_anonymous_opponent_is_recorded_without_blocking_on_a_nonexistent_account(self):
        self.assertEqual(h.result_status({'player1':{}},{'player1':'SF','player2':None}),'confirmed')
    def test_matching_winner_and_scores_confirmed(self):
        r={'winner':'player1','player1_score':20,'player2_score':5};self.assertEqual(h.result_status({'player1':r,'player2':dict(r)},self.room()['history_owners']),'confirmed')
    def test_different_winner_or_scores_are_disputed(self):
        r={'winner':'player1','player1_score':20,'player2_score':5}
        for other in (dict(r,winner='player2'),dict(r,player2_score=6)):
            self.assertEqual(h.result_status({'player1':r,'player2':other},self.room()['history_owners']),'disputed')
    def test_foreign_account_cannot_submit_result(self):
        with patch('deck_accounts.database_url',return_value='test-secret'):
            data=h.Result(context=h.issue_context(self.room()),role='player1',winner='player1',player1_score=5,player2_score=1,turns=5,reason='end')
            with self.assertRaises(HTTPException) as error:h.save_result(data,'Alex')
            self.assertEqual(error.exception.status_code,403)
    def test_same_account_matches_excluded(self):
        room=self.room();room['history_owners']['player2']='SF'
        with patch('deck_accounts.database_url',return_value='test-secret'):
            data=h.Result(context=h.issue_context(room),role='player1',winner='player1',player1_score=5,player2_score=1,turns=5,reason='end')
            with self.assertRaises(HTTPException) as error:h.save_result(data,'SF')
            self.assertEqual(error.exception.status_code,409)
    def test_anonymous_history_read_is_rejected(self):
        with patch('deck_accounts.require_account',side_effect=HTTPException(401)):
            with self.assertRaises(HTTPException):h.history(Request({'type':'http','headers':[]}))

    def test_context_not_issued_before_both_decks_arrive(self):
        room=self.room();room['sync_decks'].pop('player2')
        with patch('deck_accounts.database_url',return_value='test-secret'):self.assertIsNone(h.issue_context(room))
    def test_bad_pagination_is_rejected_before_querying_cloud(self):
        with patch('deck_accounts.require_account',return_value='SF'):
            with self.assertRaises(HTTPException) as error:h.history(Request({'type':'http','headers':[]}),'broken')
            self.assertEqual(error.exception.status_code,400)

    def test_half_star_scores_keep_decimal_precision(self):
        r=h.Result(context='test',role='player2',winner='player2',player1_score=20,player2_score=20.5,turns=8,reason='Call Game')
        self.assertEqual(r.player1_score,20)
        self.assertEqual(r.player2_score,20.5)
        self.assertEqual(h.result_status({'player1':r.model_dump(),'player2':r.model_dump()},self.room()['history_owners']),'confirmed')
