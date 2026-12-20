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
