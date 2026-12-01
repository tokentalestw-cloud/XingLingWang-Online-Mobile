"""Original procedural sound design. Build-only dependencies: numpy, scipy, lameenc.
No borrowed recordings; generated cues are used only as presentation assets.
"""
from pathlib import Path
import argparse,json,sys,wave,math,re
import numpy as np
from scipy.signal import butter,sosfilt
ROOT=Path(__file__).resolve().parents[1];SR=44100
parser=argparse.ArgumentParser();parser.add_argument('--encoder-path',default=str(ROOT.parent/'audio-build-tools'));args=parser.parse_args();sys.path.insert(0,args.encoder_path)
import lameenc
rng=np.random.default_rng(7301)
def tone(freq,dur,amp=1,end=None,kind='bell'):
 t=np.arange(round(dur*SR))/SR
 if end is None:phase=2*np.pi*freq*t
 else:
  k=math.log(end/freq)/max(dur,.01);phase=2*np.pi*freq*np.expm1(k*t)/k if abs(k)>1e-8 else 2*np.pi*freq*t
 if kind=='bell':y=sum(a*np.sin(phase*r)*np.exp(-t*(i+1)*2.8)for i,(r,a)in enumerate([(1,1),(2.01,.24),(3.97,.09)]))
 elif kind=='warm':y=np.sin(phase)+.16*np.sin(2*phase)+.06*np.sin(3*phase)
 elif kind=='brass':y=sum(np.sin(phase*i)/i**1.6 for i in range(1,7))
 else:y=np.sin(phase)
 envelope=(1-np.exp(-t/.004))*np.exp(-t/max(dur*.42,.02))
 envelope*=np.minimum(1,np.maximum(0,(dur-t)/.018))
 return y*envelope*amp
def air(dur,amp=.3,lo=500,hi=5000,reverse=False):
 t=np.arange(round(dur*SR))/SR;n=rng.normal(0,1,len(t));n=sosfilt(butter(2,[lo,hi],btype='bandpass',fs=SR,output='sos'),n)
 env=np.sin(np.pi*np.clip(t/dur,0,1))**2 if reverse else (1-np.exp(-t/.004))*np.exp(-t/max(.02,dur*.22))
 return n*env*amp
def cue(duration,layers,room=.12):
 y=np.zeros(round((duration+.28)*SR))
 for at,sound in layers:
  start=round(at*SR);end=min(len(y),start+len(sound));y[start:end]+=sound[:end-start]
 dry=y.copy()
 for delay,level in [(.031,.22),(.067,.16),(.113,.11),(.179,.07),(.251,.035)]:
  n=round(delay*SR);y[n:]+=dry[:-n]*room*level*3
 y=sosfilt(butter(2,48,btype='highpass',fs=SR,output='sos'),y)
 y=sosfilt(butter(2,10000,btype='lowpass',fs=SR,output='sos'),y)
 y-=np.mean(y);y[:int(.002*SR)]*=np.linspace(0,1,int(.002*SR));y[-int(.025*SR):]*=np.linspace(1,0,int(.025*SR))
 return y
