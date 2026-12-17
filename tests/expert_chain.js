async ()=>{
 const results=[];
 window.XLW_ACTIVE_MODE='single';isMyTurn=true;
 const card=name=>structuredClone(allCards.find(c=>c.name===name));
 const ai=window.XLW_ENEMY;
 render=()=>{};logBattle=()=>{};showSpellChainUI=()=>{};
 const original=promptNextChainAction;
 promptNextChainAction=()=>resolveLocalSpellChain();
 const cast=async name=>{
   const spell=card(name);
   if(!spell)throw Error(name);
   spellChainStack=[{owner:'me',card:spell}];
   await aiRespondToSpellChain();
 };
 for(const race of XLWExpert.races){
   const plan=XLWExpert.build(allCards,'喵喵賊',race);
   xlwInitEnemyDeck(plan.race,plan);
   ai.hand=[card('魔法炸彈客')];
   if(aiFindBestSummonableCard())throw Error('summoned bomber');
   await cast('肌肉魔法');
   if(!ai.hand.length||ai.deck.length!==16)throw Error('bait '+race);
   const key=XLWExpert.meta[race][1].split('|')[0];
   await cast(key);
   if(ai.hand.length||ai.deck.length!==15||!playerExileZone.some(c=>c.name===key)) throw Error('miss '+race);
   results.push(key);
 }
 ai.hand=[card('魔法炸彈客'),card('魔法反制')];ai.expert.rival='骷髏人';
 await cast('招魂');
 if(ai.hand.length!==1||!XLWExpert.bomb(ai.hand[0]))throw Error('priority');
 ai.deck=[];await cast('快樂墓園');if(ai.hand.length!==1)throw Error('cost');
 ai.hand=[card('次元突擊喵'),card('老喵'),card('虎老大'),card('黑幫首喵 凱特琳')];
 const queen=card('喵女');
 field.enemy_front[0]={card:queen,summonedZone:'enemy_front',summonedTurn:turn,equipments:[]};
 await triggerAiSummonEffects(queen,'enemy_front',0);
 if(ai.hand.some(c=>c.name==='次元突擊喵'))throw Error('missing free play');
 window.XLW_turnSneakCount=0;
 await triggerEnemySneakAttackSuccessEffects(queen);
 if(ai.hand.length!==2||!ai.hand.some(c=>c.name==='虎老大'))throw Error('single sneak');
 await triggerEnemySneakAttackSuccessEffects(card('次元突擊喵'));
 if(ai.hand.length!==0)throw Error('double sneak');
 field.enemy_front.fill(null);field.enemy_back.fill(null);
 ai.hand=[];hand=[];enemyBonusScore=20;turn=6;countdownActive=false;
 await expertDeclare();if(!window.XLW_callGameDeclared)throw Error('declaration');
 enemyBonusScore=19;turn=8;await checkCallGameAtTurnStart(false);
 if(isGameOverFlag||window.XLW_callGameDeclared)throw Error('early win');
 enemyBonusScore=21;hand=[card('駁回!!')];showXLWConfirm=async()=>true;
 await expertDeclare();if(window.XLW_callGameDeclared||hand.length)throw Error('reject');
 turn=10;await expertDeclare();if(!window.XLW_callGameDeclared)throw Error('second');
 turn=12;await checkCallGameAtTurnStart(false);if(!isGameOverFlag)throw Error('missed win');
 return results;
}
