/* Correlated faction choices: a single modal per logical decision, including mirrored resolution. */
(function(global){
 'use strict';
 function create(adapter){
  const local=new Map(),waiters=new Map(),answers=new Map();
  const trim=map=>{if(map.size>256)map.delete(map.keys().next().value);};
  const soulValid=(options,value,config)=>{
   if(!Array.isArray(value))return false;
   const parsed=value.map(v=>typeof v==='string'&&/^[0-9]+:-?[0-9]+$/.test(v)?v.split(':').map(Number):null);
   return parsed.every(p=>p&&options.find(o=>o.soulIndex===p[0])?.soulValues?.includes(p[1]))&&new Set(parsed.map(p=>p[0])).size===parsed.length&&(!parsed.length||config.targetTotals?.includes(parsed.reduce((n,p)=>n+p[1],0)));
  };
  const valid=(options,value,config={})=>config.soulReturn?soulValid(options,value,config):config.multiSelect?
   Array.isArray(value)&&new Set(value).size===value.length&&value.length<=(config.maxSelected||Infinity)&&
   value.every(v=>options.some(o=>o.value===v))&&(!value.length||value.reduce((n,v)=>n+Number(options.find(o=>o.value===v).weight||0),0)===config.targetTotal):options.some(o=>o.value===value);
  const fallback=(options,config)=>config?.multiSelect?[]:options[0].value;
  function own(key,title,message,options,config){
   if(!local.has(key)){
    const task=Promise.resolve().then(()=>adapter.choose(title,message,options,config)).then(value=>{
     const result=valid(options,value,config)?value:fallback(options,config);
     adapter.send({action:'faction_choice_result',key,value:result});return result;
    });local.set(key,task);trim(local);
   }
   return local.get(key);
  }
  async function choose(isLocal,key,title,message,options,config={}){
   if(!options?.length)return null;
   if(options.length===1&&!config.forceChoice&&!config.multiSelect)return options[0].value;
   if(isLocal)return own(key,title,message,options,config);
   if(answers.has(key)){const value=answers.get(key);answers.delete(key);return valid(options,value,config)?value:fallback(options,config);}
   if(!waiters.has(key)){
    let resolve;const promise=new Promise(done=>resolve=done);waiters.set(key,{resolve,promise,options,config});
    adapter.send({action:'faction_choice_request',key,title,message,options,config});
   }
   return waiters.get(key).promise;
  }
  function receive(data){
   if(typeof data.key!=='string'||data.key.length>300)return;
   if(data.action==='faction_choice_result'){
    const pending=waiters.get(data.key);
    if(pending){if(valid(pending.options,data.value,pending.config)){waiters.delete(data.key);pending.resolve(data.value);}}
    else{answers.set(data.key,data.value);trim(answers);}
   }else if(data.action==='faction_choice_request'&&Array.isArray(data.options)&&data.options.length>0&&data.options.length<=512){
    void own(data.key,data.title,data.message,data.options,data.config);
   }
  }
  return {choose,receive,get waiting(){return waiters.size>0;}};
 }
 global.XLWFactionChoices={create};
})(typeof window==='undefined'?globalThis:window);
