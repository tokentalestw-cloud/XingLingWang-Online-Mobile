const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('static/game_v8.js','utf8');
function fixture(role){const g={structuredClone,player_role:role,playerBonusScore:0,enemyBonusScore:0,isMyTurn:false,quietEventRecovery:false,data:{}};g.window=g;vm.createContext(g);const a=source.indexOf('window.XLW_trophyRewards = new Map()'),b=source.indexOf('window.xlwTrophyAt =',a);vm.runInContext(source.slice(a,b),g);g.xlwRestoreFactionState=s=>g.xlwRestoreTrophyRewards(s?.trophyRewards,true);const x=source.indexOf('        const trophyBonusCoverage='),y=source.indexOf('        if (Array.isArray(s.enemyGraveyard))',x);vm.runInContext('function apply(s){'+source.slice(x,y)+'}',g);return g;}
for(const role of ['player1','player2'])for(const side of ['player','enemy'])test(`a stale post-combat snapshot cannot erase the Trophy reward: ${role}/${side}`,()=>{
 const g=fixture(role),beneficiary=side==='player'?role:role==='player1'?'player2':'player1';g.xlwRegisterTrophyReward('cup',beneficiary);g[side+'BonusScore']=15;
 g.apply({factionState:{trophyRewards:[]},playerBonusScore:0,enemyBonusScore:0});assert.equal(g[side+'BonusScore'],15);
 g[side+'BonusScore']=10;g.apply({factionState:{trophyRewards:[]},playerBonusScore:0,enemyBonusScore:0});assert.equal(g[side+'BonusScore'],10,'preserve the current earned balance, including later costs');
 const receipts=[{id:'cup',beneficiary}];g.apply({factionState:{trophyRewards:receipts},playerBonusScore:0,enemyBonusScore:0});assert.equal(g[side+'BonusScore'],0,'a current snapshot can legitimately spend or reduce all bonus');
});
for(const role of ['player1','player2'])test('new receipts and bonus arrive together; duplicates never issue a second reward: '+role,()=>{
 const g=fixture(role),state={factionState:{trophyRewards:[{id:'cup',beneficiary:role}]},playerBonusScore:0,enemyBonusScore:15};g.apply(state);assert.equal(g.playerBonusScore,15);assert.equal(g.xlwRegisterTrophyReward('cup',role),false);g.apply(state);assert.equal(g.playerBonusScore,15);assert.equal(g.XLW_trophyRewards.size,1);
 const saved=JSON.parse(JSON.stringify(g.xlwCaptureTrophyRewards()));g.xlwRestoreTrophyRewards(saved,false);assert.equal(g.xlwTrophyBonusCoverage({trophyRewards:[]}).player,false);
});
test('each Trophy stays represented after its lane is reused, and only the winning side needs coverage',()=>{
 const g=fixture('player1');g.xlwRegisterTrophyReward('old-cup','player1');g.xlwRegisterTrophyReward('new-cup','player1');g.playerBonusScore=30;g.enemyBonusScore=7;
 g.apply({factionState:{trophyRewards:[{id:'new-cup',beneficiary:'player1'}]},playerBonusScore:3,enemyBonusScore:15});assert.equal(g.playerBonusScore,30);assert.equal(g.enemyBonusScore,3);
 g.apply({factionState:{trophyRewards:g.xlwCaptureTrophyRewards()},playerBonusScore:2,enemyBonusScore:25});assert.equal(g.playerBonusScore,25);assert.equal(g.enemyBonusScore,2);
});
test('restoring a local match replaces receipts while a peer snapshot cannot delete known receipts',()=>{
 const g=fixture('player1');g.xlwRegisterTrophyReward('cup','player1');g.xlwRestoreTrophyRewards([],true);assert.equal(g.XLW_trophyRewards.size,1);g.xlwRestoreTrophyRewards([],false);assert.equal(g.XLW_trophyRewards.size,0);g.xlwRestoreTrophyRewards([{id:'x',beneficiary:'invalid'},{id:'',beneficiary:'player1'}],true);assert.equal(g.XLW_trophyRewards.size,0);
});

test('partially observed independent Trophy rewards merge once instead of canceling each other',()=>{
 const a=fixture('player1'),b=fixture('player1');a.xlwRegisterTrophyReward('cup-a','player1');a.playerBonusScore=15;b.xlwRegisterTrophyReward('cup-b','player1');b.playerBonusScore=15;
 const snapshot=g=>({factionState:{trophyRewards:JSON.parse(JSON.stringify(g.xlwCaptureTrophyRewards()))},playerBonusScore:0,enemyBonusScore:g.playerBonusScore});const sa=snapshot(a),sb=snapshot(b);
 a.apply(sb);b.apply(sa);assert.equal(a.playerBonusScore,30);assert.equal(b.playerBonusScore,30);a.apply(sb);assert.equal(a.playerBonusScore,30);
 const latest=snapshot(b);latest.enemyBonusScore=25;a.apply(latest);assert.equal(a.playerBonusScore,25,'a fully observed legitimate cost still applies');
});
