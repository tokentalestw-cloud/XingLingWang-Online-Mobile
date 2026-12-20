// Fast symmetric rollout backend. Uses printed stats, a subset of effects and live AI decisions.
// Does not claim full expansion parity. No network, account, player or hand-history inputs.
'use strict';
global.window=global;
require('../static/god_rules.js');
if(!global.XLWMatchups)require('../static/expert_matchups.js');
require('../static/expert_ai.js');
const ai=XLWExpert;
const catalog=require('../data/cards.json');
const pools=ai.races.map(r=>catalog.filter(c=>c.faction===r||c.faction==='中立'));
const traveler={name:'小旅人',type:'unit',attack:1,score:1,tribute:0};
const points=c=>+c.score||0;
const power=c=>c.attack==='盾'?Infinity:+c.attack||0;
const units=a=>a.front.concat(a.back).filter(Boolean);
const stars=a=>a.bonus+units(a).reduce((s,u)=>s+points(u.card),0);
function random(seed){
  let x=seed>>>0;
  return ()=>((x=Math.imul(1664525,x)+1013904223>>>0)/4294967296);
}
function shuffle(arr,rng){
  for(let n=arr.length;n>1;n--){
    const k=Math.floor(rng()*n);
    [arr[n-1],arr[k]]=[arr[k],arr[n-1]];
  }
}
const cache=new Map();
function plan(i,j,w,seed,agent,config){
  const choices=ai.profiles.filter(p=>p.race===ai.races[i]);
  const id=seed%choices.length;
  const key=[i,j,...w,id,seed%2,agent===ai,config?.id,config?.variant].join(',');
  if(!cache.has(key)){
    if(cache.size>=5000)cache.clear();
    const old=Math.random;
    try {
      Math.random=random((i*31+j)*100+id*2+seed%2);
      cache.set(key,agent.build(pools[i],ai.races[i],ai.races[j],config?.id?choices.find(p=>p.id===config.id):agent===ai?null:choices[id],w,config?.variant));
    } finally { Math.random=old; }
  }
  return cache.get(key);
}
function player(i,j,w,seed,config){
  const agent=config?.agent||ai;
  const rng=random(seed),p=plan(i,j,w,seed,agent,config);
  const deck=p.cards.slice();
  shuffle(deck,rng);
  const a={agent,expert:p.profile,hand:deck.splice(-4),deck,grave:[],front:Array(5).fill(null),
    back:Array(5).fill(null),bonus:0,call:0,land:null,peace:false};
  agent.redraw(a,cards=>shuffle(cards,rng));
  return a;
}
function state(a,b,turn,remaining){
  return {turn,remaining,hand:a.hand,left:a.deck.length,own:stars(a),rival:stars(b),call:a.call||b.call,
    stopCall:!!b.call,condition:b.call,field:{enemy_front:a.front,enemy_back:a.back,player_front:b.front,player_back:b.back}};
}
function put(a,b,card){
  const s=a.agent.slot(a.expert,card,{enemy_front:a.front,enemy_back:a.back,player_front:b.front,player_back:b.back});
  if(!s)return;
  a[s[0]==='enemy_front'?'front':'back'][s[1]]={card};
}
function bury(a,u){
  const line=a.front.includes(u)?a.front:a.back;
  const i=line.indexOf(u);
  if(i<0)return;
  line[i]=null;
  if(u.card!==traveler)a.grave.push(u.card);
}
function playTengu(a,b){
  if(!a.hand.some(c=>c.name==='天狗') ||
     a.grave.filter(c=>c.type==='unit'&&c.faction==='妖怪村莊').length<8)return;
  for(let i=a.hand.length-1;i>=0&&units(a).length<10;i--){
    if(a.hand[i].name==='天狗')put(a,b,a.hand.splice(i,1)[0]);
  }
}
function summon(a,b,t,left,free){
  const s=state(a,b,t,left);
  s.tactical=free;
  const body=units(a).filter(u=>!u.card.effect_text?.includes('不可被獻祭'));
  body.sort((x,y)=>a.agent.loss(a.expert,x.card,s)-a.agent.loss(a.expert,y.card,s));
  let best=-1,score=-Infinity,cost=[];
  for(let i=0;i<a.hand.length;i++){
    const c=a.hand[i],n=+c.tribute||0;
    if(c.name==='天狗'||c.type!=='unit'||(ai.bomb(c)&&a.deck.length)||n>body.length||free&&n||/只能通|無法通常召喚/.test(c.effect_text))continue;
    if(!n&&units(a).length===10)continue;
    const targets=body.slice(0,n).map(unit=>({unit}));
    const v=a.agent.rank(a.expert,c,s,targets);
    if(v>score){score=v;best=i;cost=targets;}
  }
  if(best<0||score<0)return put(a,b,traveler);
  for(const x of cost)bury(a,x.unit);
  const c=a.hand.splice(best,1)[0];
  put(a,b,c);
  if(c.name==='莉茲'&&a.deck.length)a.hand.push(a.deck.pop());
  if(c.name.includes('小魔隊長'))put(a,b,traveler);
  if(c.name==='喵女'&&units(a).length<10){
    const k=a.hand.findIndex(x=>x.type==='unit'&&!+x.tribute&&x.keywords?.includes('偷襲'));
    if(k>=0)put(a,b,a.hand.splice(k,1)[0]);
  }
}
function cast(a,b,c,t,left,defense=false){
  const i=a.hand.indexOf(c);
  if(i<0 || (defense && (c.id?.includes("NMG-0009") || c.name==="和平巨人")))return false;
  a.hand.splice(i,1);
  const bomb=b.hand.findIndex(ai.bomb);
  const counter=b.hand.findIndex(x=>defense?/法術解析|法術保護|終極無效化/.test(x.name):/魔法反制|終極無效化/.test(x.name));
  const decision=b.agent.respond(b.expert,[{card:c,owner:'me'}],state(b,a,t,left),bomb>=0&&b.deck.length>0,counter>=0);
  if(decision==='bomb'){b.hand.splice(bomb,1);b.deck.pop();return false;}
  if(decision==='counter'){b.grave.push(...b.hand.splice(counter,1));a.grave.push(c);return false;}
  if(c.art_subtype!=='場地')a.grave.push(c);
  return true;
}
function spells(a,b,t,left){
  for(const c of a.hand.slice()){
    if(c.type!=='magic')continue;
    if(c.art_subtype==='場地'&&!a.land){
      if(cast(a,b,c,t,left))a.land=c;
    }else if(c.name==='天氣晴'&&b.land){
      if(cast(a,b,c,t,left)){b.grave.push(b.land);b.land=null;}
    }else if(c.name==='大雷擊'&&stars(b)-stars(a)>=10){
      if(cast(a,b,c,t,left))for(const u of b.front)if(u&&!/魔法抗性|破壞抗性/.test(u.card.effect_text))bury(b,u);
    }else if(c.name==='緊急徵招'&&units(a).length<10){
      if(cast(a,b,c,t,left))put(a,b,traveler);
    }else if(c.name==='和平巨人'&&units(b).length>=3){
      if(cast(a,b,c,t,left))b.peace=true;
    }else if(c.name==='招魂'){
      const target=a.grave.filter(x=>x.type==='unit').sort((x,y)=>points(y)-points(x))[0];
      if(target&&cast(a,b,c,t,left))a.hand.push(...a.grave.splice(a.grave.indexOf(target),1));
    }else if(c.name==='山羊術'){
      const target=units(b).filter(u=>!u.card.effect_text?.includes('魔法抗性')).sort((x,y)=>points(y.card)-points(x.card))[0];
      if(target&&points(target.card)>=4&&cast(a,b,c,t,left)){
        b.grave.push(target.card);target.card={...traveler,name:'山羊',attack:3};
      }
    }
  }
}
function attack(a,b,t,left){
  if(a.peace){a.peace=false;return false;}
  let attacked=false;
  const s=state(a,b,t,left);
  for(let i=0;i<5;i++){
    const u=a.front[i]||a.back[i];
    if(!u)continue;
    const v=[b.front[i],b.back[i]].find(target=>target&&(!ai.flight(target)||ai.flight(u)));
    if(!u||!v||u.card.attack==='盾'||power(u.card)<power(v.card)||!a.agent.attack(a.expert,u.card,v.card,s))continue;
    attacked=true;
    const trick=b.hand.find(c=>/睡眠反擊拳|削弱藥水/.test(c.name));
    if(trick&&power(u.card)-power(v.card)<3&&cast(b,a,trick,t,left,true)){bury(a,u);continue;}
    if(v.card.name.includes('牆壁上的香蕉'))b.bonus+=3;
    if(!v.card.effect_text?.includes('破壞抗性'))bury(b,v);
    if(v.card.keywords?.includes('劇毒'))bury(a,u);
    else if(u.card.keywords?.includes('偷襲')&&left>2){
      bury(a,u);a.hand.push(a.grave.pop());
      const k=a.hand.findIndex(x=>x!==u.card&&/老喵|驚喜喵|叮噹喵/.test(x.name));
      if(k>=0)put(a,b,a.hand.splice(k,1)[0]);
    }
  }
  return attacked;
}
function canCall(a,b){
  const oph=units(a).some(u=>u.card.name.includes('蛇夫座'));
  return [false,stars(a)>=(oph?15:20),units(a).length-units(b).length>=(oph?3:4)];
}
function game(i,j,w,z,seed,first,A,B){
  const teams=[player(i,j,w,seed,A),player(j,i,z,seed^0x5f32ac91,B)];
  teams[1-first].bonus+=0.5;
  let left=Infinity;
  for(let t=1;t<=32;t++){
    const side=(first+t-1)%2,a=teams[side],b=teams[1-side];
    a.hand.push(...a.deck.splice(-2));
    if(a.call&&canCall(a,b)[a.call])break;
    a.call=0;
    spells(a,b,t,left);
    playTengu(a,b);
    summon(a,b,t,left,false);
    playTengu(a,b);
    if(t>1&&left!==1&&!attack(a,b,t,left))summon(a,b,t,left,true);
    for(const u of units(a)){
      if(u.card.name==='觀光阿姨')put(a,b,traveler);
      if(u.card.name.includes('傲慢'))(stars(a)>=stars(b)?a:b).bonus+=2;
    }
    while(a.hand.length>10)a.hand.splice(a.agent.discard(a.expert,a.hand,state(a,b,t,left)),1);
    if(!b.call&&left===Infinity&&![...units(a),...units(b)].some(u=>u.card.name.includes('星娜'))){
      const check=canCall(a,b);a.call=stars(a)>stars(b)?(check[1]?1:check[2]?2:0):0;
      const reject=b.hand.findIndex(c=>c.name.includes('駁回'));
      if(a.call&&reject>=0){b.hand.splice(reject,1);a.call=0;}
    }
    if(left!==Infinity){if(--left===0)break;}
    else if(!a.deck.length&&!a.call&&!b.call)left=4;
  }
  const diff=stars(teams[0])-stars(teams[1]);
  return diff===0?first:Number(diff>0);
}
module.exports={ai,game,random};
