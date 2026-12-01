"""Original 108 BPM warm celestial battle loop; build-only numpy/scipy/lameenc."""
from pathlib import Path
import sys,json,wave
sys.stdout.reconfigure(encoding='utf-8')
import numpy as np
from scipy.signal import butter,sosfilt
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT.parent/'audio-build-tools'))
import lameenc
SR=32000;BEAT=5/9;DURATION=96*BEAT;N=round(DURATION*SR)
y=np.zeros((N,2));rng=np.random.default_rng(120172)
def add(at,signal,pan=0):
 idx=(round(at*SR)+np.arange(len(signal)))%N
 for ch,gain in enumerate([np.sqrt((1-pan)/2),np.sqrt((1+pan)/2)]):np.add.at(y[:,ch],idx,signal*gain)
def note(midi,duration,kind,level):
 t=np.arange(round(duration*SR))/SR;f=440*2**((midi-69)/12)
 if kind=='pad':
  s=sum(np.sin(2*np.pi*f*(1+detune)*t+phase)*weight for detune,phase,weight in [(-.0012,.7,.42),(0,0,.5),(.0013,1.2,.42)])+.08*np.sin(4*np.pi*f*t)
  env=np.sin(np.pi*np.clip(t/duration,0,1))**1.6
 elif kind=='strings':
  phase=2*np.pi*f*t+.012*np.sin(2*np.pi*4.5*t)
  s=np.sin(phase)+.22*np.sin(phase*2)+.07*np.sin(phase*3)
  env=(1-np.exp(-t/.018))*np.minimum(1,(duration-t)/.075)*np.exp(-t/.32)
 elif kind=='felt':
  s=sum(a*np.sin(2*np.pi*f*r*t)*np.exp(-t*k) for r,a,k in [(1,1,.65),(2.001,.25,1.2),(3.997,.08,2.6)])
  env=(1-np.exp(-t/.012))*np.exp(-t/1.6)*np.minimum(1,(duration-t)/.16)
 else:
  s=np.sin(2*np.pi*f*t)+.18*np.sin(2*np.pi*f*2.005*t)*np.exp(-t*2)
  env=(1-np.exp(-t/.025))*np.exp(-t/1.3)*np.minimum(1,(duration-t)/.2)
 return s*env*level
# Twenty-four bars: warm rhythmic strings, rounded drums and a restrained melodic lead.
chords=[[40,47,54,59,66],[36,43,50,55,62],[43,50,57,59,66],[38,45,52,57,64],
        [40,47,54,59,66],[36,43,50,55,62],[33,45,52,59,64],[35,47,54,58,66],
        [36,43,50,59,64],[38,45,52,57,64],[33,45,52,59,64],[35,47,54,58,66]]
for section,chord in enumerate(chords):
 at=section*8*BEAT
 for i,m in enumerate(chord):add(at-.65,note(m,8*BEAT+1.3,'pad',.027 if i else .034),(-1)**i*.32)
 add(at,note(chord[0],5.5,'felt',.065),-.08)
 for step in [0,3,5,8,11,14]:
  midi=chord[[1,2,3,2,4,3][[0,3,5,8,11,14].index(step)]]+12
  add(at+step*.5*BEAT,note(midi,3.2,'felt',.029),-.45 if step%2 else .45)
# Eighth-note string ostinato supplies energy without bright saw waves or sharp cymbals.
for section,chord in enumerate(chords):
 at=section*8*BEAT
 for step in range(16):
  add(at+step*.5*BEAT,note(chord[1+step%3]+12,.38,'strings',.038 if step%4==0 else .026),-.25 if step%2 else .25)
 for beat in range(8):
  t=np.arange(round(.3*SR))/SR
  kick=np.sin(2*np.pi*(55*t+45*.035*(1-np.exp(-t/.035))))*(1-np.exp(-t/.004))*np.exp(-t/.07)
  if beat%2==0:add(at+beat*BEAT,kick*.09)
  if beat%2:
   t=np.arange(round(.22*SR))/SR
   drum=sosfilt(butter(2,[170,2300],btype='bandpass',fs=SR,output='sos'),rng.normal(0,1,len(t)))
   drum*=np.sin(np.pi*np.minimum(1,t/.22))**2*np.exp(-t/.07)
   add(at+beat*BEAT,drum*.065,.12)
  add(at+beat*BEAT,note(chord[0]+12,.42,'felt',.035),-.1)
# Original answering motif; glass lead is kept in a warmer octave.

melodies=[[(2,76),(3.5,78),(5,83)],[(2.5,79),(5,74)],[(1.5,78),(4,76),(6,71)],[(3,74),(5.5,78)],
          [(2,76),(4,79),(6,83)],[(2.5,81),(5.5,79)],[(2,78),(4.5,76)],[(2,75),(5,78),(6.5,71)],[(1,76),(3,79),(5,83),(6.5,81)],[(2,78),(4,81),(6,78)],[(1.5,76),(3.5,79),(6,76)],[(2,75),(4.5,78),(6.5,71)]]
for bar,phrase in enumerate(melodies):
 for beat,midi in phrase:add(bar*8*BEAT+beat*BEAT,note(midi-12,2.1,'glass',.042),np.sin(bar)*.4)
# Circular stereo reflections preserve tails across the exact loop boundary.
dry=y.copy()
for delay,gain in [(.19,.16),(.37,.13),(.61,.10),(.97,.07),(1.43,.04)]:y+=np.roll(dry[:,::-1],round(delay*SR),axis=0)*gain
y=sosfilt(butter(2,5200,fs=SR,output='sos'),np.concatenate([y,y]),axis=0)[-N:]
y-=y.mean(axis=0);y*=min(.6/np.max(np.abs(y)),.105/np.sqrt(np.mean(y*y)))
# Calibration never plays. Exact loop start/end compensate browser MP3 encoder delay.
preamble=np.zeros((round(.28*SR),2));sync=round(.065*SR);preamble[sync]=.85;preamble[-round(.12*SR):]=y[-round(.12*SR):]
pcm=np.concatenate([preamble,y,y[:round(.15*SR)]]);samples=np.int16(np.clip(pcm,-1,1)*32767)
out=ROOT/'static/audio';raw=ROOT/'art_sources/audio';out.mkdir(exist_ok=True);raw.mkdir(exist_ok=True)
enc=lameenc.Encoder();enc.set_bit_rate(128);enc.set_in_sample_rate(SR);enc.set_channels(2);enc.set_quality(2)
(out/'star_altar_theme.mp3').write_bytes(enc.encode(samples.tobytes())+enc.flush())
# Listening copy excludes calibration, fades in/out for standalone audition only.
preview=y.copy();fade=round(1.5*SR);preview[:fade]*=np.linspace(0,1,fade)[:,None];preview[-fade:]*=np.linspace(1,0,fade)[:,None]
enc=lameenc.Encoder();enc.set_bit_rate(128);enc.set_in_sample_rate(SR);enc.set_channels(2);enc.set_quality(2)
(ROOT.parent/'星環祭壇-背景樂.mp3').write_bytes(enc.encode(np.int16(preview*32767).tobytes())+enc.flush())
meta={'title':'星環祭壇・群星交鋒','bpm':108,'duration':N/SR,'offset':.28,'syncTime':sync/SR,'sampleRate':SR,'peak':float(np.max(np.abs(y))),'rms':float(np.sqrt(np.mean(y*y))),'seamDelta':float(np.max(np.abs(y[0]-y[-1])))}
(out/'star_altar_theme.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(meta, 'bytes', (out/'star_altar_theme.mp3').stat().st_size)
