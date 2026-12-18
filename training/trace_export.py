"""Private offline export. Run python training/trace_export.py > samples.jsonl with a read-only DB connection.
One line per uninterrupted, settled perspective. Never automatically include these untrusted samples
in the live model. Keep all views of a match in the same train/validation split.
"""
import json
import sys
import zlib
from itertools import groupby
from pathlib import Path

def sample(rows):
    state={}
    frames=[]
    for index,(key,seat,stream,mode,seq,outcome,payload) in enumerate(rows):
        if seq!=index or (frames and frames[-1][4] in ('end','leave')):
            return
        for ms,turn,phase,active,kind,refs,changes in json.loads(zlib.decompress(payload)):
            if not frames and (kind!='start' or not {'deck','hand','front','opFront','scores'}<=changes.keys()):
                return
            if kind in ('resume','leave'):return
            state.update(changes)
            frames.append([ms,turn,phase,active,kind,refs,state.copy()])
    if frames and outcome in (1,2,3) and frames[-1][4]=='end' and frames[-1][5][0]==outcome:
        return dict(match=bytes(key).hex(),seat=seat,mode=mode,outcome=outcome,frames=frames)

def export(db):
    with db.cursor(name='trace_export') as cur:
        cur.execute("""SELECT match_key,seat,stream_key,mode,seq,outcome,events
                       FROM xlw_battle_traces WHERE version=1
                       ORDER BY match_key,seat,stream_key,seq""")
        for _,rows in groupby(cur,key=lambda row:row[0]):
            # Filter incomplete, conflicting or ambiguous views before training.
            views=[sample(parts) for _,parts in groupby(rows,key=lambda r:r[1:4])]
            if any(v is None for v in views):continue
            if views[0]['mode']=='online':
                if (len(views)!=2 or {v['seat'] for v in views}!={1,2}
                    or views[1]['mode']!='online' or (views[0]['outcome'],views[1]['outcome']) not in ((1,2),(2,1),(3,3))
                    or views[0]['frames'][-1][5][1:3]!=views[1]['frames'][-1][5][1:3][::-1]):continue
            elif len(views)!=1:continue
            for view in views:yield view

if __name__=='__main__':
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
    import psycopg,deck_accounts
    with psycopg.connect(deck_accounts.database_url(direct=True)) as db:
        db.execute('SET TRANSACTION READ ONLY')
        for view in export(db):
            print(json.dumps(view,separators=(',',':')))
