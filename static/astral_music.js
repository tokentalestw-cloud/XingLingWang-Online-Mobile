/* Original background score; local presentation only, no game-state mutations. */
(function(global){
 'use strict';
 const TRACK={url:'/static/audio/star_altar_theme.mp3?v=20261201-star-music-v1',offset:.28,duration:64*5/6,syncTime:.065};
 function createController(api){
  let buffer=null,loading=null,source=null,envelope=null,started=0,position=0,retryAt=0,ended=false,generation=0,asset='idle',starts=0;
  const now=()=>Date.now();
  function desired(){const s=api.state();return !ended&&s.active&&!s.over&&!api.hidden()&&api.settings.enabled&&api.settings.musicEnabled&&api.settings.volume>0&&api.settings.music>0&&!(s.multi&&(!s.ready||s.failed||s.socket!==1||s.peerJoined===false));}
  function stop(fade=.22,reset=false){generation++;if(source){const old=source,gain=envelope,ctx=api.context();position=(position+Math.max(0,ctx.currentTime-started))%TRACK.duration;source=null;envelope=null;try{gain.gain.cancelScheduledValues(ctx.currentTime);gain.gain.setTargetAtTime(.0001,ctx.currentTime,.035);old.stop(ctx.currentTime+fade);}catch(_){try{old.stop();}catch(_){}}}if(reset)position=0;}
  function prepare(){
   if(buffer)return Promise.resolve(true);if(loading)return loading;if(now()<retryAt||!api.context())return Promise.resolve(false);
   const ctx=api.context(),abort=global.AbortController?new global.AbortController():null,timer=global.setTimeout?.(()=>abort?.abort(),12000);asset='loading';
   loading=Promise.resolve().then(()=>api.fetch(TRACK.url,abort?{signal:abort.signal}:{})).then(r=>{if(!r.ok)throw Error('Music unavailable');return r.arrayBuffer();}).then(bytes=>new Promise((resolve,reject)=>{const p=ctx.decodeAudioData(bytes,resolve,reject);p?.then(resolve,reject);})).then(decoded=>{
    const data=decoded.getChannelData(0);let peak=0,index=0;for(let i=0;i<Math.min(data.length,.18*decoded.sampleRate);i++)if(Math.abs(data[i])>peak){peak=Math.abs(data[i]);index=i;}
    const trim=index/decoded.sampleRate-TRACK.syncTime;if(peak<.15||Math.abs(trim)>.07||decoded.duration<TRACK.offset+TRACK.duration-.05)throw Error('Music alignment');
    buffer={data:decoded,start:TRACK.offset+trim};asset='ready';return true;
   }).catch(()=>{asset='unavailable';retryAt=now()+30000;return false;}).finally(()=>{global.clearTimeout?.(timer);loading=null;});return loading;
  }
  function sync(){
   if(!desired()){if(source)stop(api.hidden()?0:.22);return;}
   const ctx=api.context(),input=api.input();if(!ctx||ctx.state!=='running'||!input)return;
   if(!buffer){if(!loading&&now()>=retryAt){const token=generation;void prepare().then(ok=>{if(ok&&token===generation)sync();});}return;}
   if(source)return;
   const node=ctx.createBufferSource(),gain=ctx.createGain();node.buffer=buffer.data;node.loop=true;node.loopStart=buffer.start;node.loopEnd=buffer.start+TRACK.duration;node.connect(gain);gain.connect(input);gain.gain.setValueAtTime(0,ctx.currentTime);gain.gain.linearRampToValueAtTime(1,ctx.currentTime+1.2);
   node.onended=()=>{node.disconnect();gain.disconnect();if(source===node){source=null;envelope=null;}};
   source=node;envelope=gain;started=ctx.currentTime;starts++;
   try{node.start(ctx.currentTime,buffer.start+position);}catch(_){source=null;envelope=null;node.disconnect();gain.disconnect();}
  }
  return {sync,prepare,stop,reset(){ended=false;stop(.1,true);},end(){ended=true;stop(.5,true);},get diagnostics(){return {asset,playing:!!source,starts,position,duration:TRACK.duration};}};
 }
 const music=createController({get settings(){return global.XLWAudio.settings;},state:()=>global.xlwGetBattleFeedbackState?.()||{active:false},hidden:()=>!!global.document?.hidden,context:()=>global.XLWAudio?.audioContext,input:()=>global.XLWAudio?.musicInput,fetch:(...args)=>global.fetch(...args)});
 global.XLWMusic={...music,createController,track:TRACK,get diagnostics(){return music.diagnostics;}};
 if(global.document){for(const name of ['pointerdown','touchend','keydown','visibilitychange'])global.document.addEventListener(name,()=>music.sync(),{passive:true});global.addEventListener('pagehide',()=>music.stop(0));}
})(typeof window==='undefined'?globalThis:window);
