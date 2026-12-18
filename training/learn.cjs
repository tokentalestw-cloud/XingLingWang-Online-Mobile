'use strict';
const {ai,random,game}=require('./arena.cjs');
const races=ai.races;
const zero=()=>Array(8).fill(0);
function start(){
  return {version:1,generation:0,games:0,accepted:0,policies:Object.fromEntries(races.map(r=>[r,zero()]))};
}
// Matched opening seeds and reversed seats. Every challenger faces a frozen population.
function score(model,i,w,seed,n,details=false){
  let wins=0;
  const results=[];
  for(let j=0;j<races.length;j++){
    let total=0;
    for(let k=0;k<n;k++){
      const x=(Math.imul(seed,2654435761)+Math.imul(i*19+j,1373)+k)>>>0;
      for(const first of [0,1])total+=game(i,j,w,model.policies[races[j]],x,first);
    }
    wins+=total;
    if(details)results.push(total);
  }
  return details?results:wins;
}
function evolve(previous,indices){
  const next=structuredClone(previous);
  next.generation++;
  const seed=next.generation*13+2953;
  for(const i of indices){
    const base=previous.policies[races[i]],rng=random(seed*18349+i);
    let best=base,top=score(previous,i,base,seed,5);
    for(let k=0;k<4;k++){
      const candidate=base.map((v,index)=>{
        if(k===0&&index>=4||k===1&&index<4)return v;
        const amplitude=k===3?1:0.65;
        return Math.max(-1,Math.min(1,Math.round((v+(rng()*2-1)*amplitude)*100)/100));
      });
      const wins=score(previous,i,candidate,seed,5);
      if(wins>top){top=wins;best=candidate;}
    }
    next.games+=5*19*10;
    if(best===base)continue;
    // Require improvements on unseen shuffles and cap per-matchup regressions.
    const before=score(previous,i,base,seed+1,16,true);
    const after=score(previous,i,best,seed+1,16,true);
    next.games+=2*19*32;
    const gains=after.map((x,j)=>x-before[j]);
    if(gains.reduce((a,b)=>a+b,0)>=10&&Math.min(...gains)>=-9){
      next.policies[races[i]]=best;
      next.accepted++;
    }
  }
  return next;
}
function audit(model,seed,n){
  const baseline=start();
  const table=races.map((r,i)=>score(baseline,i,model.policies[r],seed,n,true));
  return {seed,games:19*19*2*n,wins:table.flat().reduce((a,b)=>a+b,0),table,races};
}
module.exports={start,evolve,audit};
if(require.main===module){
  const fs=require('node:fs');
  if(process.argv[2]==='step'){
    const data=JSON.parse(fs.readFileSync(0,'utf8'));
    const i=data.generation%19;
    process.stdout.write(JSON.stringify(evolve(data,[i])));
  }else{
    let model=start();
    const rounds=Number(process.argv[2]||4);
    for(let round=0;round<rounds;round++){
      model=evolve(model,races.map((_,i)=>i));
      console.error({round,games:model.games,accepted:model.accepted});
      fs.writeFileSync('training/checkpoint.json',JSON.stringify(model));
    }
    const report=audit(model,821077,48);
    fs.writeFileSync('training/validation.json',JSON.stringify(report));
    console.error(report.wins,report.games);
    process.stdout.write(JSON.stringify(model));
  }
}