D=587.33;A=880.;FS=739.99
spec={}
def add(name,duration,layers,group='battle',family=None,gap=.18,priority=40,room=.12):spec[name]={'samples':cue(duration,layers,room),'group':group,'family':family or name,'gap':gap,'priority':priority}
add('click',.07,[(0,tone(520,.065,.7,340,'sine')),(0,air(.035,.16,1200,5500))],'ui','ui',.05,10,0)
add('select',.12,[(0,tone(D,.12,.55)),(.025,tone(A,.1,.2))],'ui','ui',.065,12,.05)
add('confirm',.23,[(0,tone(D,.2,.5)),(.06,tone(A,.18,.4))],'ui','ui',.09,15,.08)
add('cancel',.15,[(0,tone(440,.15,.4,330,'warm'))],'ui','ui',.09,10,.03)
add('error',.2,[(0,tone(294,.11,.5,260,'warm')),(.1,tone(220,.11,.35))],'ui','error',.7,50,.03)
add('draw',.18,[(0,air(.09,.24,600,2100)),(.035,air(.10,.16,700,2400)),(.025,tone(660,.11,.06,kind='sine'))],family='draw',gap=.13,priority=30,room=0)
add('move',.14,[(0,air(.09,.12,450,1600)),(.025,tone(390,.09,.14,kind='sine'))],family='movement',gap=.16,priority=22,room=0)
add('tap',.12,[(0,tone(330,.10,.16,kind='sine')),(0,air(.045,.08,400,1300))],family='movement',gap=.12,priority=22,room=0)
add('stand',.14,[(0,tone(440,.11,.13,kind='sine')),(0,air(.05,.08,500,1500))],family='movement',gap=.12,priority=22,room=0)
add('summon',.65,[(0,air(.35,.23,150,2200,True)),(.07,tone(105,.4,.6,58,'sine')),(.12,tone(D,.45,.35)),(.2,tone(A,.45,.2))],family='summon',gap=.18,priority=50,room=.3)
add('tribute',1.15,[(0,air(.35,.25,200,2600,True)),(.14,tone(92,.7,.8,46,'sine')),(.16,air(.25,.24,400,3000)),(.22,tone(294,.7,.35,kind='brass')),(.36,tone(D,.8,.3)),(.46,tone(A,.7,.22))],family='summon',gap=.55,priority=75,room=.45)
add('declare',.27,[(0,air(.2,.32,900,4800,True)),(.1,tone(330,.15,.2,470,'warm'))],family='declare',gap=.18,priority=38,room=.05)
add('attack',.38,[(0,air(.1,.5,500,4000,True)),(.06,tone(150,.28,.95,48,'sine')),(.065,air(.13,.55,500,3800)),(.08,tone(320,.19,.2,100,'warm'))],family='impact',gap=.12,priority=75,room=.1)
add('shield',.5,[(0,air(.055,.2,1000,6500)),(0,tone(165,.17,.55,90,'sine')),(.01,tone(920,.44,.55)),(.012,tone(1387,.34,.18))],family='impact',gap=.13,priority=75,room=.2)
add('destroy',.52,[(0,tone(130,.35,.7,43,'sine')),(0,air(.21,.52,300,5200)),(.045,tone(680,.22,.16,310)),(.09,air(.18,.16,2200,7000)),(.14,tone(1330,.18,.08))],family='departure',gap=.16,priority=65,room=.18)
add('grave',.32,[(0,air(.2,.25,400,2600)),(.025,tone(170,.25,.35,80,'warm'))],family='departure',gap=.18,priority=25,room=.06)
add('exile',.6,[(0,air(.48,.28,700,6000,True)),(.01,tone(220,.5,.38,1100,'sine')),(.2,tone(1175,.33,.18))],family='departure',gap=.2,priority=50,room=.32)
add('recover',.38,[(0,air(.18,.3,1300,4800,True)),(.065,tone(440,.24,.3)),(.14,tone(659,.25,.26))],family='draw',gap=.16,priority=32,room=.15)
add('equip',.32,[(0,tone(380,.1,.4,190,'warm')),(.03,air(.055,.2,1800,5500)),(.05,tone(1175,.22,.3)),(.08,tone(1762,.2,.1))],family='equip',gap=.2,priority=45,room=.14)
add('spell',.78,[(0,air(.38,.23,1300,6000,True)),(.055,tone(D,.55,.38)),(.135,tone(FS,.52,.28)),(.21,tone(A,.54,.23)),(.29,tone(1175,.45,.14))],family='magic',gap=.22,priority=55,room=.4)
add('counter',.48,[(0,air(.15,.37,1200,5500,True)),(.13,tone(135,.25,.7,60,'sine')),(.135,air(.13,.4,500,4200)),(.17,tone(1175,.25,.23,880))],family='magic',gap=.2,priority=85,room=.2)
add('effect',.34,[(0,tone(740,.3,.35)),(.06,tone(1175,.27,.14))],family='magic',gap=.6,priority=32,room=.26)
add('trophy',1.05,[(0,tone(147,.75,.4)),(.03,air(.16,.2,1400,6500)),(.1,tone(D,.7,.3)),(.2,tone(A,.65,.23)),(.34,tone(1175,.6,.17))],family='magic',gap=.5,priority=65,room=.42)
add('field',1.15,[(0,air(.55,.16,300,3400,True)),(.08,tone(147,.85,.4)),(.17,tone(294,.8,.3)),(.25,tone(440,.75,.22)),(.34,tone(D,.7,.15))],family='magic',gap=.5,priority=58,room=.5)
add('callGame',.85,[(0,tone(D,.5,.4)),(.16,tone(A,.5,.32)),(.32,tone(1175,.5,.25))],'ui','attention',1.2,90,.3)
add('phase',.3,[(0,tone(440,.23,.32)),(.08,tone(D,.25,.25))],'ui','stage',.35,40,.2)
add('turn',.65,[(0,tone(294,.4,.4)),(.1,tone(440,.45,.3)),(.2,tone(D,.45,.25))],'ui','stage',.55,55,.3)
add('enemyTurn',.47,[(0,tone(440,.3,.3)),(.13,tone(294,.34,.3))],'ui','stage',.55,48,.22)
add('score',.28,[(0,tone(FS,.2,.34)),(.07,tone(A,.22,.24))],family='score',gap=.65,priority=35,room=.15)
add('coin',.3,[(0,tone(A,.16,.4)),(.06,tone(1175,.22,.2)),(.13,tone(1762,.17,.07))],family='score',gap=.2,priority=40,room=.1)
add('timeWarning',.35,[(0,tone(660,.085,.35)),(.16,tone(660,.085,.35))],'ui','warning',.6,90,.04)
add('charge',.35,[(0,tone(170,.26,.35,420,'warm')),(.12,tone(880,.2,.16))],family='energy',gap=.22,priority=30,room=.1)
add('spend',.2,[(0,tone(350,.17,.4,140,'warm')),(0,air(.075,.2,800,2700))],family='energy',gap=.2,priority=25,room=.05)
add('wheel',.6,[(i*.055,tone(350+i*20,.04,.4,240,'warm'))for i in range(8)],family='wheel',gap=.5,priority=35,room=.04)
add('yuki',2.2,[(0,air(.8,.15,2500,7500,True)),(.05,tone(D,1.3,.35)),(.23,tone(A,1.2,.23)),(.44,tone(1175,1.2,.2)),(.67,tone(1480,1,.12)),(.9,tone(1762,1,.08))],family='summon',gap=1.2,priority=85,room=.65)
add('candy',1.85,[(i*.13,tone(f,.65,.28 if i<4 else .16))for i,f in enumerate([D,FS,A,1175,988,A,1175])],family='summon',gap=1.2,priority=85,room=.35)
add('annie',2.05,[(0,air(.7,.3,200,3500,True)),(.12,tone(110,.6,.5,55,'sine')),(.2,tone(330,.6,.22,kind='brass')),(.4,tone(440,.7,.22)),(.62,tone(659,.65,.17)),(.82,air(.35,.12,2400,7000))],family='summon',gap=1.2,priority=85,room=.32)
add('emperor',2.8,[(0,air(.65,.17,400,3000,True)),(.14,tone(73,.9,.6,41,'sine')),(.28,tone(147,1.2,.3,kind='brass')),(.57,tone(220,1.15,.22,kind='brass')),(.85,tone(294,1.2,.2)),(1.35,tone(92,.4,.4,46,'sine')),(1.95,tone(92,.5,.32,46,'sine'))],family='summon',gap=1.6,priority=85,room=.5)
add('victory',2.9,[(0,tone(147,1.8,.35)),(0,tone(294,1.6,.3)),(.1,tone(370,1.5,.2)),(.2,tone(440,1.5,.22)),(.35,tone(D,1.4,.24)),(.57,tone(FS,1.35,.2)),(.8,tone(A,1.65,.18)),(1.05,tone(1175,1.5,.14))],family='result',gap=3,priority=100,room=.6)
add('defeat',2.3,[(0,tone(294,1.1,.3)),(.25,tone(262,1.05,.25)),(.5,tone(220,1.15,.25)),(.8,tone(147,1.3,.25))],family='result',gap=3,priority=100,room=.4)
# A never-played calibration transient aligns MP3 decoder padding across sample rates.
preamble=np.zeros(round(.28*SR));sync=round(.065*SR);preamble[sync]=.82;preamble[sync+1]=-.65
parts=[preamble];offset=len(preamble)/SR;cues={};stats={}
for name,item in spec.items():
 y=item.pop('samples');peak=float(np.max(np.abs(y)));rms=float(np.sqrt(np.mean(y*y)))
 cap=.48 if item['group']=='ui' else .72;target=.07 if name in ['draw','move','tap','stand'] else .09 if item['group']=='ui' else .15
 y*=min(cap/max(peak,1e-9),target/max(rms,1e-9));stats[name]={'peak':float(np.max(np.abs(y))),'rms':float(np.sqrt(np.mean(y*y))),'dc':float(np.mean(y))}
 cues[name]={'offset':round(offset,6),'duration':round(len(y)/SR,6),**item}
 parts.extend([y,np.zeros(round(.08*SR))]);offset+=(len(y)/SR)+.08
