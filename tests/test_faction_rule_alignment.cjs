const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../static/game_v8.js'),'utf8');
const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const base={require,__dirname,console};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'test_unit_destruction.cjs'),'utf8').split('let tests = 0;')[0],base);
const mechanical=slice('// Official mechanical fusion:','async function xlwSeparateSingleFusedUnit(');
const transport=slice('// Official transport lifecycle:','// 盾牌單位判斷');
const core=slice('// Faction state uses','// ===== 6. 召喚與獻祭召喚系統 =====');
const card=(id,extra={})=>({id,name:id,type:'unit',attack:3,score:2,art_subtype:'機械',keywords:['機械合體'],...extra});
const unit=(id,extra={})=>({card:card(id),summonedTurn:2,summonedZone:'player_front',equipments:[],...extra});
function fixture(){
 const g=base.fixture();Object.assign(g,{isMultiplayer:false,isMyTurn:true,phase:'召喚階段',turn:4,structuredClone,allCards:[],LITTLE_TRAVELER:{id:'TOKEN_TRAVELER',name:'小旅人',type:'unit'},setStatus(){},xlwQueueWheelEntryEffect(){}});
 const nodes={playerField:{dataset:{}},enemyField:{dataset:{}}};g.document.getElementById=id=>nodes[id]||null;
 for(const m of (mechanical+core).matchAll(/window\.([A-Za-z_$][\w$]*)\s*\(/g))if(!(m[1] in g))g[m[1]]=()=>false;
 g.xlwChooseFactionAction=async(local,key,title,message,options)=>options[0]?.value;
 g.showXLWChoiceModal=async(title,message,options)=>options[0]?.value;
 g.xlwIsUnitMech=u=>u?.card?.art_subtype?.includes('機械')||u?.card?.art_subtype?.includes('機甲');
 g.xlwIsUnitUnmovable=u=>!!u.fixed;g.xlwHasMechCombine=c=>c?.keywords?.includes('機械合體');
 g.xlwFactionDecisionKey=(u,z,reason,n)=>[u.card?.id,z,reason,n].join(':');
 vm.runInContext(slice('// Envy reacts','// Official mechanical fusion:')+transport+core+mechanical+slice('async function cleanUnitLeavingField(','async function kidnapCard('),g);
 return {g,nodes};
}
test('normal mechanical fusion discards both equipments, preserves two physical cards and uses one exposed side',async()=>{
 for(const side of ['player','enemy']){
  const {g}=fixture(),z=side+'_front',a=unit('a'),b=unit('b');a.card.originalOwner=side;b.card.originalOwner=side;
  const eqA={id:'eqA',name:'eqA',type:'magic'},eqB={id:'eqB',name:'eqB',type:'magic'};g.allCards.push(eqA,eqB);a.equipments=['eqA'];b.equipments=['eqB'];
  g.field[z][0]=a;g.field[z][1]=b;
  assert.equal(await g.xlwExecuteMechCombine(a,b,z,0,z,1,side==='player'),true);
  const result=g.field[z][1];assert.equal(result.devourCards[0].expose,'atk');assert.equal(result.devourCards[0].value,3);assert.equal(result.devourCards.length,1);
  assert.equal(g.field[z][0],null);assert.equal(result.card.id,'b');assert.equal(result.equipments.length,0);
  assert.deepEqual(Array.from((side==='player'?g.graveyard:g.XLW_ENEMY.grave),c=>c.id),['eqA','eqB']);
 }
});
test('a real Armor Sword object and its name are discarded only once',async()=>{
 const {g}=fixture(),u=unit('carrier'),sword={id:'sword',name:'破甲劍',type:'magic'};
 u.xlwArmorBreakSwords=[{...sword}];u.equipments=['破甲劍'];g.allCards.push(sword);
 await g.xlwDiscardFusionMagic(u,'player_front');assert.equal(g.graveyard.length,1);
});
test('a combined target or combined source is rejected before any choice or zone mutation',async()=>{
 for(const sourceCombined of [false,true]){
  const {g}=fixture(),a=unit('a'),b=unit('b');(sourceCombined?a:b).devourCards=[{card:card('bottom'),expose:'atk',value:3}];
  g.field.player_front[0]=a;g.field.player_front[1]=b;
  assert.equal(await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1),false);assert.equal(g.field.player_front[0],a);assert.equal(g.field.player_front[1],b);
 }
});
test('same-name participants are allowed together once, but cannot participate again in that phase',async()=>{
 const {g}=fixture(),state={names:new Set(),slots:new Set()},a=unit('same'),b=unit('same');g.field.player_front[0]=a;g.field.player_front[1]=b;
 assert.equal(await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1,true,{state}),true);
 const c=unit('same'),d=unit('different');g.field.player_front[2]=c;g.field.player_front[3]=d;
 assert.equal(await g.xlwExecuteMechCombine(c,d,'player_front',2,'player_front',3,true,{state}),false);
});
test('manual mechanical phase visits lanes/front-back in order and can end without visiting later lanes',async()=>{
 const {g}=fixture(),a=unit('a'),b=unit('b'),c=unit('c');g.field.player_back[0]=a;g.field.player_front[1]=b;g.field.player_front[4]=c;
 const seen=[];g.showXLWChoiceModal=async(title,message,options)=>{seen.push(options[0].boardTarget);return 'end';};
 assert.equal(await g.xlwBeginMechanicalPhase(),true);assert.equal(seen.length,1);assert.equal(seen[0].zone,'player_back');assert.equal(seen[0].idx,0);
 assert.equal(await g.xlwBeginMechanicalPhase(),false);assert.equal(g.XLW_mechPhase,null);
});
test('mecha fusion requires a third movable unit and captures it without granting its combine effect',async()=>{
 const {g}=fixture(),a=unit('a'),b=unit('b'),third=unit('RBT-0001');a.card.keywords.push('機甲合體');b.card.art_subtype='機甲';
 g.field.player_front[0]=a;g.field.player_front[1]=b;
 assert.equal(await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1,true,{mecha:true}),false);
 third.fixed=true;g.field.player_front[2]=third;
 assert.equal(await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1,true,{mecha:true}),false);
 third.fixed=false;const target=unit('enemy');g.field.enemy_front[0]=target;
 assert.equal(await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1,true,{mecha:true}),true);
 const result=g.field.player_front[1];assert.equal(result.kidnappedCards[0].id,'RBT-0001');assert.equal(result.devourCards.length,1);assert.equal(g.field.enemy_front[0],target);assert.equal(g.field.player_front[2],null);
});
test('ordinary fusion of mecha cards does not receive mecha-only buffs',async()=>{
 const {g}=fixture(),a=unit('C-RBT-0068'),b=unit('b');a.card.keywords.push('機甲合體');b.card.keywords.push('機甲合體');g.field.player_front[0]=a;g.field.player_front[1]=b;
 await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1,true,{mecha:false});const result=g.field.player_front[1];
 assert.equal(result.atkModifier,2);assert.equal(result.flying,undefined);assert.equal(result.armorBreak,undefined);
});
test('the same owner chooses the order of both printed combine effects',async()=>{
 const {g}=fixture(),a=unit('a'),b=unit('b'),order=[];a.card.effect_text=b.card.effect_text='此卡合體時，發動效果。';g.field.player_front[0]=a;g.field.player_front[1]=b;
 g.xlwChooseFactionAction=async(local,key,title,text,options)=>key.endsWith(':order')?1:options[0].value;
 g.xlwResolveMechanicalEffects=async(ctx,local,cards,react)=>{if(!react)order.push([ctx.effectStage||'during',cards[0].id]);};
 await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1,true);assert.deepEqual(order,[['during','b'],['during','a'],['after','b'],['after','a'],['complete','b'],['complete','a']]);
});
test('mecha aborts before discarding the other materials if the third unit leaves during effects',async()=>{
 const {g}=fixture(),a=unit('a'),b=unit('b'),c=unit('c');a.card.keywords.push('機甲合體');b.card.keywords.push('機甲合體');
 a.equipments=['retain'];g.field.player_front[0]=a;g.field.player_front[1]=b;g.field.player_front[2]=c;
 g.xlwResolveMechanicalEffects=async()=>{g.field.player_front[2]=null;};
 assert.equal(await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1,true,{mecha:true}),false);
 assert.equal(g.field.player_front[0],a);assert.equal(g.field.player_front[1],b);assert.equal(a.equipments[0],'retain');
});
test('inherited combat traits require the exposed attack side',()=>{
 const {g}=fixture(),u=unit('top');u.devourCards=[{card:card('bottom',{keywords:['貫穿','劇毒','遠程','阻擋']}),expose:'stars'}];
 for(const word of ['貫穿','劇毒','遠程','阻擋'])assert.equal(g.xlwFusedKeyword(u,word),false);
 u.devourCards[0].expose='atk';for(const word of ['貫穿','劇毒','遠程','阻擋'])assert.equal(g.xlwFusedKeyword(u,word),true);
});
test('boarding respects printed capacity and prevents disembark until a later turn',async()=>{
 const {g}=fixture(),u=unit('transport',{card:card('transport',{effect_text:'搭乘1(3)'}),summonedTurn:4});
 assert.equal(g.xlwPassengerCount(u),1);assert.equal(await g.xlwDismountTravelers(u,1,true),false);
 assert.equal(await g.xlwBoardTravelerIntoTransport(null,u,2),true);assert.equal(u.passengers,3);assert.equal(u.rideCount,3);
 assert.equal(await g.xlwBoardTravelerIntoTransport(null,u,1),false);g.turn++;
 let summoned=0;g.xlwSpecialSummonUnit=async()=>{summoned++;};assert.equal(await g.xlwDismountTravelers(u,2,true),true);assert.equal(u.passengers,1);assert.equal(summoned,0);
});
test('disembark bells trigger once per card, not by summoning the departing passengers',async()=>{
 const {g}=fixture(),u=unit('transport',{card:card('transport',{effect_text:'搭乘3'}),summonedTurn:2});g.field.player_front[0]=unit('R-CRB-0025');g.field.player_back[0]=unit('R-CRB-0025');
 let count=0;g.xlwSpecialSummonUnit=async()=>count++;
 await g.xlwDismountTravelers(u,1,true);await g.xlwDismountTravelers(u,1,true);assert.equal(count,2);assert.equal(u.passengers,1);
});
test('losing the passenger trait returns passengers and cannot refill them when regained',()=>{
 const {g}=fixture(),u=unit('transport',{card:card('transport',{effect_text:'搭乘3'})});assert.equal(g.xlwPassengerCount(u),3);
 u.card=card('ordinary',{effect_text:''});assert.equal(g.xlwPassengerCount(u),0);u.card=card('transport',{effect_text:'搭乘3'});assert.equal(g.xlwPassengerCount(u),0);
});
test('energy cap loss changes stored state, and zero consumption needs an explicit card exception',()=>{
 for(const local of [true,false]){const {g,nodes}=fixture(),key=local?'XLW_playerSteamEnergy':'XLW_enemySteamEnergy';g[key]=6;assert.equal(g.xlwGetSteamEnergy(local),5);assert.equal(g[key],5);assert.equal(g.xlwConsumeEnergy(0,local),false);
 nodes[local?'playerField':'enemyField'].dataset.card=JSON.stringify({id:'R-STP-0054'});assert.equal(g.xlwGetSteamEnergy(local),4);assert.equal(g.xlwConsumeEnergy(1,local),true);assert.equal(g[key],4);}
});
test('charging alone never triggers electricity; sliding follows ordered lanes and excludes the slider',async()=>{
 const {g}=fixture(),order=[];g.field.player_front[3]=unit('R-STP-0046');g.field.player_front[1]=unit('R-STP-0052');g.field.enemy_front[0]=unit('R-STP-0046');const slider=g.field.player_back[0]=unit('R-STP-0046');
 g.logBattle=text=>{if(text.startsWith('【通電】'))order.push(text);};await g.xlwChargeEnergy(1,true);assert.equal(g.playerBonusScore,0);
 await g.xlwTriggerElectrify(true,slider,[3,2,1,0]);assert.equal(order.length,3);assert.match(order[0],/4號/);assert.match(order[1],/2號/);assert.match(order[2],/1號/);assert.equal(g.XLW_playerSteamEnergy,3);assert.equal(g.playerBonusScore,2);assert.equal(g.enemyBonusScore,2);
});
test('multiple electrification effects on one unit follow its controllers choice',async()=>{
 const {g}=fixture(),order=[],u=unit('R-STP-0046');u.equipments=['通電道具 通電裝'];g.field.player_front[1]=u;
 g.xlwChooseFactionAction=async(local,key,title,message,options)=>options.find(o=>o.value==='suit')?.value||options[0].value;
 g.logBattle=text=>{if(text.startsWith('【通電】'))order.push(text);};await g.xlwTriggerElectrify(true,null,[1]);
 assert.match(order[0],/通電裝/);assert.match(order[1],/電能方塊/);assert.equal(g.XLW_playerSteamEnergy,2);assert.equal(g.playerBonusScore,2);
});
test('the active player selects one captive, its holder places it, and remaining captives go to their holders graves',async()=>{
 const {g}=fixture(),a={id:'a',name:'a',originalOwner:'enemy'},b={id:'b',name:'b',originalOwner:'player'},captor=unit('captor',{kidnappedCards:[a,b]});g.field.player_front[0]=captor;
 const decisions=[];g.xlwChooseFactionAction=async(local,key,title,text,options)=>{decisions.push(local);return title==='綁架者離場'?1:options[0].value;};
 await g.cleanUnitLeavingField(captor,'player_front');assert.equal(g.field.player_front[0].card,b);assert.equal(g.field.player_front[0].tapped,true);assert.equal(g.XLW_ENEMY.grave[0],a);assert.deepEqual(decisions,[true,true]);
});
test('a captive with a full owners board goes to grave, never to hand',async()=>{
 const {g}=fixture(),c={id:'held',originalOwner:'enemy'},captor=unit('captor',{kidnappedCards:[c]});for(const z of ['enemy_front','enemy_back'])g.field[z].fill(unit('occupied'));
 await g.cleanUnitLeavingField(captor,'player_front');assert.equal(g.XLW_ENEMY.grave[0],c);assert.equal(g.XLW_ENEMY.hand.length,0);
});
test('a summoned captive in the vacated slot is not erased by the outer destruction routine',async()=>{
 const {g}=fixture(),held={id:'held',name:'held',originalOwner:'player'},captor=unit('captor',{kidnappedCards:[held]});g.field.player_front[0]=captor;
 await g.destroyUnit('player_front',0,'player',false);assert.equal(g.field.player_front[0].card.id,'held');assert.equal(g.field.player_front[0].tapped,true);
});
test('a negated open card completes without TDZ errors and goes to its holder, from either seat',async()=>{
 for(const local of [true,false]){const {g}=fixture(),card={id:'open-test',name:'open-test',attack:2,originalOwner:local?'enemy':'player'};
 g.XLW_playerRouletteWheel=[];g.XLW_enemyRouletteWheel=[];(local?g.XLW_playerRouletteWheel:g.XLW_enemyRouletteWheel).push(card);
 const start=source.indexOf('window.xlwSpinWheel =');vm.runInContext(source.slice(start,source.indexOf('\n};',start)+3),g);
 await g.xlwSpinWheel(local,1,null,{suppressOpenEffect:true});assert.equal((local?g.XLW_ENEMY.grave:g.graveyard)[0],card);assert.equal((local?g.graveyard:g.XLW_ENEMY.grave).length,0);
 }
});

