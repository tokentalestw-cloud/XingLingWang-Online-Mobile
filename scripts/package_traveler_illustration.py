"""Package original generated illustration without resampling; preserve alpha.
Only format conversion and frame-bound metadata; does not redraw/edit the artwork.
"""
from pathlib import Path
import json,re
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
source=ROOT/'art_sources/traveler_illustrated.png'
im=Image.open(source)
assert im.mode=='RGBA' and im.width%4==0 and im.height%2==0
w,h=im.width//4,im.height//2
frames=[]
for i in range(8):
 x,y=(i%4)*w,(i//4)*h
 alpha=im.getchannel('A').crop((x,y,x+w,y+h))
 bounds=alpha.point(lambda a:255 if a>16 else 0).getbbox()
 assert bounds and bounds[0]>0 and bounds[1]>0 and bounds[2]<w and bounds[3]<h,'Clipped/empty sprite'
 l,t,r,b=bounds
 frames.append([x+l-2,y+t-2,r-l+4,b-t+4])
out=ROOT/'static/traveler_illustrated.webp'
im.save(out,'WEBP',quality=93,method=6,exact=True)
meta={'width':im.width,'height':im.height,'frames':frames}
(ROOT/'art_sources/traveler_illustrated.frames.json').write_text(json.dumps(meta,indent=2)+'\n',encoding='utf-8')
module=ROOT/'static/traveler_figure.js'
if module.exists():
 code=module.read_text(encoding='utf-8')
 pattern=r'(/\* PACKAGED_FRAMES_BEGIN \*/).*?(/\* PACKAGED_FRAMES_END \*/)'
 code,count=re.subn(pattern,lambda m:m[1]+json.dumps(frames,separators=(',',':'))+m[2],code,flags=re.S)
 assert count==1,'Missing atlas metadata markers'
 module.write_text(code,encoding='utf-8')
print('Transparent atlas:',im.size,'bytes:',out.stat().st_size,'bounds:',frames)
