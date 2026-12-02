import asyncio, base64, json, os, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path
import websockets

root=Path(__file__).resolve().parents[1]
import argparse
parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:19171')
parser.add_argument('--audio',action='store_true')
parser.add_argument('--fields-only',action='store_true')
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
                  window.__preferredBoard=null;window.XLW_playerRouletteWheel=[];window.XLW_enemyRouletteWheel=[];window.XLW_peerWheelBase=null;window.XLW_playerGhostOrcTurn=null;window.XLW_enemyGhostOrcTurn=null;turn=30;phase='召喚階段';isMyTurn=OWN;isGameOverFlag=false;mulliganActive=false;normalSummonUsed=false;tacticalSummonUsed=false;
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

        async def drive(owner,prefer='',limit=220):
            for _ in range(limit):
                if await tabs[owner].evaluate('__done'):break
                for tab in tabs:
                    pos=await tab.evaluate("(()=>{const p=window.__preferredBoard;const all=[...document.querySelectorAll('.xlw-direct-board-target')];const e=(p&&all.find(e=>e.dataset.zone===p.zone&&Number(e.dataset.index)===p.idx))||all[0];return e?{zone:e.dataset.zone,index:Number(e.dataset.index)}:null})()")
                    if pos:await click(tab,pos['zone'],pos['index'])
                    else:await tab.evaluate("""(()=>{const buttons=[...document.querySelectorAll('button')].filter(b=>b.offsetParent);const reaction=buttons.find(b=>b.closest('.xlw-reaction-panel')&&b.textContent.includes('打斷你一下'));const xy=buttons.find(b=>b.textContent.includes('使用【圈圈魔法師'));const choice=buttons.find(b=>b.classList.contains('xlw-choice-btn'));const pass=buttons.find(b=>b.textContent.includes('不再發動')||b.textContent==='不發動，繼續');(reaction||xy||choice||pass)?.click();document.querySelector('.xlw-card-search-controls [data-confirm]:not(:disabled)')?.click()})()""")
                await asyncio.sleep(.1)
            await done(owner)
        for owner in [0,1]:
            peer=1-owner
            for partner in ['SR-RBT-0023','R-RBT-0027']:
                await reset(owner)
                await tabs[owner].evaluate("field.player_front[0]=u('C-RBT-0064','gear');field.player_front[1]=u('PARTNER','partner');field.enemy_front[1]=u('RBT-0013','victim');window.__preferredBoard={zone:'player_front',idx:1};render()".replace('PARTNER',partner))
                await sync(owner);await start(owner,"xlwExecuteMechCombine(field.player_front[0],field.player_front[1],'player_front',0,'player_front',1,true,{mecha:false})");await drive(owner);await sync(owner)
                assert await tabs[owner].evaluate("field.player_front.filter(u=>u?.card).length===2&&field.player_front.every(u=>!u?.isCombined)&&graveyard.length===0")
                remains=partner=='R-RBT-0027'
                assert await tabs[owner].evaluate("!!field.enemy_front[1]")==remains
                await wait(tabs[peer],"field.enemy_front.filter(u=>u?.card).length===2&&field.enemy_front.every(u=>!u?.isCombined)")
                assert await tabs[peer].evaluate("!!field.player_front[1]")==remains
                print('PASS Gear separates before completion; no late destruction of separated units; peer sync:',owner+1,partner,flush=True)
            await reset(owner)
            await tabs[owner].evaluate("field.player_front[0]=u('ASSR-RBT-0072','a');field.player_front[1]=u('C-RBT-0068','b');field.player_front[2]=u('RBT-0013','third');field.player_front[2].confined=true;render()")
            await sync(owner);await start(owner,"xlwExecuteMechCombine(field.player_front[0],field.player_front[1],'player_front',0,'player_front',1,true,{mecha:true})");await done(owner)
            assert await tabs[owner].evaluate("__value===false&&field.player_front.filter(u=>u?.card).length===3&&field.player_front.every(u=>!u?.isCombined)")
            print('PASS confined third unit prevents mecha activation without consuming any card:',owner+1,flush=True)
            await reset(owner)
            await tabs[owner].evaluate("field.player_front[0]=u('C-RBT-0012','standing');field.player_front[1]=u('RBT-0013','tapped');field.player_front[1].tapped=true;field.player_front[2]=u('RBT-0015','attacking');field.player_front[2].attacking=true;field.player_front[2].target={zone:'enemy_front',idx:2};render()")
            await sync(owner)
            assert await tabs[owner].evaluate("!xlwCanChangePosture(field.player_front[1],'tap')&&!xlwCanChangePosture(field.player_front[0],'stand')&&xlwApplyEffectPosture(field.player_front[2],'stand')&&!field.player_front[2].attacking&&!field.player_front[2].target")
            await sync(owner);await wait(tabs[peer],"!!field.enemy_front[2]&&!field.enemy_front[2].attacking&&!field.enemy_front[2].target")
            print('PASS posture target legality and slanted attacker reset synchronize:',owner+1,flush=True)
            await reset(owner)
            await tabs[owner].evaluate("field.player_front[0]=u('ELE-0008','nuclear');field.enemy_front[0]=u('RBT-0013','untouched');render()")
            await sync(owner);await start(owner,"xlwResolveNuclearUpkeep(field.player_front[0],'player_front',0,true)");await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("!field.player_front[0]&&!!field.enemy_front[0]&&playerExileZone.some(c=>c._xlwInstanceId==='nuclear')")
            await wait(tabs[peer],"!field.enemy_front[0]&&enemyExileZone.some(c=>c._xlwInstanceId==='nuclear')")
            print('PASS nuclear upkeep can exile its own field unit with no hand; opponent untouched:',owner+1,flush=True)
            await reset(owner)
            await tabs[owner].evaluate("hand=[c('RBT-0013','gem-cost')];field.enemy_front[0]=u('C-RBT-0012','immune-captor');field.enemy_front[0].magicImmune=true;field.enemy_front[0].effectImmune=true;const prisoner=c('RBT-0015','prisoner');prisoner.originalOwner='player';field.enemy_front[0].kidnappedCards=[prisoner];render()")
            await sync(owner);await start(owner,"xlwRoyalGemRescue(true,'gem-qa-'+turn)");await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("hand.some(c=>c._xlwInstanceId==='prisoner')&&field.enemy_front[0].kidnappedCards.length===0&&playerExileZone.some(c=>c._xlwInstanceId==='gem-cost')")
            await wait(tabs[peer],"XLW_ENEMY.hand.some(c=>c._xlwInstanceId==='prisoner')&&field.player_front[0].kidnappedCards.length===0")
            print('PASS Royal Gem rescues the captive through captor resistance; peer physical cards match:',owner+1,flush=True)
            await reset(owner)
            await tabs[owner].evaluate("field.enemy_front[4]=u('SSSR-NMS-0085','envy');window.XLW_ENEMY.deck=[c('SKT-0009','envy-match')];render()")
            await sync(owner);await start(owner,"xlwBeforeCardEvent(c('SKT-0009','source'),true,'passive','passive-qa')");await done(owner)
            assert await tabs[owner].evaluate("__value===false&&XLW_ENEMY.hand.length===0")
            await start(owner,"xlwBeforeCardEvent(c('SKT-0009','source'),true,'timed-unit','timed-qa')");await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("XLW_ENEMY.hand.some(c=>c._xlwInstanceId==='envy-match')&&field.enemy_front[4].envyUsedTurn===turn")
            await wait(tabs[peer],"hand.some(c=>c._xlwInstanceId==='envy-match')&&field.player_front[4].envyUsedTurn===turn")
            print('PASS Envy rejects passive recalculation, offers remote owner timed reaction before target selection and synchronizes:',owner+1,flush=True)
            await reset(owner)
            await tabs[owner].evaluate("field.player_front[0]=u('SKT-0009','old-skull');field.player_front[1]=u('SKT-0001','sacrifice');field.enemy_front[2]=u('RBT-0013','destroy-target');field.enemy_front[4]=u('SSSR-NMS-0085','envy');XLW_ENEMY.deck=[c('SKT-0009','envy-before-destroy')];window.__beforeChoice=showXLWChoiceModal;window.__envyBeforeTargets=false;window.showXLWChoiceModal=(title,...rest)=>{if(title.includes('老骷'))window.__envyBeforeTargets=XLW_ENEMY.hand.some(c=>c._xlwInstanceId==='envy-before-destroy');return __beforeChoice(title,...rest);};render()")
            await sync(owner);await start(owner,"xlwTriggerSktImmediateEffects(field.player_front[0].card,'player_front',0,true)");await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("__envyBeforeTargets&&!field.enemy_front[2]&&XLW_ENEMY.hand.some(c=>c._xlwInstanceId==='envy-before-destroy')")
            await tabs[owner].evaluate('window.showXLWChoiceModal=__beforeChoice')
            await wait(tabs[peer],"hand.some(c=>c._xlwInstanceId==='envy-before-destroy')&&!field.player_front[2]")
            print('PASS actual Old Skull resolves remote Envy before the destruction-target picker:',owner+1,flush=True)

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