const brokerScope={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../static/faction_choices.js'),'utf8'),brokerScope);
test('mirrored faction decisions open one owner prompt and deliver the same result to both sides',async()=>{
 let resolve,calls=0,brokers;
 const options=[{text:'first',value:0},{text:'second',value:1}];
 brokers=[0,1].map(i=>brokerScope.XLWFactionChoices.create({choose:async()=>{calls++;return new Promise(done=>resolve=done);},send:data=>brokers[1-i].receive(data)}));
 const own=brokers[0].choose(true,'shared','x','x',options);
 const peer=brokers[1].choose(false,'shared','x','x',options);
 await Promise.resolve();assert.equal(calls,1);resolve(1);assert.deepEqual(await Promise.all([own,peer]),[1,1]);
});
test('a faction result arriving before its mirrored trigger is retained',async()=>{
 const broker=brokerScope.XLWFactionChoices.create({choose:()=>assert.fail('remote result already exists'),send:()=>assert.fail('no duplicate request')});
 broker.receive({action:'faction_choice_result',key:'early',value:1});
 assert.equal(await broker.choose(false,'early','x','x',[{value:0},{value:1}]),1);
});
test('wheel and fused-card holder markers mirror without changing the sender data',()=>{
 const {g}=fixture();const source=[{originalOwner:'player',devourCards:[{card:{originalOwner:'enemy'}}]}];
 const next=g.xlwFlipHolderMarkers(source);assert.equal(next[0].originalOwner,'enemy');assert.equal(next[0].devourCards[0].card.originalOwner,'player');assert.equal(source[0].originalOwner,'player');
});
test('manual mechanical phase usage is restored with the appropriate peer ownership',()=>{
 const {g}=fixture();g.XLW_mechanicalManualTurn=4;g.XLW_enemyMechanicalManualTurn=3;g.XLW_playerRouletteWheel=[];g.XLW_enemyRouletteWheel=[];
 const snapshot=g.xlwCaptureFactionState();const {g:peer}=fixture();peer.xlwRestoreFactionState(snapshot,true);
 assert.equal(peer.XLW_mechanicalManualTurn,3);assert.equal(peer.XLW_enemyMechanicalManualTurn,4);
});

test('effect-created extra mechanical phase has its own name and slot restrictions',async()=>{
 const {g}=fixture(),a=unit('a'),b=unit('b');g.field.player_front[0]=a;g.field.player_front[1]=b;
 g.XLW_mechPhase={turn:g.turn,names:new Set(['a']),slots:new Set(['player_front:0']),manual:true};
 assert.equal(await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1,true,{effect:true}),true);
 assert.equal(g.XLW_mechPhase.names.size,1);
});
test('a foreign fusion effect asks its controller rather than auto-selecting the first target',async()=>{
 const {g}=fixture();g.isMultiplayer=true;
 g.field.player_front[0]=unit('victim0');g.field.player_front[1]=unit('victim1');let requested=false,removed;
 g.xlwChooseFactionAction=async(local,key,title,message,options)=>{assert.equal(local,false);requested=true;return 1;};g.destroyUnit=async(z,i)=>removed=[z,i];
 const c=card('RBT-0001');await g.xlwResolveMechanicalEffects({key:'foreign',sourceCard:c,targetCard:card('b'),targetUnit:unit('result'),targetZone:'enemy_front',targetIdx:0,combinedCards:[c,card('b')]},false,[c],false);
 assert.equal(requested,true);assert.deepEqual(removed,['player_front',1]);
});
test('active-player board authority still accepts peer collection baselines',()=>{
 const handler=slice('} else if (data.action === "sync_game_state") {','const quietEventRecovery');
 assert.match(handler,/xlwAcceptSpellOwnerCollections\(\{hand:s\.playerHand,deck:s\.playerDeck/);
});

test('manual entry rejects empty, busy and opposing turns without consuming the turn allowance',async()=>{
 const {g}=fixture();assert.equal(await g.xlwBeginMechanicalPhase(),false);assert.equal(g.XLW_mechanicalManualTurn,undefined);
 g.field.player_front[0]=unit('a');g.field.player_front[1]=unit('b');
 for(const blocked of ['draw','spell','summon','opponent']){
  g.XLW_playerNeedsToDraw=blocked==='draw';g.XLW_pendingSpellResolve=blocked==='spell'?()=>{}:null;g.selectedHandForSummon=blocked==='summon'?0:null;g.isMyTurn=blocked!=='opponent';
  assert.equal(g.xlwMechanicalPhaseEntry().enabled,false,blocked);assert.equal(await g.xlwBeginMechanicalPhase(),false);assert.equal(g.XLW_mechanicalManualTurn,undefined);
 }
});
test('explicit entry works in summon, tactical and attack phases and returns to that same phase',async()=>{
 for(const phase of ['召喚階段','戰術佈陣','進攻宣言']){
  const {g}=fixture();g.phase=phase;g.field.player_front[0]=unit('a');g.field.player_front[1]=unit('b');g.showXLWChoiceModal=async()=> 'end';
  assert.equal(g.xlwMechanicalPhaseEntry().enabled,true);assert.equal(await g.xlwBeginMechanicalPhase(),true);assert.equal(g.phase,phase);assert.equal(g.xlwMechanicalPhaseEntry().enabled,false);
 }
});
test('printed mecha-combine keyword grants access even when mechanical-combine is not separately printed',()=>{
 const {g}=fixture();vm.runInContext(slice('window.xlwHasMechCombine = function(card)','// 卡牌是否為古代機神核心'),g);
 assert.equal(g.xlwHasMechCombine({id:'R-RBT-0073',keywords:['機甲合體']}),true);
 assert.equal(g.xlwHasMechCombine({keywords:[],effect_text:'其他單位合體時獎勵+1'}),false);
});

for(const own of [true,false])test('Scrap Parts initiator sends physical extra chips only after entry, once: '+own,async()=>{
 const {g}=fixture(),zone=(own?'player':'enemy')+'_front',a=unit('R-RBT-0031'),b=unit('target'),chip={id:'R-RBT-0054',name:'廢棄的齒輪屑屑'};
 g.field[zone][0]=a;g.field[zone][1]=b;(own?g.playerExtraDeck:g.enemyExtraDeck).push(chip);g.renderExtraDecks=()=>{};
 const choose=g.xlwChooseFactionAction;let prompted=0;g.xlwChooseFactionAction=async(local,key,...args)=>{if(key.includes(':scrap-after:')){prompted++;assert.equal(local,own);assert.equal(g.field[zone][1].isCombined,true);assert.equal((own?g.graveyard:g.XLW_ENEMY.grave).includes(chip),false);}return choose(local,key,...args);};
 assert.equal(await g.xlwExecuteMechCombine(a,b,zone,0,zone,1,own),true);assert.equal(prompted,1);assert.equal((own?g.playerExtraDeck:g.enemyExtraDeck).length,0);assert.equal((own?g.graveyard:g.XLW_ENEMY.grave).filter(c=>c===chip).length,1);
});
test('Scrap Parts as target cannot trigger the initiator-only extra effect; optional decline preserves chip',async()=>{
 for(const sourceScrap of [false,true]){const {g}=fixture(),a=unit(sourceScrap?'R-RBT-0031':'starter'),b=unit(sourceScrap?'other':'R-RBT-0031'),chip={id:'R-RBT-0054'};g.field.player_front[0]=a;g.field.player_front[1]=b;g.playerExtraDeck.push(chip);g.renderExtraDecks=()=>{};
 const choose=g.xlwChooseFactionAction;let prompts=0;g.xlwChooseFactionAction=async(local,key,...args)=>{if(key.includes(':scrap-after:')){prompts++;return false;}return choose(local,key,...args);};
 await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1,true);assert.equal(prompts,sourceScrap?1:0);assert.equal(g.playerExtraDeck[0],chip);}
});

test('all robot catalogue cards distinguish printed fusion ability from mentions in other effects',()=>{
 const {g}=fixture();vm.runInContext(slice('window.xlwHasMechCombine = function(card)','// 卡牌是否為古代機神核心'),g);
 const catalogue=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/cards.json'),'utf8'));
 const nonInitiators=['C-RBT-0074','NY-RBT-0030','R-RBT-0030','R-RBT-0058','R-RBT-0073','SR-RBT-0024','SR-RBT-0051','SSR-RBT-0024'];
 for(const id of nonInitiators)assert.equal(g.xlwHasMechCombine(catalogue.find(c=>c.id===id)),false,id);
 for(const c of catalogue.filter(c=>c.faction==='機械軍團'&&c.type==='unit'))assert.equal(g.xlwHasMechCombine(c),/機械合體|機甲合體/.test(c.keywords.join(' ')),c.id);
});
test('Hero grants mecha type and ability only to eligible on-board mechanical units, and silence removes the aura',()=>{
 const {g}=fixture(),a=unit('steel'),b=unit('hero');g.isUnitSilenced=u=>!!u?.silenced;b.card.id='SR-RBT-0071';g.field.enemy_front[0]=a;g.field.enemy_back[1]=b;
 assert.equal(g.xlwMechaType(a,'enemy_front',0),true);assert.equal(g.xlwMechaAbility(a,'enemy_front',0),true);
 assert.equal(g.xlwMechaAbility(a,'player_front',0),false);b.silenced=true;assert.equal(g.xlwMechaAbility(a,'enemy_front',0),false);
 const maid=unit('maid');maid.card.art_subtype='機械，機甲';maid.card.keywords=[];maid.card.effect_text='其他單位機甲合體時召喚小旅人';assert.equal(g.xlwMechaAbility(maid,'player_front',0),false);assert.equal(g.xlwMechaType(maid,'player_front',0),true);
});
test('one extra-card condition sends at most one same-name chip, even when two copies are available',async()=>{
 const {g}=fixture();g.renderExtraDecks=()=>{};g.playerExtraDeck.push({id:'R-RBT-0054'},{id:'R-RBT-0054'});const c={key:'once',sourceCard:{id:'R-RBT-0031'}};
 await g.xlwResolveScrapAfterCombine(c,true);await g.xlwResolveScrapAfterCombine(c,true);assert.equal(g.playerExtraDeck.length,1);assert.equal(g.graveyard.length,1);
});
test('mechanical and mecha results carry distinct persisted labels, origins and captive markers',async()=>{
 for(const mecha of [false,true]){const {g}=fixture(),a=unit('a'),b=unit('b');a.card.keywords.push('機甲合體');b.card.art_subtype='機甲';g.field.player_front[0]=a;g.field.player_front[1]=b;g.field.player_front[2]=unit('third');
 await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1,true,{mecha});const result=g.field.player_front[1];assert.equal(result.fusionType,mecha?'mecha':'mechanical');assert.equal(g.xlwFusionLabel(result),mecha?'機甲合體':'機械合體');assert.equal(result.fusionOrigin.source,'a');if(mecha)assert.equal(result.kidnappedCards[0]._xlwMechaCaptive,true);
 }
});

