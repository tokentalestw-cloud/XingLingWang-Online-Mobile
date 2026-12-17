async ([index,seed,pressure])=>{
 let n=seed+1;Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
 const timer=setTimeout;
 window.setTimeout=(fn,t,...a)=>timer(fn,Math.min(t,2),...a);
 render=()=>{}; logBattle=()=>{};xlwShowSpellActivationOverlay=async()=>{};
 window.xlwShowPhaseBanner=()=>{};showXLWConfirm=async()=>false;showXLWChoiceModal=async(_,__,a)=>a[0].value;window.xlwChooseFactionAction=async()=>0;
 const p=XLWExpert.profiles[index],rival=['獸人','妖精','骷髏人','喵喵賊','勇者公會','妖怪村莊'][seed%6];
 const plan=XLWExpert.build(allCards,p.race,rival,p);
 xlwInitEnemyDeck(p.race,plan);hand=[];isMyTurn=false;window.XLW_coinTossFirstGo=true;
 let scores=[],winner='';
 window.XLWMatchHistory={finish:({result})=>{winner=result}};
 deck=Array.from({length:16},()=>({...LITTLE_TRAVELER}));

 for(let t=0;t<12;t++){
   window.XLW_turnSneakCount=0;turn=t*2+1;phase='召喚階段';isMyTurn=true;
   deck.splice(0,2);
   if(t>0) await checkCallGameAtTurnStart(true);
   if(isGameOverFlag)break;
   const peace=window.XLW_playerCannotAttackOnNextTurn;
   window.XLW_playerCannotAttackOnNextTurn=false;
   let lane=-1;
   if(t&&!peace&&countdownRemaining!==1)for(let i=0;i<5;i++){
     const u=field.player_front[i],d=field.enemy_front[i];
     if(u&&d&&!u.tapped&&Number(u.card.attack)>=Number(d.card.attack)){lane=i;break}
   }
   
   for(let i=0;i<(t===0||lane>=0||countdownRemaining===1?1:2);i++){
    const idx=[1,3,2,4,0].find(j=>!field.player_front[j]);if(idx===undefined)break;
    const c={...LITTLE_TRAVELER,attack:(i?2:4)+pressure,score:(i?2:3)+pressure,ownerSide:'player'};
    field.player_front[idx]={card:c,summonedZone:'player_front',summonedTurn:turn-1,tapped:false,equipments:[]};
   }
   if(lane>=0){
     const u=field.player_front[lane];u.attacking=true;u.target={zone:'enemy_front',idx:lane};
     window.XLW_DEFENSE_RULE.enemyNeedsDefense=true;
   }
   if(!countdownActive&&!window.XLW_callGameDeclared&&!window.xlwIsShenaOnField()&&calculateTotalStars(true)>=20){
     window.XLW_callGameDeclared=true;window.XLW_callGameDeclaringPlayer='player';window.XLW_callGameCondition=1;
   }
   handleTurnEndCountdownLogic(true);if(isGameOverFlag)break;
   turn++;isMyTurn=false;
   const action=async()=>{

     await runEnemyTurn();
     if(isGameOverFlag)return;
     for(let i=0;i<5;i++)for(const z of ['enemy_front','enemy_back']){
       const u=field[z][i];if(!u?.attacking||!u.target)continue;
       await resolveUnitCombat(z,i,u.target.zone,u.target.idx,'player');
       u.attacking=false;u.target=null;
     }
   };
   if(!await Promise.race([action().then(()=>true),new Promise(r=>timer(()=>r(false),2000))]))return 'timeout';
   handleTurnEndCountdownLogic(false);if(isGameOverFlag)break;
   scores.push(calculateTotalStars(false)-calculateTotalStars(true));
 }
 return [winner,turn,calculateTotalStars(false)-calculateTotalStars(true)];
}
