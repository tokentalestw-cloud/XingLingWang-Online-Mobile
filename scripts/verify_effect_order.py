import asyncio, base64, json, os, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path
import websockets

root=Path(__file__).resolve().parents[1]
import argparse
parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:19171')
parser.add_argument('--audio',action='store_true')
parser.add_argument('--fields-only',action='store_true')
parser.add_argument('--flow-only',action='store_true')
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
            # A real room exchanges both owners' collection baselines before effects.
            await tabs[1-owner].evaluate('sendFullGameStateToOpponent(false)');await settle()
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
            await reset(owner)
            await tabs[owner].evaluate("field.player_front[0]=u('RBT-0065','coin');field.player_front[1]=u('RBT-0008','worm');XLW_ENEMY.deck=[c('RBT-0013','mill-top')];window.XLW_mechanicalManualTurn=null;window.__actualOrder=[];window.__realEffects=xlwResolveMechanicalEffects;window.xlwResolveMechanicalEffects=async(ctx,own,cards,react)=>{if(!react&&!ctx.effectStage)__actualOrder.push(cards[0].id);return __realEffects(ctx,own,cards,react);};render()")
            await sync(owner);await start(owner,'xlwBeginMechanicalPhase()')
            await wait(tabs[owner],"!!document.querySelector('#xlwMechanicalFlow button[data-value=combine]')")
            await tabs[owner].evaluate("document.querySelector('#xlwMechanicalFlow button[data-value=combine]').click()")
            await wait(tabs[owner],"!!document.querySelector('.xlw-direct-board-target')");await click(tabs[owner],'player_front',0)
            await wait(tabs[owner],"!!document.querySelector('.xlw-direct-board-target')");await click(tabs[owner],'player_front',1)
            for value in ['target','atk']:
                await wait(tabs[owner],"!!document.querySelector('#xlwMechanicalFlow button[data-value=VALUE]')".replace('VALUE',value))
                await tabs[owner].evaluate("document.querySelector('#xlwMechanicalFlow button[data-value=VALUE]').click()".replace('VALUE',value))
            await wait(tabs[owner],"document.querySelectorAll('#xlwMechanicalFlow [data-effect-order-index]').length===2")
            assert await tabs[owner].evaluate("document.querySelector('#xlwMechanicalFlow [data-confirm]').disabled&&playerBonusScore===0&&XLW_ENEMY.deck.length===1")
            for index in [1-owner,owner]:
                await tabs[owner].evaluate("document.querySelector('#xlwMechanicalFlow [data-effect-order-index=\"INDEX\"]').click()".replace('INDEX',str(index)))
                assert await tabs[owner].evaluate("(()=>{const buttons=[...document.querySelectorAll('#xlwMechanicalFlow [data-effect-order-index]')];return buttons.every((b,i)=>b.querySelector('.xlw-effect-order-badge').textContent===(i===INDEX?'1':'2'))&&!__done&&playerBonusScore===0&&XLW_ENEMY.deck.length===1})()".replace('INDEX',str(index)))
            assert await tabs[owner].evaluate("(()=>{const p=$('xlwMechanicalFlow').getBoundingClientRect();return [...document.querySelectorAll('#xlwMechanicalFlow button')].every(b=>{const r=b.getBoundingClientRect();return r.top>=p.top&&r.bottom<=p.bottom&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})})()"),'Order controls clipped or blocked'
            shot=await tabs[owner].call('Page.captureScreenshot',format='png');(root.parent/('effect-order-'+str(owner)+'.png')).write_bytes(base64.b64decode(shot['data']))
            await tabs[owner].evaluate("document.querySelector('#xlwMechanicalFlow [data-confirm]').click()")
            await done(owner);await sync(owner)
            expected=['RBT-0065','RBT-0008'] if owner==0 else ['RBT-0008','RBT-0065']
            assert await tabs[owner].evaluate('__actualOrder')==expected
            assert await tabs[owner].evaluate("playerBonusScore===1&&enemyGraveyard.some(c=>c._xlwInstanceId==='mill-top')")
            await wait(tabs[peer],"enemyBonusScore===1&&graveyard.some(c=>c._xlwInstanceId==='mill-top')")
            await tabs[owner].evaluate('window.xlwResolveMechanicalEffects=__realEffects')
            print('PASS dock 1/2 ranks swap, confirmation gates effects, controls remain clickable and actual order synchronizes:',owner+1,flush=True)
            # The normal large-card order picker uses the same ranks and its existing confirmation.
            await start(owner,"showXLWChoiceModal('效果順序','選擇先發動卡牌',[{text:'推幣機',card:c('RBT-0065','x'),value:0},{text:'機械蟲',card:c('RBT-0008','y'),value:1}],{confirmCard:true})")
            await wait(tabs[owner],"document.querySelectorAll('.xlw-effect-order-picker [data-effect-order-index]').length===2")
            await tabs[owner].evaluate("document.querySelector('.xlw-effect-order-picker [data-effect-order-index=\"1\"]').click()")
            assert await tabs[owner].evaluate("!__done&&document.querySelector('.xlw-effect-order-picker [data-effect-order-index=\"1\"]').dataset.effectOrder==='1'&&document.querySelector('.xlw-effect-order-picker [data-effect-order-index=\"0\"]').dataset.effectOrder==='2'")
            await tabs[owner].evaluate("document.querySelector('.xlw-effect-order-picker [data-confirm]').click()")
            await done(owner);assert await tabs[owner].evaluate('__value')==1
            print('PASS normal card picker displays both ranks and confirms the selected first effect:',owner+1,flush=True)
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




