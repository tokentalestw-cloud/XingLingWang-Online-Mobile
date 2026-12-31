"""Run from the project root with PYTHONPATH=. and Chromium installed."""
import json, os, sys
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from battle_traces import Batch, encode

root = Path(__file__).resolve().parents[1]
sent = []
def serve(route):
    path=urlparse(route.request.url).path
    if path=='/api/battle-traces':
        batch=route.request.post_data_json
        encode(Batch.model_validate(batch))
        sent.append(batch)
        return route.fulfill(status=204)
    path={'/':'static/index.html','/api/cards':'data/cards.json','/api/decks':'data/decks.json'}.get(path,path.lstrip('/'))
    file=root/path
    if file.resolve().is_relative_to(root) and file.is_file():
        return route.fulfill(path=file)
    route.fulfill(body='{}',content_type='application/json')

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':390,'height':844})
    page.route('**/*',serve)
    page.on('pageerror',lambda e:print(str(e)[:120]))
    page.goto('http://localhost/',wait_until='domcontentloaded')
    page.wait_for_function('allCards.length>1000')
    page.evaluate("""()=>window.testID=crypto.randomUUID()""")
    for mode in ['normal','expert','player1','player2']:
        page.evaluate("""mode=>{
          isMultiplayer=mode.startsWith('player'); player_role=mode;
          window.XLW_ENEMY.expert=mode==='expert'?{id:'expert'}:null;
          window.XLW_ENEMY.hand=[allCards[8]]; window.XLW_ENEMY.deck=[allCards[9]];
          Object.defineProperty(navigator,'onLine',{value:false,configurable:true});
          XLWTrace.context({type:'welcome',match_id:window.testID});
          hand=allCards.slice(0,4); deck=allCards.slice(4,20);
          field.player_front.fill(null);turn=1;phase='起手換牌';
          XLWTrace.begin();XLWTrace.pick(hand.slice(0,1));
          phase='防守階段';turn=2;
          const a={card:hand[0],devourCards:[{card:hand[1]}],kidnappedCards:[hand[2]],fusionType:'mecha'};
          field.player_front[0]=a;
          XLWTrace.combat(a,'player_front',0,{card:hand[3]},'enemy_front',0,true,false);
          for(let i=0;i<510;i++)XLWTrace.log('private-test '+i);
          turn=3;phase='結束階段';hand.push(deck.pop());
          XLWTrace.finish({result:mode==='player2'?'DEFEAT':'VICTORY',playerScore:mode==='player2'?4:7,enemyScore:mode==='player2'?7:4,call:false});
          XLWTrace.finish();
          if(!Object.keys(localStorage).some(k=>k.startsWith('xlw.trace1.')))throw Error('offline loss');
          delete navigator.onLine;dispatchEvent(new Event('online'));
        }""", mode)
        page.wait_for_function("!Object.keys(localStorage).some(k=>k.startsWith('xlw.trace1.'))")
    page.reload(wait_until='domcontentloaded')
    page.wait_for_function('allCards.length>1000')
    page.evaluate('XLWBattleRecord.open()')
    with page.expect_download(timeout=6000) as download:
        page.get_by_text('匯出本機歷局紀錄（JSON）').click()
    games=json.loads(download.value.path().read_text())['games']
    assert len(games)==4 and games[2]['match']==games[3]['match']
    assert [g['mode'] for g in games]==['normal','expert','online','online']
    for game in games:
        events=game['events']
        assert game['complete'] and events[0][4]=='start' and events[-1][4]=='end'
        assert len(game['log'])==510 and events[2][6]['front'][0][7][0] and events[2][6]['front'][0][9][0]
        batches=sorted([b for b in sent if b['stream']==game['stream']],key=lambda b:b['seq'])
        assert [b['seq'] for b in batches]==list(range(len(batches)))
        assert [e for b in batches for e in b['events']]==events
        if game['mode']=='online':
            assert all(not {'opHand','opDeck'}.intersection(e[-1]) for e in events)
    assert 'private-test' not in str(sent)
    print(len(games),'games/views,',len(sent),'valid batches')
    page.reload(wait_until='domcontentloaded')
    page.wait_for_function('allCards.length>1000')
    page.evaluate("""()=>{
      isMultiplayer=false; isGameOverFlag=false; window.XLW_isPuzzleMode=false;
      deck=allCards.slice(4,20);hand=allCards.slice(0,4);startMulliganPhase();
      turn=6;phase='結束階段';executeGameOverCalculations();
    }""")
    with page.expect_download(timeout=6000) as single:
        page.get_by_text('匯出本局紀錄',exact=True).click(timeout=4500)
    game=json.loads(single.value.path().read_text())['games'][0]
    assert game['complete'] and game['result']['turns']==6
    page.wait_for_function("!Object.keys(localStorage).some(k=>k.startsWith('xlw.trace1.'))")
    browser.close()

from scripts.export_completed_battles import matches
from uuid import UUID
def row(b):
    outcome, payload=encode(Batch.model_validate(b))
    return UUID(b['match']).bytes,b['seat'],b['stream'],b['seq'],b['mode'],outcome,payload

rows=sorted(map(row,sent))
assert len(list(matches(rows)))==4
online=[r for r in rows if r[4]=='online']
assert not list(matches(online[1:]))
assert not list(matches(online[:-1]))
assert not list(matches(online[:3]+online[4:]))
