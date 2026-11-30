const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const g={document:{addEventListener(){}},addEventListener(){}};g.window=g;vm.createContext(g);vm.runInContext(fs.readFileSync('static/traveler_figure.js','utf8'),g);
const eligible={started:true,mulligan:false,gameOver:false,needsDraw:false,hasSpace:true,phase:'召喚階段',normalUsed:false,tacticalUsed:false};
for(const [label,patch] of Object.entries({pregame:{started:false},mulligan:{mulligan:true},finished:{gameOver:true},draw:{needsDraw:true},full:{hasSpace:false},spent:{normalUsed:true},defense:{phase:'防守階段'},attack:{phase:'進攻宣言'}}))test('forest figure unavailable during '+label,()=>assert.equal(g.XLWTravelerFigure.available({...eligible,...patch}),false));
test('summon and tactical quotas independently control the figure',()=>{
 assert.equal(g.XLWTravelerFigure.available(eligible),true);
 assert.equal(g.XLWTravelerFigure.available({...eligible,normalUsed:true,phase:'戰術佈陣'}),true);
 assert.equal(g.XLWTravelerFigure.available({...eligible,phase:'戰術佈陣',tacticalUsed:true}),false);
});
test('walking is articulated geometry, with finite positions across a full stride',()=>{
 const rest=g.XLWTravelerFigure.model(0),walk=g.XLWTravelerFigure.model(Math.PI/2);
 assert.ok(rest.length>1000);assert.equal(rest.length,walk.length);
 assert.notDeepEqual(JSON.parse(JSON.stringify(rest.slice(0,180))),JSON.parse(JSON.stringify(walk.slice(0,180))));
 for(const f of walk)for(const p of f.p)assert.ok(p.every(Number.isFinite));
});
