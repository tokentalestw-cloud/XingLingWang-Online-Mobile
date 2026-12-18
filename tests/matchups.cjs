'use strict';
const assert=require('node:assert/strict');
const {ai}=require('../training/arena.cjs');
const pool=require('../data/cards.json');
assert.equal(ai.faction([{faction:'妖精'},{faction:'中立'}],'獸人測試'),'妖精');
assert.equal(ai.faction([],'喵喵賊_預組'),'喵喵賊');
const cards=name=>pool.find(x=>x.name===name);
let tested=0,validated=0;
for(const race of ai.races){
 const unique=new Set();
 for(const opp of ai.races){
  const chosen=ai.build(pool,race,opp);
  const route=XLWMatchups[race]?.[opp];
  if(route){
   assert.deepEqual([chosen.profile.id,chosen.profile.variant],route);
   validated++;
  }
  unique.add(chosen.cards.map(c=>c.id).sort().join(','));
  for(const p of ai.profiles.filter(p=>p.race===race))for(let n=0;n<4;n++){
   const {cards:deck}=ai.build(pool,race,opp,p,null,n);
   assert.equal(deck.length,20);
   assert(deck.filter(c=>c.type==='unit').length>=11);
   assert(deck.filter(c=>c.faction===race).length>=6,race+' '+opp+' '+n);
   assert(deck.every(c=>c.deck_eligible!==false&&[race,'中立'].includes(c.faction)));
   assert(deck.reduce((z,c)=>z+(+c.mana||0),0)<=15);
   assert(XLWGodRules.count(deck)<=1);
   assert(deck.some(ai.bomb));
   for(const key of ai.meta[opp][0].split(' ').slice(0,2))assert(deck.some(c=>c.name===key));
   tested++;
  }
 }
 assert(unique.size>1);
}
const p=ai.build(pool,'喵喵賊','勇者公會').profile;
assert(ai.priority(p,cards('魔族四天王 賢者'))>ai.priority(p,cards('幽靈喵')));
assert.equal(ai.attack(p,cards('喵女'),cards('牆壁上的香蕉'),{remaining:5}),false);
console.log({tested,validated});
