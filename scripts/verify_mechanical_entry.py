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
        for owner in ([] if args.fields_only or args.flow_only else [0,1]):
            peer=1-owner
            for mode,stage in [('normal','召喚階段'),('normal','戰術佈陣'),('mecha','進攻宣言'),('scrap','召喚階段')]:
                await reset(owner)
                dest=0 if mode=='reverse' else 1
                for tab in tabs:await tab.evaluate('window.__fusionDest='+str(dest)+';window.__sawFusionDiagram=false')
                await tabs[owner].evaluate("phase='STAGE';window.XLW_mechanicalManualTurn=null;field.player_front[0]=u('SOURCE','fusion-source');field.player_front[1]=u('TARGET','fusion-target');field.player_front[2]=u('C-ORC-0012','third');render()".replace('STAGE',stage).replace('SOURCE','R-RBT-0031' if mode in ['scrap','reverse'] else 'ASSR-RBT-0072' if mode=='mecha' else 'C-RBT-0012').replace('TARGET','C-RBT-0068' if mode=='mecha' else 'C-RBT-0012' if mode=='reverse' else 'RBT-0013'))
                if mode in ['scrap','reverse']:await tabs[owner].evaluate("playerExtraDeck=[c('R-RBT-0054','extra-chip')];render()")
                await sync(owner)
                await wait(tabs[owner],"!!document.getElementById('stableActionMechanical')&&!document.getElementById('stableActionMechanical').disabled")
                point=await tabs[owner].evaluate("(()=>{const e=$('stableActionMechanical'),r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,visible:r.y>=0&&r.bottom<=innerHeight,hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===e}})()")
                assert point.pop('visible') and point.pop('hit'),point
                assert await tabs[owner].evaluate("(()=>{const a=$('stableActionMechanical').getBoundingClientRect(),b=$('phaseDisplayPanelHard').getBoundingClientRect();const e=document.querySelector('#scoreBadgeFixed .enemy').getBoundingClientRect(),p=document.querySelector('#scoreBadgeFixed .player').getBoundingClientRect();return a.top>=e.bottom&&a.bottom<=p.top&&Math.abs((a.left+a.right)/2-(e.left+e.right)/2)<3})()"),'Fusion control is not between the two score plaques'
                shot=await tabs[owner].call('Page.captureScreenshot',format='png');(root.parent/('mechanical-entry-'+str(owner)+'.png')).write_bytes(base64.b64decode(shot['data']))
                for kind in ['mousePressed','mouseReleased']:await tabs[owner].call('Input.dispatchMouseEvent',type=kind,button='left',clickCount=1,**point)
                await wait(tabs[owner],'!!window.XLW_mechPhase')
                for _ in range(160):
                    if await tabs[owner].evaluate('!window.XLW_mechPhase&&!!field.player_front[window.__fusionDest]?.isCombined'):break
                    if await tabs[owner].evaluate("!!document.querySelector('.xlw-direct-board-target')"):
                        pos=await tabs[owner].evaluate("(()=>{const e=document.querySelector('.xlw-direct-board-target');return {zone:e.dataset.zone,index:Number(e.dataset.index)}})()");await click(tabs[owner],pos['zone'],pos['index'])
                    else:
                        if await tabs[owner].evaluate("!!document.querySelector('.xlw-fusion-pair-choice')"):
                            await asyncio.sleep(.3)
                            shot=await tabs[owner].call('Page.captureScreenshot',format='png');(root.parent/('fusion-direction-'+str(owner)+'.png')).write_bytes(base64.b64decode(shot['data']))
                        await tabs[owner].evaluate("(()=>{const buttons=[...document.querySelectorAll('.xlw-choice-btn')].filter(b=>b.offsetParent);if(buttons.some(b=>b.classList.contains('xlw-fusion-pair-choice'))){if(document.querySelectorAll('.xlw-fusion-pair-choice img').length!==4)throw Error('Missing paired images');window.__sawFusionDiagram=true;}let b=buttons.find(b=>b.classList.contains('xlw-fusion-pair-choice')&&b.dataset.value==='DIR')||buttons.find(b=>b.dataset.value==='MODE')||buttons.find(b=>b.dataset.value==='combine')||buttons.find(b=>b.dataset.value==='target')||buttons.find(b=>b.dataset.value==='atk')||buttons[0];if(b)b.click();const confirm=document.querySelector('.xlw-card-search-controls [data-confirm]:not(:disabled)');if(confirm)confirm.click();})()".replace('MODE','mecha' if mode=='mecha' else 'combine').replace('DIR','true' if mode=='reverse' else 'false'))
                    await asyncio.sleep(.1)
                else:raise RuntimeError(await tabs[owner].evaluate("JSON.stringify({phase,mech:!!window.XLW_mechPhase,buttons:[...document.querySelectorAll('button')].filter(b=>b.offsetParent).map(b=>b.textContent)})"))
                assert await tabs[owner].evaluate("phase==='STAGE'&&$('stableActionMechanical').disabled&&field.player_front[window.__fusionDest].devourCards.length===1".replace('STAGE',stage))
                if mode=='mecha':assert await tabs[owner].evaluate("field.player_front[window.__fusionDest].kidnappedCards?.length===1&&!field.player_front[2]")
                await sync(owner)
                await wait(tabs[peer],'!!field.enemy_front[window.__fusionDest]?.isCombined&&field.enemy_front[window.__fusionDest].devourCards?.length===1')
                if mode=='mecha':assert await tabs[peer].evaluate('field.enemy_front[window.__fusionDest].kidnappedCards?.length===1&&!field.enemy_front[2]')
                if mode=='scrap':
                    assert await tabs[owner].evaluate("playerExtraDeck.length===0&&graveyard.filter(c=>c._xlwInstanceId==='extra-chip').length===1")
                    await wait(tabs[peer],"enemyExtraDeck.length===0&&enemyGraveyard.filter(c=>c._xlwInstanceId==='extra-chip').length===1")
                for side,tab in enumerate(tabs):
                    row='player_front' if side==owner else 'enemy_front'
                    assert await tab.evaluate("(()=>{const u=field.ROW[__fusionDest];showModal(u.card,[],u);return $('xlwLeftCardPanel').textContent.includes(LABEL)&&!$('xlwLeftCardPanel').textContent.includes('吞食合體底層')})()".replace('ROW',row).replace('LABEL',json.dumps('機甲合體底層' if mode=='mecha' else '機械合體底層')))
                    await tab.evaluate('xlwCloseLeftPanel()')
                    if mode=='mecha':assert await tab.evaluate("document.querySelectorAll('.slot[data-zone=\"ROW\"] .xlw-mecha-middle').length===1".replace('ROW',row))
                if mode=='reverse':
                    assert await tabs[owner].evaluate("__sawFusionDiagram&&field.player_front[0].fusionOrigin.source==='鋼鐵哥'&&playerExtraDeck.length===1&&graveyard.length===0")
                if mode=='mecha':
                    shot=await tabs[owner].call('Page.captureScreenshot',format='png');(root.parent/('mecha-middle-'+str(owner)+'.png')).write_bytes(base64.b64decode(shot['data']))
                if mode=='normal' and stage=='召喚階段':
                    await start(owner,"xlwSeparateSingleFusedUnit('player_front',1,true)")
                    for _ in range(100):
                        if await tabs[owner].evaluate('__done'):break
                        pos=await tabs[owner].evaluate("(()=>{const e=document.querySelector('.xlw-direct-board-target');return e?{zone:e.dataset.zone,index:Number(e.dataset.index)}:null})()")
                        if pos:await click(tabs[owner],pos['zone'],pos['index'])
                        await asyncio.sleep(.1)
                    await done(owner);await sync(owner)
                    await wait(tabs[peer],"field.enemy_front.filter(u=>u?.card).length===3&&!field.enemy_front.some(u=>u?.isCombined)")
                assert not await tabs[owner].evaluate('XLW_sync.failed')
                print('PASS visible entry, real choices, return phase and peer fused/captive sync:',owner+1,mode,stage,flush=True)
        async def drive(owner,limit=160):
            for _ in range(limit):
                if await tabs[owner].evaluate('__done'):break
                for tab in tabs:
                    pos=await tab.evaluate("(()=>{const e=document.querySelector('.xlw-direct-board-target');return e?{zone:e.dataset.zone,index:Number(e.dataset.index)}:null})()")
                    if pos:await click(tab,pos['zone'],pos['index'])
                    else:await tab.evaluate("(()=>{const b=[...document.querySelectorAll('.xlw-choice-btn')].find(b=>b.offsetParent);if(b)b.click();const confirm=document.querySelector('.xlw-card-search-controls [data-confirm]:not(:disabled)');if(confirm)confirm.click()})()")
                await asyncio.sleep(.1)
            await done(owner)
        # Two consecutive groups must keep the battlefield visible and pause for explicit input.
        for owner in ([] if args.fields_only else [0,1]):
            await reset(owner)
            await tabs[owner].evaluate("window.XLW_mechanicalManualTurn=null;field.player_front[0]=u('C-RBT-0012','group-a');field.player_front[1]=u('RBT-0013','group-b');field.player_front[2]=u('RBT-0015','group-c');field.player_front[3]=u('RBT-0025','group-d');render();window.__done=false;xlwBeginMechanicalPhase().then(()=>__done=true);void 0")
            for group,(src,dst) in enumerate([(0,1),(2,3)]):
                await wait(tabs[owner],"!!document.querySelector('#xlwMechanicalFlow button[data-value=combine]')")
                assert await tabs[owner].evaluate("!document.querySelector('.xlw-premium-choice-overlay')"),'A central modal obscures the next group'
                assert await tabs[owner].evaluate("(()=>{const r=$('xlwMechanicalFlow').getBoundingClientRect();return [...document.querySelectorAll('.slot[data-zone]')].every(e=>{const s=e.getBoundingClientRect();return r.right<=s.left||r.left>=s.right||r.bottom<=s.top||r.top>=s.bottom})})()"),'Fusion workflow overlaps battlefield slots'
                assert await tabs[owner].evaluate("(()=>{const panel=$('xlwMechanicalFlow').getBoundingClientRect();return [...document.querySelectorAll('#xlwMechanicalFlow button')].every(b=>{const r=b.getBoundingClientRect();return r.top>=panel.top&&r.bottom<=panel.bottom&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})})()"),'Fusion buttons are clipped or blocked'
                if group:
                    assert await tabs[owner].evaluate("$('xlwMechanicalFlow').textContent.includes('已完成：')&&field.player_front[1].isCombined&&!field.player_front[2].isCombined")
                    await asyncio.sleep(.5)
                    assert await tabs[owner].evaluate("!field.player_front[2].isCombined"),'Next group started without input'
                    shot=await tabs[owner].call('Page.captureScreenshot',format='png');(root.parent/('mechanical-flow-next-'+str(owner)+'.png')).write_bytes(base64.b64decode(shot['data']))
                await tabs[owner].evaluate("document.querySelector('#xlwMechanicalFlow button[data-value=combine]').click()")
                await wait(tabs[owner],"!!document.querySelector('.xlw-direct-board-target')");await click(tabs[owner],'player_front',src)
                await wait(tabs[owner],"!!document.querySelector('.xlw-direct-board-target')");await click(tabs[owner],'player_front',dst)
                await wait(tabs[owner],"!!document.querySelector('#xlwMechanicalFlow button[data-value=target]')")
                await tabs[owner].evaluate("document.querySelector('#xlwMechanicalFlow button[data-value=target]').click()")
                await wait(tabs[owner],"!!document.querySelector('#xlwMechanicalFlow button[data-value=atk]')")
                await tabs[owner].evaluate("document.querySelector('#xlwMechanicalFlow button[data-value=atk]').click()")
                await wait(tabs[owner],"!!document.querySelector('#xlwMechanicalFlow button[data-value=\"0\"]')")
                await tabs[owner].evaluate("document.querySelector('#xlwMechanicalFlow button[data-value=\"0\"]').click()")
                await wait(tabs[owner],"!!field.player_front[DST]?.isCombined".replace('DST',str(dst)))
            await wait(tabs[owner],'__done');await sync(owner)
            await wait(tabs[1-owner],"field.enemy_front[1]?.isCombined&&field.enemy_front[3]?.isCombined")
            assert await tabs[owner].evaluate("!document.querySelector('.xlw-mechanical-flow')&&!document.querySelector('.xlw-mech-source,.xlw-mech-target')")
            print('PASS two ordered groups, non-obscuring dock, result review and peer synchronization:',owner+1,flush=True)
        for owner in ([] if args.flow_only else [0,1]):
            peer=1-owner
            for field_id in ['RBT-0019','RBT-0018']:
                await reset(owner)
                await tabs[owner].evaluate("hand=[c('FIELD','field')];render()".replace('FIELD',field_id))
                await sync(owner);await start(owner,'castSpell(0)');await drive(owner)
                assert await tabs[owner].evaluate("hand.length===0&&xlwGetFactionFieldCard(true)?.id==='FIELD'&&graveyard.length===0".replace('FIELD',field_id))
                await sync(owner);await wait(tabs[peer],"xlwGetFactionFieldCard(false)?.id==='FIELD'".replace('FIELD',field_id))
                print('PASS field placement and peer display without immediate targets:',owner+1,field_id,flush=True)
                if field_id=='RBT-0018':
                    await tabs[owner].evaluate("field.player_front[0]=u('C-RBT-0012','fused');field.player_front[0].devourCards=[{card:c('RBT-0013','bottom'),expose:'atk',value:3}];field.player_front[0].isCombined=true;hand=[c('RBT-0020','payment')];render()")
                    await sync(owner)
                    # Trigger the real field-card click handler.
                    await tabs[owner].evaluate("window.__done=false;window.__error=null;const e=document.querySelector('#playerField .field-magic-full-fixed');const original=xlwActivateDisassemblyField;window.xlwActivateDisassemblyField=async()=>{try{return await original()}catch(e){__error=e.stack}finally{__done=true}};e.click()")
                    await drive(owner);await sync(owner)
                    assert await tabs[owner].evaluate("hand.length===0&&graveyard.filter(c=>c._xlwInstanceId==='payment').length===1&&xlwGetFactionFieldCard().id==='RBT-0018'&&field.player_front.filter(u=>u?.card).length===2")
                    await wait(tabs[peer],"enemyGraveyard.some(c=>c._xlwInstanceId==='payment')&&field.enemy_front.filter(u=>u?.card).length===2")
                    print('PASS real field click, confirmed discard, split placements and peer sync:',owner+1,flush=True)
                    await tabs[owner].evaluate('window.xlwActivateDisassemblyField=original')
            # The active player destroys an opposing fused unit; its owner must choose repair.
            await reset(owner)
            await tabs[owner].evaluate("xlwSetFactionFieldCard(c('RBT-0019','opponent-factory'),false);field.enemy_front[0]=u('C-RBT-0012','repair-top');field.enemy_front[0].devourCards=[{card:c('RBT-0013','repair-bottom'),expose:'atk',value:3}];field.enemy_front[0].isCombined=true;render()")
            await sync(owner);await start(owner,"destroyUnit('enemy_front',0,'player',false,false)");await drive(owner)
            assert await tabs[owner].evaluate("!!field.enemy_front[0]&&field.enemy_front[0].devourCards.length===0&&enemyGraveyard.filter(c=>c._xlwInstanceId==='repair-top').length===1")
            await sync(owner);await wait(tabs[peer],"!!field.player_front[0]&&field.player_front[0].devourCards.length===0&&graveyard.filter(c=>c._xlwInstanceId==='repair-top').length===1")
            print('PASS opposing owner repair choice and surviving physical card sync:',owner+1,flush=True)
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