test('RBT faction humans are not mechanical targets unless a real type-changing effect applies',()=>{
 const {g}=fixture();vm.runInContext(slice('window.xlwIsUnitMech = function(unit','// 卡牌是否具有機械合體'),g);
 const cards=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/cards.json'),'utf8'));
 for(const id of ['SR-RBT-0024','SR-RBT-0051','R-RBT-0058'])assert.equal(g.xlwIsUnitMech({card:cards.find(c=>c.id===id)},'player_front',0),false,id);
 for(const id of ['R-RBT-0031','R-RBT-0073','C-RBT-0068'])assert.equal(g.xlwIsUnitMech({card:cards.find(c=>c.id===id)},'player_front',0),true,id);
});

test('Super Bumper Car can move by mechanical fusion, but confinement still blocks it',()=>{
 const {g}=fixture();g.isUnitConfined=()=>false;vm.runInContext(slice('function xlwIsUnitUnmovable(','window.xlwIsUnitUnmovable ='),g);const car=unit('SR-RBT-0055');
 assert.equal(g.xlwIsUnitUnmovable(car,'player_front',0),true);assert.equal(g.xlwIsUnitUnmovable(car,'player_front',0,'mechanical'),false);car.confined=true;assert.equal(g.xlwIsUnitUnmovable(car,'player_front',0,'mechanical'),true);
});
test('War God protection requires actual mecha fusion, including when its card is underneath',async()=>{
 for(const mecha of [false,true]){const {g}=fixture(),a=unit('ASSR-RBT-0072'),b=unit('target');a.card.keywords.push('機甲合體');b.card.art_subtype='機甲';g.field.player_front[0]=a;g.field.player_front[1]=b;g.field.player_front[2]=unit('third');
 await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1,true,{mecha});assert.equal(!!g.field.player_front[1].indestructible,mecha);
 }
});
test('Mecha Maid responds to another initiator only when unsilenced',async()=>{
 for(const silenced of [false,true]){const {g}=fixture();g.isUnitSilenced=u=>!!u?.silenced;const a=unit('a'),b=unit('b'),maid=unit('R-RBT-0073');a.card.keywords.push('機甲合體');b.card.art_subtype='機甲';maid.silenced=silenced;g.field.player_front[0]=a;g.field.player_front[1]=b;g.field.player_front[2]=unit('third');g.field.player_back[3]=maid;let summoned=0;g.xlwSummonLittleTraveler=async()=>summoned++;
 await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1,true,{mecha:true});assert.equal(summoned,silenced?0:1);
 }
});

