/* The HUD only receives presentation values. Turn legality and button handlers stay in the game. */
(function (global) {
  'use strict';

  const paths = {
    star: 'M12 1 14.7 8.1 22 8.7 16.3 13.7 18.2 21 12 17.1 5.8 21 7.7 13.7 2 8.7 9.3 8.1 Z',
    draw: 'M8 5h10v15H8zM6 17H3V2h10M13 8v9m-3-3 3 3 3-3M20 8l2 1-1 12-9 1',
    tactical: 'M12 2 21 5v5q0 7-9 12-9-5-9-12V5ZM6 8l6 4 6-4m-12 4 6 4 6-4M12 5v3',
    attack: 'm4 20 4-4m-3-3 6 6m-3-6 10-10 3-1-1 4-10 10M17 17l4 4m-7-1 6-6m-4 3-3-3m-2-5L6 3 2 2l1 4 6 5',
    summon: 'M12 2 8 9l4 7 4-7ZM4 13l8 7 8-7M2 10v5l7 6m13-11v5l-7 6M12 6v5',
    cancel: 'M6 6l12 12M6 18 18 6M8 2h8M8 22h8M2 8v8m20-8v8',
    end: 'M11 3a9 9 0 1 0 8.5 12M12 1v6M5 12h16m-6-5 6 5-6 5',
    resolve: 'M4 13a8 8 0 1 1 6 7M12 2v5m10 5h-5M12 10l2 2-2 2-2-2zM1 18l4 4 6-6',
    confirm: 'M12 2 3 7v10l9 5 9-5V7ZM7 12l4 4 6-8',
    reset: 'M3 10a9 9 0 1 1 3 9M3 4v6h6M12 7v5l4 2',
    loading: 'M12 2a10 10 0 1 1-9 6M12 6v6l4 3',
    fusion: 'm3 4 6 6-3 3-4-4ZM21 4l-6 6 3 3 4-4ZM12 9l-6 7 6 6 6-6ZM12 13v5',
  };

  function icon(name) {
    return `<svg aria-hidden="true" class="hud-symbol" viewBox="0 0 24 24" fill="${name === 'star' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
  }
  function label(name, text) {
    return `${icon(name)}<span class="btn-main-text">${text}</span>`;
  }
  // Keep identical markup for XLWBattleFlow's stable, touch-safe panel cache.
  function choices(locked) {
    const handler = code => locked ? 'disabled' : `onclick="${code}"`;
    return `<div class="stable-action-row">
      <button id="stableActionTactical" class="stable-action-btn tactical" ${handler("changeActionPhase('戰術佈陣')")}>${label('tactical','戰術佈陣')}</button>
      <button id="stableActionAttack" class="stable-action-btn attack" ${handler("changeActionPhase('進攻宣言')")}>${label('attack','進攻宣言')}</button>
    </div>
    <button id="stableActionConfirm" class="stable-action-btn tribute" ${handler('event.stopPropagation(); confirmTribute()')}>${label('summon','確認獻祭')}</button>
    <button id="stableActionCancel" class="stable-action-btn tribute-cancel" ${handler('event.stopPropagation(); xlwCancelBattleSelection()')}>${label('cancel','取消選擇')}</button>`;
  }

  // Centre the crop on each portrait. Two factions have no distinct race painting
  // in this release, so the HUD uses their own unit illustrations instead.
  const portraits = {
    '植物園': ['/static/card_images/assr_plt_0030.jpeg', 29, 34],
    '勇者公會': ['/static/card_images/assr_brv_0016_插畫.jpeg', 50, 32]
  };
  const focalPoints = {
    '獸人':[70,24], '藝術品':[71,30], '妖精':[70,23], '山羊族':[70,24],
    '發電獸':[63,21], '機械軍團':[72,36], '碳碳族':[61,31], '馬戲團':[68,28],
    '骷髏人':[70,29], '特殊旅人':[64,25], '妖怪村莊':[60,22],
    '虛擬世界':[64,23], '蒸汽世界':[72,28]
  };
  function portrait(race) {
    const [src,x,y] = portraits[race] ||
      [`/static/race_cards/${encodeURIComponent(race.replace('蒸汽','蒸氣'))}.png?v=20260721-real-race-card`, ...(focalPoints[race] || [65,30])];
    return `<span class="hud-portrait"><span><img alt="" src="${src}" style="--portrait-x:-${x}%;--portrait-y:-${y}%"></span></span>`;
  }

  function plaque(side, score, other) {
    const {race, total, reward, second} = score;
    const rank = total === other.total ? '平局' : total > other.total ? '領先' : '追趕';
    return `<div class="score-badge-card ${side}">
      <div class="hud-identity">
        <span class="hud-side">${side === 'player' ? '我方' : '對手'}</span>
        <b class="hud-race">${race}</b>
        <span class="score-lead-badge">${rank}</span>
      </div>
      <div class="hud-total">
        ${portrait(race)}
        <span class="hud-sum${String(total).length >= 4 ? ' compact' : ''}">${icon('star')}<b class="score-gem-val">${total}</b></span>
      </div>
      <div class="score-bonus-badge">
        ${second ? `<span>後手 +${second}</span>` : ''}
        <span>額外 <b class="bonus-val">${reward > 0 ? '+' : ''}${reward}</b></span>
      </div>
      <span class="hud-flying-star" aria-hidden="true">${icon('star')}</span>
    </div>`;
  }

  function celebrate(card, gain) {
    const value = card.querySelector('.score-gem-val');
    const motion = global.Observatory?.settings?.();
    const speed = motion?.speed || 1;
    if (!value.animate || motion?.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    value.animate([{transform:'scale(.93)'},{transform:'scale(1.13)', color: '#fff0b0'},{transform:'scale(1)'}],
      {duration:380/speed, easing:'ease-out'});
    if (!gain || motion?.lowPower || motion?.particles==='off' || navigator.hardwareConcurrency <= 2) return;
    const star = card.querySelector('.hud-flying-star');
    star.animate([
      {opacity:0, transform:'translate(370%,10%) scale(.45)'},
      {opacity:1, transform:'translate(190%,-85%) scale(1.1)', offset:.42},
      {opacity:0, transform:'translate(0,0) scale(.75)'}
    ], {duration:520/speed, easing:'ease-out'});
  }

  function scoreBoard(root, {turn, active, player, enemy, quiet, extras}) {
    // Avoid replacing focused controls, decoding portraits or interrupting feedback on every render.
    const key = JSON.stringify([turn, player, enemy, extras]);
    if (root._hudKey !== key) {
      const old = root._hudTotals;
      root._hudKey = key;
      root._hudTotals = {player:player.total, enemy:enemy.total};
      root.innerHTML = `<div class="score-board-turn-badge">第 <b>${turn}</b> 回合</div>
        ${plaque('enemy',enemy,player)}${plaque('player',player,enemy)}
        <div class="hud-extras">${extras}</div>`;
      if (!quiet && old) for (const side of ['player','enemy']) {
        const delta = root._hudTotals[side] - old[side];
        if (delta) celebrate(root.querySelector('.'+side), delta > 0);
      }
    }
    root.dataset.active = active;
  }
  global.XLWHud = {label, icon, choices, scoreBoard};
})(window);
