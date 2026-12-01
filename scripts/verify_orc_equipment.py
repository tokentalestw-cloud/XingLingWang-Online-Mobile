import asyncio, base64, json, os, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path
import websockets

root=Path(__file__).resolve().parents[1]
import argparse
parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:19171')
parser.add_argument('--audio',action='store_true')
args=parser.parse_args()
base=args.url.rstrip('/')
room='orc-check-'+str(time.time_ns())
chrome=Path("C:/Program Files/Google/Chrome/Application/chrome.exe")
flag=getattr(subprocess,"CREATE_NO_WINDOW",0)

def read(url):
    with urllib.request.urlopen(url,timeout=2) as response:
        return response.read()

class Tab:
    def __init__(self,ws):self.ws=ws;self.counter=0
    async def call(self,method,**params):
        self.counter+=1;idx=self.counter
        await self.ws.send(json.dumps({'id':idx,'method':method,'params':params}))
        while True:
            response=json.loads(await self.ws.recv())
            if response.get('id')==idx:
                if 'error' in response:raise RuntimeError(response)
                return response['result']
    async def evaluate(self,source):
        result=await self.call('Runtime.evaluate',expression=source,returnByValue=True,awaitPromise=True)
        if 'exceptionDetails' in result:raise RuntimeError(result)
        return result['result'].get('value')
async def wait(tab,source):
    for _ in range(250):
        if await tab.evaluate(source):return
        if source=='__done':await tab.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('不宣告 Call Game'))?.click()")
        await asyncio.sleep(.1)
    print(await tab.evaluate("JSON.stringify({turn,phase,isMyTurn,clock:window.XLW_turnClock?.snapshot(),auto:window.XLW_turnClock?.autoResolving,pending:!!window.XLW_pendingSummonCounterResolve,ending:window.XLW_isPlayerTurnEnding,front:field.player_front.map(u=>u?.card.id),normalSummonUsed,tacticalSummonUsed,buttons:[...document.querySelectorAll(\"button\")].filter(b=>b.offsetParent).map(b=>b.textContent).slice(-10)})"),flush=True)
    print(await tab.evaluate("JSON.stringify({hand,enemy:field.enemy_front,count:XLW_enemySummonCountThisTurn,err:window.__errors,done:window.__done,error:window.__error})"),flush=True)
    raise RuntimeError('Timed out: '+source)
