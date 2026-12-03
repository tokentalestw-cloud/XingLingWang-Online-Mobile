const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const g={document:{addEventListener(){}},addEventListener(){}};g.window=g;vm.createContext(g);vm.runInContext(fs.readFileSync('static/traveler_figure.js','utf8'),g);
const eligible={started:true,mulligan:false,gameOver:false,needsDraw:false,hasSpace:true,phase:'召喚階段',normalUsed:false,tacticalUsed:false};
for(const [label,patch] of Object.entries({pregame:{started:false},mulligan:{mulligan:true},finished:{gameOver:true},draw:{needsDraw:true},full:{hasSpace:false},spent:{normalUsed:true},defense:{phase:'防守階段'},attack:{phase:'進攻宣言'}}))test('forest figure unavailable during '+label,()=>assert.equal(g.XLWTravelerFigure.available({...eligible,...patch}),false));
test('summon and tactical quotas independently control the figure',()=>{
 assert.equal(g.XLWTravelerFigure.available(eligible),true);
 assert.equal(g.XLWTravelerFigure.available({...eligible,normalUsed:true,phase:'戰術佈陣'}),true);
 assert.equal(g.XLWTravelerFigure.available({...eligible,phase:'戰術佈陣',tacticalUsed:true}),false);
});

test('sprite poses loop continuously, including negative and repeated cycle values',()=>{
 for(const x of [-100,-Math.PI*2,-.01,0,.01,Math.PI,Math.PI*2,100]){
  const frame=g.XLWTravelerFigure.frameFor(x,true);assert.ok(Number.isInteger(frame)&&frame>=0&&frame<8);
  assert.equal(g.XLWTravelerFigure.frameFor(x,false),0);
 }
 assert.equal(g.XLWTravelerFigure.frameFor(0,true),g.XLWTravelerFigure.frameFor(Math.PI*2,true));
});
test('packaged pose bounds stay inside the transparent atlas',()=>{
 const meta=JSON.parse(fs.readFileSync('art_sources/traveler_illustrated.frames.json','utf8'));
 assert.equal(meta.frames.length,8);
 for(const [x,y,w,h] of meta.frames)assert.ok(w>0&&h>0&&x>=0&&y>=0&&x+w<=meta.width&&y+h<=meta.height);
 const code=fs.readFileSync('static/traveler_figure.js','utf8');
 const frames=JSON.parse(code.split('/* PACKAGED_FRAMES_BEGIN */')[1].split('/* PACKAGED_FRAMES_END */')[0]);
 assert.deepEqual(frames,meta.frames);
});
test('missing artwork draws nothing; ready frames keep their proportions and mirror only when walking right',()=>{
 let loaded;
 const env={document:{addEventListener(){},querySelectorAll(){return[];}},addEventListener(){},Image:class{constructor(){loaded=this;}}};env.window=env;
 vm.createContext(env);vm.runInContext(fs.readFileSync('static/traveler_figure.js','utf8'),env);
 const draws=[],mirrors=[];
 const ctx={clearRect(){},save(){},restore(){},translate(){},scale(x,y){mirrors.push([x,y]);},fillRect(){},createRadialGradient(){return {addColorStop(){}};},drawImage(...a){draws.push(a);}};
 const canvas={width:384,height:576,getContext(){return ctx;}};
 env.XLWTravelerFigure.paint(canvas);assert.equal(draws.length,0);assert.equal(env.XLWTravelerFigure.ready,false);
 loaded.onload();assert.equal(env.XLWTravelerFigure.ready,true);
 env.XLWTravelerFigure.paint(canvas,0,-.4,false);assert.equal(draws.length,1);assert.ok(!mirrors.some(([x])=>x===-1));
 const [,sx,sy,sw,sh,dx,dy,dw,dh]=draws[0];assert.ok(Math.abs(dw/dh-sw/sh)<1e-10);assert.ok(dx>=0&&dy>=0&&dx+dw<=384&&dy+dh<=576);
 env.XLWTravelerFigure.paint(canvas,1,-.4,true);assert.ok(!mirrors.some(([x])=>x===-1));
 env.XLWTravelerFigure.paint(canvas,1,.4,true);assert.ok(mirrors.some(([x,y])=>x===-1&&y===1));assert.equal(ctx.imageSmoothingQuality,'high');
});

for(const tribute of [false,true])test('landing reveals only the current card without rebuilding game state; tribute='+tribute,()=>{
 const source=fs.readFileSync('static/game_v8.js','utf8'),a=source.indexOf('function playTravelerSummonAnimation('),b=source.indexOf('\nwindow.xlwCheckGoatResearcherTrigger',a);
 let renders=0,finish;const card={style:{visibility:'hidden'}},slot={querySelector(){return card;},classList:{add(){},remove(){}}};
 const env={Set,setTimeout(){},render(){renders++;},document:{querySelector(s){return s==='#playerForest'?{}:slot;}},XLW_animatingTributeSlots:new Set(tribute?['player_front:2']:[]),XLWTravelerFigure:{walk(_f,_t,_k,done){finish=done;}}};env.window=env;
 vm.createContext(env);vm.runInContext(source.slice(a,b),env);env.playTravelerSummonAnimation('#playerForest','player_front',2);
 assert.equal(renders,1);assert.ok(env.XLW_animatingSlots.has('player_front:2'));finish();
 assert.equal(renders,1,'landing is a visibility update and must not re-run card effect observers');
 assert.equal(env.XLW_animatingSlots.size,0);assert.equal(card.style.visibility,tribute?'hidden':'');
});