test('enemy fusion targets cannot be offered as a local reverse initiator',async()=>{
 const {g}=fixture();const a=unit('RBT-0009'),b=unit('RBT-0009');g.field.player_front[0]=a;g.field.enemy_front[0]=b;let reversed=0;
 g.showXLWChoiceModal=async(title)=>{if(title==='機械合體階段')return 'combine';if(title==='確認合體方向'){reversed++;return true;}return 0;};
 await g.xlwBeginMechanicalPhase();assert.equal(reversed,0);assert.equal(g.field.player_front[0],null);assert.equal(g.field.enemy_front[0].isCombined,true);
});

function loadMechanicalFields(g){
 vm.runInContext(slice('window.xlwTryRepairShop =','window.xlwExpireOrcCampDiscount ='),g);
 g.xlwRequireSpellCompletion=()=>false;
}
test('both mechanical fields enter the field even without immediate effect targets, and replacement buries only the old field',async()=>{
 for(const id of ['RBT-0018','RBT-0019']){
  const {g}=fixture();const c=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/cards.json'),'utf8')).find(c=>c.id===id);
  assert.equal(c.art_subtype,'場地');g.hand=[c];const old={id:'old',name:'old',type:'magic'};g.xlwSetFactionFieldCard(old);
  g.xlwShowSpellActivationOverlay=async()=>{};g.castSpellChain=async(c,resolve)=>resolve();
  const branch=slice('  } else if (card.id === "RBT-0018" || card.name === "分解場"','  } else if (card.id === "RBT-0020"');
  vm.runInContext('window.castField=async function(){const handIndex=0,card=hand[0];if(false){'+branch+'}};',g);
  await g.castField();assert.equal(g.hand.length,0);assert.equal(g.xlwGetFactionFieldCard().id,id);assert.deepEqual(Array.from(g.graveyard,c=>c.id),['old']);
 }
});
test('repair uses the live field and owner choice, allows top or bottom, and stops after the field leaves',async()=>{
 for(const side of ['player','enemy'])for(const pick of [0,1]){
  const {g,nodes}=fixture();loadMechanicalFields(g);const z=side+'_front',u=unit('top');u.devourCards=[{card:card('bottom')}];u.isCombined=true;u.fusionType='mechanical';g.field[z][0]=u;
  g.xlwSetFactionFieldCard({id:'RBT-0019',name:'緊急維修廠'},side==='player');let local;
  g.xlwChooseFactionAction=async(own)=>{local=own;return pick;};
  assert.equal(await g.xlwTryRepairShop(u,z,0),true);assert.equal(local,side==='player');assert.equal(u.card.id,pick===0?'bottom':'top');assert.equal(u.devourCards.length,0);assert.equal(u.isCombined,false);
  assert.equal((side==='player'?g.graveyard:g.XLW_ENEMY.grave)[0].id,pick===0?'top':'bottom');
  u.devourCards=[{card:card('extra')}];nodes[side+'Field'].dataset.card='';g.XLW_repairShopActive=true;assert.equal(await g.xlwTryRepairShop(u,z,0),false);
 }
});
test('repair cancellation or replacement during the choice does not consume a physical card',async()=>{
 for(const cancel of [true,false]){const {g}=fixture();loadMechanicalFields(g);const u=unit('top');u.devourCards=[{card:card('bottom')}];g.field.player_front[0]=u;g.xlwSetFactionFieldCard({id:'RBT-0019',name:'緊急維修廠'});
  g.xlwChooseFactionAction=async()=>{if(!cancel)g.xlwSetFactionFieldCard({id:'other'});return cancel?-1:0;};
  assert.equal(await g.xlwTryRepairShop(u,'player_front',0),false);assert.equal(u.card.id,'top');assert.equal(u.devourCards.length,1);
 }
});
test('disassembly is a reusable field action with confirmed physical payments, and not an immediate consumable spell',async()=>{
 const {g}=fixture();loadMechanicalFields(g);g.xlwSetFactionFieldCard({id:'RBT-0018',name:'分解場'});g.hand=[card('payment1'),card('payment2')];const a=unit('a'),b=unit('b');a.devourCards=[{card:card('lowerA')}];b.devourCards=[{card:card('lowerB')}];g.field.player_front[0]=a;g.field.player_front[1]=b;
 g.showXLWChoiceModal=async(title)=>title==='分解場'?1:0;let split=0;g.xlwSeparateSingleFusedUnit=async(z,i)=>{split++;g.field[z][i].devourCards=[];};
 assert.equal(await g.xlwActivateDisassemblyField(),true);assert.equal(await g.xlwActivateDisassemblyField(),true);assert.equal(split,2);assert.equal(g.hand.length,0);assert.equal(g.graveyard.length,2);assert.equal(g.xlwGetFactionFieldCard().id,'RBT-0018');assert.equal(g.XLW_castSpellBusy,false);
});
test('disassembly cancellation and a stale field do not discard cards or split units',async()=>{
 for(const stale of [false,true]){const {g}=fixture();loadMechanicalFields(g);g.xlwSetFactionFieldCard({id:'RBT-0018',name:'分解場'});const u=unit('a');u.devourCards=[{card:card('lower')}];g.field.player_front[0]=u;g.hand=[card('payment')];
  g.showXLWChoiceModal=async(title)=>{if(title==='分解場')return 1;if(stale)g.xlwSetFactionFieldCard({id:'other'});return null;};
  assert.equal(await g.xlwActivateDisassemblyField(),false);assert.equal(g.hand.length,1);assert.equal(u.devourCards.length,1);assert.equal(g.XLW_castSpellBusy,false);
 }
});
test('manual fusion chooses initiator before mode and cannot reverse the lane-ordered initiator',async()=>{
 for(const mode of ['combine','mecha']){const {g}=fixture(),a=unit('a'),b=unit('b');a.card.keywords.push('機甲合體');b.card.art_subtype='機甲';g.field.player_front[0]=a;g.field.player_front[1]=b;g.field.player_front[2]=unit('third');const seen=[];
  g.showXLWChoiceModal=async(title,message,options)=>{seen.push(title);return title==='機械合體階段'?mode:0;};
  await g.xlwBeginMechanicalPhase();assert.match(seen[0],/發動單位/);assert.equal(seen[1],'機械合體階段');assert.match(seen[2],/目標/);const result=g.field.player_front[1];assert.equal(result.fusionOrigin.source,'a');assert.equal(result.fusionType,mode==='mecha'?'mecha':'mechanical');assert.ok(!seen.includes('確認合體方向'));
 }
});