pcm=np.concatenate(parts);samples=np.int16(np.clip(pcm,-1,1)*32767)
raw=ROOT/'art_sources/audio';raw.mkdir(parents=True,exist_ok=True)
with wave.open(str(raw/'astral_sfx.wav'),'wb')as out:out.setnchannels(1);out.setsampwidth(2);out.setframerate(SR);out.writeframes(samples.tobytes())
enc=lameenc.Encoder();enc.set_bit_rate(128);enc.set_in_sample_rate(SR);enc.set_channels(1);enc.set_quality(2)
out=ROOT/'static/audio';out.mkdir(parents=True,exist_ok=True);(out/'astral_sfx.mp3').write_bytes(enc.encode(samples.tobytes())+enc.flush())
manifest={'version':'astral-studio-v1','url':'/static/audio/astral_sfx.mp3?v=20261201-fusion-polish-v1','sampleRate':SR,'syncTime':sync/SR,'syncSearch':.18,'duration':len(samples)/SR,'cues':cues}
(out/'astral_sfx.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
(raw/'measurements.json').write_text(json.dumps(stats,indent=2)+'\n',encoding='utf-8')
module=ROOT/'static/astral_audio.js'
if module.exists():
 code=module.read_text(encoding='utf-8');pattern=r'(/\* AUDIO_SPRITE_BEGIN \*/).*?(/\* AUDIO_SPRITE_END \*/)'
 code,n=re.subn(pattern,lambda m:m[1]+json.dumps(manifest,separators=(',',':'))+m[2],code,flags=re.S)
 if n:module.write_text(code,encoding='utf-8')
preview=np.concatenate([np.concatenate([np.zeros(round(.35*SR)),pcm[round(cues[n]['offset']*SR):round((cues[n]['offset']+cues[n]['duration'])*SR)]])for n in ['click','draw','summon','tribute','spell','counter','attack','shield','destroy','equip','yuki','emperor','candy','annie','victory']])
enc=lameenc.Encoder();enc.set_bit_rate(128);enc.set_in_sample_rate(SR);enc.set_channels(1);enc.set_quality(2);(ROOT.parent/'astral-audio-preview.mp3').write_bytes(enc.encode(np.int16(preview*32767).tobytes())+enc.flush())
print('Built',len(cues),'original cues;',round(len(samples)/SR,2),'seconds;', (out/'astral_sfx.mp3').stat().st_size,'bytes; max cue peak',max(s['peak']for s in stats.values()))
