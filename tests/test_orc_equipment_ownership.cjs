const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('static/game_v8.js','utf8');
function fixture(){
 const g={structuredClone,Date,Math,isMultiplayer:true,graveyard:[],enemyGraveyard:[],playerExileZone:[],enemyExileZone:[],xlwHasInnateWheelEntry:()=>false};g.window=g;g.XLW_ENEMY={grave:g.enemyGraveyard};vm.createContext(g);
 const a=source.indexOf('function xlwIsTrackedOrcEquipment('),b=source.indexOf('function xlwIsFieldMagic(',a);vm.runInContext(source.slice(a,b),g);
 const x=source.indexOf('function xlwIsPileCard('),y=source.indexOf('function xlwAddWheelEntry(',x);vm.runInContext(source.slice(x,y),g);
 g.graveyard=g.xlwGravePile([],true);g.enemyGraveyard=g.xlwGravePile([],false);g.XLW_ENEMY.grave=g.enemyGraveyard;return g;
}
for(const own of [true,false])test('physical hat/equipment cannot be replayed, but two real copies remain distinct: '+own,()=>{
 const g=fixture(),u={equipments:[]},hat={id:'R-ORC-0044',name:'符咒獸人的符咒帽',_xlwInstanceId:'hat-1'};
 assert.equal(g.xlwAttachTrackedOrcEquipment(u,hat,own),true);assert.equal(g.xlwAttachTrackedOrcEquipment(u,structuredClone(hat),own),false);
 assert.equal(u.equipments.length,1);assert.equal(u.attachedSpells.length,1);
 assert.equal(g.xlwAttachTrackedOrcEquipment(u,{...hat,_xlwInstanceId:'hat-2'},own),true);
 g.xlwDetachTrackedOrcEquipment(u,own?'player_front':'enemy_front');g.xlwDetachTrackedOrcEquipment(u,own?'player_front':'enemy_front');
 assert.equal((own?g.graveyard:g.enemyGraveyard).length,2);assert.equal(u.equipments.length,0);assert.equal(u.attachedSpells.length,0);
});
for(const own of [true,false])test('a cross-field Big Ear returns once to its holder graveyard: '+own,()=>{
 const g=fixture(),c={id:'SSSR-NMS-0064',name:'大耳賊',originalOwner:own?'player':'enemy',_xlwInstanceId:'thief'};
 const controllerGrave=own?g.enemyGraveyard:g.graveyard;controllerGrave.push(c);controllerGrave.push(structuredClone(c));
 assert.equal((own?g.graveyard:g.enemyGraveyard).length,1);assert.equal(controllerGrave.length,0);
 const another={...c,_xlwInstanceId:'thief-2'};controllerGrave.push(another);assert.equal((own?g.graveyard:g.enemyGraveyard).length,2);
});
test('tracked equipment follows its original holder when its host changes sides',()=>{
 const g=fixture(),u={equipments:[]};g.xlwAttachTrackedOrcEquipment(u,{id:'C-ORC-0063',name:'挑釁獸人的面具',_xlwInstanceId:'mask'},true);
 g.xlwDetachTrackedOrcEquipment(u,'enemy_front');assert.equal(g.graveyard.length,1);assert.equal(g.enemyGraveyard.length,0);
});
test('mask data is explicitly permanent orc equipment',()=>{
 const c=JSON.parse(fs.readFileSync('data/cards.json','utf8')).find(c=>c.id==='C-ORC-0063');assert.equal(c.type,'magic');assert.ok(c.keywords.includes('裝備'));assert.match(c.art_subtype,/裝備/);assert.doesNotMatch(c.art_subtype,/場地/);
});

test('an equipment spent or discarded before its host leaves cannot reappear in grave or reattach on replay',()=>{
 const g=fixture(),u={equipments:[]},hat={id:'R-ORC-0044',name:'符咒獸人的符咒帽',_xlwInstanceId:'hat'};
 g.xlwAttachTrackedOrcEquipment(u,hat,true);u.equipments.splice(0,1);
 const physical=g.xlwTakeTrackedOrcEquipment(u,hat);assert.equal(physical._xlwInstanceId,'hat');g.playerExileZone.push(physical);
 g.xlwDetachTrackedOrcEquipment(u,'player_front');assert.equal(g.graveyard.length,0);assert.equal(g.xlwAttachTrackedOrcEquipment(u,hat,true),false);
 assert.equal(u.equipments.length,0);
});
test('a departed equipment already in grave cannot be replayed back onto its former host',()=>{
 const g=fixture(),u={equipments:[]},c={id:'C-ORC-0063',name:'挑釁獸人的面具',_xlwInstanceId:'mask'};
 g.xlwAttachTrackedOrcEquipment(u,c,true);g.xlwDetachTrackedOrcEquipment(u,'player_front');
 assert.equal(g.xlwAttachTrackedOrcEquipment(u,c,true),false);assert.equal(g.graveyard.length,1);assert.equal(u.equipments.length,0);
});

for(const own of [true,false])test('legacy host-leave loops see no duplicate equipment alias after physical disposal: '+own,()=>{
 const g=fixture(),u={equipments:[]},hat={id:'R-ORC-0044',name:'符咒獸人的符咒帽',_xlwInstanceId:'hat'};
 g.xlwAttachTrackedOrcEquipment(u,hat,own);g.xlwDetachTrackedOrcEquipment(u,own?'player_front':'enemy_front');
 const grave=own?g.graveyard:g.enemyGraveyard;
 for(const name of u.equipments)grave.push({id:hat.id,name});
 assert.equal(grave.length,1);assert.equal(grave[0]._xlwInstanceId,'hat');
});
