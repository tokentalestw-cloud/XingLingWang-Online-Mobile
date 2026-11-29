const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('static/game_v8.js','utf8');
for(const own of [true,false])for(const srcRow of ['front','back'])for(const dstRow of ['front','back'])for(const silenced of [true,false])test(`Hound requires two front-row units in the same lane: ${own}/${srcRow}/${dstRow}/${silenced}`,()=>{
 const field=Object.fromEntries(['player_front','player_back','enemy_front','enemy_back'].map(z=>[z,Array(5).fill(null)]));const side=own?'player_':'enemy_',opp=own?'enemy_':'player_',hound={card:{id:'C-ORC-0073'},silenced},target={card:{id:'plain'}};field[side+srcRow][2]=hound;field[opp+dstRow][2]=target;
 const g={field,xlwHasAngelSeason:()=>false,isUnitSilenced:u=>u?.silenced};g.window=g;vm.runInNewContext(source.slice(source.indexOf('window.xlwIsOrcHound ='),source.indexOf('  const c = slot.card;',source.indexOf('function isUnitConfined(')))+'return false;}',g);
 assert.equal(g.isUnitConfined(opp+dstRow,2),srcRow==='front'&&dstRow==='front'&&!silenced);assert.equal(g.xlwOrcHoundTarget(side+srcRow,2),srcRow==='front'&&dstRow==='front'?target:null);
});
for(const own of [true,false])for(const mode of ['both','stop-front','stop-rear','front-failure','no-front','no-pierce','low'])test(`Trophy piercing follows attacker choices and front-before-rear order: ${own}/${mode}`,async()=>{
 const side=own?'player_':'enemy_',opp=own?'enemy_':'player_',field=Object.fromEntries(['player_front','player_back','enemy_front','enemy_back'].map(z=>[z,Array(5).fill(null)]));const attacker={card:{id:'attacker'},trophyTargetId:'cup',power:mode==='low'?3:8};field[side+'front'][2]=attacker;field[opp+'front'][2]={card:{name:'front'}};field[opp+'back'][2]={card:{name:'rear'}};if(mode==='no-front')field[opp+'front'][2]=null;
 const calls=[],g={field,structuredClone,turn:4,graveyard:[],enemyGraveyard:[],playerBonusScore:0,enemyBonusScore:0,getUnitAtk:u=>u.power,showCombatNumberAnimation:async()=>{},XLWBattleFlow:{settle:u=>{u.tapped=true;u.attacking=false;}},destroyUnit:async(z,i)=>{field[z][i]=null;},xlwHandleUnitTappedTriggers:async()=>{},checkUnitHasPiercing:()=>mode!=='no-pierce',logBattle(){},render(){},xlwBattleRuleChoice:async(a,b,z)=>{calls.push('choose:'+z);return !((mode==='stop-front'&&z.endsWith('front'))||(mode==='stop-rear'&&z.endsWith('back')));},resolveUnitCombat:async(a,b,z,i,owner,opts)=>{assert.equal(opts.piercingFollowup,true);calls.push('fight:'+z);opts.outcome.attackerSuccess=mode!=='front-failure';}};g.window=g;vm.runInNewContext(source.slice(source.indexOf('const TROPHY_ATTACK'),source.indexOf('// 主要階段開始時效果 (PG2',source.indexOf('const TROPHY_ATTACK'))),g);g.xlwStarLineTrophies[2]={id:'cup',card:{id:'SR-NMG-0042'},irrigation:15,owner:own?'enemy':'player'};
 await g.xlwResolveTrophyAttack(attacker,side+'front',2);assert.equal(g.xlwStarLineTrophies[2].irrigation,mode==='low'?12:7);
 const expected=mode==='both'?['choose:'+opp+'front','fight:'+opp+'front','choose:'+opp+'back','fight:'+opp+'back']:mode==='stop-front'?['choose:'+opp+'front']:mode==='stop-rear'?['choose:'+opp+'front','fight:'+opp+'front','choose:'+opp+'back']:mode==='front-failure'?['choose:'+opp+'front','fight:'+opp+'front']:mode==='no-front'?['choose:'+opp+'back','fight:'+opp+'back']:[];assert.deepEqual(calls,expected);if(mode==='low')assert.equal(field[side+'front'][2],null);
});

test('a repeated mirrored Trophy attack never deducts irrigation or pays the reward twice',async()=>{
 const g={structuredClone,turn:8,graveyard:[],enemyGraveyard:[],playerBonusScore:0,enemyBonusScore:0,getUnitAtk:u=>u.power,showCombatNumberAnimation:async()=>{},destroyUnit:async()=>{},xlwHandleUnitTappedTriggers:async()=>{},logBattle(){},render(){}};g.window=g;vm.runInNewContext(source.slice(source.indexOf('const TROPHY_ATTACK'),source.indexOf('// 主要階段開始時效果 (PG2',source.indexOf('const TROPHY_ATTACK'))),g);
 const cup={id:'cup',card:{id:'SR-NMG-0042'},irrigation:15,owner:'enemy'};g.xlwStarLineTrophies[0]=cup;const attacker={card:{_xlwInstanceId:'a'},power:5,trophyTargetId:'cup',trophyAttackId:'first'};
 await g.xlwResolveTrophyAttack(attacker,'player_front',0);await g.xlwResolveTrophyAttack(structuredClone(attacker),'player_front',0);assert.equal(cup.irrigation,10);
 attacker.trophyAttackId='second';attacker.power=10;await g.xlwResolveTrophyAttack(attacker,'player_front',0);assert.equal(cup.irrigation,0);assert.equal(g.playerBonusScore,15);await g.xlwResolveTrophyAttack(attacker,'player_front',0);assert.equal(g.playerBonusScore,15);assert.equal(g.enemyGraveyard.length,1);
});

test('Trophy rejects attachment magic without gaining immunity to every consumable spell',()=>{
 const a=source.indexOf('function isUnitMagicImmune('),b=source.indexOf('  const c = unit.card || unit;',a);const g={xlwStarLineTrophies:[],XLW_equipSpellCard:null};g.window=g;vm.runInNewContext(source.slice(a,b)+'return false;}',g);const trophy={card:{id:'SR-NMG-0042'}};
 assert.equal(g.isUnitMagicImmune(trophy,'star_trophy',0,{name:'菜刀',art_subtype:'永久，裝備'}),true);
 assert.equal(g.isUnitMagicImmune(trophy,'star_trophy',0,{name:'消耗魔法',art_subtype:'消耗'}),false);
 const shield={name:'法術保護',art_subtype:'消耗'};g.XLW_equipSpellCard=shield;assert.equal(g.isUnitMagicImmune(trophy,'star_trophy',0,shield),true);
});
