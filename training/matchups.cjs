// Offline: node training/matchups.cjs weights.json [shard=0] [shards=1]
// Fit per-faction pairs; use a disjoint validation stream before replacing the default.
'use strict';
global.XLWMatchups={};
const {game,ai}=require('./arena.cjs');
const model=require(require('path').resolve(process.argv[2]));
const shard=+process.argv[3]||0,stride=+process.argv[4]||1;
const {races}=ai;
for(let k=shard;k<races.length**2;k+=stride){
 const i=Math.floor(k/races.length),j=k%races.length,r=races[i],opp=races[j];
 const options=ai.profiles.filter(p=>p.race===r).flatMap(p=>[0,1,2,3].map(variant=>({id:p.id,variant})));
 const score=(plan,offset,n)=>{
  let wins=0;
  for(let x=0;x<n;x++)for(let first=0;first<2;first++){
   const seed=offset+k*127+x;
   const rivals=ai.profiles.filter(p=>p.race===opp);
   const b={id:rivals[x%rivals.length].id,variant:Math.floor(x/rivals.length)%4};
   wins+=game(i,j,model.policies[r],model.policies[opp],seed,first,plan,b);
  }
  return wins;
 };
 const base={variant:0};
 const ranked=options.map(p=>[score(p,119123,20),p]).sort((a,b)=>b[0]-a[0]);
 const winner=ranked[0][1],control=score(base,336790,32),trial=score(winner,336790,32);
 const apply=trial>=control+3;
 console.log(JSON.stringify({r,opp,control,trial,apply,winner,games:40*options.length+128}));
}
