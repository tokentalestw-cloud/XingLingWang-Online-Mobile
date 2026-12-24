const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(process.env.XLW_TEST_SOURCE||'static/game_v8.js','utf8');
const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const empty=()=>Object.fromEntries(['player_front','player_back','enemy_front','enemy_back'].map(z=>[z,Array(5).fill(null)]));
function fixture(role='player1'){
 const sent=[],results=[],errors=[],ui=[];
 const g={console:{log(){},warn(){},error(...args){errors.push(args.map(String).join(' '))}},structuredClone,
  document:{body:{classList:{add(){},remove(){}}},getElementById:()=>null,querySelectorAll:()=>[],querySelector:()=>null},
  ws:{send(raw){sent.push(JSON.parse(raw))},readyState:1},WebSocket:{OPEN:1},field:empty(),hand:[],deck:[{}],graveyard:[],enemyGraveyard:[],
  playerExtraDeck:[],enemyExtraDeck:[],playerExileZone:[],enemyExileZone:[],turn:1,phase:'召喚階段',isMyTurn:false,isMultiplayer:true,
  player_role:role,normalSummonUsed:false,tacticalSummonUsed:false,opponent_mulligan_done:true,mulliganActive:false,
  selectedMulliganIndexes:new Set(),battleLog:[],playerBonusScore:0,enemyBonusScore:0,isGameOverFlag:false,
  countdownActive:false,countdownRemaining:5,countdownTriggerTurn:null,countdownTriggerRole:null,xlwExpectedIncomingSeq:null,
  $:()=>({value:'test'}),strictSourceCards:()=>Array.from({length:20},(_,i)=>({id:String(i)})),xlwValidateGodDeck:()=>true,
  xlwInitExtraDeck:()=>[],shuffle(){},clearModes(){},startMultiplayerCoinToss(){},xlwClearGameOverUI(){ui.push('clear')},
  setStatus(){},logBattle(){},saveLocalGameState(){},render(){},xlwCleanExpiredTempEquips(){},playerUntap(){},
  xlwShowPhaseBanner(){},xlwEnterActiveOnlineBoardUI(){},xlwIsShenaOnField:()=>false,hasOphiuchusOnField:()=>false,
  xlwBoardUnitStars:u=>u.card.score||0,xlwSpecialSummonUnit:async()=>false,sendFullGameStateToOpponent(){},
  executeGameOverCalculations(call){results.push({call:!!call,turn:g.turn});g.isGameOverFlag=true},
  xlwGravePile:a=>a,XLW_ENEMY:{deck:[{}],hand:[],grave:[]},XLW_DEFENSE_RULE:{playerNeedsDefense:false,enemyNeedsDefense:false}};
 g.window=g;vm.createContext(g);
 vm.runInContext(fs.readFileSync('static/battle_flow.js','utf8'),g);
 vm.runInContext(part('// Faction state uses','// 🐐 山羊族 (Goat Clan / GOT) 核心引擎'),g);
 vm.runInContext(part('function xlwHasInnateWheelEntry(','function xlwAddWheelEntry('),g);
 // The production new-game initializer, settlement guard, and complete WebSocket handler.
 vm.runInContext(part(src.includes('// Clear match-scoped end state')?'// Clear match-scoped end state':'// 建立線上雙人新局','// 建立 4 排格子'),g);
 if(src.includes('window.xlwValidOnlineTerminal ='))vm.runInContext(part('window.xlwValidOnlineTerminal =','function triggerCallGameEnd('),g);
 vm.runInContext(part('  ws.onmessage = async (event) => {','  const gameMessageHandler = ws.onmessage;')+'\nconst gameMessageHandler=ws.onmessage;',g);
 vm.runInContext(part('function handleTurnEndCountdownLogic(','function executeGameOverCalculations('),g);
 return {g,sent,results,errors,ui,receive:message=>g.ws.onmessage({data:JSON.stringify(message)})};
}
function snapshot(turn,patch={}){return {field:empty(),turn,phase:'抽牌階段',isMyTurn:false,includeTurnPhase:true,XLW_enemyNeedsToDraw:true,
 playerDeck:Array.from({length:14},()=>({})),playerHand:[],mulliganDone:true,enemyNeedsDefense:false,playerNeedsDefense:false,...patch};}
