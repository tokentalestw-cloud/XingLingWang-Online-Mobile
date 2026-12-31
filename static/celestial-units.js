/* The board is a projection of the rule state. No action dispatch, phase
 * changes or match data are stored in these views. */
window.XLWUnits = (() => {
  'use strict';

  const symbols = {
    attack: 'M4 21l5-5m-4-4 7 7m-5-5L17 4l4-1-1 5-10 9',
    stars: 'm12 2 3 6.6 7 .9-5.2 5 .9 7-5.7-3.3-6 3.3 1.2-7L2 9.5l7-.9Z',
    tapped: 'M3 13h16v9H3ZM5 9V4h8m4-2 4 4-4 4m4-4h-8',
    spent: 'm3 3 5 1 9 10-3 3L4 8ZM12 19l7-7m-3 4 5 5M3 20l6-6M15 9l6-6',
    restricted: 'M12 2a10 10 0 1 0 .01 0ZM5 5l14 14',
    silence: 'M3 9h4l6-5v16l-6-5H3Zm14 0 5 6m0-6-5 6',
    confined: 'M5 10h14v11H5ZM8 9V6a4 4 0 0 1 8 0v3m-4 5v3',
    equip: 'M7 3q5 8 10 0l5 4-3 5-2-1v10H7V11l-2 1-3-5Z',
    fusion: 'm2 8 10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5',
    tribute: 'm12 2 4 8-4 5-4-5ZM3 13l9 7 9-7M6 22h12',
    irrigation: 'M12 2C9 8 5 11 5 15a7 7 0 0 0 14 0c0-4-4-7-7-13ZM9 15q0 3 3 3',
    ride: 'M3 18V6h18v12Zm0-6h18M8 7v4m8-4v4M6 18v3m12-3v3',
    bonus: 'M3 12h18M12 3v18',
    decay: 'M8 21v-4a8 8 0 1 1 8 0v4ZM8 11l1 1m6 0 1-1',
    shield: 'M12 2 3 5q0 13 9 17 9-4 9-17ZM12 7v9',
    flying: 'M3 21C6 8 12 6 22 3l-2 6-5 1 2 3-2 3-6 1m-6 4L14 10',
    ranged: 'M3 4q16 0 17 17ZM3 21 21 3m-6 0h6v6',
    poison: 'M8 2h8M9 3v6L3 20l1 1h16l1-1-6-11V3M8 14h8',
    target: 'M12 2v5m0 10v5M2 12h5m10 0h5M12 4a8 8 0 1 0 .1 0Z',
    up: 'M4 16l8-9 8 9',
    down: 'M4 8l8 9 8-9',
    captive: 'M8 6H4v12h4M16 6h4v12h-4M12 9v6m-3-3h6'
  };
  function icon(key) {
    return `<svg aria-hidden="true" class="unit-glyph" viewBox="0 0 24 24" fill="${key === 'stars' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[key]}"/></svg>`;
  }

  function statusList(unit, zone, idx, tribute) {
    const list = [];
    const add = (key, label, amount = '') => list.push({key, label, amount});
    if (tribute) add('tribute', '祭品', '祭');
    if (unit.tapped) add('tapped', '橫置');
    if (unit.attacking) add('attack', '進攻宣言');
    else if (window.XLWBattleFlow?.hasSpent?.(unit, zone, idx, turn)) add('spent', '已攻擊');
    if (window.XLW_isShieldUnit(unit, zone, idx)) add('shield', '阻擋');
    else if (!unit.attacking && (xlwAttackCardBlock(unit) ||
      (zone.startsWith('player_') ? xlwAttackStartBlock(unit, zone, idx) : window.XLW_enemyCannotAttackThisTurn)))
      add('restricted', '無法進攻');
    if (isUnitConfined(zone, idx)) add('confined', '禁錮');
    if (window.isUnitSilenced(unit, zone, idx)) add('silence', '效果無效');
    if (isDecayed(zone, idx)) add('decay', '衰退');
    if (unit.equipments?.length) add('equip', '裝備 ' + unit.equipments.map(c => c.name || c).join('、'), unit.equipments.length);
    if (unit.devourCards?.length) add('fusion', window.xlwFusionLabel(unit), unit.devourCards.length);
    if (unit.irrigation > 0) add('irrigation', '灌溉', unit.irrigation);
    const passengers = unit.passengers ?? unit.rideCount;
    if (passengers > 0) add('ride', '搭乘', passengers);
    if (unit.bonusScore) add('bonus', '額外星數', unit.bonusScore);
    if (window.hasFlying(unit)) add('flying', '飛行');
    if (window.xlwUnitHasRanged(unit, zone, idx)) add('ranged', '遠程');
    if (window.xlwUnitHasPoison(unit, zone, idx)) add('poison', '劇毒');
    return list;
  }

  function stat(key, value, printed) {
    const delta = value - Number(printed);
    const change = delta > 0 ? 'up' : delta < 0 ? 'down' : '';
    const node = document.createElement('span');
    node.className = 'unit-value ' + key;
    node.dataset.change = change || 'base';
    node.dataset.length = String(value).length;
    node.innerHTML = icon(key);
    node.append(String(value));
    if (change) node.insertAdjacentHTML('beforeend', icon(change));
    node.setAttribute('aria-label', (key === 'attack' ? '攻擊力 ' : '星數 ') + value +
      (change ? '，原始 ' + printed : ''));
    return node;
  }

  function artwork(card) {
    const frame = document.createElement('div');
    frame.className = 'unit-portrait';
    const image = new Image();
    image.alt = card.name;
    image.decoding = 'async';
    image.onload = () => {
      const aspect = image.naturalWidth / image.naturalHeight;
      // Only trim the standard printed frame. Preserve landscape tokens,
      // independent artwork and unusual print formats in full.
      if (aspect < .70 || aspect > .76 || card.type !== 'unit' ||
          !card.image?.includes('/card_images/') || card.fullArtPreview) frame.classList.add('full-print');
    };
    image.onerror = () => {
      image.onerror = null;
      frame.classList.add('full-print');
      image.src = '/static/card_back.jpeg';
    };
    image.src = card.image || '/static/card_back.jpeg';
    frame.append(image);
    return frame;
  }

  const rendered = new WeakMap();
  function paintCard(node, unit, zone, idx, tribute) {
    const card = unit.card;
    const isUnit = ['unit', '單位', '單位卡'].includes(card.type);
    const atk = isUnit && getUnitAtk(unit, zone, idx);
    const stars = isUnit && getUnitStars(unit, zone, idx);
    const statuses = statusList(unit, zone, idx, tribute);
    const state = JSON.stringify([card.id, card.image, card.type, card.name, atk, stars, card.attack, card.score, statuses]);
    if (rendered.get(node) === state) return;
    rendered.set(node, state);
    const info = document.createElement('div');
    info.className = 'unit-info';
    const name = document.createElement('div');
    name.textContent = card.name;
    name.className = 'unit-title';
    const length = Array.from(card.name).length;
    // Reserve up to two lines for the longest printed names.
    name.style.setProperty('--name-size', Math.min(16, 94 / (length > 7 ? Math.ceil(length / 2) : length)) + 'cqw');
    info.append(name);
    if (isUnit) {
      const stats = document.createElement('div');
      stats.className = 'unit-stats';
      stats.append(stat('attack', atk, card.attack ?? card.atk), stat('stars', stars, card.score ?? card.stars ?? card.star));
      info.append(stats);
    }
    const rack = document.createElement('div');
    rack.className = 'unit-statuses';
    if (statuses.length > 4) rack.classList.add('compact');
    for (const {key, label, amount} of statuses) {
      const badge = document.createElement('span');
      badge.className = 'unit-status ' + key;
      badge.setAttribute('aria-label', label + ' ' + amount);
      badge.innerHTML = icon(key);
      badge.append(String(amount));
      rack.append(badge);
    }
    node.title = [card.name, ...(isUnit ? [`攻擊力 ${atk}，星數 ${stars}`] : ['魔法']),
      ...statuses.map(s => s.label + ' ' + s.amount)].join(' · ');
    const portrait = node.querySelector('.unit-portrait');
    node.replaceChildren(portrait?.dataset.source === card.image ? portrait : artwork(card), rack, info);
    node.firstChild.dataset.source = card.image;
  }

  // Contain the selectable stack in the illustration area, independently
  // of row spacing. Each physical card retains its detail action.
  function stack(slot, unit) {
    const layers = document.createElement('div');
    layers.className = 'xlw-card-stack';
    function entry(card, className, type, value) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = className;
      button.title = card.name + ' ' + value;
      button.innerHTML = icon(type);
      button.append(String(value));
      button.onclick = event => { event.stopPropagation(); showModal(card); };
      layers.append(button);
    }
    for (const item of unit.devourCards || []) {
      const key = item.expose === 'atk' ? 'attack' : item.expose === 'stars' ? 'stars' : 'fusion';
      entry(item.card, 'xlw-devour-under-card ' + key, key, item.value ?? '');
    }
    for (const item of unit.kidnappedCards || []) {
      const card = item?.card || item;
      if (!card || !(unit.fusionType === 'mecha' || xlwIsPileCard(card))) continue;
      entry(card, unit.fusionType === 'mecha' ? 'xlw-mecha-middle' : 'xlw-captive-scores', 'captive', card.score ?? card.stars ?? 0);
    }
    if (layers.childElementCount) slot.append(layers);
  }

  const laneNames = {
    idle: '待命', available: '可選擇', selected: '已選取', attacking: '進攻宣言',
    resolving: '結算中', resolved: '已結算', disabled: '封印'
  };

  function astrolabe(i) {
    const gold = 'seal-gold-' + i;
    return `<svg aria-hidden="true" class="lane-dial" viewBox="-64 -32 128 64">
      <defs>
        <linearGradient id="${gold}" x1="0" y1="0" x2=".28" y2="1">
          <stop stop-color="#ffedb4"/><stop offset=".32" stop-color="#ab7845"/>
          <stop offset=".54" stop-color="#fff0bf"/><stop offset=".77" stop-color="#82542f"/>
          <stop offset="1" stop-color="#e5bd79"/>
        </linearGradient>
      </defs>
      <g fill="url(#${gold})" stroke="#261b19" stroke-width=".9">
        <path d="M-63 0-33-6-21-15H21L33-6 63 0 33 6 21 15H-21L-33 6Z"/>
        <path d="M-21-21-8-16 0-32 8-16 21-21 16-8 32 0 16 8 21 21 8 16 0 32-8 16-21 21-16 8-32 0-16-8Z"/>
        <circle r="25"/>
      </g>
      <circle r="21.8" fill="#081320"/>
      <path fill="#243041" d="M-19 0A19 19 0 0 1 19 0Q0 6-19 0"/>
      <path d="M-46 0-38-4-30 0-38 4ZM46 0 38-4 30 0 38 4Z" fill="#102334"/>
      <path fill="currentColor" d="M-38-2-36 0-38 2-40 0ZM38-2 36 0 38 2 40 0Z"/>
      <circle r="19.8" fill="none" stroke="currentColor" opacity=".76"/>
      <circle class="lane-ring" r="27" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="32 4 2.4 4"/>
      <text x="0" y="11" fill="var(--text-primary)" text-anchor="middle">${i + 1}</text>
      <path class="lane-check" d="m-6 22 4 4 9-9" fill="none" stroke="currentColor" stroke-width="3"/>
      <path class="lane-seal" d="M-44-5l10 10m-10 0 10-10M44-5 34 5m10 0L34-5" fill="none" stroke="#acb9c6" stroke-width="2"/>
      <path class="lane-warning" fill="#ffa899" d="M39-15 52 9H26Z"/>
      <path class="lane-warning" stroke="#270e16" stroke-width="3" d="M39-7V1m0 2v3"/>
    </svg>`;
  }

  function setLane(cell, state) {
    if (cell.dataset.state !== state) cell.dataset.state = state;
    cell.setAttribute('aria-label', `星星戰線 ${+cell.dataset.index + 1}，${laneNames[state]}` +
      (cell.classList.contains('countdown-threat-cell') ? '，倒數警告' : ''));
  }

  function paintLane(cell, i, state, trophy) {
    if (!cell.firstElementChild?.matches('.lane-dial')) cell.innerHTML = astrolabe(i);
    cell.classList.toggle('xlw-trophy-lane', !!trophy);
    let marker = cell.querySelector('.xlw-trophy-marker');
    if (!trophy) marker?.remove();
    else {
      if (!marker) {
        marker = document.createElement('button');
        marker.type = 'button';
        marker.className = 'xlw-trophy-marker';
        marker.innerHTML = `<span class="xlw-trophy-art"></span><span>${icon('attack')}6</span><span>${icon('irrigation')}<b></b></span>`;
        cell.append(marker);
      }
      marker.setAttribute('aria-label', `紅星獎盃，攻擊力 6，灌溉值 ${trophy.irrigation}`);
      marker.querySelector('b').textContent = trophy.irrigation;
      marker.onclick = event => {
        event.stopPropagation();
        if (window.XLW_equipSpellCard) {setStatus('紅星獎盃不能附加任何魔法卡，請選擇其他合法單位。');return;}
        showModal(trophy.card);
      };
    }
    cell.dataset.baseState = state;
    setLane(cell, cell.dataset.combat || state);
  }

  // Combat comparisons sit beside the dial. Only the last comparison on
  // a lane owns its cleanup, even across piercing attacks and resizes.
  function combat(i, attack, defense) {
    const cell = document.querySelector(`.battle-cell[data-index="${i}"]`);
    if (!cell) return;
    clearTimeout(cell._impactTimer);
    cell.querySelector('.lane-impact')?.remove();
    const values = document.createElement('div');
    values.className = 'lane-impact';
    for (const n of [attack, defense]) {
      const span = document.createElement('span');
      span.textContent = n;
      values.append(span);
    }
    cell.append(values);
    cell.dataset.combat = 'resolving';
    setLane(cell, 'resolving');
    return () => {
      if (values.parentNode !== cell) return;
      cell.dataset.combat = 'resolved';
      setLane(cell, 'resolved');
      cell._impactTimer = setTimeout(() => {
        values.remove();
        delete cell.dataset.combat;
        setLane(cell, cell.dataset.baseState || 'idle');
      }, 780);
    };
  }

  function reset() {
    document.querySelectorAll('.battle-cell[data-combat]').forEach(cell => {
      clearTimeout(cell._impactTimer);
      cell.querySelector('.lane-impact')?.remove();
      delete cell.dataset.combat;
    });
  }

  // Use unscaled board coordinates so portrait rotation and viewport fit
  // cannot shift the tracks. Vertical segments follow the column gutters.
  function routes(board, paths) {
    const previous = board.querySelector('#xlwAttackRoutes');
    if (!paths.length) { previous?.remove(); return; }
    const track = document.getElementById('battleLine');
    const y = track.offsetTop + track.offsetHeight / 2;
    const svg = previous || document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const shapes = [];
    for (const {from, to, preview} of paths) {
      const slot = p => board.querySelector(`.slot[data-zone="${p.zone}"][data-index="${p.idx}"]`);
      const a = slot(from);
      const trophy = to.zone === TROPHY_ZONE;
      const b = trophy ? track.children[to.idx] : slot(to);
      if (!a || !b) continue;
      const side = from.zone.startsWith('player_') ? 'player' : 'enemy';
      const d = side === 'player' ? 1 : -1;
      const gutter = a.parentElement.children[1].offsetLeft - a.parentElement.children[0].offsetLeft - a.offsetWidth;
      const point = (el, dir) => {
        const x = el.parentElement.offsetLeft + el.offsetLeft + (dir > 0 ? el.offsetWidth : 0);
        const cy = el.parentElement.offsetTop + el.offsetTop + el.offsetHeight * .40;
        return {x, cy, rail:x + dir * gutter * .44};
      };
      const dir = from.idx > to.idx ? -1 : from.idx < to.idx ? 1 : (from.zone.endsWith('front') ? 1 : -1);
      const start = point(a, dir);
      const end = point(b, from.idx === to.idx ? dir : -dir);
      // Cross-lane shots run along the edge of the dial strip, outside
      // the numeral disks. The final tip stops just at the portrait edge.
      const mid = y + d * track.offsetHeight * .48;
      const turn = from.idx === to.idx ? '' : `V${mid}H${end.rail}`;
      const path = `M${start.x} ${start.cy}H${start.rail}${turn}V${end.cy}H${end.x}`;
      const arrow = end.rail > end.x ? 1 : -1;
      shapes.push(`<g class="${side}${preview ? ' preview' : ''}">
        <path class="trail" d="${path}"/><path class="beam" d="${path}"/>
        <path class="spark" d="${path}" stroke-dasharray="1 36" stroke-linecap="round"/>
        <path class="tip" transform="translate(${end.x},${end.cy}) scale(${arrow},1)" d="M-5 0 10-9 6 0 10 9Z"/>
      </g>`);
    }
    const markup = shapes.join('');
    if (svg._markup === markup) return;
    svg._markup = markup;
    svg.id = 'xlwAttackRoutes';
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = markup;
    if (!previous) board.append(svg);
  }

  return { paintCard, stack, paintLane, combat, reset, routes, statusList, icon };
})();
