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
    print(await tab.evaluate('document.body.innerText.slice(0,1600)'),flush=True)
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
                  window.__preferredBoard=null;window.__useStarry=false;window.__wantNecro=false;window.XLW_playerRouletteWheel=[];window.XLW_enemyRouletteWheel=[];window.XLW_peerWheelBase=null;window.XLW_playerGhostOrcTurn=null;window.XLW_enemyGhostOrcTurn=null;turn=30;phase='召喚階段';isMyTurn=OWN;isGameOverFlag=false;mulliganActive=false;normalSummonUsed=false;tacticalSummonUsed=false;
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

        async def drive(owner):
            for _ in range(260):
                if await tabs[owner].evaluate('__done'):break
                for tab in tabs:
                    soul=await tab.evaluate("!!document.querySelector('.xlw-soul-return-overlay')")
                    if soul:
                        await tab.evaluate("(()=>{for(const [idx,value]of window.__soulPicks||[[0,1]]){const b=document.querySelector('.xlw-soul-card[data-soul-index=\"'+idx+'\"] button[data-soul-value=\"'+value+'\"]');if(b&&b.getAttribute('aria-pressed')!=='true')b.click();}const confirm=document.getElementById('xlwSoulConfirm');if(confirm&&!confirm.disabled)confirm.click();})()")
                        continue
                    pos=await tab.evaluate("(()=>{const p=window.__preferredBoard;const all=[...document.querySelectorAll('.xlw-direct-board-target')];const e=(p&&all.find(e=>e.dataset.zone===p.zone&&Number(e.dataset.index)===p.idx))||all[0];return e?{zone:e.dataset.zone,index:Number(e.dataset.index)}:null})()")
                    if pos:await click(tab,pos['zone'],pos['index'])
                    else:await tab.evaluate("(()=>{const all=[...document.querySelectorAll('.xlw-choice-btn')].filter(b=>b.offsetParent);const reaction=window.__useStarry&&[...document.querySelectorAll('button')].find(b=>b.offsetParent&&b.closest('.xlw-reaction-panel')&&b.textContent.includes('星空'));const necro=window.__wantNecro&&[...document.querySelectorAll('button')].find(b=>b.offsetParent&&b.textContent.includes('使用【亡靈法師】'));const b=reaction||necro||all.find(b=>b.dataset.value===window.__desiredValue)||all[0];b?.click();document.querySelector('.xlw-card-search-controls [data-confirm]:not(:disabled)')?.click();document.getElementById('xlwConfirmYes')?.click();[...document.querySelectorAll('button')].find(b=>b.offsetParent&&(b.textContent.includes('不再發動')||b.textContent.includes('放棄反制')||b.textContent==='不發動，繼續'))?.click();})()")
                await asyncio.sleep(.1)
            await done(owner)
        async def setup(owner,js):
            await reset(owner)
            for tab in tabs:await tab.evaluate("window.__soulPicks=[[0,1]];window.__desiredValue=null;window.__preferredBoard=null;")
            await tabs[owner].evaluate('(()=>{'+js+';render()})()');await sync(owner)
        for owner in ([] if args.fields_only else [0,1]):
            peer=1-owner
            await setup(owner,"$('playerField').dataset.card=JSON.stringify(c('RBT-0019','stale-factory'));$('enemyField').dataset.card=JSON.stringify(c('RBT-0019','stale-enemy'));xlwResetFactionState()")
            assert await tabs[owner].evaluate("!xlwGetFactionFieldCard(true)&&!xlwGetFactionFieldCard(false)")
            print('PASS fresh game faction reset removes both unplayed field cards:',owner+1,flush=True)
            for mode in ['mechanical','mecha','single-mecha']:
                await setup(owner,"field.player_front[0]=u('RBT-0013','fusion-host');Object.assign(field.player_front[0],{attacking:true,attackTapped:true,tapped:true,isCombined:true,fusionType:'MODE',devourCards:[{card:c('RBT-0015','fusion-part')}]});".replace('MODE',mode)+( "const captive=c('RBT-0013','captive');captive.originalOwner='player';field.player_front[0].kidnappedCards=[captive];" if 'mecha' in mode else ''))
                await start(owner,"xlwSeparateSingleFusedUnit('player_front',0,true)" if mode.startswith('single') else "xlwSeparateAllFusedUnits(true)");await drive(owner);await sync(owner)
                expected=3 if 'mecha' in mode else 2
                assert await tabs[owner].evaluate("(()=>{const a=[...field.player_front,...field.player_back].filter(Boolean);return a.length===N&&a.filter(u=>u.card._xlwInstanceId!=='captive').every(u=>!u.tapped&&!u.attacking&&!u.attackTapped)&&a.some(u=>u.card._xlwInstanceId==='fusion-part');})()".replace('N',str(expected)))
                await wait(tabs[peer],"[...field.enemy_front,...field.enemy_back].filter(Boolean).length==="+str(expected))
                if 'mecha' in mode:assert await tabs[owner].evaluate("field.player_front[0]?.card._xlwInstanceId==='captive'")
                print('PASS fusion separation restores upright material units and releases mecha captive first:',owner+1,mode,flush=True)
            await setup(owner,"field.player_front[0]=u('SSR-ORC-0064','akuma');deck=[c('R-ORC-0056','deck-bow')];graveyard=[c('R-ORC-0044','grave-hat')];field.player_back[2]=u('R-ORC-0040','equipped-orc');field.player_back[2].equipments=[allCards.find(c=>c.id==='R-ORC-0050').name];window.__desiredValue='2'")
            await start(owner,"xlwResolveAkumaSearch(field.player_front[0],'player_front',0)");await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("hand.some(c=>c._xlwInstanceId==='deck-bow')&&deck.length===0&&graveyard.some(c=>c._xlwInstanceId==='grave-hat')")
            await wait(tabs[peer],"XLW_ENEMY.hand.some(c=>c._xlwInstanceId==='deck-bow')")
            print('PASS Akuma card-image choice confirms selected deck equipment instead of other grave/field candidates:',owner+1,flush=True)
            await setup(owner,"field.player_front[0]=u('R-ORC-0040','blood-orc');field.player_front[0].equipments=['3星菜刀'];window.__oldOrc=field.player_front[0];field.player_front[0]=structuredClone(__oldOrc);playerExtraDeck=[c('R-ORC-0054','mace-1'),c('R-ORC-0054','mace-2'),c('R-ORC-0054','mace-3')]")
            for i in range(3):
                await start(owner,"xlwHandleWolfMaceCombatSuccess(__oldOrc,'player_front',0,'player')");await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("playerExtraDeck.length===0&&hand.filter(c=>c.id==='R-ORC-0054').length===3")
            await wait(tabs[peer],"enemyExtraDeck.length===0&&XLW_ENEMY.hand.filter(c=>c.id==='R-ORC-0054').length===3")
            print('PASS Blood Orc claims all three distinct Maces including last extra copy after snapshot replacement:',owner+1,flush=True)
            await setup(owner,"phase='結束階段';playerExtraDeck=[c('R-SKT-0058','dragon-extra-1'),c('R-SKT-0058','dragon-extra-2'),c('R-SKT-0058','dragon-extra-3')];graveyard=[c('R-SKT-0058','dragon-grave-1'),c('R-SKT-0058','dragon-grave-2')];window.XLW_pg2ExileEvents=Array.from({length:4},()=>({turn,sourceOwner:'player'}));window.XLW_smallDragonEndEvents=new Set()")
            await start(owner,'xlwResolveSmallDragonEnd(true)');await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("playerExtraDeck.length===2&&graveyard.length===2&&field.player_front.filter(Boolean).length===1")
            await start(owner,'xlwResolveSmallDragonEnd(true)');await done(owner)
            assert await tabs[owner].evaluate("__value===false&&field.player_front.filter(Boolean).length===1")
            await wait(tabs[peer],"enemyExtraDeck.length===2&&enemyGraveyard.length===2&&field.enemy_front.filter(Boolean).length===1")
            print('PASS Small Dragon transfers and summons only one per end-stage timing on both peers:',owner+1,flush=True)
            await setup(owner,"field.player_front[0]=u('R-ORC-0040','protected');xlwAttachTrackedOrcEquipment(field.player_front[0],{...c('SSR-NMG-0019','protection'),name:'法術保護-護盾'},true)")
            await start(owner,"destroyUnit('player_front',0,'player',false)");await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("graveyard.filter(c=>c.id==='SSR-NMG-0019').length===1&&graveyard.find(c=>c.id==='SSR-NMG-0019').image===allCards.find(c=>c.id==='SSR-NMG-0019').image&&!graveyard.some(c=>c.name==='法術保護-護盾')")
            print('PASS destroyed Spell Protection resolves to its canonical card and original artwork:',owner+1,flush=True)
        for tab in tabs:
            colors=await tab.evaluate("(()=>{const read={turn,enabled:true,over:false},state={turn,phase:'召喚階段',remaining:60000,stageRemaining:60000,paused:false};const node=document.getElementById('xlwTurnClock');if(node)node._xlwDrawKey=null;xlwDrawTurnClock(state,read);const green=getComputedStyle(document.querySelector('#xlwTurnClock strong')).color;xlwDrawTurnClock({...state,remaining:15000,stageRemaining:15000},read);return {green,red:getComputedStyle(document.querySelector('#xlwTurnClock strong')).color};})()")
            assert colors=={'green':'rgb(155, 231, 176)','red':'rgb(255, 133, 128)'},colors
        print('PASS timer numbers are green normally and red during the final fifteen seconds on both peers',flush=True)
        for tab in tabs:
            await tab.evaluate("executeGameOverCalculations(false)")
            assert await tab.evaluate("document.body.classList.contains('xlw-game-ended')&&(!document.getElementById('xlwTurnClock')||document.getElementById('xlwTurnClock').hidden)&&![...document.querySelectorAll('#xlwStarlightAtmosphere .starlight-particles')].some(e=>getComputedStyle(e).animationName!=='none')")
        print('PASS settled games stop decorative background motion and hide the inactive turn timer on both peers',flush=True)
        for i,tab in enumerate(tabs):
            await tab.call('Page.enable')
            await tab.call('Page.addScriptToEvaluateOnNewDocument',source="""(()=>{const native=window.fetch;window.fetch=(url,...rest)=>String(url).startsWith('/api/deck-account')?Promise.resolve(Response.json({name:'SF'})):String(url).startsWith('/api/match-history')?Promise.resolve(Response.json({name:'SF',summary:{wins:12,losses:5,draws:0,pending:1,disputed:0},next:null,items:[{id:'preview',result:'win',status:'confirmed',opponent:'Alex',deck:'機械軍團_機械7.5',opponent_deck:'骷髏人_速抽骷髏',score:18,opponent_score:12,turns:17,reason:'比分結算',ended_at:1796250000}]})):native(url,...rest);})();""")
            await tab.call('Page.navigate',url=base+'/static/match_history.html')
            await wait(tab,"document.querySelectorAll('.race-art').length===2&&[...document.querySelectorAll('.race-art')].every(e=>e.complete&&e.naturalWidth>0)")
            assert await tab.evaluate("document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector('.mine strong').textContent==='機械軍團'&&document.querySelector('.opponent-side strong').textContent==='骷髏人'")
            shot=await tab.call('Page.captureScreenshot',format='png');(root.parent/('improved-history-'+str(i)+'.png')).write_bytes(base64.b64decode(shot['data']))
            print('PASS readable history matchup uses actual faction declaration cards without horizontal clipping:',i+1,flush=True)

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




