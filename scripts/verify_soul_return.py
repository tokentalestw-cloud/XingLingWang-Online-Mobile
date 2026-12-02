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
            await tabs[owner].evaluate(js+';render()');await sync(owner)
        for owner in [0,1]:
            peer=1-owner
            # The active player resolves an opposing owner's ritual: only that owner gets the picker.
            await setup(owner,"XLW_ENEMY.grave.push(c('VRT-0019','remote-four'))")
            await tabs[peer].evaluate('window.__soulPicks=[[0,4]]')
            await start(owner,'xlwExecuteSoulReturn(4,false)')
            await wait(tabs[peer],"!!document.querySelector('.xlw-soul-return-overlay')")
            assert await tabs[owner].evaluate("!document.querySelector('.xlw-soul-return-overlay')&&!__done")
            await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("XLW_ENEMY.grave.length===0&&XLW_ENEMY.hand.filter(c=>c._xlwInstanceId==='remote-four').length===1")
            await wait(tabs[peer],"graveyard.length===0&&hand.filter(c=>c._xlwInstanceId==='remote-four').length===1")
            print('PASS opposing soul payment is selected on its owners phone and transfers once on both peers:',owner+1,flush=True)
            await setup(owner,"XLW_ENEMY.grave.push(c('R-VRT-0060','remote-ash'),c('R-VRT-0050','remote-sister'))")
            await tabs[peer].evaluate("window.__soulPicks=[[0,6],[1,-1]];window.__preferredBoard={zone:'player_front',idx:2}")
            await start(owner,'xlwExecuteSoulReturn(5,false)');await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("XLW_ENEMY.hand.some(c=>c._xlwInstanceId==='remote-ash')&&field.enemy_front[2]?.card._xlwInstanceId==='remote-sister'&&enemyGraveyard.length===0")
            await wait(tabs[peer],"hand.some(c=>c._xlwInstanceId==='remote-ash')&&field.player_front[2]?.card._xlwInstanceId==='remote-sister'&&graveyard.length===0")
            print('PASS remote Ancient Ash owner independently chooses both soul values and summon location:',owner+1,flush=True)

            await setup(owner,"graveyard.push(c('R-VRT-0060','ancient'),c('R-VRT-0050','sister'));window.__soulPicks=[[0,6],[1,-1]];window.__preferredBoard={zone:'player_front',idx:3}")
            await start(owner,'xlwExecuteSoulReturn(5,true)');await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("hand.some(c=>c._xlwInstanceId==='ancient')&&field.player_front[3]?.card._xlwInstanceId==='sister'&&graveyard.length===0&&playerBonusScore===0")
            await wait(tabs[peer],"XLW_ENEMY.hand.some(c=>c._xlwInstanceId==='ancient')&&field.enemy_front[3]?.card._xlwInstanceId==='sister'&&enemyBonusScore===0")
            print('PASS Ancient Ash uses exact signed values, summons into chosen position and grants no false Sister return bonus:',owner+1,flush=True)
            await setup(owner,"field.player_front[0]=u('SSR-VRT-0074','medic');graveyard.push(c('VRT-0016','plus'),c('R-VRT-0050','minus'));window.__soulPicks=[[0,1],[1,-1]];window.__desiredValue='-1'")
            await start(owner,'xlwExecuteSoulReturn(1,true)');await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("hand.length===2&&graveyard.length===0&&field.player_front[0].medicUsedTurn===turn&&playerBonusScore===2")
            await wait(tabs[peer],"XLW_ENEMY.hand.length===2&&field.enemy_front[0].medicUsedTurn===turn&&enemyBonusScore===2")
            print('PASS Medic zero-cost adjustment, signed material choices, one-use flag and Sister bonus synchronize:',owner+1,flush=True)
            await setup(owner,"graveyard.push(c('R-VRT-0023','plain-nurse'),c('VRT-0019','cost-four'),c('VRT-0018','revive-target'))")
            await start(owner,'xlwSummonUndeadFromGraveyard(true)');await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("graveyard.some(c=>c._xlwInstanceId==='cost-four')&&field.player_front.some(u=>u?.card._xlwInstanceId==='plain-nurse')&&hand.length===0")
            print('PASS an ordinary revival of a Nurse does not repeat its Immediate soul payment:',owner+1,flush=True)
            await setup(owner,"graveyard.push(c('R-VRT-0023','played-nurse'),c('VRT-0019','cost-four'),c('VRT-0018','revive-target'));window.__soulPicks=[[0,4]]")
            await start(owner,'xlwSummonUndeadFromGraveyard(true,{asPlay:true})');await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("hand.some(c=>c._xlwInstanceId==='cost-four')&&field.player_front.filter(u=>u?.card).length===2&&graveyard.length===0")
            await wait(tabs[peer],"XLW_ENEMY.hand.some(c=>c._xlwInstanceId==='cost-four')&&field.enemy_front.filter(u=>u?.card).length===2")
            print('PASS an additional play of a Nurse activates its real Immediate payment and revives the fresh grave target:',owner+1,flush=True)
            await setup(owner,"phase='戰術佈陣';field.player_back[4]=u('SR-VRT-0022','hospital');field.player_front[0]=u('VRT-0018','dead-spirit');graveyard.push(c('VRT-0018','hospital-cost'));window.__soulPicks=[[0,3]]")
            await start(owner,"destroyUnit('player_front',0,'player',false)");await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("hand.some(c=>c._xlwInstanceId==='hospital-cost')&&field.player_front.some(u=>u?.card._xlwInstanceId==='dead-spirit')")
            await wait(tabs[peer],"XLW_ENEMY.hand.some(c=>c._xlwInstanceId==='hospital-cost')&&field.enemy_front.some(u=>u?.card._xlwInstanceId==='dead-spirit')")
            print('PASS actual hospital death trigger functions during tactical phase and synchronizes its revival:',owner+1,flush=True)
            await setup(owner,"graveyard.push(c('VRT-0016','stale-material'))")
            await start(owner,'xlwExecuteSoulReturn(1,true)');await wait(tabs[owner],"!!document.querySelector('.xlw-soul-return-overlay')")
            await tabs[owner].evaluate("render();$('xlwSoulCancel').click()")
            await done(owner);assert await tabs[owner].evaluate("__value===false&&hand.length===0&&graveyard.length===1")
            await start(owner,'xlwExecuteSoulReturn(1,true)');await wait(tabs[owner],"!!document.querySelector('.xlw-soul-return-overlay')")
            await tabs[owner].evaluate("document.querySelector('.xlw-soul-card button').click();graveyard.splice(0,1);document.getElementById('xlwSoulConfirm').click()")
            await done(owner);assert await tabs[owner].evaluate("__value===false&&hand.length===0&&!document.querySelector('.xlw-soul-return-overlay')")
            print('PASS a stale payment selection cannot fabricate or move a different grave card:',owner+1,flush=True)
            await setup(owner,"graveyard.push(c('C-VRT-0075','warrior'),c('VRT-0016','warrior-cost'));window.__soulPicks=[[0,1]];window.__preferredBoard={zone:'player_front',idx:4};window.XLW_playerMainStartTurn=null")
            await start(owner,'xlwRunMainStart(true)');await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("graveyard.length===0&&hand.some(c=>c._xlwInstanceId==='warrior-cost')&&field.player_front[4]?.card._xlwInstanceId==='warrior'")
            await wait(tabs[peer],"enemyGraveyard.length===0&&XLW_ENEMY.hand.some(c=>c._xlwInstanceId==='warrior-cost')&&field.enemy_front[4]?.card._xlwInstanceId==='warrior'")
            print('PASS actual main-start Bone Warrior excludes itself from payment and revives at the chosen position:',owner+1,flush=True)

            await setup(owner,"graveyard.push(c('VRT-0020','big-five'),c('VRT-0018','big-three'),...Array.from({length:22},(_,i)=>c('VRT-0016','big-extra-'+i)))")
            await start(owner,'xlwExecuteSoulReturn(8,true)');await wait(tabs[owner],"!!document.querySelector('.xlw-soul-return-overlay')")
            assert await tabs[owner].evaluate("(()=>{const b=$('xlwSoulConfirm').getBoundingClientRect();const c=$('xlwSoulCancel').getBoundingClientRect();return c.width>0&&c.height>0&&b.top>=0&&b.bottom<=innerHeight&&$('xlwSoulConfirm').disabled})()"),'Soul confirmation is clipped'
            await tabs[owner].evaluate("document.querySelector('.xlw-soul-card img').click()")
            assert await tabs[owner].evaluate("!!document.querySelector('dialog[open]')&&hand.length===0&&graveyard.length===24")
            await tabs[owner].evaluate("document.querySelector('dialog[open] button').click()")
            point=await tabs[owner].evaluate("(()=>{const r=document.querySelector('.xlw-soul-card button').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()")
            await tabs[owner].call('Input.dispatchMouseEvent',type='mousePressed',button='left',clickCount=1,**point)
            await tabs[owner].call('Input.dispatchMouseEvent',type='mouseMoved',button='left',buttons=1,x=point['x']+18,y=point['y']+18)
            await tabs[owner].call('Input.dispatchMouseEvent',type='mouseReleased',button='left',clickCount=1,x=point['x']+18,y=point['y']+18)
            assert await tabs[owner].evaluate("$('xlwSoulConfirm').disabled&&document.querySelectorAll('.xlw-soul-card button[aria-pressed=true]').length===0"),'Dragging selected a soul value'
            await tabs[owner].evaluate("document.querySelector('.xlw-soul-card[data-soul-index=\"0\"] button[data-soul-value=\"5\"]').click();document.querySelector('.xlw-soul-card[data-soul-index=\"1\"] button[data-soul-value=\"3\"]').click()")
            shot=await tabs[owner].call('Page.captureScreenshot',format='png');(root.parent/('soul-return-'+str(owner)+'.png')).write_bytes(base64.b64decode(shot['data']))
            await tabs[owner].evaluate("$('xlwSoulConfirm').click()")
            await done(owner);await sync(owner)
            assert await tabs[owner].evaluate('hand.length===2&&graveyard.length===22')
            await wait(tabs[peer],'XLW_ENEMY.hand.length===2&&enemyGraveyard.length===22')
            print('PASS large grave picker fits screen, previews full cards, ignores drag selection and confirms one exact payment:',owner+1,flush=True)
            await setup(owner,"field.enemy_front[0]=u('SR-VRT-0077','necro');XLW_ENEMY.grave.push(c('VRT-0016','necro-cost'));window.__spellEffectRan=false")
            for tab in tabs:await tab.evaluate('window.__wantNecro=true;window.__soulPicks=[[0,1]]')
            await start(owner,"castSpellChain(c('NMG-0003','countered-spell'),async()=>{__spellEffectRan=true;})");await drive(owner);await sync(owner)
            assert await tabs[owner].evaluate("!__spellEffectRan&&__value===false&&XLW_ENEMY.hand.some(c=>c._xlwInstanceId==='necro-cost')&&enemyGraveyard.length===0")
            await wait(tabs[peer],"hand.some(c=>c._xlwInstanceId==='necro-cost')&&graveyard.length===0&&!!field.player_front[0].necroUsedTurn")
            print('PASS actual Necromancer soul counter pays on its owners phone and cancels the spell on both peers:',owner+1,flush=True)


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




