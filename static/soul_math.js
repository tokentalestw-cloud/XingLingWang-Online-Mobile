/* Exact signed, multi-valued soul selection. Each physical candidate is used at most once. */
(function(g){'use strict';
 function solve(targets,values){
  const wanted=new Set((Array.isArray(targets)?targets:[targets]).filter(Number.isInteger));
  let states=new Map([[0,[]]]);
  for(let i=0;i<values.length;i++){
   const next=new Map(states);
   for(const [sum,path] of states)for(const value of [...new Set(values[i])].filter(Number.isInteger)){
    const total=sum+value,picked=[...path,{index:i,value}];
    if(wanted.has(total))return picked;
    if(!next.has(total))next.set(total,picked);
   }
   states=next;
  }
  return null;
 }
 function valid(picks,targets,values){
  return Array.isArray(picks)&&picks.length>0&&new Set(picks.map(p=>p.index)).size===picks.length&&picks.every(p=>Number.isInteger(p.index)&&values[p.index]?.includes(p.value))&&(Array.isArray(targets)?targets:[targets]).includes(picks.reduce((n,p)=>n+p.value,0));
 }
 g.XLWSoulMath={solve,valid};
})(typeof window==='undefined'?globalThis:window);