for(const role of ['player1','player2']){
 test(role+' fresh online game clears earlier terminal, countdown and declaration state',()=>{
  const {g,ui}=fixture(role);Object.assign(g,{isGameOverFlag:true,countdownActive:true,countdownRemaining:1,countdownTriggerTurn:12,countdownTriggerRole:'player1',
   XLW_callGameDeclared:true,XLW_callGameDeclaringPlayer:'player',XLW_callGameCondition:2,XLW_callGameTurn:12,XLW_callGameResolving:true,
   XLW_syncGameOverFromOpponent:true,XLW_specialGameWinner:'enemy',XLW_isPlayerTurnEnding:true,mulliganActive:true});
  g.newGameMultiplayer();
  assert.equal(g.turn,0);assert.equal(g.isGameOverFlag,false);assert.equal(g.countdownActive,false);assert.equal(g.countdownRemaining,5);
  assert.equal(g.XLW_callGameDeclared,false);assert.equal(g.XLW_callGameTurn,null);assert.equal(g.XLW_callGameResolving,false);
  assert.equal(g.XLW_specialGameWinner,null);assert.equal(g.XLW_isPlayerTurnEnding,false);assert.equal(g.deck.length,20);assert.equal(ui.length,1);
  g.turn=1;g.handleTurnEndCountdownLogic(true);assert.equal(g.isGameOverFlag,false);assert.equal(g.countdownActive,false);
 });
 test(role+' first handoff ignores stale result flag and accepts normal board/turn transition',async()=>{
  const {g,receive,results,errors}=fixture(role);
  await receive({action:'end_turn',next_turn:2,state:snapshot(2,{isGameOverFlag:true,countdownActive:false,countdownRemaining:0,callGameDeclared:false})});
  assert.equal(g.turn,2);assert.equal(g.isMyTurn,true);assert.equal(g.phase,'抽牌階段');assert.equal(g.isGameOverFlag,false);
  assert.equal(g.countdownRemaining,5);assert.deepEqual(results,[]);assert.deepEqual(errors,[]);
  await receive({action:'game_over',turn:2,isCallGame:false});await receive({action:'call_game_end'});
  assert.deepEqual(results,[]);assert.deepEqual(errors,[]);
 });
 test(role+' stale active countdown cannot end the first turn locally or from synchronization',async()=>{
  const {g,receive,results,errors}=fixture(role);
  await receive({action:'sync_game_state',state:snapshot(1,{countdownActive:true,countdownRemaining:1})});
  assert.equal(g.countdownActive,false);assert.equal(g.countdownRemaining,5);
  g.countdownActive=true;g.countdownRemaining=1;g.handleTurnEndCountdownLogic(true);
  assert.equal(g.countdownActive,false);assert.equal(g.countdownRemaining,5);assert.deepEqual(results,[]);assert.deepEqual(errors,[]);
 });
 test(role+' accepts legal countdown termination, not an early/stray game_over',async()=>{
  const {g,receive,results,errors}=fixture(role);
  await receive({action:'game_over',turn:1,isCallGame:false});
  g.turn=5;await receive({action:'game_over',turn:5,isCallGame:false});assert.deepEqual(results,[]);
  g.countdownActive=true;g.countdownRemaining=1;
  await receive({action:'game_over',turn:5,isCallGame:false});assert.deepEqual(results,[{call:false,turn:5}]);assert.deepEqual(errors,[]);
 });
 test(role+' accepts a Call Game result only after the opposing turn',async()=>{
  const {g,receive,results,errors}=fixture(role);
  Object.assign(g,{XLW_callGameDeclared:true,XLW_callGameCondition:2,XLW_callGameTurn:1,XLW_callGameDeclaringPlayer:'enemy'});
  await receive({action:'game_over',turn:1,isCallGame:true});g.turn=2;await receive({action:'game_over',turn:2,isCallGame:true});
  assert.deepEqual(results,[]);g.turn=3;await receive({action:'game_over',turn:3,isCallGame:true});
  assert.deepEqual(results,[{call:true,turn:3}]);assert.deepEqual(errors,[]);
 });
 test(role+' accepts a genuine final countdown snapshot on reconnect',async()=>{
  const {g,receive,results,errors}=fixture(role);g.turn=8;g.XLW_reconnectingWaitSync=true;
  await receive({action:'sync_game_state',state:snapshot(10,{isGameOverFlag:true,countdownRemaining:0,countdownActive:false,callGameDeclared:false})});
  assert.deepEqual(results,[{call:false,turn:10}]);assert.deepEqual(errors,[]);
 });
}

