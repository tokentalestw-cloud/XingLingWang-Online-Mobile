const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../static/game_v8.js'),'utf8');let tests=0;
const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
function assignment(a){const n=source.indexOf(a);return source.slice(n,source.indexOf('\n};',n)+3);}
function context(){const g={console,Map,Set,Math,Date,structuredClone,hand:[],graveyard:[],deck:[],enemyGraveyard:[],playerExileZone:[],enemyExileZone:[],playerExtraDeck:[],enemyExtraDeck:[],spellChainStack:[],field:Object.fromEntries(['player_front','player_back','enemy_front','enemy_back'].map(z=>[z,Array(5).fill(null)])),turn:3,isMyTurn:true,isMultiplayer:true,phase:'召喚階段',normalSummonUsed:false,tacticalSummonUsed:false,selectedHandForSummon:null,selectedHandForTribute:null,selectedTributeCard:null,tributeWaitingPosition:false,render(){},renderStablePanel(){},logBattle(){},setStatus(s){g.status=s;},isAffectedByRottenGod:()=>false,isUnitSilenced:()=>false,clearTimeout(){},setTimeout(){return 1;},requestAnimationFrame(fn){fn();},hideSpellChainUI(){g.hidden=true;}};g.window=g;vm.createContext(g);vm.runInContext(section("function xlwIsTengu(","async function xlwAiPlayTengu("),g);vm.runInContext(section("function xlwSpellChainEnvelope(","function xlwMatchesSpellChainMessage("),g);vm.runInContext(section('function xlwTributePaymentPending()', 'function xlwCancelBattleSelection()'),g);return g;}
function targetHelpers(g){vm.runInContext(section('function xlwPendingRequiredSpellTarget()','window.xlwClearAllPendingResolvers ='),g);}
module.exports=(async()=>{
 // Mandatory target selection cannot be cleared by end-defense, end-turn, cancel, or phase switching.
 for(const name of ['削弱藥水','振奮藥水']){const g=context();let targetResolved=0,defenseResolved=0;g.XLW_tempEquipSpellActive=true;g.XLW_tempEquipSpellCard={name};g.XLW_tempEquipSpellResolve=()=>targetResolved++;g.XLW_defenseCounterResolve=()=>defenseResolved++;targetHelpers(g);vm.runInContext(assignment('window.xlwClearAllPendingResolvers ='),g);vm.runInContext(assignment('window.XLW_endDefenseCounter ='),g);vm.runInContext(section('function clearModes(','// 魔法反制與連鎖連線輔助函式').split('function xlwSpellOwnerCollections')[0],g);vm.runInContext(section('async function changeActionPhase(','async function xlwCheckDefenderGuardEffect(').split('// ===== 9.')[0],g);vm.runInContext(section('async function endPlayerTurnAndRunEnemy()','function playerUntap()'),g);
  g.xlwClearAllPendingResolvers();g.XLW_endDefenseCounter();g.clearModes();await g.endPlayerTurnAndRunEnemy();await g.changeActionPhase('進攻宣言');assert.equal(targetResolved,0);assert.equal(defenseResolved,0);assert.equal(g.phase,'召喚階段');assert.equal(g.XLW_tempEquipSpellActive,true);tests++;
  // A valid target completion releases the defense phase normally.
  g.XLW_tempEquipSpellActive=false;g.XLW_tempEquipSpellCard=null;g.XLW_endDefenseCounter();assert.equal(defenseResolved,1);tests++;
 }
 // Read-only availability checks for Emperor must not overwrite the selected Pumpkin's status.
 {const g=context();g.field.player_front[0]={card:{id:'A'},tapped:true};vm.runInContext(section('function xlwBlueStarRequirement(','function isUnitIndestructible('),g);const emperor={id:'SR-ART-0059',name:'始皇帝'},pumpkin={id:'R-ART-0062',name:'害羞的斑點南瓜',type:'unit',tribute:1};g.status='南瓜已選';assert.equal(g.canSummonCard(emperor,true,{silent:true}),false);assert.equal(g.status,'南瓜已選');assert.equal(g.canSummonCard(pumpkin,true),true);assert.equal(g.canSummonCard(emperor,true),false);assert.match(g.status,/始皇帝|直立|轉正/);tests++;
  targetHelpers(g);g.hand=[pumpkin,emperor];g.selectedTributeCard=emperor;g.selectedHandForTribute=1;g.clearModes=()=>{g.selectedTributeCard=null;g.selectedHandForTribute=null;};g.getCardTributeCost=c=>c.tribute||3;g.startTributeSummon=i=>{g.selectedTributeCard=g.hand[i];g.selectedHandForTribute=i;};vm.runInContext(section('function xlwIsBreakfast(','window.xlwExecuteHandUnitSummon ='),g);vm.runInContext(assignment('window.xlwExecuteHandUnitSummon ='),g);await g.xlwExecuteHandUnitSummon(pumpkin,0);assert.equal(g.selectedTributeCard,pumpkin);assert.equal(g.selectedHandForTribute,0);tests++;
 }
 // Native decay and Cursed Statue's first-unit aura settle on the unit owner's end phase.
 for(const side of ['player','enemy']){
  const g=context();vm.runInContext(section('function xlwIsSeasonAngel(','window.xlwRunMainStart'),g);vm.runInContext(section('function isDecayed(','function hasOtherPigmentsInGrave('),g);const z=side+'_front';const statue={card:{id:'R-ART-0040',name:'詛咒斷臂雕像',keywords:['衰退']},tapped:false};g.field[z][2]=statue;g.destroyUnit=async(zone,idx)=>{g.graveyard.push(g.field[zone][idx].card);g.field[zone][idx]=null;};
  statue.attacking=true;statue.tapped=true;await g.resolveDecayStatus(side==='player');assert.equal(g.field[z][2],statue);assert.equal(statue._xlwDecayResolvedTurn,undefined);tests++;
  statue.attacking=false;statue.tapped=false;await g.resolveDecayStatus(side==='player');assert.equal(statue.tapped,true);await g.resolveDecayStatus(side==='player');assert.notEqual(g.field[z][2],null);g.turn+=2;await g.resolveDecayStatus(side==='player');assert.equal(g.field[z][2],null);assert.equal(g.graveyard.length,1);tests++;
  const opposite=side==='player'?'enemy':'player';
  const angel={card:{id:'SSR-ART-0070',name:'四季大天使 慕夏',effect_text:'敵方被賦予衰退'},irrigation:3};
  g.field[z][0]=angel;g.field[opposite+'_front'][0]={card:{id:'target'}};
  assert.equal(g.isDecayed(z,0),false);
  assert.equal(g.isDecayed(opposite+'_front',0),true);
  g.logBattle=()=>{};
  vm.runInContext(section('window.xlwIrrigateUnit =','window.xlwSpendIrrigation ='),g);
  g.xlwIrrigateUnit(angel,1,z,0);assert.equal(angel.irrigation,4);
  assert.equal(g.xlwHasAngelSeason(opposite+'_front',4),true);
  assert.equal(g.isDecayed(opposite+'_front',0),false);
  g.xlwIrrigateUnit(angel,1,z,0);assert.equal(angel.irrigation,1);tests+=6;
  // Front statue must affect its own rear unit, previously omitted by the opponent-front-only check.
  const other=side==='player'?'enemy':'player';g.field[z][2]=statue;g.field[side+'_back'][2]={card:{id:'back',name:'後方單位'},tapped:true};g.field[other+'_front'][2]={card:{id:'near',name:'前方單位'}};g.field[other+'_back'][2]={card:{id:'far',name:'更遠單位'}};assert.equal(g.isDecayed(side+'_back',2),true);assert.equal(g.isDecayed(other+'_front',2),true);assert.equal(g.isDecayed(other+'_back',2),false);tests++;
  // A nearer occupied row blocks the statue reaching a farther row; a silenced source gives no aura.
  g.isUnitSilenced=u=>u===statue;assert.equal(g.isDecayed(side+'_back',2),false);tests++;g.isUnitSilenced=()=>false;g.turn+=2;await g.resolveDecayStatus(side==='player');assert.equal(g.field[side+'_back'][2],null);tests++;
 }
 // Fast opponent pass while Bomber's local animation is pending must not reopen an empty chain.
 for(const multi of [true,false]){const g=context();g.isMultiplayer=multi;let opened=0,settled=0;const actions={children:[],appendChild(n){this.children.push(n);}};const status={};g.document={getElementById:id=>id==='xlw-chain-status'?status:actions,createElement:()=>({style:{}})};g.getOrCreateSpellChainOverlay=()=>{opened++;return {};};g.resolveLocalSpellChain=()=>{settled++;g.spellChainStack=[];};g.logBattle=()=>{};g.showSpellChainUI=()=>{opened++;};g.ws={send(){}};g.xlwShowSpellActivationOverlay=()=>new Promise(done=>g.finishAnimation=done);const bomb={id:'NEU-0025',name:'魔法炸彈客',type:'unit'};g.hand=[bomb,{...bomb}];g.deck=[{id:"top",name:"Deck top"}];g.spellChainStack=[{card:{id:'spell',name:'削弱藥水',type:'magic'},owner:'opponent'}];vm.runInContext(section('function promptNextChainAction()','function resolveLocalSpellChain()'),g);g.promptNextChainAction();const counter=actions.children[0],pass=actions.children.at(-1);const task=counter.onclick();await counter.onclick();assert.equal(g.hand.length,1);g.spellChainStack=[];g.finishAnimation();await task;assert.equal(opened,1);assert.doesNotThrow(()=>g.promptNextChainAction());assert.equal(g.hidden,true);g.spellChainStack=[{card:{id:'new'},owner:'opponent'}];pass.onclick();assert.equal(settled,0);tests++;
 }
 console.log(`${tests} mandatory target, stale chain animation, summon-status isolation and bidirectional decay checks: PASS`);
})();
