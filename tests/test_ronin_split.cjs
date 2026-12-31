const test=require('node:test'), assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const base={require,__dirname,console};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'test_unit_destruction.cjs'),'utf8').split('let tests = 0;')[0],base);
function game(side='player'){
 const g=base.fixture();
 Object.assign(g,{structuredClone,isMultiplayer:false,xlwChooseFactionAction:async(l,k,t,m,options)=>options[0].value});
 for(const f of ['xlwRoninVictory','xlwDiscardFusionMagic','xlwFusionSeparationSlots','xlwFactionDecisionKey','cleanUnitLeavingField','xlwSeparateSingleFusedUnit'])vm.runInContext(base.section(f),g);
 const ronin=base.unit('SR-RBT-0069',7,{attacking:true,tapped:true,isCombined:true,fusionType:'mecha',devourCards:[{card:base.unit('partner',2).card}],kidnappedCards:[{id:'third',originalOwner:side,_xlwMechaCaptive:true}]});
 const other=base.unit('other',6,{isCombined:true,fusionType:'mecha',devourCards:[{card:{id:'fourth'}}],kidnappedCards:[{id:'fifth'}]});
 const z=side+'_front';
 g.field[z][0]=other;g.field[z][2]=ronin;
 return {g,z,ronin,other};
}
for(const side of ['player','enemy'])for(const defending of [true,false])test('Ronin combat with another mecha intact '+side+' defense='+defending,async()=>{
 const {g,z,ronin,other}=game(side),before=structuredClone(other);
 const opp=side==='player'?'enemy':'player',oz=opp+'_front';
 g.field[oz][2]=base.unit('opponent',1);
 if(defending)ronin.attacking=false;
 await g.resolveUnitCombat(...(defending?[oz,2,z,2,side]:[z,2,oz,2,opp]));
 assert.equal(g.field[z][0],other);assert.deepEqual(structuredClone(other),before);
 const units=g.field[z].filter(Boolean);
 assert.equal(units.length,4);
 for(const [id,tap] of [['SR-RBT-0069',false],['partner',false],['third',true]]){
  const found=units.filter(u=>u.card.id===id);
  assert.equal(found.length,1);assert.equal(found[0].tapped,tap);assert.ok(!found[0].attacking&&!found[0].isCombined);
 }
 assert.equal(await g.xlwRoninVictory(ronin,z,2),0);
});
test('declining, silence and replacement during decision cannot split another machine',async()=>{
 for(const mode of ['no','mute','replace']){
  const {g,z,ronin,other}=game(),before=structuredClone(other);
  g.isUnitSilenced=()=>mode==='mute';
  g.xlwChooseFactionAction=async()=>{if(mode==='replace')g.field[z][2]=other;return mode==='no'?0:1};
  assert.equal(await g.xlwRoninVictory(ronin,z,2),0);
  assert.deepEqual(structuredClone(other),before);assert.equal(ronin.devourCards.length,1);
 }
});
test('stale placement does not overwrite a newly occupied cell',async()=>{
 const {g,z,ronin,other}=game();
 g.xlwChooseFactionAction=async(l,key,t,m,options)=>{
  if(key.endsWith(':place:0')){g.field[z][0]=null;g.field[z][1]=other;}
  return options[0].value;
 };
 await g.xlwRoninVictory(ronin,z,2);
 assert.equal(g.field[z][1],other);
});
test('remote Ronin owner picks both placements and the captive without moving the other mecha',async()=>{
 const {g,z,ronin,other}=game('enemy');
 g.isMultiplayer=true;g.ws={};g.player_role='player1';
 const decisions=[];
 g.xlwChooseFactionAction=async(local,key,title,message,options,config)=>{
  if(options.length===1)return options[0].value;
  assert.equal(local,false);assert.ok(config.actionChoices);
  decisions.push(title);return options.at(-1).value===0?1:options.at(-1).value;
 };
 assert.equal(await g.xlwRoninVictory(ronin,z,2),2);
 assert.equal(decisions.length,4);assert.equal(g.field[z][0],other);
 assert.equal(g.field[z][4].card.id,'SR-RBT-0069');assert.equal(g.field[z][3].card.id,'partner');
 assert.equal(g.field[z][2].card.id,'third');assert.equal(g.field[z][2].tapped,true);
});
