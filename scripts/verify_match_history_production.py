"""Verify deployed cloud results using two disposable QA accounts, then remove only their test rows."""
import os,sys,argparse,uuid,time,subprocess
from pathlib import Path
import psycopg
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root))
p=argparse.ArgumentParser();p.add_argument('--env-file',required=True);p.add_argument('--url',required=True);args=p.parse_args()
values={}
for line in Path(args.env_file).read_text(encoding='utf-8-sig').splitlines():
    if '=' in line and not line.startswith('#'):
        k,v=line.split('=',1);values[k]=v.strip().strip('"').strip("'")
import deck_accounts
suffix=uuid.uuid4().hex[:10];owners=['QA_'+suffix+'_A','QA_'+suffix+'_B'];tokens=[uuid.uuid4().hex+uuid.uuid4().hex for _ in owners]
url=values['DATABASE_URL_UNPOOLED']
try:
    with psycopg.connect(url,connect_timeout=8) as db:
        for owner,token in zip(owners,tokens):
            db.execute('INSERT INTO xlw_deck_users(name) VALUES (%s)',(owner,))
            db.execute('INSERT INTO xlw_deck_sessions VALUES (%s,%s,%s)',(deck_accounts.digest(token),owner,int(time.time())+3600))
    env=os.environ.copy()
    for i,(owner,token)in enumerate(zip(owners,tokens)):env['XLW_QA_OWNER_'+str(i)]=owner;env['XLW_QA_SESSION_'+owner]=token
    subprocess.run([sys.executable,'-X','utf8','scripts/verify_match_history_browser.py','--url',args.url],cwd=root,env=env,check=True)
finally:
    assert all(name.startswith('QA_'+suffix)for name in owners)
    with psycopg.connect(url,connect_timeout=8) as db:
        db.execute('DELETE FROM xlw_match_history WHERE player1_owner=%s AND player2_owner=%s',tuple(owners))
        for owner in owners:
            db.execute('DELETE FROM xlw_deck_sessions WHERE owner=%s',(owner,))
            db.execute('DELETE FROM xlw_deck_users WHERE name=%s',(owner,))
    print('Production QA accounts and their results removed; real player records untouched.',flush=True)