// Nested summon reaction regression: real reliable queue, card resolver and receive handler.
const {randomUUID}=require('node:crypto');
const transport=fs.readFileSync('static/online_sync.js','utf8');
const trap={id:'R-NMG-0018',name:'小陷阱',type:'magic',_xlwInstanceId:'trap'};
const ultimate={id:'SR-NMG-0026',name:'終極無效化',type:'magic',_xlwInstanceId:'ultimate'};
const second={id:'second-unit',name:'第二個單位',type:'unit',attack:2,score:2,_xlwInstanceId:'second'};
const unit=()=>({card:structuredClone(second),summonedTurn:8});
const ticks=async()=>{for(let i=0;i<80;i++)await Promise.resolve();};
function chainFixture(role){
 const f=fixture(role),g=f.g;
 Object.assign(g,{turn:8,phase:'戰術佈陣',isMyTurn:role==='player1',spellChainStack:[],
  crypto:{randomUUID},clearTimeout(){},setTimeout(){},showSpellChainUI(){g.chainVisible=true;},hideSpellChainUI(){g.chainVisible=false;},
  promptNextChainAction(){},xlwShowSpellActivationOverlay:async()=>{},isUnitMagicImmune:()=>false,
  xlwOnMagicCardCast:async()=>{},XLW_enemySummonCountThisTurn:2,
  XLWSummonReaction:{ensure(){},choose:async()=>'0'},destroyUnit:async(z,i)=>{g.field[z][i]=null;}});
 vm.runInContext(fs.readFileSync('static/duel_consistency.js','utf8'),g);
 // The clear helper contains the same name inside its body; load its full source.
 if(src.includes('function xlwBeginSpellChain('))vm.runInContext(part('function xlwBeginSpellChain(','// 交互操作暫存'),g);
 vm.runInContext(part('function xlwPendingRequiredSpellTarget(){','function xlwRequireSpellCompletion(){'),g);
 vm.runInContext(part('async function castSpellChain(','function xlwIsOrcCamp('),g);
 vm.runInContext(part('function resolveLocalSpellChain()','// ===== 🌌 額外牌庫與召喚機制'),g);
 vm.runInContext(part('window.checkForPlayerSummonCounters =','return { counterCards };\n};')+'return { counterCards };\n};',g);
 vm.runInContext(part('function xlwMergeSummonBoundaryRow(','function setupWebSocketEvents('),g);
 vm.runInContext(transport,g);
 g.xlwAcceptSpellOwnerCollections=()=>false;
 const bypass=vm.runInContext('('+part('canBypass: (action, data) => Boolean(','\n      process:').replace('canBypass: ','').trim().replace(/,$/,'')+')',g);
 let seq=0;
 const handler=g.ws.onmessage;
 const receive=d=>handler({data:JSON.stringify(d)});
 const sock=g.ws;
 const sync=new g.XLWOnlineSync({key:role,storage:{getItem(){return null},setItem(){}},canBypass:bypass,
  process:async d=>g.onNestedMessage?g.onNestedMessage(d,receive):receive(d),checkpoint(){},fail:e=>f.errors.push(e)});
 sync.attach(sock);sync.epoch='chain';sync.ready=true;
 return {...f,receive,g,sync,push:d=>sock.onmessage({data:JSON.stringify({...d,epoch:'chain',server_seq:++seq})})};
}
const envelope=g=>g.xlwSpellChainEnvelope?.()||{};
test('a stale board snapshot cannot revive an already resolved spell chain',async()=>{
 const {g,receive,errors}=chainFixture('player2');
 await receive({action:'sync_game_state',state:snapshot(8,{isMyTurn:true,spellChainStack:[{card:trap,owner:'me'}]})});
 assert.equal(g.xlwSpellActionPending(),false);assert.equal(g.spellChainStack.length,0);assert.deepEqual(errors,[]);
});
test('nested summon / Small Trap / Ultimate Nullification completes on both seats without duplicating cards',async()=>{
 const a=chainFixture('player1'),b=chainFixture('player2');
 a.g.hand=[structuredClone(ultimate)];b.g.hand=[structuredClone(trap)];
 a.g.XLW_ENEMY.hand=[structuredClone(trap)];b.g.XLW_ENEMY.hand=[structuredClone(ultimate)];
 a.g.field.player_front[0]=unit();b.g.field.enemy_front[0]=unit();
 const req='second-summon';let resumed=false,settled=false;
 a.g.onNestedMessage=async(d,receive)=>{
  if(d.action!=='test_nested_summon')return receive(d);
  a.g.XLW_pendingSummonRequestId=req;
  await new Promise(resolve=>a.g.XLW_pendingSummonCounterResolve=resolve);
  resumed=true;
 };
 b.g.onNestedMessage=async(d,receive)=>{
  if(d.action!=='test_summon')return receive(d);
  b.g.XLW_activeIncomingSummonId=req;
  const result=await b.g.checkForPlayerSummonCounters(second,'enemy_front',0,true);
  b.g.XLW_activeIncomingSummonId=null;
  const state=snapshot(8,{field:b.g.field,phase:'戰術佈陣',isMyTurn:false,includeTurnPhase:false,graveyard:b.g.graveyard,enemyGraveyard:b.g.enemyGraveyard,playerHand:b.g.hand,enemyHand:b.g.XLW_ENEMY.hand,spellChainStack:b.g.spellChainStack});
  b.g.ws.send(JSON.stringify({action:'counter_summon_response',summonRequestId:req,state,counterCards:result.counterCards,countered:false}));
  settled=true;
 };
 a.push({action:'test_nested_summon'});b.push({action:'test_summon'});await ticks();
 const start=b.sent.find(d=>d.action==='spell_chain_start');assert.ok(start);
 a.push(start);await ticks();
 assert.equal(a.g.spellChainStack[0]?.card.id,trap.id);
 assert.equal(a.g.XLW_pendingSpellResolve,undefined);
 // The same card selection/send used by the human counter UI, with its local stack depth.
 a.g.spellChainStack.push({card:a.g.hand.splice(0,1)[0],owner:'me',casterDefensePhase:false});
 b.push({action:'spell_chain_add',card:ultimate,...envelope(a.g)});await ticks();
 assert.equal(b.g.spellChainStack.length,2);
 // Trap owner passes; it resolves both physical cards and does not destroy the unit.
 a.push({action:'spell_chain_resolve',...envelope(b.g)});
 b.g.resolveLocalSpellChain();await ticks();
 assert.equal(a.g.spellChainStack.length,0,'resolve must bypass the pending summon on the non-initiator');
 assert.equal(settled,true);assert.equal(b.g.field.enemy_front[0].card.id,second.id);
 assert.equal(b.g.graveyard.filter(c=>c.id===trap.id).length,1);
 assert.equal(b.g.enemyGraveyard.filter(c=>c.id===ultimate.id).length,1);
 const answer=b.sent.find(d=>d.action==='counter_summon_response');assert.ok(answer);
 a.push(answer);await ticks();
 assert.equal(resumed,true);assert.equal(a.g.xlwSpellActionPending(),false);
 assert.equal(a.g.field.player_front[0].card.id,second.id);
 assert.equal(a.g.graveyard.filter(c=>c.id===ultimate.id).length,1);
 assert.equal(a.g.enemyGraveyard.filter(c=>c.id===trap.id).length,1);
 assert.deepEqual(a.errors,[]);assert.deepEqual(b.errors,[]);
 assert.equal(a.sync.processing,0);assert.equal(b.sync.processing,0);
});
test('an old chain reply cannot close a new spell with a different identifier',async()=>{
 const {g,receive,errors}=chainFixture('player1');
 if(g.xlwBeginSpellChain)g.xlwBeginSpellChain(trap,'me',false,'new-chain','new-parent');
 else g.spellChainStack=[{card:trap,owner:'me'}];
 await receive({action:'spell_chain_resolve',chainId:'old-chain',chainLength:1,parentSummonRequestId:'old-parent'});
 assert.equal(g.spellChainStack.length,1);assert.deepEqual(errors,[]);
});

