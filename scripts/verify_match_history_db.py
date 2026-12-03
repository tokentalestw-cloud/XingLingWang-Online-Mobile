"""Real Postgres/API/browser test in a disposable schema; never edits existing user rows."""
import argparse,os,sys,json,time,uuid,subprocess
from pathlib import Path
from urllib.parse import urlsplit,urlunsplit,parse_qsl,urlencode
import psycopg
from psycopg import sql
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root))
parser=argparse.ArgumentParser();parser.add_argument('--env-file',required=True);args=parser.parse_args()
for line in Path(args.env_file).read_text(encoding='utf-8-sig').splitlines():
    if '=' in line and not line.startswith('#'):
        key,value=line.split('=',1)
        if key in ('DATABASE_URL','DATABASE_URL_UNPOOLED'):os.environ[key]=value.strip().strip('"').strip("'")
base=os.environ['DATABASE_URL_UNPOOLED'];schema='xlw_history_qa_'+uuid.uuid4().hex[:12]
def scoped(url):
    p=urlsplit(url);q=dict(parse_qsl(p.query));q['options']='-csearch_path='+schema;return urlunsplit((p.scheme,p.netloc,p.path,urlencode(q),p.fragment))
with psycopg.connect(base,connect_timeout=8) as db:db.execute(sql.SQL('CREATE SCHEMA {}').format(sql.Identifier(schema)))
try:
    os.environ['DATABASE_URL']=scoped(base);os.environ['DATABASE_URL_UNPOOLED']=scoped(base)
    os.environ['XLW_DECK_DATABASE_URL']=os.environ['DATABASE_URL'];os.environ['XLW_DECK_DATABASE_URL_UNPOOLED']=os.environ['DATABASE_URL_UNPOOLED']
    os.environ['RENDER']='true'
    import app,deck_accounts,match_history
    from fastapi.testclient import TestClient
    with deck_accounts.connection(direct=True) as db:
        deck_accounts.init(db);match_history.migrate(db);match_history.migrate(db)
        for owner in ('SF','HY','Alex'):
            token='qa-'+uuid.uuid4().hex;os.environ['XLW_QA_SESSION_'+owner]=token
            db.execute('INSERT INTO xlw_deck_users(name) VALUES (%s)',(owner,))
            db.execute('INSERT INTO xlw_deck_sessions VALUES (%s,%s,%s)',(deck_accounts.digest(token),owner,int(time.time())+3600))
    def client(owner):
        c=TestClient(app.app,base_url='https://testserver');c.cookies.set(deck_accounts.COOKIE,os.environ['XLW_QA_SESSION_'+owner]);return c
    sf,hy,alex=client('SF'),client('HY'),client('Alex')
    def context():
        return match_history.issue_context({'history_match_id':str(uuid.uuid4()),'history_room':'qa','history_started':time.time(),
            'history_owners':{'player1':'SF','player2':'HY'},'sync_decks':{'player1':{'deck_name':'妖怪村莊'},'player2':{'deck_name':'藝術品'}}})
    def post(c,owner,role,token,winner='player1',score=15):
        return c.post('/api/match-history/result',headers={'X-Deck-Account':owner},json={'context':token,'role':role,'winner':winner,'player1_score':score,'player2_score':8,'turns':12,'reason':'比分結算'})
    assert TestClient(app.app).get('/api/match-history').status_code==401
    token=context();r=post(alex,'Alex','player1',token);assert r.status_code==403,(r.status_code,r.text)
    assert post(sf,'SF','player1',token[:-1]+'x').status_code==400
    assert post(sf,'SF','player1',token).json()['status']=='pending'
    assert post(hy,'HY','player2',token).json()['status']=='confirmed'
    assert post(sf,'SF','player1',token,winner='player2').json()['status']=='confirmed'
    a=sf.get('/api/match-history').json();b=hy.get('/api/match-history').json()
    assert a['summary']['wins']==1 and b['summary']['losses']==1 and a['summary']['total']==1
    assert a['items'][0]['deck']=='妖怪村莊' and b['items'][0]['deck']=='藝術品'
    assert alex.get('/api/match-history').json()['items']==[]
    print('PASS actual Postgres/API: authenticated ownership, tamper rejection, reciprocal results, idempotence, account isolation and decks',flush=True)
    bad=context();assert post(sf,'SF','player1',bad).status_code==200;assert post(hy,'HY','player2',bad,winner='player2').json()['status']=='disputed'
    assert sf.get('/api/match-history').json()['summary']['wins']==1
    for _ in range(31):assert post(sf,'SF','player1',context()).status_code==200
    first=sf.get('/api/match-history').json();assert len(first['items'])==30 and first['next'];second=sf.get('/api/match-history',params={'before':first['next']}).json();assert len(second['items'])==3
    assert not set(m['id'] for m in first['items'])&set(m['id'] for m in second['items'])
    # A fresh client and connection sees persisted rows; no in-memory game room is needed.
    assert client('SF').get('/api/match-history').json()['summary']['total']==33
    print('PASS actual Postgres/API: disputed outcomes excluded from wins, stable pagination and persistent cross-client reads',flush=True)
    subprocess.run([sys.executable,'-X','utf8','scripts/verify_match_history_browser.py'],cwd=root,check=True)
finally:
    with psycopg.connect(base,connect_timeout=8) as db:db.execute(sql.SQL('DROP SCHEMA {} CASCADE').format(sql.Identifier(schema)))
    print('Disposable QA schema removed; existing cloud users and decks untouched.',flush=True)
