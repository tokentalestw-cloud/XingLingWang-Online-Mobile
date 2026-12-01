import asyncio, base64, json, os, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path
import websockets

root=Path(__file__).resolve().parents[1]
import argparse
parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:19171')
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
    async with websockets.connect(target['webSocketDebuggerUrl'],max_size=20_000_000) as ws:
        browser=Tab(ws); target_id=(await browser.call('Target.createTarget',url='about:blank'))['targetId']
    inventory={t['id']:t for t in json.loads(read('http://127.0.0.1:19172/json/list'))}
    async with websockets.connect(inventory[target_id]['webSocketDebuggerUrl'],max_size=20_000_000) as ws:
        tab=Tab(ws)
        await tab.call('Page.navigate',url=base+'/')
        await wait(tab,"!!window.XLWAudio&&document.readyState==='complete'")
        assert await tab.evaluate("XLWAudio.diagnostics.state==='locked'")
        await wait(tab,"document.getElementById('xlwWelcomeAiBtn')?.getBoundingClientRect().width>0")
        point=await tab.evaluate("(()=>{const r=document.getElementById('xlwWelcomeAiBtn').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()")
        for kind in ['mousePressed','mouseReleased']:await tab.call('Input.dispatchMouseEvent',type=kind,button='left',clickCount=1,**point)
        assert await tab.evaluate('XLWAudio.prepare()'),await tab.evaluate('XLWAudio.diagnostics')
        print('PASS trusted gesture unlock and cached MP3 decode',await tab.evaluate('XLWAudio.diagnostics'),flush=True)
        result=await tab.evaluate("""(async()=>{
          const raw=await(await fetch(XLWAudio.sprite.url)).arrayBuffer(),decode=new AudioContext(),buffer=await decode.decodeAudioData(raw);await decode.close();const results=[];
          for(const [type,cue] of Object.entries(XLWAudio.sprite.cues)){
            const ctx=new OfflineAudioContext(1,Math.ceil((cue.duration+.2)*44100),44100),engine=XLWAudio.createEngine(ctx,{enabled:true,volume:1,battle:1,ui:1,mode:'standard'},{offline:true});
            if(!engine.setBank(buffer))throw Error('alignment '+type);if(!engine.play(type))throw Error('play '+type);
            const out=await ctx.startRendering(),data=out.getChannelData(0);let peak=0,sum=0;for(const v of data){peak=Math.max(peak,Math.abs(v));sum+=v*v;}
            if(peak<.015||peak>.9)throw Error(type+' peak '+peak);if(engine.activeVoices!==0)throw Error('leak '+type);results.push({type,peak,rms:Math.sqrt(sum/data.length)});
          }return results;
        })()""")
        print('PASS',len(result),'decoded cues: bounded peaks, audible signal and voice cleanup; max peak',max(x['peak'] for x in result),flush=True)
        for width,height in [(1536,710),(844,390)]:
            await tab.call('Emulation.setDeviceMetricsOverride',width=width,height=height,deviceScaleFactor=1,mobile=width==844)
            await tab.evaluate('xlwOpenAudioSettings()')
            state=await tab.evaluate("(()=>{const p=document.querySelector('.xlw-audio-card'),r=p.getBoundingClientRect();return {fits:r.top>=0&&r.bottom<=innerHeight+1,inputs:p.querySelectorAll('input').length,selects:p.querySelectorAll('select').length}})()")
            assert state['fits'] and state['inputs']==6 and state['selects']==2,state
            shot=await tab.call('Page.captureScreenshot',format='png');(root.parent/('audio-settings-'+str(width)+'.png')).write_bytes(base64.b64decode(shot['data']))
            await tab.evaluate("document.querySelector('#xlwAudioSettings [data-close]').click()")
        print('PASS desktop and iPhone landscape settings fit; screenshots saved',flush=True)
        await tab.evaluate("window.__musicState={active:true,over:false,multi:false};window.xlwGetBattleFeedbackState=()=>__musicState;XLWMusic.reset();XLWMusic.sync()")
        assert await tab.evaluate('XLWMusic.prepare()')
        await tab.evaluate('XLWMusic.sync()')
        assert await tab.evaluate('XLWMusic.diagnostics.playing'),await tab.evaluate('XLWMusic.diagnostics')
        starts=await tab.evaluate('XLWMusic.diagnostics.starts')
        await tab.evaluate('for(let i=0;i<100;i++)XLWMusic.sync()')
        assert await tab.evaluate('XLWMusic.diagnostics.starts')==starts
        music=await tab.evaluate("""(async()=>{
          const raw=await(await fetch(XLWMusic.track.url)).arrayBuffer(),ctx=new AudioContext(),b=await ctx.decodeAudioData(raw);await ctx.close();
          const d=b.getChannelData(0);let peak=0,at=0;for(let i=0;i<.18*b.sampleRate;i++)if(Math.abs(d[i])>peak){peak=Math.abs(d[i]);at=i;}
          const start=Math.round((XLWMusic.track.offset+at/b.sampleRate-XLWMusic.track.syncTime)*b.sampleRate),end=start+Math.round(XLWMusic.track.duration*b.sampleRate);
          let max=0,sum=0;for(let i=start;i<end;i++){max=Math.max(max,Math.abs(d[i]));sum+=d[i]*d[i];}
          return {peak:max,rms:Math.sqrt(sum/(end-start)),seam:Math.abs(d[start]-d[end-1]),channels:b.numberOfChannels};
        })()""")
        assert .03<music['rms']<.2 and music['peak']<.85 and music['seam']<.025 and music['channels']==2,music
        await tab.evaluate('XLWAudio.settings.musicEnabled=false;XLWMusic.sync()')
        assert not await tab.evaluate('XLWMusic.diagnostics.playing')
        await tab.evaluate('XLWAudio.settings.musicEnabled=true;XLWMusic.sync();__musicState.active=false;XLWMusic.sync()')
        assert not await tab.evaluate('XLWMusic.diagnostics.playing')
        print('PASS music single cached loop, seam, stereo balance, independent mute and leaving game',music,flush=True)
        await tab.evaluate("XLWAudio.stop();XLWAudio.settings.enabled=false")
        assert not await tab.evaluate("xlwPlaySFX('attack')")
        assert await tab.evaluate('XLWAudio.diagnostics.activeVoices===0')
        print('PASS mute and immediate cleanup',flush=True)
        async with websockets.connect(target['webSocketDebuggerUrl'],max_size=20_000_000) as browser_ws:
            extra=(await Tab(browser_ws).call('Target.createTarget',url='about:blank'))['targetId']
        inventory={t['id']:t for t in json.loads(read('http://127.0.0.1:19172/json/list'))}
        async with websockets.connect(inventory[extra]['webSocketDebuggerUrl'],max_size=20_000_000) as touch_ws:
            phone=Tab(touch_ws)
            await phone.call('Emulation.setDeviceMetricsOverride',width=844,height=390,deviceScaleFactor=1,mobile=True)
            await phone.call('Emulation.setTouchEmulationEnabled',enabled=True,maxTouchPoints=1)
            await phone.call('Page.navigate',url=base+'/')
            await wait(phone,"!!window.XLWAudio&&document.readyState==='complete'")
            await phone.evaluate("localStorage.setItem('xlw_sfx_enabled','false');localStorage.setItem('xlw_sfx_volume','0');localStorage.setItem('xlw_sfx_musicEnabled','false')")
            await phone.call('Page.reload')
            await wait(phone,"!!window.XLWAudio&&document.readyState==='complete'")
            assert await phone.evaluate("XLWAudio.settings.enabled===false&&XLWAudio.settings.volume===0&&XLWAudio.diagnostics.state==='locked'")
            await phone.evaluate('xlwOpenAudioSettings()')
            point=await phone.evaluate("(()=>{const r=document.querySelector('[data-enable-all]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()")
            await phone.call('Input.dispatchTouchEvent',type='touchStart',touchPoints=[dict(point,id=1)])
            await phone.call('Input.dispatchTouchEvent',type='touchEnd',touchPoints=[])
            await wait(phone,"XLWAudio.diagnostics.state==='running'&&XLWAudio.settings.enabled&&XLWAudio.settings.musicEnabled&&XLWAudio.settings.volume>0")
            assert await phone.evaluate('XLWAudio.prepare()')
            print('PASS native touch restores saved mute/zero volume through explicit enable control',flush=True)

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