for(const side of ['player','enemy'])for(const partner of ['SR-RBT-0023','R-RBT-0027'])for(const gearOnTop of [false,true])test(`midseason Gear separates before delayed destruction: ${side}/${partner}/${gearOnTop}`,async()=>{
 const {g}=fixture(),z=side+'_front',op=side==='player'?'enemy_front':'player_front',a=unit('C-RBT-0064'),b=unit(partner),victim=unit('victim');
 a.card.name='潤滑油齒輪';b.card.name=partner==='SR-RBT-0023'?'碰碰車':'深淵雷射眼';g.field[z][0]=a;g.field[z][1]=b;g.field[op][1]=victim;
 const events=[];g.getUnitStars=()=>4;g.destroyUnit=async(zone,idx)=>{events.push(['destroy',zone,idx]);g.field[zone][idx]=null;};
 g.xlwSeparateSingleFusedUnit=async(zone,idx)=>{events.push(['separate',zone,idx]);g.field[zone][idx]=unit('separated');g.field[z][0]=unit('other-separated');return 2;};
 g.xlwChooseFactionAction=async(local,key,title,message,options)=>key.endsWith(':top')?(gearOnTop?'source':'target'):options[0].value;
 await g.xlwExecuteMechCombine(a,b,z,0,z,1,side==='player');
 assert.ok(events.some(e=>e[0]==='separate'));assert.equal(events.some(e=>e[0]==='destroy'&&e[1]===z),false);
 assert.equal(events.filter(e=>e[0]==='destroy').length,partner==='SR-RBT-0023'?1:0);assert.ok(g.field[z][1]);
});
test('laser reads the live post-fusion stars only at completion',async()=>{
 const {g}=fixture(),a=unit('R-RBT-0027'),b=unit('C-RBT-0068');g.field.player_front[0]=a;g.field.player_front[1]=b;g.field.enemy_front[2]=unit('victim');
 const seen=[];g.getUnitStars=u=>{if(u.isCombined)seen.push(u.atkModifier||0);return 4;};g.destroyUnit=async(z,i)=>{g.field[z][i]=null;};
 await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1,true);assert.ok(seen.length);assert.ok(seen.every(n=>n===2));assert.equal(g.field.enemy_front[2],null);
});
for(const top of ['source','target'])test('Super Bumper partial-material departure sends all remaining material to grave exactly once: '+top,async()=>{
 const {g}=fixture(),a=unit('SR-RBT-0055'),b=unit('other');a.card.name='碰碰碰碰車';g.field.player_front[0]=a;g.field.player_front[1]=b;
 g.xlwChooseFactionAction=async(local,key,title,message,options)=>key.endsWith(':top')?top:options[0].value;
 await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1,true);assert.equal(g.field.player_front[1],null);assert.deepEqual(Array.from(g.graveyard,c=>c.id).sort(),['SR-RBT-0055','other']);
});
for(const side of ['player','enemy'])test('mecha cannot commit a newly confined third unit after choices: '+side,async()=>{
 const {g}=fixture(),z=side+'_front',a=unit('a'),b=unit('b'),third=unit('third');a.card.keywords.push('機甲合體');b.card.art_subtype='機甲';g.field[z][0]=a;g.field[z][1]=b;g.field[z][2]=third;
 g.xlwChooseFactionAction=async(local,key,title,text,options)=>{if(key.endsWith(':top'))third.fixed=true;return options[0].value;};
 assert.equal(await g.xlwExecuteMechCombine(a,b,z,0,z,1,side==='player',{mecha:true}),false);assert.equal(g.field[z][0],a);assert.equal(g.field[z][1],b);assert.equal(g.field[z][2],third);
});
for(const posture of [{tapped:false,attacking:false},{tapped:true,attacking:false},{tapped:false,attacking:true},{tapped:true,attacking:true}])test('posture target legality and stale repeat: '+JSON.stringify(posture),()=>{
 const {g}=fixture();for(const target of ['tap','stand']){const u=unit('x',{...posture,target:{zone:'enemy_front',idx:0}});assert.equal(g.xlwCanChangePosture(u,target),target==='tap'?(!posture.tapped||posture.attacking):(posture.tapped||posture.attacking));if(g.xlwApplyEffectPosture(u,target)){assert.equal(u.attacking,false);assert.equal(u.target,null);assert.equal(g.xlwApplyEffectPosture(u,target),false);}}
});
for(const side of ['player','enemy'])test('nuclear upkeep only offers own hand and own field; owner chooses the physical card: '+side,async()=>{
 const {g}=fixture(),own=side==='player',z=side+'_front',a=unit('ELE-0008'),victim=unit('own-victim');g.field[z][0]=a;g.field[z][1]=victim;g.field[(own?'enemy':'player')+'_front'][0]=unit('foreign');const cards=own?g.hand:g.XLW_ENEMY.hand;cards.push(card('own-hand'));
 const exiled=[];g.xlwTrackBanishCard=async(c,local)=>exiled.push([c.id,local]);g.xlwChooseFactionAction=async(local,key,title,text,options)=>{assert.ok(options.every(o=>o.card.id!=='foreign'));return options.find(o=>o.card.id==='own-victim').value;};
 assert.equal(await g.xlwResolveNuclearUpkeep(a,z,0,own),true);assert.equal(cards.length,1);assert.equal(g.field[z][1],null);assert.deepEqual(exiled,[['own-victim',own]]);
});
for(const side of ['player','enemy'])test('Royal Gem targets the captive, bypasses resistant captor, and chooses among captives: '+side,async()=>{
 const {g}=fixture(),own=side==='player',z=(own?'enemy':'player')+'_front',captor=unit('captor',{magicImmune:true,effectImmune:true});const one=card('one',{originalOwner:side}),two=card('two',{originalOwner:side});captor.kidnappedCards=[one,two];g.field[z][0]=captor;const cards=own?g.hand:g.XLW_ENEMY.hand;cards.push(card('cost'));const exiled=[];g.exileCard=(c,holder)=>exiled.push([c.id,holder]);
 g.xlwChooseFactionAction=async()=>1;assert.equal(await g.xlwRoyalGemRescue(own,'gem'),true);assert.equal(cards[0],two);assert.deepEqual(captor.kidnappedCards,[one]);assert.deepEqual(exiled,[['cost',side]]);
});
for(const kind of ['passive','stat','timed-unit','summon','magic'])for(const side of ['player','enemy'])test('Envy reacts only to declared timings and once per reactor turn: '+kind+'/'+side,async()=>{
 const {g}=fixture(),sourceOwn=side==='player',rside=sourceOwn?'enemy':'player',r=unit('SSSR-NMS-0085');g.field[rside+'_front'][0]=r;const same=card('same',{name:'同名卡'}),pile=sourceOwn?g.XLW_ENEMY.deck:g.deck,holding=sourceOwn?g.XLW_ENEMY.hand:g.hand;pile.push(same,card('same2',{name:'同名卡'}));g.shuffle=()=>{};let asks=0;g.xlwChooseFactionAction=async()=>{asks++;return true;};
 const valid=['timed-unit','summon','magic'].includes(kind);assert.equal(await g.xlwBeforeCardEvent(same,sourceOwn,kind,'event1'),valid);await g.xlwBeforeCardEvent(same,sourceOwn,kind,'event2');assert.equal(asks,valid?1:0);assert.equal(holding.length,valid?1:0);
});

