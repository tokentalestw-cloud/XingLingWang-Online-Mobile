"""Run from repo root with Playwright, pgserver, httpx and Chromium."""
import os,json,sys,zlib,tempfile
from pathlib import Path
from urllib.parse import urlparse
import pgserver,psycopg
from fastapi.testclient import TestClient
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
import app,battle_traces
# offline
import subprocess,contextlib,re
bin=Path(pgserver.__file__).parent/'pginstall/bin'
def init(path):
    subprocess.run([bin/'initdb','-D',path,'-A','trust','--no-sync'],check=True,stdout=subprocess.DEVNULL)
class Single:
    def __init__(self,path): self.path=path
    def execute(self,sql,args=()):
        def literal(a):
            if isinstance(a,bytes):return "decode('"+a.hex()+"','hex')"
            return repr(a)
        sql=' '.join(sql.split())%tuple(literal(a) for a in args)
        if sql.startswith('select events'):
            sql="COPY ("+sql+") TO '"+self.path+"/result'"
        r=subprocess.run([bin/'postgres','--single','-D',self.path,'postgres'],input=sql+';\n',text=True,capture_output=True)
        assert not r.returncode and 'ERROR:' not in r.stderr,r.stderr
        return self
    def fetchall(self):
        return [(bytes.fromhex(l.split()[0][3:]),int(l.split()[1])) for l in open(self.path+'/result')]
with tempfile.TemporaryDirectory() as tmp:
    url=tmp+'/db'
    init(url)
    psycopg.connect=lambda path,**kw:contextlib.nullcontext(Single(path))
    battle_traces.deck_accounts.database_url=lambda:url
    client=TestClient(app.app)
    api='/api/battle-traces'
    sent=[]
    def intercept(route):
        path=urlparse(route.request.url).path
        if path==api:
            sent.append(route.request.post_data_json)
            return route.fulfill(status=204)
        file=root / {'/':'static/index.html','/api/cards':'data/cards.json','/api/decks':'data/decks.json'}.get(path,path.lstrip('/'))
        if file.resolve().is_relative_to(root) and file.is_file():return route.fulfill(path=file)
        route.fulfill(body='{}',content_type='application/json')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        page=browser.new_page()
        page.route('**/*',intercept)
        page.goto('http://localhost/',wait_until='domcontentloaded')
        page.wait_for_function('allCards.length>1000')
        page.evaluate("""()=>{
          window.XLW_ACTIVE_MODE='single';
          const plan=XLWExpert.build(allCards,'喵喵賊','獸人');
          xlwInitEnemyDeck(plan.race,plan);
          deck=allCards.slice(0,16);hand=allCards.slice(16,20);
          startMulliganPhase();
        }""")
        page.wait_for_timeout(250)
        page.evaluate("""()=>{
          XLWTrace.pick(hand.slice(0,1));
          phase='召喚階段';turn=1;
          logBattle('private-user-987【魔法炸彈客】反制');
          field.player_front[0]={card:hand.pop(),tapped:true};
          XLWTrace.state();
          XLWTrace.finish({result:'VICTORY',playerScore:10,enemyScore:5});
          XLWTrace.finish();
        }""")
        page.wait_for_timeout(250)
        page.evaluate("""()=>{
          isMultiplayer=true; player_role='player2';
          XLWTrace.context({type:'welcome',match_id:crypto.randomUUID()});
          XLWTrace.begin();
        }""")
        page.wait_for_timeout(250)
        page.evaluate("""()=>{
          Object.defineProperty(navigator,'onLine',{value:false,configurable:true});
          XLWTrace.finish();
          if(!Object.keys(localStorage).some(k=>k.startsWith('xlw.trace1')))throw Error('offline loss');
          delete navigator.onLine;
          dispatchEvent(new Event('online'));
        }""")
        page.wait_for_timeout(300)
        browser.close()
    print([(s['mode'],s['seq'],len(s['events'])) for s in sent])
    assert len(sent)==4 and sent[0]['mode']=='expert'
    assert 'private-user' not in str(sent)
    start=sent[0]['events'][0][-1]
    assert len(start['deck'])==16 and len(start['hand'])==4 and 'opHand' in start
    assert sent[1]['events'][-1][4]=='end'
    assert any(e[-1].get('front',[[]])[0] for e in sent[1]['events'])
    assert sent[2]['seat']==2 and 'opHand' not in sent[2]['events'][0][-1]
    assert sent[2]['match']==sent[3]['match']
    for b in reversed(sent*2):
        resp=client.post(api,json=b)
        assert resp.status_code==204,resp.text
    assert client.post(api,json={**sent[0],'events':[[1,1,1,1,'state',[],{'hand':['personal-name']}]]}).status_code==400
    assert client.get(api).status_code==405
    assert client.post(api,json=sent[0],headers={'origin':'https://other.invalid'}).status_code==403
    with psycopg.connect(url) as db:
        saved=db.execute('select events,outcome from xlw_battle_traces order by mode,seq').fetchall()
        assert [x[1] for x in saved]==[0,1,0,-1]
        assert [json.loads(zlib.decompress(x[0])) for x in saved]==[b['events'] for b in sent]
    from training.trace_export import sample
    rows=[(b'm',1,b's','expert',i,o,p) for i,(p,o) in enumerate(saved[:2])]
    view=sample(rows)
    assert view['outcome']==1 and view['frames'][-1][-1]['front'][0][0]==start['hand'][-1]
    assert not sample(rows[:1]) and not sample(rows[1:])
    print('Browser, offline retry, PostgreSQL, privacy and idempotence passed')
