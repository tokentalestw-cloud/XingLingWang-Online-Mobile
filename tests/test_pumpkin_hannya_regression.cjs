const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(process.env.XLW_TEST_SOURCE||'static/game_v8.js','utf8');
const cut=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return source.slice(i,j);};
const cards=JSON.parse(fs.readFileSync('data/cards.json','utf8'));
const card=(id,owner='player',instance=id)=>({...cards.find(c=>c.id===id),originalOwner:owner,_xlwInstanceId:instance});
const unit=(id,owner,instance)=>({card:card(id,owner,instance),equipments:[]});
function fixture(){
 const g={console,structuredClone,crypto:require('node:crypto'),turn:8,isMyTurn:true,isMultiplayer:true,phase:'召喚階段',
 field:Object.fromEntries(['player_front','player_back','enemy_front','enemy_back'].map(z=>[z,Array(5).fill(null)])),
 hand:[],deck:[],graveyard:[],enemyGraveyard:[],playerExtraDeck:[],enemyExtraDeck:[],playerExileZone:[],enemyExileZone:[],allCards:cards,
 isUnitSilenced:()=>false,hasFriendlyHacker:()=>false,isRogueUnit:()=>false,isDessertUnit:()=>false,isDrinkerUnit:()=>false,isUnitConfined:()=>false,xlwIsUnitUnmovable:()=>false,
 getUnitStars:u=>Number(u.card.score||0),render(){},logBattle(){},setStatus(){},shuffle(){},showXLWChoiceModal:async()=>0,showXLWConfirm:async()=>true,
 cleanUnitLeavingField:async()=>{},xlwTriggerGoatPolymorphReactions:async()=>{},triggerUpgradeBonus(){},sendFullGameStateToOpponent(){},xlwIsGoatBlocked:()=>false,
 countdownActive:false,countdownRemaining:5,XLWExpert:{engine:()=>true},expertState:()=>({}),messages:[]};
 g.destroyUnit=async(zone,idx,owner)=>{const u=g.field[zone][idx];if(u){g.field[zone][idx]=null;(owner==='player'?g.graveyard:g.enemyGraveyard).push(u.card);}};
 g.window=g;g.XLW_ENEMY={hand:[],deck:[],grave:g.enemyGraveyard,expert:true};g.ws={send(raw){g.messages.push(JSON.parse(raw));}};
 vm.createContext(g);const run=s=>vm.runInContext(s,g);
 for(const f of ['pg2_rules','duel_consistency'])run(fs.readFileSync('static/'+f+'.js','utf8'));
 for(const [a,b] of [['function xlwCardGraveOwner(','function xlwIsFieldMagic('],['function xlwHasInnateWheelEntry(','function xlwAddWheelEntry('],['window.xlwFlipHolderMarkers =','window.xlwCaptureFactionState ='],['function xlwSpellOwnerCollections()','// 魔法反制與連鎖連線輔助函式'],['function exileCard(','function renderGraveyard('],['function isUnitMagicImmune(','function isPigmentCard('],['function isUnitEffectImmune(','function isHumanoidArtworkCard('],['window.xlwTransformUnitToGoat =','// 觸發山羊變形被動連鎖反應'],['async function xlwPushUnit(','window.xlwPushUnit = xlwPushUnit;'],['function xlwRemoveMirroredExtraCard(','function renderExtraDecks(']])run(cut(a,b));
 g.graveyard=g.xlwGravePile(g.graveyard,true);g.enemyGraveyard=g.xlwGravePile(g.enemyGraveyard,false);g.XLW_ENEMY.grave=g.enemyGraveyard;g.xlwPG2InstallPiles();
 run('async function preflight(card){const finishWithoutTarget=async()=>{};'+cut('  if ((card.id?.includes("NMG-0012")','  // 1. Target and cost pre-checks')+'return true;}');
 run('async function startSpell(card){'+cut('  // 2. 山羊術：使場上1單位變為山羊','  // 3. 魔抗鐵拳').replace('else if','if')+'}');
 run('async function click(zone,idx){const obj=field[zone][idx];'+cut('if (window.XLW_goatSpellActive) {','if (window.XLW_resistIronFistActive) {')+'}');
 run('async function river(isPlayerSide){const mySidePrefix=isPlayerSide?"player_":"enemy_",oppSidePrefix=isPlayerSide?"enemy_":"player_";'+cut('  // 🌊 妖怪村莊：河神 (SR-VLG-0060)','// ===== 10. 對手 AI 行動與回合接管 ====='));
 const expertStart=source.indexOf("    const i=index('山羊術');");
 const expertEnd=source.indexOf("  }else if(index('和平巨人')",expertStart);
 run("async function expertGoat(ai){const index=n=>ai.hand.findIndex(c=>c.name===n),cast=async(i,apply)=>apply(ai.hand.splice(i,1)[0]);"+source.slice(expertStart,expertEnd)+"}");
 for(const [name,a,b] of [['receiveUpgrade','hannya_evolve_sync','extra_summon_resolved'],['receiveExtra','extra_summon_resolved','trigger_opponent_discard'],['receiveExile','hannya_exile_drawn_card','hannya_reveal_drawn_card']]){
  
  run('async function '+name+'(data){if(false){}'+cut('} else if (data.action === "'+a+'") {','} else if (data.action === "'+b+'") {').replace(/^}/,'')+'}}');
 }
 run('async function drawHannya(drawn){let oppHasAngryPrajna=true;'+cut('  if (oppHasAngryPrajna) {','  } else if (oppHasSmartPrajna) {')+'}}');
 return g;
}
test('real Spotted Pumpkin has enemy effect resistance but can be targeted and transformed by Goat Spell',async()=>{
 const g=fixture(),p=unit('R-ART-0062','enemy');g.field.enemy_front[1]=p;
 const spell=card('SSR-NMG-0012');
 assert.equal(g.isUnitEffectImmune(p,'enemy_front',1),true);assert.equal(g.isUnitMagicImmune(p,'enemy_front',1,spell),false);
 assert.equal(await g.preflight(spell),true);
 const pending=g.startSpell(spell);await g.click('enemy_front',1);await pending;
 assert.equal(g.field.enemy_front[1].card.id,spell.id);assert.equal(g.enemyGraveyard.filter(c=>c.id===spell.id).length,0);
 assert.equal(g.enemyGraveyard.filter(c=>c.id==='R-ART-0062').length,1);assert.equal(g.graveyard.length,0);
});
test('true magic resistance still blocks Goat Spell',async()=>{
 const g=fixture();g.field.enemy_front[1]=unit('R-ORC-0029','enemy');assert.equal(await g.preflight(card('SSR-NMG-0012')),undefined);
});
test('expert AI can cast Goat Spell on Spotted Pumpkin without ignoring real magic resistance',async()=>{
 const g=fixture();g.isMultiplayer=false;g.isMyTurn=false;g.field.player_front[0]=unit('R-ORC-0029','player');g.field.player_front[1]=unit('R-ART-0062','player');g.XLW_ENEMY.hand.push(card('SSR-NMG-0012','enemy'));
 await g.expertGoat(g.XLW_ENEMY);assert.equal(g.field.player_front[1].card.id,'SSR-NMG-0012');assert.equal(g.field.player_front[0].card.id,'R-ORC-0029');assert.equal(g.graveyard[0].id,'R-ART-0062');assert.equal(g.enemyGraveyard.length,0);
});
for(const local of [true,false])test('River God cannot push opposing Spotted Pumpkin, local='+local,async()=>{
 const g=fixture(),side=local?'player':'enemy',other=local?'enemy':'player',p=unit('R-ART-0062',other);
 g.field[side+'_front'][0]=unit('SR-VLG-0060',side);g.field[other+'_front'][0]=p;g.showXLWChoiceModal=async()=>assert.fail('immune target should not prompt');
 await g.river(local);assert.equal(g.field[other+'_front'][0],p);assert.equal(g[local?'enemyGraveyard':'graveyard'].length,0);
});
test('unit effects cannot push through a resistant supporting unit, friendly and spell pushes still work',async()=>{
 const g=fixture(),p=unit('R-ART-0062','enemy'),u=unit('R-VLG-0022','enemy');g.field.enemy_front[0]=u;g.field.enemy_front[1]=p;
 assert.equal(await g.xlwPushUnit('enemy_front',0,'right',{unitEffectOwner:'player'}),false);assert.equal(g.field.enemy_front[0],u);assert.equal(g.field.enemy_front[1],p);
 assert.equal(await g.xlwPushUnit('enemy_front',0,'right',{unitEffectOwner:'enemy'}),true);assert.equal(g.field.enemy_front[2],p);assert.equal(await g.xlwPushUnit('enemy_front',2,'right'),true);assert.equal(g.field.enemy_front[3],p);
});
for(const extra of [false,true])test('peer-evolved Angry Prajna transformed by Goat Spell enters its OWN grave once, alternate='+extra,async()=>{
 const g=fixture();g.field.enemy_front[0]=unit('R-VLG-0022','enemy');g.enemyExtraDeck.push(card('SR-VLG-0049','enemy'));const message={action:'hannya_evolve_sync',zone:'enemy_front',idx:0,angryHannya:card('SR-VLG-0049','player'),sourceCard:card('R-VLG-0022','player')};
 if(extra){message.action='extra_summon_resolved';message.fromZone=message.zone;message.fromIdx=message.idx;await g.receiveExtra(message);await g.receiveExtra(message);}else{await g.receiveUpgrade(message);await g.receiveUpgrade(message);}assert.equal(g.field.enemy_front[0].card.originalOwner,'enemy');assert.equal(g.enemyExtraDeck.length,0);assert.equal(g.enemyExileZone.length,1);assert.equal(g.playerExileZone.length,0);
 await g.xlwTransformUnitToGoat(g.field.enemy_front[0],'enemy_front',0,card('SSR-NMG-0012'),false,true);
 assert.equal(g.enemyGraveyard.filter(c=>c.id==='SR-VLG-0049').length,1);assert.equal(g.graveyard.length,0);
});
for(const legacy of [false,true])test('Prajna draw exile from both peer views, replay safe, legacy='+legacy,async()=>{
 const a=fixture(),b=fixture(),first=card('R-ART-0062','player','first'),second=card('R-ART-0062','player','second'),prior=card('R-VLG-0022','player','prior');
 a.hand.push(prior);a.deck.push(second,first);b.XLW_ENEMY.hand.push(b.xlwFlipHolderMarkers(prior));b.XLW_ENEMY.deck.push(...b.xlwFlipHolderMarkers([second,first]));
 b.XLW_peerCollectionBase=structuredClone({hand:b.XLW_ENEMY.hand,deck:b.XLW_ENEMY.deck,graveyard:[],exile:[],extra:[]});await a.drawHannya([a.deck.pop(),a.deck.pop()]);
 assert.deepEqual(Array.from(a.playerExileZone,c=>c._xlwInstanceId),['first']);assert.equal(a.enemyExileZone.length,0);assert.deepEqual(Array.from(a.hand,c=>c._xlwInstanceId),['prior','second']);
 const msg=a.messages[0];assert.equal(msg.action,'hannya_exile_drawn_card');if(legacy)delete msg.ownerCollections;
 await b.receiveExile(msg);await b.receiveExile(msg);
 assert.equal(b.playerExileZone.length,0);assert.deepEqual(Array.from(b.enemyExileZone,c=>c._xlwInstanceId),['first']);
 assert.equal(b.enemyExileZone[0].originalOwner,'enemy');assert.ok(b.XLW_ENEMY.hand.some(c=>c._xlwInstanceId==='prior'));assert.ok(!b.XLW_ENEMY.deck.some(c=>c._xlwInstanceId==='first'));
 if(!legacy)assert.deepEqual(Array.from(b.XLW_ENEMY.hand,c=>c._xlwInstanceId),['prior','second']);
});
