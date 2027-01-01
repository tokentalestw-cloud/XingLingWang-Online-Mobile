/* Original Astral sound palette: cached audio sprites, bounded mixer, presentation only. */
(function(global){
  'use strict';
  const BANK = {
    click: {group:'ui',gap:.065,notes:[[640,.045,.12,0,'sine',520]]},
    select: {group:'ui',gap:.08,notes:[[587,.09,.07],[880,.09,.035,.025]]},
    draw: {gap:.13,noise:[.07,.012,1200],notes:[[660,.10,.025]]},
    move: {gap:.16,noise:[.06,.01,900],notes:[[392,.08,.02]]},
    tap: {gap:.12,notes:[[330,.1,.025]]},
    stand: {gap:.12,notes:[[440,.11,.025]]},
    summon: {gap:.18,noise:[.09,.06,700],notes:[[145,.22,.16,0,'sine',82],[440,.22,.065,.025],[587,.3,.045,.06]]},
    emperor: {gap:1.5,noise:[.42,.055,1600],notes:[[73,1.65,.085,0,'sine',55],[220,1.3,.045,.5],[294,1.4,.04,.8],[92,.25,.065,1.25,'sine',46],[92,.3,.06,2.05,'sine',46]]},
    annie: {gap:1.2,noise:[.38,.035,1200],notes:[[165,.55,.055,0,'sine',82],[330,.45,.035,.12,'triangle'],[494,.65,.03,.28],[659,.8,.025,.45]]},
    candy: {gap:1.2,notes:[[659,.45,.04,0,'sine'],[880,.55,.035,.12],[1175,.65,.03,.27],[1319,.75,.02,.42],[784,.8,.025,.66]]},
    yuki: {gap:.8,noise:[.28,.025,3200],notes:[[587,.65,.055],[880,.75,.045,.1],[1175,.8,.03,.22],[740,.65,.025,.4],[147,.65,.035]]},
    tribute: {gap:.45,notes:[[147,.48,.14],[294,.4,.075,.03,'triangle'],[440,.42,.065,.09],[587,.5,.05,.15],[880,.5,.035,.22]]},
    spell: {gap:.26,noise:[.28,.035,2600],notes:[[587,.3,.07],[740,.3,.055,.065],[880,.36,.045,.13],[1175,.4,.025,.2]]},
    field: {gap:.5,notes:[[147,.65,.10,0,'sine',220],[294,.6,.06,.08],[440,.65,.04,.15],[587,.6,.025,.23]]},
    coin: {gap:.2,notes:[[880,.1,.075],[1175,.17,.045,.075],[1480,.2,.02,.14]]},
    attack: {gap:.14,noise:[.16,.09,1100],notes:[[220,.21,.13,0,'triangle',85],[96,.24,.13,0,'sine',52]]},
    destroy: {gap:.18,noise:[.24,.10,1500],notes:[[330,.23,.08,0,'triangle',92],[110,.25,.08]]},
    shield: {gap:.18,noise:[.1,.045,2100],notes:[[880,.19,.07,0,'triangle',660],[587,.3,.055]]},
    phase: {gap:.4,notes:[[440,.19,.07],[587,.25,.055,.07]]},
    turn: {gap:.65,notes:[[294,.24,.07],[440,.26,.065,.07],[587,.4,.055,.15]]},
    enemyTurn: {gap:.65,notes:[[440,.2,.055],[294,.32,.06,.1]]},
    score: {gap:.8,notes:[[740,.17,.04],[880,.22,.035,.06]]},
    victory: {gap:2.5,result:true,notes:[[294,.5,.085],[440,.5,.075,.12],[587,.65,.07,.25],[740,.7,.055,.4],[880,1,.05,.56],[1175,.9,.025,.75]]},
    defeat: {gap:2.5,result:true,notes:[[294,.5,.08],[262,.5,.065,.18],[220,.65,.055,.36],[147,.9,.07,.56]]}
  };
  const SPRITE=/* AUDIO_SPRITE_BEGIN */{"version":"astral-studio-v1","url":"/static/audio/astral_sfx.mp3?v=20261201-fusion-polish-v1","sampleRate":44100,"syncTime":0.06498866213151927,"syncSearch":0.18,"duration":43.37,"cues":{"click":{"offset":0.28,"duration":0.35,"group":"ui","family":"ui","gap":0.05,"priority":10},"select":{"offset":0.71,"duration":0.4,"group":"ui","family":"ui","gap":0.065,"priority":12},"confirm":{"offset":1.19,"duration":0.51,"group":"ui","family":"ui","gap":0.09,"priority":15},"cancel":{"offset":1.78,"duration":0.43,"group":"ui","family":"ui","gap":0.09,"priority":10},"error":{"offset":2.29,"duration":0.48,"group":"ui","family":"error","gap":0.7,"priority":50},"draw":{"offset":2.85,"duration":0.46,"group":"battle","family":"draw","gap":0.13,"priority":30},"move":{"offset":3.39,"duration":0.42,"group":"battle","family":"movement","gap":0.16,"priority":22},"tap":{"offset":3.89,"duration":0.4,"group":"battle","family":"movement","gap":0.12,"priority":22},"stand":{"offset":4.37,"duration":0.42,"group":"battle","family":"movement","gap":0.12,"priority":22},"summon":{"offset":4.87,"duration":0.93,"group":"battle","family":"summon","gap":0.18,"priority":50},"tribute":{"offset":5.88,"duration":1.43,"group":"battle","family":"summon","gap":0.55,"priority":75},"declare":{"offset":7.39,"duration":0.55,"group":"battle","family":"declare","gap":0.18,"priority":38},"attack":{"offset":8.02,"duration":0.66,"group":"battle","family":"impact","gap":0.12,"priority":75},"shield":{"offset":8.76,"duration":0.78,"group":"battle","family":"impact","gap":0.13,"priority":75},"destroy":{"offset":9.62,"duration":0.8,"group":"battle","family":"departure","gap":0.16,"priority":65},"grave":{"offset":10.5,"duration":0.6,"group":"battle","family":"departure","gap":0.18,"priority":25},"exile":{"offset":11.18,"duration":0.88,"group":"battle","family":"departure","gap":0.2,"priority":50},"recover":{"offset":12.14,"duration":0.66,"group":"battle","family":"draw","gap":0.16,"priority":32},"equip":{"offset":12.88,"duration":0.6,"group":"battle","family":"equip","gap":0.2,"priority":45},"spell":{"offset":13.56,"duration":1.06,"group":"battle","family":"magic","gap":0.22,"priority":55},"counter":{"offset":14.7,"duration":0.76,"group":"battle","family":"magic","gap":0.2,"priority":85},"effect":{"offset":15.54,"duration":0.62,"group":"battle","family":"magic","gap":0.6,"priority":32},"trophy":{"offset":16.24,"duration":1.33,"group":"battle","family":"magic","gap":0.5,"priority":65},"field":{"offset":17.65,"duration":1.43,"group":"battle","family":"magic","gap":0.5,"priority":58},"callGame":{"offset":19.16,"duration":1.13,"group":"ui","family":"attention","gap":1.2,"priority":90},"phase":{"offset":20.37,"duration":0.58,"group":"ui","family":"stage","gap":0.35,"priority":40},"turn":{"offset":21.03,"duration":0.93,"group":"ui","family":"stage","gap":0.55,"priority":55},"enemyTurn":{"offset":22.04,"duration":0.75,"group":"ui","family":"stage","gap":0.55,"priority":48},"score":{"offset":22.87,"duration":0.56,"group":"battle","family":"score","gap":0.65,"priority":35},"coin":{"offset":23.51,"duration":0.58,"group":"battle","family":"score","gap":0.2,"priority":40},"timeWarning":{"offset":24.17,"duration":0.63,"group":"ui","family":"warning","gap":0.6,"priority":90},"charge":{"offset":24.88,"duration":0.63,"group":"battle","family":"energy","gap":0.22,"priority":30},"spend":{"offset":25.59,"duration":0.48,"group":"battle","family":"energy","gap":0.2,"priority":25},"wheel":{"offset":26.15,"duration":0.88,"group":"battle","family":"wheel","gap":0.5,"priority":35},"yuki":{"offset":27.11,"duration":2.48,"group":"battle","family":"summon","gap":1.2,"priority":85},"candy":{"offset":29.67,"duration":2.13,"group":"battle","family":"summon","gap":1.2,"priority":85},"annie":{"offset":31.88,"duration":2.33,"group":"battle","family":"summon","gap":1.2,"priority":85},"emperor":{"offset":34.29,"duration":3.08,"group":"battle","family":"summon","gap":1.6,"priority":85},"victory":{"offset":37.45,"duration":3.18,"group":"battle","family":"result","gap":3,"priority":100},"defeat":{"offset":40.71,"duration":2.58,"group":"battle","family":"result","gap":3,"priority":100}}}/* AUDIO_SPRITE_END */;
  for(const [name,cue]of Object.entries(SPRITE.cues))BANK[name]={notes:[[523,.13,.06]],...(BANK[name]||{}),...cue};
  const clamp=(v,fallback=.65)=>v==null||v===''||!Number.isFinite(Number(v))?fallback:Math.max(0,Math.min(1,Number(v)));
  function createEngine(ctx,settings,{offline=false}={}){
    const master=ctx.createGain(),tone=ctx.createBiquadFilter(),highpass=ctx.createBiquadFilter(),compressor=ctx.createDynamicsCompressor();
    const buses={ui:ctx.createGain(),battle:ctx.createGain(),music:ctx.createGain()};
    highpass.type='highpass';highpass.frequency.value=48;highpass.Q.value=.5;
    tone.type='lowpass';tone.frequency.value=settings.mode==='soft'?4800:10000;tone.Q.value=.45;
    compressor.threshold.value=-10;compressor.knee.value=12;compressor.ratio.value=6;compressor.attack.value=.003;compressor.release.value=.16;
    for(const bus of Object.values(buses))bus.connect(highpass);highpass.connect(tone);tone.connect(compressor);compressor.connect(master);
    if(ctx.createWaveShaper){const limiter=ctx.createWaveShaper(),curve=new Float32Array(2048);for(let i=0;i<curve.length;i++){const x=i*2/(curve.length-1)-1;curve[i]=.95*Math.tanh(x/.95);}limiter.curve=curve;limiter.oversample='2x';master.connect(limiter);limiter.connect(ctx.destination);}else master.connect(ctx.destination);
    master.gain.value=settings.enabled?clamp(settings.volume)*(settings.mode==='soft'?.68:.85):0;buses.ui.gain.value=clamp(settings.ui,.55);buses.battle.gain.value=clamp(settings.battle,.85);buses.music.gain.value=settings.musicEnabled===false?0:clamp(settings.music,.32);
    const active=new Set(),last=new Map(),families=new Map(),keys=new Map();let resultUntil=0,buffer=null,trim=0,serial=0;
    const stats={played:0,dropped:0,peakVoices:0,spritePlays:0,fallbackPlays:0,byType:{}};
    const noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.35),ctx.sampleRate);let seed=7301;const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++){seed=seed*16807%2147483647;samples[i]=(seed/2147483647*2-1);}
    function setVolume(){const now=ctx.currentTime;for(const [param,value]of [[master.gain,settings.enabled?clamp(settings.volume)*(settings.mode==='soft'?.68:.85):0],[buses.ui.gain,clamp(settings.ui,.55)],[buses.battle.gain,clamp(settings.battle,.85)],[buses.music.gain,settings.musicEnabled===false?0:clamp(settings.music,.32)]]){param.cancelScheduledValues(now);param.setTargetAtTime(value,now,.012);}tone.frequency.setTargetAtTime(settings.mode==='soft'?4800:10000,now,.02);}
    function release(entry,immediate=true){if(!active.has(entry))return;active.delete(entry);
      if(!immediate&&ctx.state==='running'){try{entry.gain.gain.cancelScheduledValues(ctx.currentTime);entry.gain.gain.setTargetAtTime(.0001,ctx.currentTime,.006);entry.source.stop(ctx.currentTime+.035);return;}catch(_){}}
      try{entry.source.stop();}catch(_){}entry.cleanup();
    }
    function stop(immediate=true){for(const e of [...active])release(e,immediate);last.clear();families.clear();keys.clear();resultUntil=0;}
    function voice(source,level,start,duration,item,filter,flat=false){
      const envelope=ctx.createGain(),nodes=[source,envelope];
      if(filter){nodes.push(filter);source.connect(filter);filter.connect(envelope);}else source.connect(envelope);
      envelope.connect(buses[item.group==='ui'?'ui':'battle']);
      envelope.gain.setValueAtTime(0,start);envelope.gain.linearRampToValueAtTime(level,start+.004);
      if(flat)envelope.gain.setValueAtTime(level,start+Math.max(.006,duration-.025));
      else envelope.gain.exponentialRampToValueAtTime(.0001,start+Math.max(.012,duration-.015));
      envelope.gain.linearRampToValueAtTime(0,start+duration);
      let cleaned=false;const entry={source,gain:envelope,priority:item.priority,family:item.family,type:item.type,preview:!!item.preview,cleanup(){if(cleaned)return;cleaned=true;active.delete(entry);source.onended=null;for(const node of nodes)try{node.disconnect();}catch(_){}}};
      active.add(entry);source.onended=entry.cleanup;return entry;
    }
    function setBank(decoded){
      if(!decoded||!decoded.getChannelData||decoded.duration<SPRITE.duration-.15)return false;
      const channel=decoded.getChannelData(0),limit=Math.min(channel.length,Math.round(SPRITE.syncSearch*decoded.sampleRate));let peak=0,at=0;
      for(let i=0;i<limit;i++)if(Math.abs(channel[i])>peak){peak=Math.abs(channel[i]);at=i;}
      const alignment=at/decoded.sampleRate-SPRITE.syncTime;
      if(peak<.15||Math.abs(alignment)>.07)return false;
      buffer=decoded;trim=alignment;return true;
    }
    function play(type,options={}){
      const base=BANK[type],item=base?{...base,type,...(options.preview?{priority:25,family:'preview:'+base.family,preview:true}:{})}:null,now=ctx.currentTime,key=options.preview?'preview:'+type:type,fail=()=>{stats.dropped++;return false;};
      if(!item||!settings.enabled||clamp(settings.volume)===0||clamp(settings[item.group==='ui'?'ui':'battle'],.7)===0||(!offline&&ctx.state!=='running'))return false;
      if(now-(last.get(key)??-100)<item.gap||!options.preview&&now<resultUntil)return fail();
      const family=families.get(item.family);
      if(family&&now-family.time<(family.type==='tribute'?.65:family.priority>=85&&item.family==='summon'?1.5:.095)&&item.priority<=family.priority)return fail();
      if(options.key){const prior=keys.get(options.key);if(prior&&now-prior.time<(options.dedupeMs||1200)/1000&&item.priority<=prior.priority)return fail();}
      const sampled=!!buffer,count=sampled?1:item.notes.length+(item.noise?1:0);
      if(!options.preview&&(item.result||item.family==='result')){stop(false);resultUntil=now+(sampled?Math.min(3.2,item.duration):1.8);}
      if(family&&item.priority>family.priority&&now-family.time<.5)for(const e of [...active])if(e.family===item.family)release(e,false);
      while(active.size+count>24){const candidates=[...active].filter(e=>e.priority<item.priority).sort((a,b)=>a.priority-b.priority);if(!candidates.length)return fail();release(candidates[0],false);}
      last.set(key,now);families.set(item.family,{time:now,priority:item.priority,type});
      if(options.key){keys.set(options.key,{time:now,priority:item.priority});if(keys.size>128)keys.delete(keys.keys().next().value);}
      if(item.priority>=70){buses.music.gain.cancelScheduledValues(now);buses.music.gain.setTargetAtTime((settings.musicEnabled===false?0:clamp(settings.music,.32))*.4,now,.025);buses.music.gain.setTargetAtTime(settings.musicEnabled===false?0:clamp(settings.music,.32),now+.7,.2);buses.ui.gain.cancelScheduledValues(now);buses.ui.gain.setTargetAtTime(clamp(settings.ui,.55)*.45,now,.008);buses.ui.gain.setTargetAtTime(clamp(settings.ui,.55),now+.25,.04);}
      if(sampled){
        const source=ctx.createBufferSource();source.buffer=buffer;
        const rate=['draw','move','attack','destroy','grave'].includes(type)?1+((serial++%3)-1)*.012:1;
        source.playbackRate?.setValueAtTime(rate,now);
        const duration=item.duration/rate,entry=voice(source,1,now,duration,item,undefined,true);
        try{source.start(now,Math.max(0,item.offset+trim),item.duration);source.stop(now+duration+.008);}catch(error){entry.cleanup();throw error;}
        stats.spritePlays++;
      }else{
        for(const [frequency,duration,level,delay=0,wave='sine',end]of item.notes){
          const source=ctx.createOscillator();source.type=wave;source.frequency.setValueAtTime(frequency,now+delay);
          if(end)source.frequency.exponentialRampToValueAtTime(end,now+delay+duration*.8);
          const entry=voice(source,level,now+delay,duration,item);try{source.start(now+delay);source.stop(now+delay+duration+.005);}catch(error){entry.cleanup();throw error;}
        }
        if(item.noise){const [duration,level,freq]=item.noise,source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();source.buffer=noise;filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=.6;const entry=voice(source,level,now,duration,item,filter);try{source.start(now);source.stop(now+duration+.005);}catch(error){entry.cleanup();throw error;}}
        stats.fallbackPlays++;
      }
      stats.played++;stats.byType[type]=(stats.byType[type]||0)+1;stats.peakVoices=Math.max(stats.peakVoices,active.size);return true;
    }
    return {musicInput:buses.music,play,stop,stopCue(type){for(const e of [...active])if(e.type===type)release(e,false);const family=BANK[type]?.family;if(families.get(family)?.type===type)families.delete(family);last.delete(type);},stopPreview(){for(const e of [...active])if(e.preview)release(e,false);for(const key of [...families.keys()])if(key.startsWith('preview:'))families.delete(key);for(const key of [...last.keys()])if(key.startsWith('preview:'))last.delete(key);},setVolume,setBank,get activeVoices(){return active.size;},get diagnostics(){return {...stats,byType:{...stats.byType},activeVoices:active.size,spriteReady:!!buffer,trim};}};
  }
  function read(key,fallback){try{return global.localStorage?.getItem(key)??fallback;}catch(_){return fallback;}}
  const settings={enabled:read('xlw_sfx_enabled','true')!=='false',volume:clamp(read('xlw_sfx_volume',.65)),battle:clamp(read('xlw_sfx_battle',.85),.85),ui:clamp(read('xlw_sfx_ui',.55),.55),music:clamp(read('xlw_sfx_music',.32),.32),musicEnabled:read('xlw_sfx_musicEnabled','true')!=='false',mode:read('xlw_sfx_mode','standard')==='soft'?'soft':'standard'};
  let ctx,engine,resumeAt=0,previousBattle=null,assetPromise=null,assetBuffer=null,assetState='idle',resumePromise=null,pending=null,epoch=0,lastGesture=-Infinity,nextAssetAttempt=0;
  const clockWarnings=new Set(),arrivalKeys=new Map();let arrivalSerial=0;const clockNow=()=>global.performance?.now?.()??Date.now();
  function save(){try{for(const [name,value]of Object.entries(settings))global.localStorage?.setItem('xlw_sfx_'+name,String(value));}catch(_){}updateButton();}
  function updateButton(){const b=global.document?.getElementById('xlwSfxToggleBtn');if(b){b.textContent=!settings.enabled||settings.volume===0?'聲音：關 ▾':ctx?.state==='running'?'聲音：開 ▾':'點此啟用聲音';b.setAttribute('aria-label','音效設定');b.setAttribute('aria-haspopup','dialog');}}
  function prepare(){
    if(assetBuffer){engine?.setBank(assetBuffer);return Promise.resolve(true);}if(assetPromise)return assetPromise;if(clockNow()<nextAssetAttempt)return Promise.resolve(false);
    if(!ctx||!global.fetch)return Promise.resolve(false);
    const decoder=ctx,abort=global.AbortController?new global.AbortController():null;
    const timer=global.setTimeout?.(()=>abort?.abort(),8000);assetState='loading';
    assetPromise=Promise.resolve().then(()=>global.fetch(SPRITE.url,abort?{signal:abort.signal}:{})).then(response=>{if(!response.ok)throw Error('Audio asset unavailable');return response.arrayBuffer();}).then(data=>new Promise((resolve,reject)=>{
      // Callbacks work on older Safari; the returned promise is also consumed.
      const result=decoder.decodeAudioData(data,resolve,reject);result?.then(resolve,reject);
    })).then(decoded=>{if(!engine?.setBank(decoded))throw Error('Audio sprite alignment failed');assetBuffer=decoded;assetState='ready';return true;}).catch(()=>{assetState='fallback';nextAssetAttempt=clockNow()+15000;return false;}).finally(()=>{global.clearTimeout?.(timer);if(!assetBuffer)assetPromise=null;});
    return assetPromise;
  }
  function canPlay(type,options={}){if(global.document?.hidden)return false;if(options.preview||['click','select','confirm','cancel','error'].includes(type))return true;const state=global.xlwGetBattleFeedbackState?.();return !(state?.multi&&state.active&&(!state.ready||state.failed||state.socket!=null&&state.socket!==1||state.peerJoined===false));}
  function unlock(event){
    if(event?.isTrusted===false||!settings.enabled||settings.volume<=0||global.document?.hidden)return;
    lastGesture=clockNow();
    try{
      if(!ctx||ctx.state==='closed'){const Context=global.AudioContext||global.webkitAudioContext;if(!Context)return;try{ctx=new Context({latencyHint:'interactive'});}catch(_){ctx=new Context();}ctx.onstatechange=()=>{updateButton();global.XLWMusic?.sync();};engine=createEngine(ctx,settings);if(assetBuffer)engine.setBank(assetBuffer);}
      if(resumePromise&&clockNow()-resumeAt>1500)resumePromise=null;
      if((ctx.state==='suspended'||ctx.state==='interrupted')&&!resumePromise){resumeAt=clockNow();const generation=epoch;resumePromise=Promise.resolve(ctx.resume()).then(()=>{const request=pending;pending=null;if(request&&generation===epoch&&clockNow()-request.at<180&&canPlay(request.type,request.options))engine.play(request.type,request.options);global.XLWMusic?.sync();}).catch(()=>{}).finally(()=>{resumePromise=null;});}
      // A zero-valued one-frame source is started inside the native gesture for mobile unlock.
      if(event?.isTrusted&&ctx.state!=='running'){try{const silent=ctx.createBufferSource();silent.buffer=ctx.createBuffer(1,1,ctx.sampleRate);silent.connect(ctx.destination);silent.onended=()=>silent.disconnect();silent.start(0);}catch(_){}}
      void prepare();global.XLWMusic?.sync();updateButton();
    }catch(_){}
  }
  function play(type,options={}){
    if(!canPlay(type,options)||!engine)return false;
    if(['turn','enemyTurn','phase'].includes(type)&&!options.key){const state=global.xlwGetBattleFeedbackState?.();if(state)options={...options,key:'stage:'+state.myTurn+':'+state.phase};}
    if(ctx.state!=='running'&&resumePromise&&clockNow()-lastGesture<180){pending={type,options,at:clockNow()};return false;}
    try{if(!options.preview&&['victory','defeat'].includes(type))global.XLWMusic?.end();return engine.play(type,options);}catch(_){return false;}
  }
  function observeBattle(next,quiet){
    global.XLWMusic?.sync();const previous=previousBattle;previousBattle=next;
    if(!previous||quiet||!global.XLW_gameInProgress)return;
    const units=score=>Object.values(score?.units||{}).reduce((sum,unit)=>sum+unit.count,0);
    if(!global.XLWDuelEvents&&units(next.player)+units(next.enemy)>units(previous.player)+units(previous.enemy))play('summon');
    if(['player','enemy'].some(side=>(next[side]?.bonus||0)>(previous[side]?.bonus||0)))play('score');
  }
  const eventCues={charge:'charge',spend:'spend',wheel:'wheel',summon:'summon',move:'move',grave:'grave',exile:'exile',draw:'draw',recover:'recover',extra:'recover',attack:'declare',tap:'tap',stand:'stand',stats:'effect',equip:'equip',field:'field'};
  function arrivalId(card,zone,idx){return card?.instance||card?._xlwInstanceId||(card?.id?card.id+':'+zone+':'+idx:null);}
  function arrival(type,card,zone,idx){
    const id=arrivalId(card,zone,idx);if(!id)return play(type);
    if(!arrivalKeys.has(id))arrivalKeys.set(id,'arrival:'+(++arrivalSerial));
    if(arrivalKeys.size>128)arrivalKeys.delete(arrivalKeys.keys().next().value);
    return play(type,{key:arrivalKeys.get(id),dedupeMs:5000});
  }
  function observeEvents(events,meta={}){
    if(meta.quiet||!global.XLW_gameInProgress)return;
    const batchKey='arrival:'+(++arrivalSerial),choices=[];
    for(const event of events||[]){
      const id=arrivalId(event.card,event.zone,event.idx);
      if(['leave','grave','exile'].includes(event.kind)&&id)arrivalKeys.delete(id);
      if(event.kind==='summon'&&id&&!arrivalKeys.has(id))arrivalKeys.set(id,batchKey);
      const type=eventCues[event.kind];if(type)choices.push({type,event});
    }
    if(arrivalKeys.size>128)arrivalKeys.delete(arrivalKeys.keys().next().value);
    choices.sort((a,b)=>(BANK[b.type]?.priority||0)-(BANK[a.type]?.priority||0));
    const winner=choices[0];if(!winner)return;
    if(winner.event.kind==='summon')arrival(winner.type,winner.event.card,winner.event.zone,winner.event.idx);else play(winner.type);
  }
  function activation(card,side){const counter=/小陷阱|星空|打動你一下|魔法反制|法術解析|終極無效/.test(card?.name||'');const field=card?.type==='field'||/場地/.test(String(card?.art_subtype||'')+String(card?.magic_type||''));return play(counter?'counter':card?.id==='SR-NMG-0042'||/紅星獎[杯盃]/.test(card?.name||'')?'trophy':field?'field':'spell',{side});}
  function observeClock(state,read){if(!state||!read?.ours||state.paused||read.over||read.ending||!read.enabled)return;const seconds=Math.ceil(Math.min(state.remaining,state.stageRemaining)/1000),tier=seconds>0&&seconds<=5?5:seconds<=15&&seconds>0?15:0;if(!tier)return;const key=[state.turn,state.owner,state.phase,tier].join(':');if(clockWarnings.has(key))return;if(play('timeWarning'))clockWarnings.add(key);if(clockWarnings.size>32)clockWarnings.delete(clockWarnings.values().next().value);}
  function status(text){if(clockNow()-lastGesture<800&&/^(?:⚠️|🚫|❌)|發動失敗|召喚失敗/.test(text))play('error');}
  function stop(immediate=true){epoch++;pending=null;engine?.stop(immediate);}
  function toggle(){settings.enabled=!settings.enabled;save();if(!settings.enabled)stop(false);else unlock();engine?.setVolume();global.XLWMusic?.sync();if(settings.enabled)play('select');}
  function openSettings(){
    unlock();const existing=document.getElementById('xlwAudioSettings');if(existing){engine?.stopPreview();existing.remove();return;}
    const panel=document.createElement('div');panel.id='xlwAudioSettings';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','xlwAudioTitle');
    panel.innerHTML=`<div class="xlw-audio-card"><div class="xlw-audio-heading"><strong id="xlwAudioTitle">星靈音效</strong><button type="button" data-close aria-label="關閉音效設定">✕</button></div><button type="button" data-enable-all>啟用聲音與背景樂</button><label class="xlw-audio-enable"><span>啟用聲音</span><input type="checkbox" data-enabled></label><label>總音量 <output data-output="volume"></output><input aria-label="總音量" type="range" min="0" max="100" data-volume="volume"></label><label>戰鬥與卡牌 <output data-output="battle"></output><input aria-label="戰鬥與卡牌音量" type="range" min="0" max="100" data-volume="battle"></label><label class="xlw-audio-enable"><span>對戰背景樂</span><input type="checkbox" data-music-enabled></label><label>背景樂音量 <output data-output="music"></output><input aria-label="背景樂音量" type="range" min="0" max="100" data-volume="music"></label><label>操作提示 <output data-output="ui"></output><input aria-label="操作提示音量" type="range" min="0" max="100" data-volume="ui"></label><label class="xlw-audio-mode">聽感模式<select aria-label="聽感模式" data-mode><option value="standard">標準・清晰衝擊</option><option value="soft">柔和・降低刺激</option></select></label><div class="xlw-audio-preview"><select aria-label="試聽音效" data-sound><option value="summon">召喚</option><option value="attack">戰鬥</option><option value="spell">魔法</option><option value="counter">反制</option><option value="shield">防禦</option><option value="yuki">雪女</option><option value="emperor">始皇帝</option><option value="candy">糖果女孩</option><option value="annie">小哀妮</option><option value="victory">勝利</option></select><button type="button" data-preview>試聽</button></div><div class="xlw-audio-footer"><span>設定會自動保存</span><button type="button" data-reset>恢復預設</button></div></div>`;
    const close=()=>{engine?.stopPreview();panel.remove();document.getElementById('xlwSfxToggleBtn')?.focus();};panel.querySelector('[data-close]').onclick=close;panel.onclick=e=>{if(e.target===panel)close();};
    const fill=()=>{panel.querySelector('[data-enabled]').checked=settings.enabled;panel.querySelector('[data-music-enabled]').checked=settings.musicEnabled;panel.querySelector('[data-mode]').value=settings.mode;for(const input of panel.querySelectorAll('[data-volume]')){input.value=Math.round(settings[input.dataset.volume]*100);panel.querySelector(`[data-output="${input.dataset.volume}"]`).textContent=input.value+'%';}};
    panel.querySelector('[data-enable-all]').onclick=()=>{try{if(global.navigator?.audioSession)global.navigator.audioSession.type='playback';}catch(_){}Object.assign(settings,{enabled:true,musicEnabled:true,volume:settings.volume||.65,music:settings.music||.32,battle:settings.battle||.85,ui:settings.ui||.55});save();unlock();engine?.setVolume();global.XLWMusic?.sync();fill();play('confirm');};
    const enabled=panel.querySelector('[data-enabled]');enabled.onchange=()=>{if(enabled.checked!==settings.enabled)toggle();};
    panel.querySelector('[data-music-enabled]').onchange=event=>{settings.musicEnabled=event.target.checked;save();engine?.setVolume();unlock();global.XLWMusic?.sync();};
    for(const input of panel.querySelectorAll('[data-volume]')){const name=input.dataset.volume,output=panel.querySelector(`[data-output="${name}"]`);input.oninput=()=>{settings[name]=clamp(Number(input.value)/100);output.textContent=input.value+'%';save();engine?.setVolume();global.XLWMusic?.sync();if(settings.volume===0)stop(false);};input.onchange=()=>{unlock();if(name!=='music')play(name==='ui'?'select':'summon');global.XLWMusic?.sync();};}
    panel.querySelector('[data-mode]').onchange=event=>{settings.mode=event.target.value==='soft'?'soft':'standard';save();engine?.setVolume();play('select');};
    panel.querySelector('[data-preview]').onclick=()=>{unlock();engine?.stopPreview();play(panel.querySelector('[data-sound]').value,{preview:true});};
    panel.querySelector('[data-reset]').onclick=()=>{Object.assign(settings,{enabled:true,volume:.65,battle:.85,ui:.55,music:.32,musicEnabled:true,mode:'standard'});save();engine?.setVolume();unlock();fill();global.XLWMusic?.sync();play('select');};
    panel.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){const nodes=[...panel.querySelectorAll('button,input,select')],first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};
    fill();document.body.appendChild(panel);panel.querySelector('[data-close]').focus();
  }
  global.XLWAudio={get audioContext(){return ctx;},get musicInput(){return engine?.musicInput;},createEngine,bank:BANK,sprite:SPRITE,settings,observeBattle,observeEvents,arrival,activation,observeClock,status,prepare,stopCue(type){if(pending?.type===type)pending=null;engine?.stopCue(type);},resetBattle(){global.XLWMusic?.reset();previousBattle=null;clockWarnings.clear();arrivalKeys.clear();stop();},stop,get diagnostics(){return {state:ctx?.state||'locked',asset:assetState,pending:pending?1:0,...(engine?.diagnostics||{activeVoices:0})};}};
  global.xlwPlaySFX=play;global.xlwToggleSFX=toggle;global.xlwOpenAudioSettings=openSettings;
  if(global.document){
    for(const event of ['pointerdown','pointerup','touchend','click','keydown'])document.addEventListener(event,unlock,{passive:true,capture:true});
    document.addEventListener('click',e=>{if(e.isTrusted===false)return;const run=()=>{if(e.defaultPrevented)return;if(e.target.closest?.('#hand .card'))play('select');const b=e.target.closest?.('button');if(!b||b.disabled||b.getAttribute?.('aria-disabled')==='true'||b.id==='xlwSfxToggleBtn'||b.closest('#xlwAudioSettings'))return;play(b.matches?.('[data-confirm],#xlwConfirmYes')?'confirm':b.matches?.('[data-cancel],[data-close],#xlwConfirmNo')?'cancel':'click');};if(global.queueMicrotask)global.queueMicrotask(run);else Promise.resolve().then(run);},true);
    document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();if(ctx?.state==='running')Promise.resolve(ctx.suspend()).catch(()=>{});}});
    global.addEventListener('pagehide',()=>stop());document.addEventListener('DOMContentLoaded',updateButton);updateButton();
  }
})(typeof window==='undefined'?globalThis:window);
