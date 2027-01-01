// Read the existing dropdowns. The battle engine owns all selection and draw logic.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const roster = byId('xlwPreBattleDeckSelectOverlay');
  const dialog = byId('deckPreview');
  const title = byId('deckPreviewTitle');
  const list = dialog.querySelector('.preview-list');
  const detail = dialog.querySelector('.preview-detail');
  const piles = dialog.querySelector('.preview-piles');
  const back = dialog.querySelector('[data-back]');
  const sides = [
    {select:byId('modalDeckSelect'), summary:byId('selfDeckSummary'), button:byId('selfDeckInfo'), name:'我方'},
    {select:byId('modalAiDeckSelect'), summary:byId('aiDeckSummary'), button:byId('aiDeckInfo'), name:'電腦對手'}
  ];
  let active, previous;

  function read(side) {
    if (side === sides[1]) {
      if (window.XLW_ACTIVE_MODE !== 'single') return null;
      if (byId('aiDifficulty').value === 'expert') return {note:'出戰時自動組牌'};
    }
    const key = side.select.value;
    if (key === '隨機') return {note:'出戰時隨機決定'};
    if (!key || !Array.isArray(decks[key])) return {note:'沒有可用牌組'};
    // These two accessors resolve the same print IDs and extra pile as a match,
    // including generated defaults. Neither accessor shuffles or edits the deck.
    return {key, main:strictSourceCards(key), extra:xlwInitExtraDeck(key)};
  }

  function update() {
    if (roster.style.display === 'none') {
      if (dialog.open) dialog.close();
      return;
    }
    for (const side of sides) {
      const data = read(side);
      side.button.disabled = !data?.key;
      side.button.title = data?.note || data?.key || '';
      side.select.title = side.select.selectedOptions[0]?.text || '';
      side.summary.textContent = !data ? '' : data.note ||
        '主牌 ' + data.main.length + ' 張　額外 ' + data.extra.length + ' 張';
    }
  }

  function node(tag, text) {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  }

  function art(card) {
    const img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    img.onerror = () => { img.onerror = null; img.src = '/static/card_back.jpeg'; };
    img.src = card.image || '/static/card_back.jpeg';
    return img;
  }

  function inspect(card, button) {
    previous = button;
    const description = node('div','');
    description.append(node('h3',card.name), node('small',card.id));
    const stats = card.type === 'unit'
      ? [['攻擊',card.attack],['星數',card.score],['祭品',card.tribute]]
      : [['魔法點數',card._xlwNoManaValue ? null : card.mana]];
    description.append(node('p',stats.filter(([,v]) => v != null && v !== '')
      .map(([k,v]) => k + ' ' + v).join('　')));
    if (card.effect_text) description.append(node('p',card.effect_text));
    detail.replaceChildren(art(card),description);
    detail.hidden = false;
    list.hidden = piles.hidden = true;
    back.textContent = '返回牌組';
    back.focus({preventScroll:true});
  }

  function showPile(key) {
    const grid = document.createDocumentFragment();
    for (const card of active[key]) {
      const item = node('button','');
      item.type = 'button';
      item.append(art(card),node('span',card.name));
      item.onclick = () => inspect(card,item);
      grid.append(item);
    }
    if (!active[key].length) grid.append(node('p','這個牌區沒有卡牌。'));
    list.replaceChildren(grid);
    list.scrollTop = 0;
    for (const tab of piles.children) {
      tab.setAttribute('aria-pressed',String(tab.dataset.pile === key));
    }
  }

  function open(side) {
    const data = read(side);
    if (!data?.key || dialog.open) return;
    active = data;
    title.textContent = side.name + ' · ' + data.key;
    title.title = title.textContent;
    for (const tab of piles.children) {
      const key = tab.dataset.pile;
      tab.textContent = (key === 'main' ? '主要牌組' : '額外牌組') + ' · ' + data[key].length;
    }
    showPile('main');
    dialog.showModal();
  }

  function leaveDetail() {
    detail.hidden = true;
    detail.replaceChildren();
    list.hidden = piles.hidden = false;
    back.textContent = '返回陣容';
    previous?.focus();
    previous = null;
  }

  for (const side of sides) side.button.onclick = () => open(side);
  for (const tab of piles.children) tab.onclick = () => showPile(tab.dataset.pile);
  back.onclick = () => detail.hidden ? dialog.close() : leaveDetail();
  dialog.oncancel = event => {
    if (!detail.hidden) { event.preventDefault(); leaveDetail(); }
  };
  dialog.onclose = () => {
    if (dialog.open) return; // A queued close event can follow a rapid reopen.
    active = previous = null;
    list.replaceChildren();
    leaveDetail();
  };

  // The existing roster copies the player's deck options asynchronously after
  // faction changes. Watch only those select children and the panel visibility.
  roster.addEventListener('change',update);
  const observer = new MutationObserver(update);
  observer.observe(roster,{attributes:true,attributeFilter:['style']});
  for (const side of sides) observer.observe(side.select,{childList:true});
})();
