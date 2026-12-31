/* Presentation only: consumes existing game decisions; never sends or mutates actions. */
(function (global) {
  'use strict';
  const signed = n => (n > 0 ? '+' : '') + n;
  const goalProgress = total => total>=17 && total<20 ? 20-total : null;
  function strongestLanes(score) {
    if(!score || goalProgress(score.total)===null)return [];
    const lanes=score.lanes||[],best=Math.max(0,...lanes);
    return lanes.flatMap((value,index)=>value===best&&best>0?[index]:[]);
  }
  function scoreDifference(before, after) {
    if (!before || before.total === after.total) return null;
    const field = after.field - before.field;
    const bonus = after.bonus - before.bonus;
    const names = [];
    const keys = new Set([...Object.keys(before.units || {}), ...Object.keys(after.units || {})]);
    for (const key of keys) {
      const old = before.units?.[key], next = after.units?.[key];
      if ((old?.stars || 0) !== (next?.stars || 0) || (old?.count || 0) !== (next?.count || 0)) {
        names.push((next || old).name);
      }
    }
    const parts = [];
    if (field) parts.push(`場上星數 ${signed(field)}★${names.length ? '（' + names.slice(0, 2).join('、') + (names.length > 2 ? '等' : '') + '）' : ''}`);
    if (bonus) parts.push(`額外加分 ${signed(bonus)}★`);
    return { delta: after.total - before.total, field, bonus, reason: parts.join('；') };
  }
  function presence(state) {
    if (state.multi) {
      if (state.failed) return {kind:'paused',label:'同步已暫停',detail:'同步檢查未通過，請依畫面提示恢復對局。'};
      if (state.socket !== 1) return {kind:'reconnecting',label:'重新連線中',detail:'暫停新操作，正在重新建立連線。'};
      if (!state.ready) return {kind:'syncing',label:'補齊對局中',detail:'連線已建立，正在補齊尚未完成的對局操作。'};
      if (state.peerOffline) return {kind:'waiting',label:'等待對手重連',detail:'對手暫時離線，等待其恢復連線。'};
      if (!state.peerJoined) return {kind:'waiting',label:'等待對手加入',detail:'連線已就緒，等待對手加入房間。'};
      if (!state.active) return {kind:'waiting',label:'等待雙方準備',detail:'連線已就緒，等待牌組與先後攻確認。'};
      if (state.phase==='起手換牌') return {kind:'waiting',label:'等待雙方換牌',detail:'請確認換牌，等待雙方完成起手準備。'};
      return {kind:'connected',label:state.myTurn?'我方回合':'對手行動中',detail:'連線已建立，已收到的對局操作皆已套用。'};
    }
    if (state.over) return {kind:'finished',label:'對局已結束',detail:'可查看結算與對戰紀錄。'};
    if (!state.active) return {kind:'waiting',label:'準備對戰',detail:'請選擇遊戲模式。'};
    if (state.phase==='起手換牌') return {kind:'waiting',label:'起手換牌中',detail:'請選擇要更換的起手卡牌並確認。'};
    return state.myTurn ? {kind:'player',label:'我方回合',detail:'可以進行本階段允許的操作。'} :
      {kind:'thinking',label:'對手思考中',detail:'對手正在處理本回合的行動。'};
  }
  function unavailableReason(s) {
    if (s.needsDraw) return '請先抽取本回合手牌。';
    if (!s.myTurn && !s.defense) return '對手回合中，請等待可操作階段。';
    if (s.counterOnly) return '反制卡需等對手觸發對應條件，不能主動發動。';
    if (s.magic && s.phase === '進攻宣言') return '進攻宣言階段不能主動發動此魔法。';
    if (s.magic) return '目前無法發動此魔法，請確認可用階段及卡牌效果條件。';
    if (!['召喚階段','戰術佈陣'].includes(s.phase)) return '目前階段無法召喚手牌。';
    if (s.normalUsed && !s.bypass && s.phase === '召喚階段') return '本階段的一般召喚次數已使用。';
    if (s.tacticalUsed && !s.bypass && s.phase === '戰術佈陣') return '本階段的戰術召喚次數已使用。';
    if (s.tribute > s.units) return `祭品不足：需要 ${s.tribute} 個單位，目前只有 ${s.units} 個。`;
    return '目前無法召喚，請確認空位與卡牌的特殊召喚條件。';
  }
  let previous = null;
  let scoreEvents = {};
  let toastTimer = null;
  let effectTimer = null;
  const effectQueue = [];
  let scoreTimer = null;
  let peerOffline = false;
  let recovering = false;
  const state = () => global.xlwGetBattleFeedbackState?.() || {};
  function effectMessage(text) {
    const match = String(text || "").match(/^([^：:\n]{1,64}?)\s*(?:立即效果|效果發動|效果觸發|效果)\s*[：:]\s*(\S.+)$/u);
    if (!match) return null;
    return {title: match[1].trim(), detail: match[2]};
  }
  function noticeRail() {
    let rail = document.getElementById('hudNotices');
    if (!rail) {
      rail = document.createElement('div');
      rail.id = 'hudNotices';
      document.body.appendChild(rail);
    }
    return rail;
  }
  function showNextEffect() {
    const next = effectQueue.shift();
    if (!next) {
      effectTimer = null;
      document.getElementById("xlwCardEffectFeedback")?.setAttribute("hidden", "");
      return;
    }
    let box = document.getElementById("xlwCardEffectFeedback");
    if (!box) {
      box = document.createElement("div");
      box.id = "xlwCardEffectFeedback";
      box.setAttribute("role", "status");
      box.append(document.createElement("strong"), document.createElement("span"));
      noticeRail().appendChild(box);
    }
    box.firstElementChild.textContent = next.title;
    box.lastElementChild.textContent = next.detail;
    box.hidden = false;
    effectTimer = setTimeout(showNextEffect, 2800);
  }
  function effect(text) {
    if (!global.document || !state().active || global.XLW_Tutorial?.active) return;
    const message = effectMessage(text);
    if (!message) return;
    if (effectQueue.length >= 3) effectQueue.shift();
    effectQueue.push(message);
    if (effectTimer === null) showNextEffect();
  }
  function notice(message, tone='info') {
    if (!global.document || !message || !state().active || global.XLW_Tutorial?.active) return;
    let box = document.getElementById('xlwActionFeedback');
    if (!box) {
      box = document.createElement('div'); box.id='xlwActionFeedback';
      box.setAttribute('role','status'); box.setAttribute('aria-live','polite');
      noticeRail().appendChild(box);
    }
    box.textContent=String(message); box.dataset.tone=tone; box.hidden=false;
    clearTimeout(toastTimer); toastTimer=setTimeout(()=>{box.hidden=true;},4800);
  }
  function updatePresence() {
    if (!global.document) return;
    const current=state();
    const status=presence({...current,peerOffline});
    const label=document.getElementById('phaseTurnOwner');
    if (label) {
      label.textContent=status.label; label.dataset.connection=status.kind;
      label.title=status.detail; label.setAttribute('aria-label',status.label+'。'+status.detail);
    }
    if (current.multi && ['reconnecting','syncing','paused'].includes(status.kind)) recovering=true;
  }
  function applyScoreEvents() {
    if (!global.document) return;
    for (const side of ['player','enemy']) {
      const card=document.querySelector('#scoreBadgeFixed .score-badge-card.'+side);
      const event=scoreEvents[side];
      if(card)card.classList.toggle('xlw-near-goal',goalProgress(previous?.[side].total)!==null);
      if (!card) continue;
      const badge = card.querySelector('.score-lead-badge');
      const source = card.querySelector('.score-bonus-badge');
      const recent = event && Date.now() < event.expires;
      if (badge) {
        if (!badge.dataset.rank) badge.dataset.rank = badge.textContent;
        badge.textContent = recent ? signed(event.delta)+'★' : badge.dataset.rank;
        badge.classList.toggle('xlw-score-delta', !!recent);
        badge.dataset.direction = recent ? (event.delta > 0 ? 'up' : 'down') : '';
      }
      // Retain the permanent handicap and bonus breakdown while a delta is shown.
      if (source) source.title = recent ? event.reason : '查看分數來源';
    }
  }
  function updateScore(next, quiet=false) {
    if (!previous || quiet) {previous=next;scoreEvents={};return;}
    let changed=false;
    for (const side of ['player','enemy']) {
      const delta=scoreDifference(previous[side],next[side]);
      if(delta){scoreEvents[side]={...delta,expires:Date.now()+4000};changed=true;}
    }
    previous=next;applyScoreEvents();
    if(changed){clearTimeout(scoreTimer);scoreTimer=setTimeout(()=>{scoreEvents={};global.xlwRefreshScorePresentation?.();},4100);}
  }
  function scoreDetails() {
    if (!global.document || !previous) return;
    for (const side of ['player','enemy']) {
      const button=document.querySelector('#scoreBadgeFixed .score-badge-card.'+side+' .score-bonus-badge');
      if(!button)continue;
      const value=previous[side];
      const explain = () => {
        const event = scoreEvents[side];
        const change = event && Date.now() < event.expires ? '。變動來源 ' + event.reason : '';
        const goal = value.total>=17 && value.total<20 ? `。距離 20★ 門檻還差 ${20-value.total}★，仍須符合 Call Game 其他條件。` : '';
        const bonus = value.bonus - (value.second || 0);
        const second = value.second ? `、後手 +${value.second}★` : '';
        notice(`${side==='player'?'我方':'對手'}總分 ${value.total}★，場上星數 ${value.field}★、額外加分 ${signed(bonus)}★${second}${change}${goal}`);
      };
      button.tabIndex=0;button.setAttribute('role','button');button.setAttribute('aria-label',(side==='player'?'我方':'對手')+'分數來源，點擊查看');
      button.onclick=explain;button.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();explain();}};
    }
  }
  function paintTargetsAndRoutes() {
    if(!global.document)return;
    const current=state();
    const board=document.getElementById('boardWrap');if(!board)return;
    board.querySelectorAll('.xlw-action-label').forEach(e=>e.remove());
    board.querySelectorAll('.xlw-route-target').forEach(e=>e.classList.remove('xlw-route-target'));
    board.querySelectorAll('.xlw-goal-contributor').forEach(e=>e.classList.remove('xlw-goal-contributor'));
    if (!current.active || current.over) {
      board.querySelector('#xlwAttackRoutes')?.remove();
      return;
    }
    for(const side of ['player','enemy']){
      strongestLanes(previous?.[side]).forEach(index=>board.querySelectorAll(`.slot[data-zone^="${side}_"][data-index="${index}"]`).forEach(e=>e.classList.add('xlw-goal-contributor')));
    }
    board.querySelectorAll('.slot.xlw-hand-front-legal,.slot.xlw-hand-front-illegal').forEach(slot=>{
      const label=document.createElement('span');label.className='xlw-action-label';
      label.textContent=slot.classList.contains('xlw-hand-front-legal')?'可放置':'不可放置';slot.appendChild(label);
    });
    global.XLWUnits?.routes(board, current.routes || []);
  }
  const api={scoreDifference,presence,unavailableReason,goalProgress,strongestLanes,notice,effect,effectMessage,updateScore,updatePresence,paintTargetsAndRoutes,
    resetScores(){
      global.XLWUnits?.reset();
      global.XLWDuelEvents?.reset();
      previous=null;scoreEvents={};clearTimeout(scoreTimer);
      effectQueue.length=0;clearTimeout(effectTimer);effectTimer=null;
      document.getElementById('xlwActionFeedback')?.setAttribute('hidden','');
      document.getElementById('xlwCardEffectFeedback')?.setAttribute('hidden','');
    },
    resetConnection(){peerOffline=false;recovering=false;},
    status(text){updatePresence();if(/連線|同步|伺服器/.test(text))return;if(state().active&&(state().myTurn||/無法|不能|不足|只能|請先/.test(text)))notice(text,/無法|不能|不足|只能|請先/.test(text)?'warning':'info');},
    peer(event){const wasOffline=peerOffline;if(event==='offline')peerOffline=true;if(event==='online')peerOffline=false;updatePresence();if(wasOffline&&event==='online')notice('對手已重新連線，對局將依收到的操作繼續。','success');},
    render(){updatePresence();applyScoreEvents();scoreDetails();paintTargetsAndRoutes();}
  };
  global.XLWBFeedback=api;
  global.addEventListener?.('xlw-sync-ready',()=>{const wasRecovering=recovering;recovering=false;updatePresence();const current=state();if(wasRecovering&&current.active&&current.ready&&current.socket===1&&!current.failed)notice('對局操作已補齊，連線恢復完成。','success');});
})(typeof window!=='undefined'?window:globalThis);
