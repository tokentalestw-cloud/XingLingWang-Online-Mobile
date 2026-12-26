const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('static/game_v8.js','utf8');
const section=(a,b)=>{const start=source.indexOf(a),end=source.indexOf(b,start);assert.ok(start>=0&&end>start,a);return source.slice(start,end);};
const libra=JSON.parse(fs.readFileSync('data/cards.json','utf8')).find(c=>c.id==='SSSR-NMS-0068');
const unit=(score,bonusScore=0)=>({card:{id:'test-'+score,name:'unit',score},bonusScore});
function fixture(own,multi=false){
 const field={player_front:[unit(3),null,null,null,null],player_back:[unit(2,2),null,null,null,null],enemy_front:[unit(5),null,null,null,null],enemy_back:[unit(6),null,null,null,null]};
 const zone=(own?'player':'enemy')+'_front',card={...libra,_xlwInstanceId:'libra-1'};
 field[zone][1]={card:{...card}};
 const g={field,isMultiplayer:multi,playerBonusScore:10,enemyBonusScore:20,renderScore(){g.renders++},renders:0,logBattle(s){g.logs.push(s)},logs:[],ws:{send(s){g.sent.push(JSON.parse(s))}},sent:[],xlwPrepareImmediateEffect:async()=>true,xlwIsImmediateEffectBlocked:()=>false,isUnitSilenced:u=>!!u.silenced,getUnitStars:u=>Number(u.card.score)+Number(u.bonusScore||0)};
 g.window=g;vm.createContext(g);
 vm.runInContext(section('window.xlwRewardWithDebbie =','// A physical board entry')+section('function xlwLogSharedCardEffect(','// 實作動態自適應縮放引擎')+section('// End Dessert General retrieval.','window.xlwResolveFairyLawyer ='),g);
 return {g,card,zone,run:()=>g.xlwResolvePG2Summon(card,zone,1,own)};
}
for(const own of [true,false])test('Libra shared summon awards both sides once, rounding down and excluding existing bonuses: '+own,async()=>{
 const {g,run}=fixture(own);await run();await run();
 assert.equal(g.playerBonusScore,15);assert.equal(g.enemyBonusScore,23);assert.equal(g.renders,1);
});
test('online only summoning client resolves; mirrored peer cannot add a second reward',async()=>{
 const a=fixture(true,true),b=fixture(false,true);await a.run();await b.run();
 assert.equal(a.g.playerBonusScore,15);assert.equal(a.g.enemyBonusScore,23);assert.equal(b.g.playerBonusScore,10);assert.equal(b.g.enemyBonusScore,20);assert.equal(a.g.sent.length,1);
});
for(const why of ['countered','blocked','silenced','removed','replaced','negated'])test('Libra does not earn rewards if '+why,async()=>{
 const {g,zone,run}=fixture(true);
 if(why==='countered')g.xlwPrepareImmediateEffect=async()=>false;
 if(why==='blocked')g.xlwIsImmediateEffectBlocked=()=>true;
 if(why==='silenced')g.field[zone][1].silenced=true;
 if(why==='removed')g.field[zone][1]=null;
 if(why==='replaced')g.field[zone][1]={card:{...libra,_xlwInstanceId:'other-libra'}};
 if(why==='negated')g.field[zone][1].xlwImmediateNegated=true;
 await run();assert.equal(g.playerBonusScore,10);assert.equal(g.enemyBonusScore,20);
});
for(const own of [true,false])test('Libra receives Debbie reward bonus only on the summoning side: '+own,async()=>{
 const {g,run}=fixture(own),debbie={card:{id:'SSR-ORC-0010',name:'委託者 戴比',score:0}};
 g.field.player_back[2]=debbie;g.field.enemy_back[2]=structuredClone(debbie);await run();
 assert.equal(g.playerBonusScore,15+(own?1:0));assert.equal(g.enemyBonusScore,23+(own?0:1));
});
test('Libra grants zero for an empty field, and a fresh entry can trigger again',async()=>{
 const {g,zone,card,run}=fixture(true);g.field.enemy_front.fill(null);g.field.enemy_back.fill(null);await run();
 assert.equal(g.playerBonusScore,10);assert.equal(g.enemyBonusScore,23);
 g.field[zone][1]={card:{...card}};await run();assert.equal(g.enemyBonusScore,26);
});
test('both normal player summon and AI summon use the shared effect, no legacy duplicate branch',()=>{
 const player=section('async function performSummonToSlot(','async function runLanternImpPlacementFlow('),ai=section('async function triggerAiSummonEffects(','// 🍬 甜點王國：軟糖幻影');
 assert.match(player,/await window\.xlwResolvePG2Summon\(card, zone, idx, isPlayer\)/);
 assert.match(ai,/await window\.xlwResolvePG2Summon\(card, destZone, destIdx, false\)/);
 assert.doesNotMatch(player,/SSSR-NMS-0068/);
});
test('special placement bypassing normal summon invokes Libra after its counter window',async()=>{
 const {g,zone,card}=fixture(true);
 const special=section('async function performSummonToSlot(','} else if (selectedHandForSummon === "TRAVELER")');
 assert.match(special,/if\(!summonAllowed\).*\n[\s\S]*window\.xlwResolveLibraReward\?\.\(card,zone,idx,summonOwner\)/);
 assert.equal(g.xlwResolveLibraReward(card,zone,1,true),true);
 assert.equal(g.playerBonusScore,15);assert.equal(g.enemyBonusScore,23);
 await g.xlwResolvePG2Summon(card,zone,1,true);
 assert.equal(g.playerBonusScore,15);assert.equal(g.enemyBonusScore,23);
});
