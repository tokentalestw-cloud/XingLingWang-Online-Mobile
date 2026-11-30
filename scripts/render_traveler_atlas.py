"""Bake the code-native 3D traveler into a transparent walking atlas (no runtime GPU)."""
import asyncio,base64,io,json,subprocess,tempfile,time,urllib.request
from pathlib import Path
import websockets
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
CHROME=Path('C:/Program Files/Google/Chrome/Application/chrome.exe')
async def bake(url):
    async with websockets.connect(url,max_size=30_000_000) as ws:
        counter=0
        async def call(method,**params):
            nonlocal counter
            counter+=1;idx=counter
            await ws.send(json.dumps({'id':idx,'method':method,'params':params}))
            while True:
                reply=json.loads(await ws.recv())
                if reply.get('id')==idx:
                    if 'error' in reply:raise RuntimeError(reply)
                    return reply['result']
        await call('Runtime.evaluate',expression=(ROOT/'static/traveler_figure.js').read_text(encoding='utf-8-sig'))
        result=await call('Runtime.evaluate',expression="""(()=>{
          const sheet=document.createElement('canvas');sheet.width=960;sheet.height=2520;
          const ctx=sheet.getContext('2d'),frame=document.createElement('canvas');frame.width=240;frame.height=360;
          for(let i=0;i<25;i++){
            const step=i===0?0:((i-1)%12)/12*Math.PI*2;
            XLWTravelerFigure.paint(frame,step,i<=12?-.4:.4,i!==0,true);
            ctx.drawImage(frame,(i%4)*240,Math.floor(i/4)*360);
          }
          return sheet.toDataURL('image/png').split(',')[1];
        })()""",returnByValue=True)
        if 'exceptionDetails' in result:raise RuntimeError(result)
        image=Image.open(io.BytesIO(base64.b64decode(result['result']['value'])))
        out=ROOT/'static/traveler_figure.webp';image.save(out,'WEBP',quality=94,method=6)
        print('Rendered 25 shaded mesh poses:',out,'bytes:',out.stat().st_size)
with tempfile.TemporaryDirectory() as profile:
    process=subprocess.Popen([str(CHROME),'--headless','--disable-gpu','--remote-debugging-port=19173',f'--user-data-dir={profile}','about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    try:
        for _ in range(50):
            try:
                with urllib.request.urlopen('http://127.0.0.1:19173/json/list',timeout=2) as response:tabs=json.load(response)
                if tabs:break
            except OSError:time.sleep(.1)
        else:raise RuntimeError('Browser did not start')
        asyncio.run(bake(tabs[0]['webSocketDebuggerUrl']))
    finally:process.terminate();process.wait(timeout=10)