test('fusion entry never repeats an Immediate effect printed on its top card',async()=>{const {g}=fixture(),a=unit('a'),b=unit('RBT-0016');b.card.effect_text='立即：展示牌庫頂';g.field.player_front[0]=a;g.field.player_front[1]=b;let called=0;g.xlwResolvePG2Summon=async()=>called++;await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1,true);assert.equal(called,0);});
for(const side of ['player','enemy'])test('Bumper can choose an enemy back-row unit in its lane: '+side,async()=>{const {g}=fixture(),z=side+'_front',op=(side==='player'?'enemy':'player')+'_back',a=unit('SR-RBT-0023'),b=unit('b');g.field[z][0]=a;g.field[z][1]=b;g.field[op][1]=unit('victim');const calls=[];g.destroyUnit=async(z,i)=>{calls.push(z);g.field[z][i]=null;};await g.xlwExecuteMechCombine(a,b,z,0,z,1,side==='player');assert.ok(calls.includes(op));assert.ok(calls.includes(z));});

for(const text of ['使左右邊單位+1攻擊力。','亡魂。此卡的張數視為你墓地不死族的數量。'])test('Envy rejects a continuous/stat effect even if an entry point incorrectly labels it timed: '+text,async()=>{const {g}=fixture(),r=unit('SSSR-NMS-0085');g.field.enemy_front[0]=r;const source=card('continuous',{effect_text:text});g.XLW_ENEMY.deck.push({...source});let asked=0;g.xlwChooseFactionAction=async()=>{asked++;return true;};assert.equal(await g.xlwBeforeCardEvent(source,true,'timed-unit','bad-label'),false);assert.equal(asked,0);});
for(const zero of [false,true])test('Mecha X chooses all targets before changes, resolves by lane and can choose zero: '+zero,async()=>{const {g}=fixture(),source=card('C-RBT-0066',{effect_text:'此單位機甲合體時，可使敵方場上至多3個單位被橫放。'}),result=unit('fusion');g.field.player_front[0]=result;g.field.enemy_front[4]=unit('last');g.field.enemy_back[0]=unit('first');g.field.enemy_front[1]=unit('already-tapped',{tapped:true});let asks=0;g.xlwChooseFactionAction=async(local,key,title,message,options)=>{asks++;assert.equal(g.field.enemy_front[4].tapped,undefined);assert.equal(g.field.enemy_back[0].tapped,undefined);assert.ok(options.every(o=>o.text!=='already-tapped'));return zero?'end':0;};const sequence=[];g.xlwHandleUnitTappedTriggers=async(u,z,i)=>sequence.push(i);await g.xlwResolveMechanicalEffects({sourceCard:source,targetCard:card('b'),targetUnit:result,targetZone:'player_front',targetIdx:0,combinedCards:[source],mecha:true,key:'qa'},true,[source],false);assert.deepEqual(sequence,zero?[]:[0,4]);assert.equal(asks,zero?1:2);});

