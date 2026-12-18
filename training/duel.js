// Browser-engine cross-check: both seats call runEnemyTurn. No multiplayer sockets or real accounts.
// UI-only choices default to pass/first legal option. Mirror common zones and ownership each half-turn.
async ({races,seed,weights})=>{
  let n=seed;Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  const timer=setTimeout;
  window.setTimeout=(fn,t,...a)=>timer(fn,Math.min(t,2),...a);
  logBattle=()=>{};xlwShowSpellActivationOverlay=async()=>{};
  window.xlwShowPhaseBanner=()=>{};showXLWConfirm=async()=>false;
  showXLWChoiceModal=async(_,__,a)=>a[0]?.value;window.xlwChooseFactionAction=async()=>0;
  // A successful Manneken Pis attack asks the mirrored player to click a slot.
  // The headless duel has no human click. Use the same front-first order as the CPU.
  render=()=>{
    if(!window.XLW_peepeeboyPlacementActive)return;
    // The engine installs its resolver synchronously just after render().
    queueMicrotask(()=>{
      const resolve=window.XLW_peepeeboyResolve;
      if(!window.XLW_peepeeboyPlacementActive||typeof resolve!=='function')return;
      for(const zone of ['player_front','player_back']){
        const idx=field[zone].findIndex(u=>!u);
        if(idx<0)continue;
        window.XLW_peepeeboyResolve=null;
        resolve({zone,idx});
        break;
      }
    });
  };
  let winner=-1,side=0;
  window.XLWMatchHistory={finish:({result})=>{winner=result==='DEFEAT'?side:1-side}};
  const seats=races.map((race,i)=>{
    const plan=XLWExpert.build(allCards,race,races[1-i],null,weights[i]);
    window.XLW_ENEMY={};
    xlwInitEnemyDeck(race,plan);
    return {ai:window.XLW_ENEMY,extra:enemyExtraDeck,exile:[],score:0,land:'',front:Array(5).fill(null),back:Array(5).fill(null)};
  });
  const swap=z=>z?.replace(/^(player|enemy)_/,s=>s==='player_'?'enemy_':'player_');
  const flip=s=>s==='enemy'?'player':s==='player'?'enemy':s;
  function orient(seat,prefix){
    const {ai}=seat;
    for(const row of ['front','back']){
      const z=prefix+'_'+row;
      field[z]=seat[row];
      for(const u of field[z])if(u){
        u.summonedZone=z;
        if(u.target)u.target.zone=swap(u.target.zone);
        if(u.secondTarget)u.secondTarget.zone=swap(u.secondTarget.zone);
        u.card.ownerSide=prefix;
      }
    }
    for(const c of [...ai.hand,...ai.deck,...ai.grave,...seat.extra,...seat.exile])c.ownerSide=prefix;
    document.getElementById(prefix+'Field').dataset.card=seat.land||'';
  }
  for(turn=1;turn<=30;turn++){
    side=(turn-1)%2;
    const a=seats[side],b=seats[1-side];
    window.XLW_coinTossFirstGo=side===1;
    window.XLW_turnSneakCount=0;
    window.XLW_callGameDeclaringPlayer=flip(window.XLW_callGameDeclaringPlayer);
    isMyTurn=false;phase='召喚階段';
    window.XLW_ENEMY=a.ai;
    hand=b.ai.hand;deck=b.ai.deck;
    enemyExtraDeck=a.extra;playerExtraDeck=b.extra;
    enemyExileZone=a.exile;playerExileZone=b.exile;
    enemyBonusScore=a.score;playerBonusScore=b.score;
    enemyGraveyard=a.ai.grave=xlwGravePile([...a.ai.grave],false);
    graveyard=b.ai.grave=xlwGravePile([...b.ai.grave],true);
    orient(a,'enemy');orient(b,'player');
    window.XLW_DEFENSE_RULE.enemyNeedsDefense=field.player_front.concat(field.player_back).some(u=>u?.attacking);
    window.XLW_DEFENSE_RULE.playerNeedsDefense=false;
    window.XLW_enemyCannotAttackThisTurn=!!window.XLW_playerCannotAttackOnNextTurn;
    window.XLW_playerCannotAttackOnNextTurn=false;
    await runEnemyTurn();
    if(!isGameOverFlag)handleTurnEndCountdownLogic(false);
    if(isGameOverFlag)break;
    xlwCleanExpiredTempEquips(turn);
    Object.assign(a,{score:enemyBonusScore,land:enemyField.dataset.card,front:field.enemy_front,back:field.enemy_back,extra:enemyExtraDeck,exile:enemyExileZone});
    Object.assign(b,{score:playerBonusScore,land:playerField.dataset.card,front:field.player_front,back:field.player_back,extra:playerExtraDeck,exile:playerExileZone});
    Object.assign(b.ai,{deck,hand,grave:graveyard});
  }
  return [winner,turn];
}
