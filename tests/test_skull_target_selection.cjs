const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('static/game_v8.js','utf8');
const helper=source.slice(source.indexOf('window.xlwResolveSkullDestruction ='),source.indexOf('window.xlwResolvePG2Destruction ='));
for(const own of [true,false])for(const mode of ['second','snapshot','replaced','immune','none','single'])test(`Skull destruction is chosen by its owner and validates the current physical target: ${own}/${mode}`,async()=>{
 const side=own?'enemy_':'player_',field={player_front:Array(5).fill(null),player_back:Array(5).fill(null),enemy_front:Array(5).fill(null),enemy_back:Array(5).fill(null)};
 const unit=id=>({card:{id,name:id,_xlwInstanceId:id}});field[side+'front'][0]=unit('first');field[side+'back'][3]=unit('chosen');
 if(mode==='none')field[side+'front'][0]=field[side+'back'][3]=null;if(mode==='single')field[side+'front'][0]=null;
 let calls=0,destroyed=[];const g={field,XLWDuelConsistency:{identify:()=>{}},isUnitEffectImmune:u=>!!u.immune,xlwFactionDecisionKey:()=> 'decision',destroyUnit:async(...args)=>destroyed.push(args),
 xlwChooseFactionAction:async(local,key,title,prompt,options,config)=>{calls++;assert.equal(local,own);assert.equal(config.forceChoice,true);assert.equal(config.boardOnly,true);const value=mode==='single'?0:1;assert.equal(options[value].boardTarget.idx,3);
 if(mode==='snapshot')field[side+'back'][3]=structuredClone(field[side+'back'][3]);if(mode==='replaced')field[side+'back'][3]=unit('newcomer');if(mode==='immune')field[side+'back'][3].immune=true;return value;}};
 g.window=g;vm.runInNewContext(helper,g);const ok=['second','snapshot','single'].includes(mode);assert.equal(await g.xlwResolveSkullDestruction(unit('source'),own?'player_extra':'enemy_front',own,'effect'),ok);assert.equal(calls,mode==='none'?0:1);assert.equal(destroyed.length,ok?1:0);if(ok)assert.deepEqual(destroyed[0],[side+'back',3,own?'enemy':'player',false]);
});
test('Both real card branches use the same owner-aware target selection',()=>{
 assert.match(source,/xlwResolveSkullDestruction\(destroyedUnit,zone,isPlayerUnit,'soul-skull-destruction'\)/);
 assert.match(source,/xlwResolveSkullDestruction\(\{card:spellCard\},'player_extra',true,'head-extra-destruction'\)/);
});