for(const side of ['player','enemy'])test('sniper post-entry relocation updates the fusion context and leaves two physical materials together: '+side,async()=>{const {g}=fixture(),z=side+'_front',to=side+'_back',a=unit('SR-RBT-0075'),b=unit('b');g.field[z][0]=a;g.field[z][1]=b;g.xlwChooseFactionAction=async(local,key,title,message,options)=>title.includes('合體後移動')?options.find(o=>o.boardTarget.zone===to&&o.boardTarget.idx===4).value:options[0].value;await g.xlwExecuteMechCombine(a,b,z,0,z,1,side==='player');assert.equal(g.field[z][1],null);assert.equal(g.field[to][4].devourCards.length,1);assert.equal(g.field[to][4].summonedZone,to);});
for(const mecha of [false,true])for(const own of [false,true])test('sniper hand destruction only follows real mecha battle success and is owner-directed: '+mecha+'/'+own,async()=>{const {g}=fixture(),z=(own?'player':'enemy')+'_front',att=unit('SR-RBT-0075',{fusionType:mecha?'mecha':'mechanical',devourCards:[{card:card('bottom'),expose:'atk'}]});g.field[z][0]=att;const pile=own?g.XLW_ENEMY.hand:g.hand,grave=own?g.XLW_ENEMY.grave:g.graveyard;const victim=card('victim');pile.push(victim);g.xlwOnCardEntersGraveyard=async()=>{};assert.equal(await g.xlwResolveMechaSniper(att,z,0,own),mecha);assert.equal(grave.includes(victim),mecha);assert.equal(pile.includes(victim),!mecha);});
test('stacked Shiny Lamp debuffs expire once at the source owners next main phase',()=>{const {g}=fixture(),u=unit('victim',{atkModifier:-2,shinyLampDebuffUntil:6,shinyLampEffects:[{owner:'player',expires:6,value:1},{owner:'player',expires:6,value:1}]});g.field.enemy_front[0]=u;g.turn=6;g.xlwClearShinyLampDebuffs(false);assert.equal(u.atkModifier,-2);g.xlwClearShinyLampDebuffs(true);assert.equal(u.atkModifier,0);g.xlwClearShinyLampDebuffs(true);assert.equal(u.atkModifier,0);});

