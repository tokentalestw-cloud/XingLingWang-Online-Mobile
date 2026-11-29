const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('static/game_v8.js','utf8');const code=src.slice(src.indexOf('function xlwBoneSwordTargets('),src.indexOf('async function xlwResolveSoftClocks('));
for(const mode of ['success','resisted','replacement','cancel','non-skull','changed-turn'])test('Bone Sword requires successful destruction before permanent buff: '+mode,async()=>{
 const unit=(id,skull=true)=>({card:{id,name:id,faction:skull?'骷髏人':'獸人',_xlwInstanceId:id},equipments:[]});
 const g={turn:7,field:{player_front:[unit('cost'),unit('target'),unit('wrong',false),null,null],player_back:Array(5).fill(null)},graveyard:[],render(){},xlwLogSharedCardEffect(){},showXLWChoiceModal:async(title,message,options,config)=>{assert.equal(config.boardOnly,true);assert.equal(options.length,2);if(mode==='replacement')g.field.player_front[0]=unit('newcomer');if(mode==='changed-turn')g.turn++;return mode==='cancel'?null:0;},destroyUnit:async(z,i)=>{if(mode==='resisted')return false;g.graveyard.push(g.field[z][i].card);g.field[z][i]=null;g.showXLWChoiceModal=async()=>0;return true;}};g.window=g;vm.createContext(g);vm.runInContext(fs.readFileSync('static/duel_consistency.js','utf8'),g);vm.runInContext(code,g);
 if(mode==='non-skull')g.field.player_front[0]=g.field.player_front[1]=null;
 if(mode==='non-skull'){assert.equal(g.xlwBoneSwordTargets().length,0);return;}
 const spell={id:'C-SKT-0066',name:'骨中劍',_xlwInstanceId:'sword'};assert.equal(await g.xlwResolveBoneSword(spell),mode==='success');assert.equal(g.field.player_front[1].equipments.length,mode==='success'?1:0);assert.equal(g.graveyard.some(c=>c===spell),mode!=='success');
});
