const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync('static/game_v8.js','utf8');
const section=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const cards=JSON.parse(fs.readFileSync('data/cards.json','utf8'));
const card=id=>structuredClone(cards.find(c=>c.id===id));
function setup(picks){
 const node={dataset:{card:JSON.stringify(card('R-EWD-0045'))}};
 const g={document:{getElementById:()=>node},turn:2,phase:'召喚階段',isMyTurn:true,isMultiplayer:false,structuredClone,
 field:{player_front:[{card:card('R-EWD-0039')},null],player_back:[{card:card('SSR-EWD-0021')}],enemy_front:[],enemy_back:[]},
 graveyard:[card('R-EWD-0021'),card('R-NMG-0018')],XLW_ENEMY:{hand:[]},hand:[],render(){},logBattle(){},
 xlwIsUnitBarbarian:u=>(u.card||u).id.includes('EWD'),xlwGetFactionFieldCard:()=>JSON.parse(node.dataset.card),
 cleanUnitLeavingField:async()=>{},xlwEwdInMainPhase:()=>true,showXLWChoiceModal:async()=>picks.shift(),
 xlwGetEmptyPlayerSlots:()=>g.field.player_front[1]?[]:[{zone:'player_front',idx:1}],xlwBlueStarRequirement:()=>false,xlwIsTengu:()=>false,
 performSummonToSlot:async()=>{},xlwCanSummonToZone:()=>true,xlwCheckDesireQueenConstraint:()=>true};
 g.window=g;vm.createContext(g);vm.runInContext(fs.readFileSync('static/duel_consistency.js','utf8')+
 section('async function xlwStoreGardenCards','window.xlwResolveExpansionTurnStart =')+
 section('window.xlwSpecialSummonUnit =','window.xlwIsImmediateEffectBlocked =')+
 section('async function xlwAiSmallTrap','window.checkForPlayerSummonCounters ='),g);
 g.store=()=>g.xlwStoreGardenCards(g.xlwGetFactionFieldCard(),true);
 g.stored=()=>g.xlwGetFactionFieldCard().templeStoredCards||[];
 return g;
}
for(const id of ['R-EWD-0021','SSR-EWD-0021'])test('Baby Savage catalogue '+id,()=>{
 assert.equal(card(id).name,'寶寶野人');assert.equal(card(id).score,-3);
});
for(const [picks,count] of [[[-1],0],[[0,-1],1],[[0,1],2],[[0,null],0]])test('Garden optional storage '+picks,async()=>{
 const g=setup(picks);await g.store();await g.store();
 assert.equal(g.stored().length,count);assert.equal(g.graveyard.length,count?1:2);
 assert.equal(!!g.field.player_back[0],count!==2);
});
for(const reason of ['success','cancel','full'])test('Missionary placement '+reason,async()=>{
 const g=setup([0,1,1,reason==='cancel'?null:0]);await g.store();const m=g.field.player_front[0];
 if(reason==='full')g.field.player_front[1]={card:card('R-EWD-0021')};
 const ok=await g.xlwSummonTempleCard(true,m);assert.equal(ok,reason==='success');
 assert.equal(g.stored().length,ok?1:2);assert.equal(m.missionaryTurn,ok?2:undefined);
 if(ok)assert.equal(g.field.player_front[1].card.id,'SSR-EWD-0021');
});
for(const mode of ['first','second','countered','immune'])test('AI Small Trap '+mode,async()=>{
 const g=setup([]);g.XLW_playerSummonCountThisTurn=mode==='first'?1:2;
 g.XLW_ENEMY.hand=[card('R-NMG-0018')];g.field.player_front[0].summonedTurn=2;g.field.player_front[0].card.attack='3';
 g.isUnitMagicImmune=()=>mode==='immune';g.aiCastSpell=async(c,resolve)=>{if(mode!=='countered')await resolve();};
 g.destroyUnit=async(z,i)=>g.field[z][i]=null;
 await g.xlwAiSmallTrap('player_front',0);
 assert.equal(g.field.player_front[0]===null,mode==='second');assert.equal(g.XLW_ENEMY.hand.length,['first','immune'].includes(mode)?1:0);
});