async def run():
    target=json.loads(read('http://127.0.0.1:19172/json/version'))
    async with websockets.connect(target['webSocketDebuggerUrl'],max_size=20_000_000,ping_timeout=None) as connection:
        browser=Tab(connection);ids=[]
        for _ in range(2):
            context=(await browser.call('Target.createBrowserContext'))['browserContextId']
            ids.append((await browser.call('Target.createTarget',url='about:blank',browserContextId=context))['targetId'])
    inventory={t['id']:t for t in json.loads(read('http://127.0.0.1:19172/json/list'))}
    async with websockets.connect(inventory[ids[0]]['webSocketDebuggerUrl'],max_size=20_000_000,ping_timeout=None) as a,websockets.connect(inventory[ids[1]]['webSocketDebuggerUrl'],max_size=20_000_000,ping_timeout=None) as b:
        tabs=[Tab(a),Tab(b)]
        for i,tab in enumerate(tabs):
            await tab.call('Emulation.setDeviceMetricsOverride',width=844 if i==0 else 1536,height=390 if i==0 else 710,deviceScaleFactor=1,mobile=i==0)
            await tab.call('Page.navigate',url=base+'/')
            await wait(tab,"typeof window.xlwStartOnlineHost==='function'&&document.readyState==='complete'")
            await tab.evaluate('localStorage.clear();sessionStorage.clear()')
            await tab.evaluate("window.xlwStartOnline"+('Host' if i==0 else 'Guest')+"('"+room+"','orc-player-"+str(i)+"')")
        for tab in tabs:await wait(tab,'!!window.XLW_sync?.ready')
        if args.audio:
            for tab in tabs:
                await tab.evaluate("(()=>{const b=document.createElement('button');b.id='audioQA';b.style='position:fixed;top:0;left:0;width:50px;height:40px;z-index:2147483647';document.body.append(b)})()")
                for kind in ['mousePressed','mouseReleased']:await tab.call('Input.dispatchMouseEvent',type=kind,button='left',clickCount=1,x=20,y=20)
                assert await tab.evaluate('XLWAudio.prepare()')
                await tab.evaluate("document.getElementById('audioQA').remove();XLWAudio.resetBattle()")
        async def settle():
            for tab in tabs:await wait(tab,'XLW_sync.pending.size===0&&XLW_sync.processing===0')
        async def reset(owner):
            await settle()
            for i,tab in enumerate(tabs):
                await tab.evaluate("""(async()=>{
                  const d=await(await fetch('/api/cards')).json();allCards=Array.isArray(d)?d:d.cards;
                  window.XLW_gameInProgress=true;document.body.classList.add('xlw-game-started');xlwEnterActiveOnlineBoardUI();makeSlots();
                  turn=30;phase='召喚階段';isMyTurn=OWN;isGameOverFlag=false;mulliganActive=false;normalSummonUsed=false;tacticalSummonUsed=false;
                  hand=[];deck=[];graveyard=xlwGravePile([],true);enemyGraveyard=xlwGravePile([],false);playerExtraDeck=[];enemyExtraDeck=[];playerExileZone=[];enemyExileZone=[];
                  window.XLW_ENEMY={hand:[],deck:[],grave:enemyGraveyard};playerBonusScore=enemyBonusScore=0;
                  for(const z of ['player_front','player_back','enemy_front','enemy_back'])field[z]=Array(5).fill(null);
                  window.XLWDuelConsistency.reset();window.XLW_peerCollectionBase=undefined;window.XLWFactionChoices.controller=null;
                  spellChainStack=[];window.XLW_castSpellBusy=false;window.XLW_pendingSpellResolve=null;window.XLW_pendingSummonCounterResolve=null;window.XLW_pendingSummonRequestId=null;
                  window.XLW_battleRuleWindow=null;window.XLWBattleFlow.reset();window.XLWOfficialBattle.controller=null;window.XLW_DEFENSE_RULE.resolving=false;
                  window.XLW_defenseCounterResolve=null;window.XLW_defenseCounterActive=false;window.XLW_playerNeedsToDraw=false;window.XLW_enemyNeedsToDraw=false;
                  window.XLW_equipSpellActive=false;window.XLW_equipSpellCard=null;window.XLW_equipSpellResolve=null;selectedHandForSummon=null;
                  xlwStarLineTrophies=Array(5).fill(null);window.XLW_trophyRewards.clear();window.XLW_turnClock?.reset();
                  $('playerField').dataset.card='';$('enemyField').dataset.card='';
                  window.c=(id,uid)=>{const card=allCards.find(c=>c.id===id);if(!card)throw Error('Unknown '+id);return {...structuredClone(card),_xlwInstanceId:uid};};
                  window.u=(id,uid)=>({card:c(id,uid),equipments:[],summonedTurn:turn-1});
                  window.__errors=[];window.__done=false;render();
                })()""".replace('OWN','true' if i==owner else 'false'))
        async def sync(owner):
            await tabs[owner].evaluate('sendFullGameStateToOpponent(false)');await settle()
        async def start(owner,call):
            await tabs[owner].evaluate("window.__done=false;window.__error=null;Promise.resolve("+call+").then(v=>{window.__value=v;__done=true}).catch(e=>{__error=e.stack;__done=true});void 0")
        async def done(owner):
            await wait(tabs[owner],'__done');assert not await tabs[owner].evaluate('__error'),await tabs[owner].evaluate('__error');await settle()
        async def click(tab,zone,index):
            point=await tab.evaluate("(()=>{const e=document.querySelector('.slot[data-zone=\"ZONE\"][data-index=\"INDEX\"]'),r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()".replace('ZONE',zone).replace('INDEX',str(index)))
            for kind in ['mousePressed','mouseReleased']:await tab.call('Input.dispatchMouseEvent',type=kind,button='left',clickCount=1,**point)
        for owner in [0,1]:
            peer=1-owner
            for spell in ['C-ORC-0063','R-ORC-0044']:
                await reset(owner)
                if spell=='C-ORC-0063':
                    await tabs[owner].evaluate("hand=[c('C-ORC-0063','no-target-mask')];render()")
                    await start(owner,'castSpell(0)');await done(owner)
                    assert await tabs[owner].evaluate("hand.length===1&&!window.XLW_equipSpellActive&&!$('playerField').dataset.card")
                await tabs[owner].evaluate("field.player_front[2]=u('C-ORC-0012','host');hand=[c('SPELL','equip')];render()".replace('SPELL',spell));await sync(owner)
                await start(owner,'castSpell(0)');await wait(tabs[owner],'!!window.XLW_equipSpellActive')
                await click(tabs[owner],'player_front',2);await done(owner);await sync(owner)
                for i,tab in enumerate(tabs):
                    row='player_front' if i==owner else 'enemy_front'
                    assert await tab.evaluate("field.ROW[2].attachedSpells?.length===1&&field.ROW[2].equipments.length===1".replace('ROW',row))
                assert await tabs[owner].evaluate("!$('playerField').dataset.card")
                await tabs[owner].evaluate("ws.send(JSON.stringify({action:'equip_spell_resolved',zone:'player_front',idx:2,spellCard:field.player_front[2].attachedSpells[0]}))");await settle()
                assert await tabs[peer].evaluate('field.enemy_front[2].equipments.length===1')
                await start(owner,"destroyUnit('player_front',2,'player',false,false)");await done(owner);await sync(owner)
                assert await tabs[owner].evaluate("graveyard.filter(c=>c.id==='SPELL').length===1".replace('SPELL',spell))
                assert await tabs[peer].evaluate("enemyGraveyard.filter(c=>c.id==='SPELL').length===1".replace('SPELL',spell))
                print('PASS equipment, duplicate delivery and one physical grave card:',owner+1,spell,flush=True)
            await reset(owner)
            await tabs[owner].evaluate("phase='進攻宣言';field.player_front[2]=u('ASSR-ORC-0070','piercer');Object.assign(field.player_front[2],{attacking:true,atkModifier:-2});playerExtraDeck=[c('SSSR-NMS-0064','thief')];render()");await sync(owner)
            await start(owner,"xlwTryThiefSummon(field.player_front[2],'player_front',2)")
            await wait(tabs[owner],"!!document.querySelector('#xlwConfirmYes')")
            await tabs[owner].evaluate("document.querySelector('#xlwConfirmYes').click()")
            await wait(tabs[owner],"document.querySelectorAll('.xlw-direct-board-target').length===10")
            assert await tabs[owner].evaluate("!document.getElementById('xlwSpellSuccessToast')?.classList.contains('show')&&getComputedStyle(document.getElementById('xlwLeftCardPanel')).display==='none'")
            hit=await tabs[owner].evaluate("[...document.querySelectorAll('.xlw-direct-board-target')].map(e=>{const r=e.getBoundingClientRect();return {zone:e.dataset.zone,index:e.dataset.index,hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.slot')===e}})")
            assert all(x['hit'] for x in hit),hit
            shot=await tabs[owner].call('Page.captureScreenshot',format='png');(root.parent/('orc-thief-picker-'+str(owner)+'.png')).write_bytes(base64.b64decode(shot['data']))
            await click(tabs[owner],'enemy_back',4);await done(owner);await sync(owner)
            assert await tabs[owner].evaluate("field.enemy_back[4]?.card.originalOwner==='player'&&playerExtraDeck.length===0")
            assert await tabs[peer].evaluate("field.player_back[4]?.card.originalOwner==='enemy'")
            for i,tab in enumerate(tabs):await tab.evaluate("phase='防守階段';isMyTurn=OWN;render()".replace('OWN','true' if i==peer else 'false'))
            await tabs[peer].evaluate('sendFullGameStateToOpponent(true)');await settle()
            await start(peer,"destroyUnit('player_back',4,'player',false,true)");await done(peer);await sync(peer)
            print('Holder routing',[await t.evaluate("JSON.stringify({isMyTurn,phase,own:graveyard.map(c=>c.id),enemy:enemyGraveyard.map(c=>c.id),field:field.player_back.map(u=>u?.card.id),other:field.enemy_back.map(u=>u?.card.id)})")for t in tabs],flush=True)
            assert await tabs[owner].evaluate("graveyard.filter(c=>c.id==='SSSR-NMS-0064').length===1&&enemyGraveyard.every(c=>c.id!=='SSSR-NMS-0064')")
            assert await tabs[peer].evaluate("enemyGraveyard.filter(c=>c.id==='SSSR-NMS-0064').length===1&&graveyard.every(c=>c.id!=='SSSR-NMS-0064')")
            print('PASS all ten positions clickable, Big Ear holder grave sync:',owner+1,flush=True)
            await reset(owner)
            await tabs[owner].evaluate("phase='進攻宣言';field.player_front[2]=u('ASSR-ORC-0070','unbeaten');field.player_front[2].attacking=true;field.enemy_front[2]=u('C-ART-0061','tripod');field.enemy_back[2]=u('CND-0001','rear');render()");await sync(owner)
            await start(owner,"resolveUnitCombat('player_front',2,'enemy_front',2,'enemy')")
            for _ in range(350):
                for tab in tabs:await tab.evaluate("window.XLW_battleRuleWindow?.pass();if(window.XLW_defenseCounterResolve)XLW_endDefenseCounter()")
                if await tabs[owner].evaluate('__done'):break
                await asyncio.sleep(.1)
            await done(owner);await sync(owner)
            assert await tabs[owner].evaluate('playerBonusScore===4'),await tabs[owner].evaluate('JSON.stringify({playerBonusScore,enemyBonusScore,logs:battleLog.slice(-8)})')
            assert await tabs[peer].evaluate('enemyBonusScore===4')
            print('PASS Unbeaten Orc +2 per successful front and rear combat, both clients:',owner+1,flush=True)
            # Full real defense: the defender resolves the opponent's success and hands off phases.
            await reset(peer)
            for tab in tabs:await tab.evaluate("phase='防守階段';deck=Array.from({length:20},(_,i)=>c('CND-0001','deck-'+player_role+'-'+i));countdownActive=false;countdownRemaining=0;window.XLW_callGameDeclared=false;window.XLW_callGameTurn=null;render()")
            await tabs[peer].evaluate("field.enemy_front[2]=u('ASSR-ORC-0070','full-unbeaten');Object.assign(field.enemy_front[2],{attacking:true,target:{zone:'player_front',idx:2}});field.player_front[2]=u('C-ART-0061','full-tripod');field.player_back[2]=u('CND-0001','full-rear');render()")
            await sync(peer)
            await start(peer,'xlwResolvePlayerDefensePhase()')
            for _ in range(500):
                for tab in tabs:await tab.evaluate("window.XLW_battleRuleWindow?.pass();if(window.XLW_defenseCounterResolve)XLW_endDefenseCounter();[...document.querySelectorAll('button')].find(b=>b.textContent.includes('不宣告 Call Game'))?.click()")
                if await tabs[peer].evaluate('__done'):break
                await asyncio.sleep(.1)
            await done(peer);await asyncio.sleep(.5);await settle()
            state=[await t.evaluate("JSON.stringify({isMyTurn,phase,playerBonusScore,enemyBonusScore,logs:battleLog.slice(-8)})")for t in tabs]
            assert await tabs[owner].evaluate('playerBonusScore===4'),state
            assert await tabs[peer].evaluate('enemyBonusScore===4'),state
            print('PASS full five-lane defense and turn handoff retain Unbeaten +4:',owner+1,flush=True)
            for tab in tabs:assert not await tab.evaluate('XLW_sync.failed')
        if args.audio:
            for tab in tabs:
                diagnostics=await tab.evaluate('XLWAudio.diagnostics')
                assert diagnostics['spritePlays']>0 and diagnostics['peakVoices']<=24,diagnostics
                assert diagnostics['byType'].get('spell',0)>0 and diagnostics['byType'].get('equip',0)>0,diagnostics
                print('PASS live two-client sound events and bounded mixing',diagnostics,flush=True)
                music=await tab.evaluate('XLWMusic.diagnostics')
                assert music['asset']=='ready' and music['playing'],music
                await tab.evaluate('for(let i=0;i<100;i++)XLWMusic.sync()')
                assert await tab.evaluate('XLWMusic.diagnostics.starts')==music['starts']
                print('PASS background score remains one loop during synchronized battle',music,flush=True)
        for tab in tabs:await tab.evaluate('ws.close()')
with tempfile.TemporaryDirectory() as profile, open(Path(tempfile.gettempdir())/"xlw-observatory-browser.log","wb") as log:
    server=None if args.url!='http://127.0.0.1:19171' else subprocess.Popen([sys.executable,"-m","uvicorn","app:app","--port","19171"],cwd=root,stdout=log,stderr=log,creationflags=flag)
    browser=subprocess.Popen([str(chrome),"--headless","--mute-audio","--disable-gpu","--remote-debugging-port=19172",f"--user-data-dir={profile}","about:blank"],stdout=log,stderr=log,creationflags=flag)
    try:
        for endpoint in (base+"/","http://127.0.0.1:19172/json/list"):
            for _ in range(45):
                try:
                    read(endpoint)
                    break
                except OSError:
                    time.sleep(.25)
            else:
                raise RuntimeError(f"Could not connect to {endpoint}")
        asyncio.run(run())
    finally:
        for process in (p for p in (browser,server) if p):
            process.terminate()
            process.wait(timeout=10)




