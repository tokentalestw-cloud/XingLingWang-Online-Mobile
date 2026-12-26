"""Run privately on the server: python scripts/export_completed_battles.py > games.jsonl

One line per completed match. Events are deltas from each seat's perspective.
Apply delta keys by replacement, in stream order. Never concatenate two seats
as successive turns. Online matches require both complete, consistent views.
No public read API. Treat all samples as untrusted client observations.
"""
import json
import sys
import zlib
from itertools import groupby
from pathlib import Path

def complete_views(rows):
    for (seat,stream), parts in groupby(rows, key=lambda r:(r[1],r[2])):
        events=[]
        for expected, (_,_,_,seq,mode,outcome,payload) in enumerate(parts):
            if seq!=expected or (events and events[-1][4] in ('end','leave')):
                break
            events.extend(json.loads(zlib.decompress(payload)))
        else:
            if not events or events[0][4]!='start' or events[-1][4]!='end' or outcome<1:
                continue
            if not {'front','back','opFront','opBack','hand','deck','scores'} <= events[0][6].keys():
                continue
            yield {'seat':seat,'mode':mode,'events':events}

def matches(rows):
    for key,parts in groupby(rows,key=lambda r:r[0]):
        views=list(complete_views(parts))
        if not views:
            continue
        mode=views[0]['mode']
        if any(v['mode']!=mode for v in views):
            continue
        if mode=='online':
            if [v['seat'] for v in views]!=[1,2]:
                continue
            a,b=[v['events'][-1][5] for v in views]
            if a[1:]!=[b[2],b[1],b[3]] or (a[0],b[0]) not in [(1,2),(2,1),(3,3)]:
                continue
        elif len(views)!=1 or views[0]['seat']!=1:
            continue
        yield {'match':bytes(key).hex(),'mode':mode,'views':views}

if __name__=='__main__':
    import psycopg
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
    import deck_accounts
    with psycopg.connect(deck_accounts.database_url()) as db:
        with db.cursor(name='completed_battles') as rows:
            rows.execute('''SELECT match_key,seat,stream_key,seq,mode,outcome,events
                            FROM xlw_battle_traces WHERE version=1
                            ORDER BY match_key,seat,stream_key,seq''')
            for game in matches(rows):
                print(json.dumps(game,separators=(',',':')))
