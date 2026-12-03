/* Cloud result writes happen after settlement, never in the render/sync loop. */
(function(g){
 'use strict';
 const KEY='xlw.pending-match-results.v1';let session=null,busy=false,retry,memoryFallback=null;const completed=new Set();
 const read=()=>{if(memoryFallback)return memoryFallback;try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(a)?a.filter(p=>p?.id&&p?.owner&&p?.data):[];}catch{return[];}};
 const write=items=>{try{localStorage.setItem(KEY,JSON.stringify(items));memoryFallback=null;}catch{memoryFallback=items;}};
 function notice(text){
  let e=document.getElementById('xlwCloudResultStatus');
  if(!e){e=document.createElement('div');e.id='xlwCloudResultStatus';e.setAttribute('role','status');e.style.cssText='position:fixed;bottom:12px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#18232c;color:#eee8da;padding:8px 14px;border:1px solid #807059;border-radius:8px;font-size:13px;max-width:80vw';document.body.append(e);}
  e.replaceChildren(document.createTextNode(text+' '));const a=document.createElement('a');a.href='/static/match_history.html';a.textContent='查看雲端戰績';a.style.color='#a6e1e0';e.append(a);
 }
 function decode(token){try{const raw=token.split('.')[0].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(raw));}catch{return null;}}
 function receive(data,role){
  if(!data.match_id)return;
  const payload=data.match_context&&decode(data.match_context);
  session=payload?{id:data.match_id,context:data.match_context,role:role||session?.role,owner:payload.owners?.[role||session?.role]}:null;
 }
 async function flush(){
  if(busy)return;busy=true;clearTimeout(retry);
  try{
   const pending=read();if(!pending.length)return;
   const response=await fetch('/api/deck-account',{cache:'no-store'});if(!response.ok)throw Error('帳戶驗證暫時無法連線');
   const account=await response.json();
   for(const item of pending){
    if(account.name!==item.owner)continue;
    const r=await fetch('/api/match-history/result',{method:'POST',headers:{'Content-Type':'application/json','X-Deck-Account':item.owner},body:JSON.stringify(item.data)});
    const result=await r.json();
    if(!r.ok){if([400,403,409].includes(r.status)){write(read().filter(p=>p.id!==item.id||p.owner!==item.owner));notice(result.detail||'戰績未儲存');continue;}throw Error(result.detail||'戰績暫時無法儲存');}
    write(read().filter(p=>p.id!==item.id||p.owner!==item.owner));notice(result.status==='pending'?'戰績已保存，等待對手確認':result.status==='disputed'?'雙方結果不一致，戰績已保留待核對':'對戰勝負已保存雲端');
   }
  }catch{notice('戰績等待上傳，連線恢復後會重試');}
  finally{busy=false;if(read().length)retry=setTimeout(flush,15000);}
 }
 function finish(state){
  if(!state.online)return;
  if(!session?.owner){notice('本場未綁定登入帳戶，不列入雲端戰績');return;}
  if(state.role!==session.role)return;
  const event=session.id+':'+state.role;
  if(completed.has(event))return;
  completed.add(event);
  const role=state.role,other=role==='player1'?'player2':'player1';
  const data={context:session.context,role,winner:state.result==='DRAW'?'draw':state.result==='VICTORY'?role:other,
   player1_score:Math.round(role==='player1'?state.playerScore:state.enemyScore),player2_score:Math.round(role==='player2'?state.playerScore:state.enemyScore),turns:state.turns,reason:state.reason};
  if(!Number.isFinite(data.player1_score)||!Number.isFinite(data.player2_score))return;
  const pending=read();if(!pending.some(p=>p.id===session.id&&p.owner===session.owner)){pending.push({id:session.id,owner:session.owner,data});write(pending);}
  notice('正在保存雲端戰績…');void flush();
 }
 g.XLWMatchHistory={receive,finish,flush};g.addEventListener?.('online',flush);g.addEventListener?.('pageshow',()=>{if(read().length)void flush();});
})(window);
