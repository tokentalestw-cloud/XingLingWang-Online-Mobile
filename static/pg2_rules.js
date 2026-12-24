/* PG2: event identities and owner-directed returns. No timers or network requests. */
(function(global){
 'use strict';
 let serial=0;const realm=global.crypto?.randomUUID?.()||Math.random().toString(36).slice(2),claims=new Map(),bindings=new WeakMap();
 const owner=(card,fallback)=>['player','enemy'].includes(card?.originalOwner)?card.originalOwner:fallback;
 const event=kind=>kind+':'+realm+':'+(++serial);
 function once(key,source,effect){
  const id=source?._xlwInstanceId||source?._xlwPG2Identity||(source&&(source._xlwPG2Identity=event('source')))||'rule';
  const claim=key+':'+id+':'+effect;if(claims.has(claim))return false;
  claims.set(claim,true);if(claims.size>4096)claims.delete(claims.keys().next().value);return true;
 }
 function bind(pile,side,zone,getPile){
  if(!Array.isArray(pile)||bindings.has(pile))return;
  bindings.set(pile,{side,zone});
  for(const card of pile)if(card&&typeof card==='object')card.originalOwner ||= side;
  const push=pile.push,unshift=pile.unshift,splice=pile.splice,pop=pile.pop,shift=pile.shift;
  const leave=card=>{if(card&&card._xlwPG2NoReturnZone===side+':'+zone)delete card._xlwPG2NoReturnZone;return card;};
  const insert=(card,append)=>{
   if(!card||typeof card!=='object')return false;
   const holder=owner(card,side);
   card.originalOwner ||= holder;
   if(zone==='grave'&&global.xlwReturnLeafToExtra?.(card,holder==='player'))return false;
   if(holder!==side&&card._xlwPG2NoReturnZone!==side+':'+zone){
    const target=getPile(holder,zone);if(!Array.isArray(target))return false;
    card._xlwPG2ReturnedTo=holder+':'+zone;
    if(!target.some(c=>c===card||card._xlwInstanceId&&c?._xlwInstanceId===card._xlwInstanceId))Array.prototype.push.call(target,card);
    if(zone==='deck')global.xlwPG2ShuffleReturnedDeck?.(target);
    return false;
   }
   delete card._xlwPG2ReturnedTo;card._xlwPG2EntryEvent=event(zone);append(card);return true;
  };
  Object.defineProperties(pile,{
   push:{configurable:true,value(...cards){for(const card of cards)insert(card,c=>push.call(this,c));return this.length;}},
   unshift:{configurable:true,value(...cards){for(const card of cards.reverse())insert(card,c=>unshift.call(this,c));return this.length;}},
   pop:{configurable:true,value(){return leave(pop.call(this));}},
   shift:{configurable:true,value(){return leave(shift.call(this));}},
   splice:{configurable:true,value(start,count,...cards){let index=start<0?Math.max(0,this.length+start):Math.min(start,this.length);const removed=arguments.length===1?splice.call(this,start):splice.call(this,start,count);removed.forEach(leave);for(const card of cards)insert(card,c=>splice.call(this,index++,0,c));return removed;}}
  });
 }
 const returned=(card,side,zone)=>card?._xlwPG2ReturnedTo===side+':'+zone;
 const mana=card=>card?._xlwNoManaValue?null:card?.mana!=null?Number(card.mana):card?.cost!=null?Number(card.cost):null;
 const wheelCard=entry=>entry?._xlwTargetCard||entry;
 function wheelEntry(card,side,wheel){
  if(card?._xlwTargetCard||owner(card,side)===side)return card;
  const used=new Set(wheel.map(c=>c?._xlwTargetNumber));let number=1;while(used.has(number))number++;
  return {id:'XLW-TARGET-MARKER',name:'上靶指示牌 '+number+'（'+card.name+'）',type:'marker',image:card.image,
    _xlwInstanceId:'target-'+(card._xlwInstanceId||event('target')), _xlwTargetNumber:number,_xlwTargetCard:card};
 }
 global.XLWPG2={owner,event,once,bind,returned,mana,wheelCard,wheelEntry,reset(){claims.clear();}};
})(typeof window==='undefined'?globalThis:window);