for(const role of ['player1','player2'])test(role+' empty deck effect at end produces 5 then 4 on peer handoff, and cannot be cleared by a stale live packet',async()=>{
 const {g,receive,results,errors}=fixture(role);g.turn=8;g.isMyTurn=true;g.deck=[{id:'drawn'}];g.hand.push(g.deck.pop());
 g.handleTurnEndCountdownLogic(true);assert.equal(g.countdownRemaining,5);assert.equal(g.countdownActive,true);
 g.xlwAdvanceNewCountdownAtHandoff();assert.equal(g.countdownRemaining,4);assert.equal(g.countdownActive,true);
 g.isMyTurn=false;g.turn=9;await receive({action:'sync_game_state',state:snapshot(9,{countdownActive:false,countdownRemaining:5})});
 assert.equal(g.countdownActive,true);assert.equal(g.countdownRemaining,4);assert.deepEqual(results,[]);assert.deepEqual(errors,[]);
 const other=fixture(role);other.g.turn=8;await other.receive({action:'end_turn',next_turn:9,state:snapshot(9,{countdownActive:true,countdownRemaining:4,countdownTriggerTurn:8,countdownTriggerRole:role==='player1'?'player2':'player1'})});
 assert.equal(other.g.turn,9);assert.equal(other.g.countdownRemaining,4);assert.equal(other.g.countdownActive,true);assert.deepEqual(other.errors,[]);
});
