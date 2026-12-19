// node tests/expert_ai.cjs
const assert=require('node:assert/strict');
global.window=global;
require('../static/god_rules.js');
require('../static/expert_ai.js');
const pool=require('../data/cards.json');
const ai=XLWExpert;
let count=0;
for(const p of ai.profiles) for(const rival of ai.races) {
  const {cards}=ai.build(pool,p.race,rival,p);
  assert.equal(cards.length,20);
  assert.ok(cards.some(ai.bomb));
  for(const name of ai.meta[rival][0].split(" ").slice(0,2))assert.ok(cards.some(c=>c.name===name),p.id+" "+rival+" "+name);
  assert.ok(cards.filter(c=>c.type==="unit").length>=11);
  assert.ok(cards.every(c=>c.deck_eligible!==false&&[p.race,'中立'].includes(c.faction)));
  assert.ok(cards.reduce((n,c)=>n+Number(c.mana||0),0)<=15);
  assert.ok(XLWGodRules.count(cards)<=1);
  for(const c of cards) assert.ok(cards.filter(x=>x.id===c.id).length<=
    (/超載/.test(c.keywords+c.effect_text)?3:1));
  if(p.id==='N15') assert.equal(cards.filter(c=>c.name==='地熱發電獸').length,3);
  const a={hand:cards.slice(0,4),deck:cards.slice(4),expert:p};
  ai.redraw(a,x=>x.reverse());
  assert.equal(a.hand.length,4);
  assert.deepEqual([...a.hand,...a.deck].map(c=>c.id).sort(),cards.map(c=>c.id).sort());
  count++;
}
const profile=id=>ai.profiles.find(p=>p.id===id);
const card=name=>pool.find(c=>c.name.includes(name));
const field=Object.fromEntries(['enemy_front','enemy_back','player_front','player_back'].map(k=>[k,Array(5).fill(null)]));
const s={field,hand:[],remaining:Infinity,own:0,rival:0,turn:3};
assert.equal(ai.attack(profile('N13'),card('盾牌妖精'),card('小旅人'),s),false);
assert.ok(ai.rank(profile('N01'),card('天秤座'),s)<ai.rank(profile('N01'),card('天秤座'),{...s,rival:15}));
field.enemy_front[0]={card:card('大鵰像')};
assert.equal(ai.slot(profile('N08'),card('賢者'),field)[0],'enemy_front');
assert.equal(ai.slot(profile('N08'),card('賢者'),field)[1],4);
console.log(count,'decks and redraws OK');
for(const rival of ai.races){
  const p={...profile('N19'),rival};
  const chain=name=>[{owner:'me',card:pool.find(c=>c.name===name)}];
  const key=chain(ai.meta[rival][1].split('|')[0]);
  assert.equal(ai.respond(p,chain('肌肉魔法'),s,true,true),'pass');
  assert.equal(ai.respond(p,key,s,true,true),'bomb');
  assert.equal(ai.respond(p,key,s,false,true),'counter');
  assert.equal(ai.respond(p,key,s,false,false),'pass');
  assert.equal(ai.respond(p,chain('招魂'),s,true,true),'counter');
  assert.equal(ai.respond(p,chain('招魂'),{...s,remaining:1},true,false),'bomb');
}
console.log('19 matchup counter policies OK');
for(const race of ai.races){
  const deck=ai.build(pool,race,'機械軍團').cards;
  assert.ok(deck.some(ai.printedFlight),race+' must include a legal aerial answer');
}
console.log('19 flying-counter deck checks passed');
