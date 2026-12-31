const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync('static/game_v8.js','utf8'),cards=JSON.parse(fs.readFileSync('data/cards.json','utf8'));
const slice=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return source.slice(i,j);};
const base={require,__dirname,console};vm.runInNewContext(fs.readFileSync('tests/test_unit_destruction.cjs','utf8').split('let tests = 0;')[0],base);
const card=id=>structuredClone(cards.find(c=>c.id===id));
const III='SR-EWD-0028';
function fixture(own=true,multi=true,mode='accept'){
  const g=base.fixture();
  Object.assign(g,{structuredClone,crypto:require('node:crypto').webcrypto,phase:'防守階段',isMyTurn:false,isMultiplayer:multi,normalSummonUsed:true,tacticalSummonUsed:true,selectedHandForSummon:null,selectedTributeCard:null,tributeWaitingPosition:false});
  for(const [side,name]of [['player','xlwGetEmptyPlayerSlots'],['enemy','xlwGetEmptyEnemySlots']])g[name]=()=>['front','back'].flatMap(r=>g.field[side+'_'+r].flatMap((u,idx)=>u?[]:[{zone:side+'_'+r,idx}]));
  g.xlwIsUnitUnsacrificable=()=>false;
  g.setStatus=()=>{};
  g.xlwCheckDesireQueenConstraint=()=>true;
  g.isUnitSilenced=u=>!!u?.silenced;
  g.xlwCanSummonToZone=()=>true;
  g.xlwIsUnitBarbarian=()=>false;
  g.xlwResolveSavageAfterDestruction=async()=>{};
  g.xlwResolvePG2Destruction=async()=>{};
  vm.runInContext(fs.readFileSync('static/duel_consistency.js','utf8'),g);
  vm.runInContext(slice('function xlwIsTengu(', 'function isUnitIndestructible('),g);
  vm.runInContext(slice('function xlwFactionDecisionKey(', '// ===== 綁架'),g);
  vm.runInContext(slice('// 超級賽野人III:','// Both human seats choose destruction targets'),g);
  vm.runInContext(slice('window.xlwSpecialSummonUnit =','window.xlwIsImmediateEffectBlocked ='),g);
  // Real placement's initial gate; isolate its subsequent unrelated effects.
  const gate=slice('async function performSummonToSlot(zone, idx)', '  const isTributePlacement =');
  vm.runInContext(gate+'return true;}',g);
  const initialPlacement=g.performSummonToSlot;
  g.placements=[];g.choices=[];
  g.performSummonToSlot=async (...args)=>{
    g.placements.push(args);
    assert.equal(await initialPlacement(...args),true,'event must authorize actual special-placement gate');
    assert.equal(g.xlwBlueStarRequirement(args[0],true,args[3]?.savageIII),'');
  };
  g.triggerAiSummonEffects=async(c,z,i)=>g.placements.push([c,z,i]);
  g.checkForPlayerSummonCounters=async()=>{};
  const hand=()=>own?g.hand:g.XLW_ENEMY.hand;
  g.xlwChooseFactionAction=async (local,key,title,message,options,config)=>{
    assert.equal(local,own,'decision belongs to the controller of destroyed II');
    g.choices.push({key,options,config});
    if(key.endsWith(':slot')){
      if(mode==='occupied'){for(const side of [own?'player_front':'enemy_front',own?'player_back':'enemy_back'])g.field[side].fill({card:{id:'block'}});}
      if(mode==='lost-during-slot')hand().splice(0,1);
      return mode==='cancel-slot'?null:0;
    }
    if(mode==='decline')return -1;
    if(mode==='lost')hand().splice(0,1);
    if(mode==='snapshot'){if(own)g.hand=structuredClone(g.hand);else g.XLW_ENEMY.hand=structuredClone(g.XLW_ENEMY.hand);}
    return 0;
  };
  g.handPile=hand;g.initialPlacement=initialPlacement;
  return g;
}
for(const own of [true,false])for(const multi of [true,false])for(const id of ['SR-EWD-0025','SSSR-EWD-0025'])test('II destroyed summons exactly one III '+own+'/'+multi+'/'+id,async()=>{
  const g=fixture(own,multi),z=(own?'player':'enemy')+'_front',dead={card:card(id),equipments:[],summonedTurn:3};
  g.field[z][2]=dead;g.handPile().push(card(III),card(III));
  const other=own?g.XLW_ENEMY.hand:g.hand;other.push(card(III));
  await g.destroyUnit(z,2,own?'player':'enemy',false,true);
  const fieldUnits=[...g.field[z],...g.field[z.replace('front','back')]].filter(u=>u?.card?.id===III);
  assert.equal(fieldUnits.length,1);assert.equal(g.handPile().length,1);assert.equal(other.length,1);
  assert.equal(g.normalSummonUsed,true);assert.equal(g.tacticalSummonUsed,true);assert.equal(g.placements.length,1);
  assert.equal(await g.xlwResolveSavageIII(dead,z,2),false,'no repeated opportunity');
  assert.equal(g.xlwBlueStarRequirement(card(III),own).length>0,true,'cannot play remaining copy later');
  if(own)assert.equal(g.xlwBlueStarRequirement(g.placements[0][0],true,g.placements[0][3].savageIII).length>0,true,'permit expires');
});
for(const own of [true,false])test('III is never a normal or unrelated summon '+own,async()=>{
  const g=fixture(own),c=card(III),zone=(own?'player':'enemy')+'_front';
  g.handPile().push(c);g.field[zone][0]={card:card('SR-EWD-0025')};
  assert.match(g.xlwBlueStarRequirement(c,own),/被破壞/);
  assert.equal(g.canSummonCard(c,own,{silent:true}),false);
  assert.equal(await g.xlwSpecialSummonUnit(c,own,{sourcePile:g.handPile,asPlay:true}),false);
  assert.equal(await g.xlwSpecialSummonUnit(c,own,{sourcePile:g.handPile,savageIII:{}}),false);
  assert.equal(await g.xlwResolveSavageIII(g.field[zone][0],zone,0),false,'living II not sufficient');
  assert.equal(g.handPile().length,1);
  if(own)assert.equal(await g.initialPlacement(c,zone,1),undefined,'direct placement gate rejects');
});
for(const mode of ['decline','lost','occupied','lost-during-slot','cancel-slot','snapshot','wrong-source','no-hand','prevented'])test('III preserves and validates actual destruction / '+mode,async()=>{
  const g=fixture(true,true,mode),z='player_front',dead={card:card(mode==='wrong-source'?'EWD-0017':'SR-EWD-0025'),equipments:[],summonedTurn:3};
  g.field[z][2]=dead;if(mode!=='no-hand')g.hand.push(card(III));
  if(mode==='prevented')g.isUnitIndestructible=()=>true;
  await g.destroyUnit(z,2,'player',false,true);
  const placed=[...g.field.player_front,...g.field.player_back].filter(u=>u?.card?.id===III).length;
  assert.equal(placed,mode==='snapshot'?1:0);
  const expected=['lost','lost-during-slot','snapshot','no-hand'].includes(mode)?0:1;
  assert.equal(g.hand.length,expected);
});
test('AI normal selection ignores III and keeps another legal unit',()=>{
  const g=fixture(false,false);
  g.phase='召喚階段';g.isMyTurn=false;
  const ordinary=card('EWD-0017');
  g.XLW_ENEMY.hand=[card(III),ordinary];
  vm.runInContext(slice('window.aiFindBestSummonableCard =','async function runEnemyTurn'),g);
  assert.equal(g.aiFindBestSummonableCard().card,ordinary);
  g.XLW_ENEMY.hand=[card(III)];
  assert.equal(g.aiFindBestSummonableCard(),null);
});
test('mirrored online decisions use a single owner prompt per selection and placement',async()=>{
  const a=fixture(true,true),b=fixture(false,true);
  a.player_role='player1';b.player_role='player2';
  a.room_id=b.room_id='savage-iii-fixture';
  const sharedII={...card('SR-EWD-0025'),_xlwInstanceId:'shared-ii'},sharedIII={...card(III),_xlwInstanceId:'shared-iii'};
  a.field.player_front[2]={card:structuredClone(sharedII),equipments:[],summonedTurn:3};
  b.field.enemy_front[2]={card:structuredClone(sharedII),equipments:[],summonedTurn:3};
  a.hand.push(structuredClone(sharedIII));b.XLW_ENEMY.hand.push(structuredClone(sharedIII));
  const broker=fs.readFileSync('static/faction_choices.js','utf8');
  vm.runInContext(broker,a);vm.runInContext(broker,b);
  let ca,cb,prompts=0;
  ca=a.XLWFactionChoices.create({choose:async(title,message,options)=>{prompts++;assert.ok(options.some(o=>o.value===0));return 0;},send:m=>queueMicrotask(()=>cb.receive(m))});
  cb=b.XLWFactionChoices.create({choose:async()=>assert.fail('opponent must not choose for controller'),send:m=>queueMicrotask(()=>ca.receive(m))});
  a.xlwChooseFactionAction=(...args)=>ca.choose(...args);
  b.xlwChooseFactionAction=(...args)=>cb.choose(...args);
  await Promise.all([a.destroyUnit('player_front',2,'player',false,true),b.destroyUnit('enemy_front',2,'enemy',false,true)]);
  assert.equal(prompts,2);
  assert.equal(a.field.player_front[0].card._xlwInstanceId,'shared-iii');assert.equal(b.field.enemy_front[0].card._xlwInstanceId,'shared-iii');
  assert.equal(a.hand.length,0);assert.equal(b.XLW_ENEMY.hand.length,0);
  assert.equal(ca.waiting,false);assert.equal(cb.waiting,false);
});
test('same physical II may be destroyed again after revival; each opportunity has a new choice key',async()=>{
  const g=fixture(true,true),z='player_front',dead={card:{...card('SR-EWD-0025'),_xlwInstanceId:'revived-ii'},equipments:[],summonedTurn:3};
  g.hand.push(card(III),card(III));g.field[z][2]=dead;
  await g.destroyUnit(z,2,'player',false,true);
  g.field[z][2]=dead;
  await g.destroyUnit(z,2,'player',false,true);
  assert.equal(g.hand.length,0);assert.equal(g.placements.length,2);
  const keys=g.choices.filter(c=>!c.key.endsWith(':slot')).map(c=>c.key);
  assert.equal(new Set(keys).size,2);
});
test('pending Traveler selection cannot bypass the direct special-placement restriction',async()=>{
  const g=fixture();g.selectedHandForSummon='TRAVELER';
  assert.equal(await g.initialPlacement(card(III),'player_front',0),undefined);
});
