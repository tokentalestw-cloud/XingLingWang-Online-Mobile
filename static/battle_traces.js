// Independent recording path. Never upload raw sync messages, log lines or account data.
(() => {
'use strict';
const prefix='xlw.trace1.', endpoint='/api/battle-traces', pending=new Map();
let current,onlineID,flushing=false,again=false,scheduled,bytes=0,events=[],previous={},byName,known;
const phases=['起手換牌','抽牌階段','防守階段','召喚階段','戰術佈陣','進攻宣言','結束階段'];
const types=[['counter',/反制|無效化|炸彈客/],['call',/call game|提早結束/i],['exile',/除外/],
 ['revive',/復活|回場/],['tribute',/祭品|獻祭/],['destroy',/破壞/],['summon',/召喚/],
 ['attack',/進攻|攻擊/],['defense',/防守/],['draw',/抽牌|抽取|抽了/],['move',/移動|換位/],['score',/獎勵|分數/]];
const safe=f=>(...args)=>{try{return f(...args)}catch{}};
const id=item=>{const c=item?.card||item;return known.has(c?.id)?c.id:known.has(c)?c:byName.get(typeof c==='string'?c:c?.name)||0};
const list=a=>Array.isArray(a)?a.slice(0,150).map(id):[];
const num=n=>Number.isFinite(n)&&Math.abs(n)<=1e8?n:0;
function row(zone){
 return field[zone].map((u,i)=>!u?[]:[id(u.card),+!!u.tapped,+!!u.attacking,
  ['player_front','player_back','enemy_front','enemy_back'].indexOf(u.target?.zone),
  num(u.target?.idx??u.target?.lane??-1),num(Number(u.card?.score)),u.card?.attack==='盾'?-1:num(Number(u.card?.attack)),
  list(u.devourCards),list(u.equipments),list(u.kidnappedCards),num(u.bonusScore),num(u.atkModifier),
  num(u.irrigation),u.fusionType==='mecha'?2:u.isCombined?1:0]);
}
function land(side){
 try{return id(JSON.parse(document.getElementById(side+'Field').dataset.card))}catch{return 0}
}
function snapshot(){
 const ai=window.XLW_ENEMY||{};
 const state={front:row('player_front'),back:row('player_back'),opFront:row('enemy_front'),opBack:row('enemy_back'),
  hand:list(hand),grave:list(graveyard),opGrave:list(enemyGraveyard),exile:list(playerExileZone),opExile:list(enemyExileZone),
  extra:list(playerExtraDeck),opExtra:list(enemyExtraDeck),lands:[land('player'),land('enemy')],
  scores:[num(playerBonusScore),num(enemyBonusScore),num(safe(calculateTotalStars)(true)),num(safe(calculateTotalStars)(false))],
  counts:[deck.length,ai.deck?.length||0,ai.hand?.length||0],clock:[countdownActive?num(countdownRemaining):-1,+!!window.XLW_coinTossFirstGo],
  energy:[num(window.XLW_playerSteamEnergy),num(window.XLW_enemySteamEnergy)]};
 if(current.mode!=='online'&&!isMultiplayer)state.opHand=list(ai.hand);
 {
  state.deck=list(deck);
  if(current.mode!=='online'&&!isMultiplayer)state.opDeck=list(ai.deck);
  if(current.mode==='expert')state.model=[num(window.XLWExpert?.generation),window.XLWExpert?.profiles.findIndex(p=>p.id===ai.expert?.id)??-1];
 }
 const delta={};
 for(const [k,v] of Object.entries(state)){
  const raw=JSON.stringify(v);
  if(previous[k]!==raw){delta[k]=v;previous[k]=raw}
 }
 return delta;
}
function seal(){
 clearTimeout(scheduled);
 if(!events.length)return;
 const key=prefix+current.stream+'.'+current.seq;
 const data=JSON.stringify({...current,events});
 current.seq++;events=[];bytes=0;
 try{localStorage.setItem(key,data)}catch{if(pending.size<64)pending.set(key,data)}
 void flush();
}
async function flush(){
 if(navigator.onLine===false)return;
 if(flushing){again=true;return}
 flushing=true;
 try{
  const keys=new Set(pending.keys());
  try{for(const k of Object.keys(localStorage))if(k.startsWith(prefix))keys.add(k)}catch{}
  for(const key of keys){
   const body=pending.get(key)||localStorage.getItem(key);
   if(!body)continue;
   const r=await fetch(endpoint,{method:'POST',body,keepalive:true,credentials:'omit',
      headers:{'Content-Type':'application/json'},signal:window.AbortSignal?.timeout?.(18000)});
   if(!r.ok&&![400,413,415,422].includes(r.status))break;
   pending.delete(key);
   try{localStorage.removeItem(key)}catch{}
  }
 }catch{}finally{flushing=false;if(again){again=false;setTimeout(flush,100)}}
}
// Completed archives are private to this browser. Free text never enters the upload queue.
let archive,latest,dbPromise,writing=Promise.resolve();
function openDB(){
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
  const request=indexedDB.open('xlw.completed',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('games',{keyPath:'stream'});
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>resolve(request.result);
 });
 return dbPromise;
}
async function persist(game){
 const db=await openDB();
 await new Promise((resolve,reject)=>{
  const tx=db.transaction('games','readwrite');
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  tx.objectStore('games').put(game);
 });
}
function download(games){
 const data={schema:'xlw-archive-1',phases,rows:['player_front','player_back','enemy_front','enemy_back'],
  event:['ms','turn','phaseIndex1','myTurn','kind','refs','stateDelta'],
  unit:['card','tapped','attacking','targetRow0','targetLane0','stars','attack','materials','equipment','captives','bonusScore','atkModifier','irrigation','fusionType_1mechanical_2mecha'],
  combat:['attacker','row','lane','defender','row','lane','attackerSuccess','defenderSuccess'],games};
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
 a.download='XLW-'+(games.length===1?games[0].stream:'history-'+Date.now())+'.json';
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
async function exportAll(button){
 const original=button.textContent;button.disabled=true;
 try{
  await writing;
  const db=await openDB();
  const games=await new Promise((resolve,reject)=>{
   const q=db.transaction('games').objectStore('games').getAll();
   q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
  });
  if(latest&&!games.some(g=>g.stream===latest.stream))games.push(latest);
  if(games.length)download(games.sort((a,b)=>a.started-b.started));
  else button.textContent='尚無已結束對局';
 }catch{if(latest)download([latest]);button.textContent='無法讀取歷史紀錄';}
 finally{button.disabled=false;setTimeout(()=>button.textContent=original,3000)}
}
function attach(panel){
 const box=panel.querySelector('.xlw-result-box');
 if(!box||!latest)return;
 const game=latest,button=document.createElement('button');
 button.type='button';button.textContent=game.complete?'匯出本局紀錄':'匯出本局片段';
 button.style.cssText='grid-column:2;padding:7px 12px;margin-top:6px;background:#203542;color:#ffe3a0;border:1px solid #aa956a;border-radius:7px';
 button.onclick=()=>download([game]);box.appendChild(button);
 writing.then(ok=>{if(!ok)button.textContent='本機未儲存，請立即匯出';});
}

let startTime,lastFrame;
function capture(kind,refs=[]){
 if(!current)return;
 const frame=[num(turn),phases.indexOf(phase)+1,+!!isMyTurn];
 const delta=safe(snapshot)();
 if(!delta)archive.incomplete=true;
 if(kind==='state'&&lastFrame===frame.join()&&!Object.keys(delta||{}).length)return;
 lastFrame=frame.join();
 const event=[num(Math.round(performance.now()-startTime)),...frame,kind,refs,delta||{}];
 archive.events.push(event);
 const size=new TextEncoder().encode(JSON.stringify(event)).length+1;
 if(bytes+size>48000||events.length>=48)seal();
 events.push(event);bytes+=size;
 if(events.length===1)scheduled=setTimeout(seal,12000);
}
function close(result){
 if(!current)return;
 if(result)capture('end',[result.result==='VICTORY'?1:result.result==='DEFEAT'?2:3,
  num(result.playerScore),num(result.enemyScore),+!!result.call]);
 else capture('leave');
 seal();
 if(result){
  archive.ended=Date.now();
  archive.complete=!archive.incomplete&&archive.events[0]?.[4]==='start'&&!!archive.events[0][6].front;
  archive.result={...result,turns:turn};
  latest=archive;
  writing=persist(latest).then(()=>true,()=>false);
 }
 current=null;archive=null;
}
function begin(resume=false){
 if(resume&&current&&current.match===onlineID){capture('resume');return}
 close();
 if(window.XLW_isPuzzleMode||window.XLW_Tutorial?.active)return;
 known=new Set(allCards.map(c=>c.id));byName=new Map(allCards.map(c=>[c.name,c.id]));
 current={version:1,match:isMultiplayer&&onlineID||crypto.randomUUID(),stream:crypto.randomUUID(),
  mode:isMultiplayer?'online':window.XLW_ENEMY?.expert?'expert':'normal',seat:isMultiplayer&&player_role==='player2'?2:1,seq:0};
 latest=null;
 archive={match:current.match,stream:current.stream,seat:current.seat,mode:current.mode,started:Date.now(),events:[],log:[]};
 startTime=performance.now();previous={};lastFrame='';
 capture(resume?'resume':'start');seal();
}
window.XLWTrace={attach:safe(attach),exportAll,
 combat:safe((a,az,ai,d,dz,di,win,loss)=>{
  if(!current)return;
  const rows=['player_front','player_back','enemy_front','enemy_back'];
  capture('attack',[id(a),rows.indexOf(az),ai,id(d),rows.indexOf(dz),di,+!!win,+!!loss]);
 }),
 incoming:safe(lines=>{if(current)for(const line of lines)archive.log.push([archive.events.length,turn,phase,line]);}),
 begin:safe(begin),finish:safe(close),state:safe(()=>capture('state')),
 context:safe(data=>{if(data.match_id&&['welcome','match_context','new_game'].includes(data.type||data.action))onlineID=data.match_id}),
 pick:safe(cards=>{if(current)capture('mulligan',list(cards))}),
 card:safe((c,own,k)=>{if(current)capture(k==='magic'?'spell':k==='summon'?'summon':'effect',[+!!own,id(c)])}),
 chain:safe(stack=>{if(current&&stack?.length>1)capture('counter',stack.map(s=>[+(s.owner==='me'),id(s.card)]))}),
 log:safe(line=>{
  if(!current||typeof line!=='string')return;
  archive.log.push([archive.events.length,turn,phase,line]);
  const refs=Array.from(line.matchAll(/【([^】]{1,80})】/g),m=>byName.get(m[1])).filter(Boolean).slice(0,16);
  capture(types.find(([,re])=>re.test(line))?.[0]||'effect',refs);
 })};
window.addEventListener('online',flush);
window.addEventListener('pageshow',flush);
window.addEventListener('pagehide',safe(seal));
document.addEventListener('visibilitychange',safe(()=>{if(document.hidden)seal();else void flush()}));
setInterval(flush,30000);
})();
