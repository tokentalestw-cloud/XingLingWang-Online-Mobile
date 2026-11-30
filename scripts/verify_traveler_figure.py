import asyncio, base64, json, os, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path
import websockets

root=Path(__file__).resolve().parents[1]
import argparse
parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:19171')
args=parser.parse_args()
base=args.url.rstrip('/')
room='traveler-'+str(time.time_ns())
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
        browser=Tab(connection);target_ids=[]
        for _ in range(2):
            context=(await browser.call('Target.createBrowserContext'))['browserContextId']
            target_ids.append((await browser.call('Target.createTarget',url='about:blank',browserContextId=context))['targetId'])
    inventory={t['id']:t for t in json.loads(read('http://127.0.0.1:19172/json/list'))}
    async with websockets.connect(inventory[target_ids[0]]['webSocketDebuggerUrl'],max_size=20_000_000,ping_timeout=None) as a,websockets.connect(inventory[target_ids[1]]['webSocketDebuggerUrl'],max_size=20_000_000,ping_timeout=None) as b:
        tabs=[Tab(a),Tab(b)]
        for tab in tabs:
            await tab.call('Emulation.setDeviceMetricsOverride',width=1536,height=710,deviceScaleFactor=1,mobile=False)
            await tab.call('Page.navigate',url=base+'/')
            await wait(tab,"typeof window.xlwStartOnlineHost==='function' && document.readyState==='complete'")
            await tab.evaluate('localStorage.clear();sessionStorage.clear()')
        for i,tab in enumerate(tabs):await tab.evaluate("window.xlwStartOnline"+('Host' if i==0 else 'Guest')+"('"+room+"','traveler-player-"+str(i)+"')")
        for tab in tabs:await wait(tab,'!!window.XLW_sync?.ready')
        for tab in tabs:await wait(tab,'!!window.XLWTravelerFigure?.ready')
        for tab in tabs:await wait(tab,"[...document.images].every(i=>i.complete)")
        for i,tab in enumerate(tabs):
            await tab.evaluate("""window.XLW_gameInProgress=true;document.body.classList.add('xlw-game-started');window.xlwEnterActiveOnlineBoardUI();makeSlots();turn=94;phase='召喚階段';mulliganActive=false;isMyTurn=OWN;isGameOverFlag=false;window.XLW_playerNeedsToDraw=false;normalSummonUsed=false;tacticalSummonUsed=false;hand=[];deck=[];graveyard=[];enemyGraveyard=[];playerExtraDeck=[];enemyExtraDeck=[];for(const row of ['player_front','player_back','enemy_front','enemy_back'])field[row]=Array(5).fill(null);window.XLW_turnClock?.reset();window.__errors=[];window.addEventListener('unhandledrejection',e=>__errors.push(String(e.reason?.stack||e.reason)));render();""".replace('OWN','true' if i==0 else 'false'))
        for tab in tabs:await tab.evaluate("window.__walks=0;const oldWalk=XLWTravelerFigure.walk;XLWTravelerFigure.walk=(...a)=>{__walks++;return oldWalk(...a)}")
        await tabs[0].evaluate('sendFullGameStateToOpponent(false)')
        for tab in tabs:await wait(tab,'XLW_sync.pending.size===0&&XLW_sync.processing===0')
        for i,tab in enumerate(tabs):
            print('INITIAL',i,await tab.evaluate("JSON.stringify({phase,isMyTurn,normalSummonUsed,player:document.querySelector('#playerForest .traveler-3d-standee').hidden,enemy:document.querySelector('#enemyForest .traveler-3d-standee').hidden})"),flush=True)
        shot=await tabs[0].call('Page.captureScreenshot',format='png');Path(root.parent/'traveler-standing-desktop.png').write_bytes(base64.b64decode(shot['data']))
        await tabs[1].evaluate('window.XLW_enemyNeedsToDraw=true;render()')
        assert await tabs[1].evaluate("document.querySelector('#enemyForest .traveler-3d-standee').hidden")
        await tabs[1].evaluate('window.XLW_enemyNeedsToDraw=false;render()')
        assert await tabs[1].evaluate("!document.querySelector('#enemyForest .traveler-3d-standee').hidden")
        print('PASS peer draw requirement hides unavailable forest figure',flush=True)
        # Big model detail, rendered with the same mesh used in the game.
        await tabs[0].evaluate("window.detail=document.createElement('canvas');detail.width=600;detail.height=900;detail.style.cssText='position:fixed;left:0;top:0;width:300px;height:450px;z-index:999999;background:#18232c';document.body.append(detail);XLWTravelerFigure.paint(detail)")
        shot=await tabs[0].call('Page.captureScreenshot',format='png');Path(root.parent/'traveler-model-detail.png').write_bytes(base64.b64decode(shot['data']));await tabs[0].evaluate('detail.remove()')
        # Actual forest selection + ordinary placement enters the existing two-client summon protocol.
        await tabs[0].evaluate("triggerLittleTraveler();window.__done=false;performSummonToSlot('player_front',2).then(()=>window.__done=true).catch(e=>{__errors.push(String(e.stack));__done=true})")
        await asyncio.sleep(.35)
        shot=await tabs[0].call('Page.captureScreenshot',format='png');Path(root.parent/'traveler-walking-desktop.png').write_bytes(base64.b64decode(shot['data']))
        await wait(tabs[0],'__done');await asyncio.sleep(2)
        for i,tab in enumerate(tabs):
            await wait(tab,'XLW_sync.pending.size===0&&XLW_sync.processing===0')
            print('SUMMONED',i,await tab.evaluate("JSON.stringify({phase,isMyTurn,normalSummonUsed,front:field.player_front.map(u=>u?.card.id),enemy:field.enemy_front.map(u=>u?.card.id),locks:XLW_animatingSlots.size,walkers:document.querySelectorAll('.xlw-traveler-walking').length,errors:__errors})"),flush=True)
            assert await tab.evaluate("!document.querySelector('.xlw-traveler-walking')&&XLW_animatingSlots.size===0&&__errors.length===0")
        assert await tabs[0].evaluate("field.player_front[2]?.card.id==='TOKEN_TRAVELER'")
        assert await tabs[1].evaluate("field.enemy_front[2]?.card.id==='TOKEN_TRAVELER'")
        for tab in tabs:assert await tab.evaluate("document.querySelector('#playerForest .traveler-3d-standee').hidden&&document.querySelector('#enemyForest .traveler-3d-standee').hidden")
        for tab in tabs:assert await tab.evaluate('__walks===1')
        print('PASS real multiplayer summon, availability and cleanup',flush=True)
        for tab in tabs:await tab.evaluate("phase='戰術佈陣';tacticalSummonUsed=false;render()")
        assert await tabs[0].evaluate("!document.querySelector('#playerForest .traveler-3d-standee').hidden")
        assert await tabs[1].evaluate("!document.querySelector('#enemyForest .traveler-3d-standee').hidden")
        await tabs[0].call('Emulation.setDeviceMetricsOverride',width=844,height=390,deviceScaleFactor=2,mobile=True)
        await asyncio.sleep(.3);await tabs[0].evaluate('render()')
        shot=await tabs[0].call('Page.captureScreenshot',format='png');Path(root.parent/'traveler-standing-iphone.png').write_bytes(base64.b64decode(shot['data']))
        await tabs[0].evaluate("playTravelerSummonAnimation('#playerForest','player_front',4)")
        await asyncio.sleep(.3)
        shot=await tabs[0].call('Page.captureScreenshot',format='png');Path(root.parent/'traveler-walking-iphone.png').write_bytes(base64.b64decode(shot['data']))
        await asyncio.sleep(2)
        assert await tabs[0].evaluate("XLW_animatingSlots.size===0&&!document.querySelector('.xlw-traveler-walking')")
        print('PASS tactical availability and iPhone landscape presentation',flush=True)
        # Filled field, stage quota, reduced motion and interrupted animations.
        await tabs[0].evaluate("for(const z of ['player_front','player_back'])field[z]=Array.from({length:5},()=>({card:structuredClone(LITTLE_TRAVELER)}));render()")
        assert await tabs[0].evaluate("document.querySelector('#playerForest .traveler-3d-standee').hidden")
        await tabs[0].evaluate("field.player_front[4]=null;render();playTravelerSummonAnimation('#playerForest','player_front',4);playTravelerSummonAnimation('#playerForest','player_front',4)")
        assert await tabs[0].evaluate("document.querySelectorAll('.xlw-traveler-walking').length===1")
        await tabs[0].evaluate("window.dispatchEvent(new Event('resize'))")
        assert await tabs[0].evaluate("XLW_animatingSlots.size===0&&!document.querySelector('.xlw-traveler-walking')")
        await tabs[0].call('Emulation.setEmulatedMedia',features=[{'name':'prefers-reduced-motion','value':'reduce'}])
        await tabs[0].evaluate("playTravelerSummonAnimation('#playerForest','player_front',4)")
        await asyncio.sleep(.6)
        assert await tabs[0].evaluate("XLW_animatingSlots.size===0&&!document.querySelector('.xlw-traveler-walking')")
        print('PASS full field, duplicate call, resize and reduced motion cleanup',flush=True)
        timing=await tabs[0].evaluate("(()=>{const c=document.createElement('canvas');c.width=240;c.height=360;const start=performance.now();for(let i=0;i<10;i++)XLWTravelerFigure.paint(c,i*.4,-.4,true);return (performance.now()-start)/10})()")
        print('Illustration blit average ms/frame:',round(timing,2),flush=True)
        for i,tab in enumerate(tabs):await tab.evaluate("phase='召喚階段';isMyTurn=OWN;normalSummonUsed=false;tacticalSummonUsed=false;for(const z of ['player_front','player_back','enemy_front','enemy_back'])field[z]=Array(5).fill(null);render()".replace('OWN','true' if i==1 else 'false'))
        await tabs[1].evaluate('sendFullGameStateToOpponent(false)')
        for tab in tabs:await wait(tab,'XLW_sync.pending.size===0&&XLW_sync.processing===0')
        await tabs[1].evaluate("triggerLittleTraveler();window.__done=false;performSummonToSlot('player_front',4).then(()=>window.__done=true).catch(e=>{__errors.push(String(e.stack));__done=true})")
        await wait(tabs[1],'__done');await asyncio.sleep(2)
        for tab in tabs:
            await wait(tab,'XLW_sync.pending.size===0&&XLW_sync.processing===0')
            assert await tab.evaluate("XLW_animatingSlots.size===0&&!document.querySelector('.xlw-traveler-walking')&&__errors.length===0&&!XLW_sync.failed")
            assert await tab.evaluate("document.querySelector('#playerForest .traveler-3d-standee').hidden&&document.querySelector('#enemyForest .traveler-3d-standee').hidden")
        assert await tabs[0].evaluate("field.enemy_front[4]?.card.id==='TOKEN_TRAVELER'")
        assert await tabs[1].evaluate("field.player_front[4]?.card.id==='TOKEN_TRAVELER'")
        print('PASS reversed player roles and peer summon presentation',flush=True)
        for tab in tabs:await tab.evaluate("ws.close()")
with tempfile.TemporaryDirectory() as profile, open(Path(tempfile.gettempdir())/"xlw-observatory-browser.log","wb") as log:
    server=None if args.url!='http://127.0.0.1:19171' else subprocess.Popen([sys.executable,"-m","uvicorn","app:app","--port","19171"],cwd=root,stdout=log,stderr=log,creationflags=flag)
    browser=subprocess.Popen([str(chrome),"--headless","--disable-gpu","--remote-debugging-port=19172",f"--user-data-dir={profile}","about:blank"],stdout=log,stderr=log,creationflags=flag)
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