for(const partner of ['SR-RBT-0023','R-RBT-0027'])test('real split reentering the original cell clears buffs and never receives completion effects: '+partner,async()=>{const {g}=fixture();vm.runInContext(slice('async function xlwSeparateSingleFusedUnit(','// 單位真實攻擊力'),g);const a=unit('C-RBT-0064'),b=unit(partner);g.field.player_front[0]=a;g.field.player_front[1]=b;g.field.enemy_front[1]=unit('victim');g.xlwFusionSeparationSlots=()=>g.field.player_front.flatMap((u,idx)=>u?[]:[{zone:'player_front',idx}]);g.showXLWChoiceModal=async(t,m,options)=>options.find(o=>o.boardTarget.idx===1)?.value??0;const calls=[];g.destroyUnit=async(z,i)=>{calls.push(z);g.field[z][i]=null;};g.getUnitStars=()=>4;await g.xlwExecuteMechCombine(a,b,'player_front',0,'player_front',1,true);assert.ok(g.field.player_front[1]);assert.equal(g.field.player_front[1].isCombined,undefined);assert.equal(g.field.player_front[1].atkModifier,undefined);assert.ok(!calls.includes('player_front'));assert.equal(!!g.field.enemy_front[1],partner==='R-RBT-0027');});

for(const mecha of [false,true])for(const action of ['move','swap','settled','sniper'])test('one Ronin stack after '+action+' mecha='+mecha,async()=>{
 const {g}=fixture(),z='player_front',row=g.field[z];
 Object.assign(g,{phase:'戰術佈陣',hasFriendlyDessertQueen:()=>false});
 vm.runInContext(slice('function moveFieldUnit(','function selectPlayerAttacker('),g);
 const a=unit(action==='sniper'?'SR-RBT-0075':'partner'),b=unit('SR-RBT-0069'),c=unit('captive'),other=unit('SR-RBT-0071');
 a.card.keywords.push('機甲合體');a.card.score=3;b.card.attack=7;b.card.art_subtype='機甲';
 b.card.name='星兔浪人號-S';b.card._xlwInstanceId='ronin-1';a.card._xlwInstanceId='partner-1';
 other.isCombined=true;other.devourCards=[{card:card('other-bottom')}];
 row[0]=b;row[1]=a;row[2]=other;if(mecha)row[4]=c;
 g.xlwChooseFactionAction=async(local,key,title,msg,options)=>{
  if(key.endsWith(':third'))return options.find(o=>o.boardTarget.idx===4).value;
  if(key.endsWith(':expose'))return 'stars';
  if(title.includes('合體後移動'))return options.find(o=>o.boardTarget?.zone===z&&o.boardTarget.idx===3).value;
  return options[0].value;
 };
 const resolve=g.xlwResolveMechanicalEffects;
 g.xlwResolveMechanicalEffects=async(ctx,local,cards,react)=>{
  if(react&&action==='move')g.moveFieldUnit(z,0,z,3);
  if(react&&action==='swap')g.swapFieldUnits(z,0,z,2);
  return resolve(ctx,local,cards,react);
 };
 assert.equal(await g.xlwExecuteMechCombine(a,b,z,1,z,0,true,{mecha}),true);
 if(action==='settled')g.moveFieldUnit(z,0,z,3);
 const stack=row[action==='swap'?2:3];
 assert.equal(row.filter(u=>u?.card._xlwInstanceId==='ronin-1').length,1);
 assert.equal(stack.card._xlwInstanceId,'ronin-1');
 assert.equal(stack.devourCards[0].card._xlwInstanceId,'partner-1');
 assert.equal(stack.devourCards[0].value,3);
 assert.equal(stack.kidnappedCards?.length||0,mecha?1:0);
 assert.equal(row[action==='swap'?0:2],other);
 assert.equal(g.graveyard.length,0);
});

test('manual fusion can start at lane two front, then only later sources are offered',async()=>{
 const {g}=fixture(),front=g.field.player_front,back=g.field.player_back;
 front[0]=unit('early');back[0]=unit('earlier');front[1]=unit('chosen');back[1]=unit('next');front[2]=unit('material');back[4]=unit('last');
 const lists=[];
 g.showXLWChoiceModal=async(title,msg,opts)=>{
  if(title.includes('發動單位')){
   lists.push(Array.from(opts.filter(o=>o.boardTarget),o=>o.text));
   return lists.length===1?2:'end';
  }
  if(title==='機械合體階段')return 'combine';
  return opts.find(o=>o.text==='material').value;
 };
 await g.xlwBeginMechanicalPhase();
 assert.deepEqual(lists,[['early','earlier','chosen','next','material','last'],['next','last']]);
 assert.equal(front[0].card.id,'early');assert.equal(front[2].fusionOrigin.source,'chosen');
});
