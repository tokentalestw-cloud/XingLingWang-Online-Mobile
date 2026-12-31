/* Battle preparation projects the existing deck catalog, keeping original deck keys
   as select values. Neither the preview nor the expert settings draw any cards. */
window.XLWPrep = (() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const root = () => byId('xlwPreBattleDeckSelectOverlay');
  const RECENT = 'xlw.preparation.recent.v1';
  const BACK = '/static/assets/ui/frames/contract.svg';
  const RANDOM = '隨機';
  const sides = {
    Self: ['modalFactionSelect','modalDeckSelect'],
    Enemy: ['modalAiFactionSelect','modalAiDeckSelect']
  };
  const node = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  };
  function icon(name) {
    const wrap = node('span','prep-glyph');
    wrap.setAttribute('aria-hidden','true');
    wrap.innerHTML = window.Observatory.icon(name);
    return wrap;
  }
  function image(src, alt = '', eager = false) {
    const img = new Image();
    img.alt = alt;
    img.loading = eager ? 'eager' : 'lazy';
    img.decoding = 'async';
    img.draggable = false;
    img.onerror = () => {
      img.onerror = null;
      img.src = BACK;
      img.classList.add('prep-missing');
    };
    img.src = src || BACK;
    return img;
  }
  function button(text, symbol, action, cls = 'sky-button') {
    const el = node('button',cls);
    el.type = 'button';
    if (symbol) el.append(icon(symbol));
    if (text) el.append(node('span','',text));
    if (action) el.onclick = action;
    return el;
  }

  const isExpert = side => side === 'Enemy' && byId('aiDifficulty').value === 'expert';
  const isOnline = () => window.XLW_ACTIVE_MODE === 'multi_deck_select';
  const raceControl = side => byId(isExpert(side) ? 'expertRace' : sides[side][0]);
  const deckControl = side => byId(sides[side][1]);
  const keyOf = side => deckControl(side).value;
  const raceOf = side => raceControl(side).value || RANDOM;
  const listedRaces = () => Array.from(byId('factionSelect').options, o => o.value).filter(Boolean);
  function faction(key) {
    if (!key || key === RANDOM) return RANDOM;
    return listedRaces().find(r => key === r || key.startsWith(r+'_')) || normDeckName(key);
  }
  function label(key) {
    if (!key) return '沒有可用牌組';
    if (key === RANDOM) return '隨機牌組';
    const race = faction(key);
    if (race === key) return race;
    let name = key.startsWith(race+'_') ? key.slice(race.length+1) : key;
    if (name.startsWith(race) && name.length > race.length) name = name.slice(race.length);
    return name.replaceAll('_',' ').trim() || key;
  }
  function portrait(race) {
    if (!race || race === RANDOM) return BACK;
    if (race === '植物園') return '/static/card_images/assr_plt_0030.jpeg';
    if (race === '勇者公會') return '/static/card_images/assr_brv_0016_插畫.jpeg';
    const name = race === '蒸汽世界' ? '蒸氣世界' : race;
    if (!Object.hasOwn(XLW_RACE_CARD_FILES,name)) {
      return allCards.find(c => c?.faction === race && c.image)?.image || BACK;
    }
    return '/static/race_cards/' + encodeURIComponent(name) + '.png?v=20260721-real-race-card';
  }

  // Match strictSourceCards and xlwInitExtraDeck, including the generated default
  // extra pile and Soul Skull copies. Resolve details on demand, not at boot.
  function describe(key, includeExtra = false) {
    const ids = decks?.[key];
    const main = Array.isArray(ids) && ids.length ? strictSourceCards(key) : [];
    const extra = includeExtra && key && key !== RANDOM ? xlwInitExtraDeck(key) : [];
    let problem = '';
    if (!Array.isArray(ids) || !ids.length) problem = '主牌組沒有卡牌。';
    else if (!window.xlwValidateGodDeck(main,key,{silent:true})) {
      problem = '主牌組有 ' + window.XLWGodRules.count(main) + ' 張神族，最多只能放 1 張（含中立及異圖）。';
    } else if (!main.length) problem = '找不到可加入主牌組的卡牌。';
    else if (main.length !== ids.length && key !== faction(key)) {
      problem = '有 ' + (ids.length-main.length) + ' 張卡牌不存在或不能加入主牌組。';
    }
    const mana = main.reduce((sum,c) => sum + Number(c.mana ?? 0),0);
    const standard = !problem && main.length === 20 && main.length === ids.length && mana <= 15;
    return {key,main,extra,problem,standard};
  }
  function optionsFor(race) {
    return Object.keys(decks || {}).filter(key =>
      !key.endsWith('_extra') && key !== '中立單位' && (race === RANDOM || faction(key) === race));
  }
  function recent() {
    try {
      const list = JSON.parse(localStorage.getItem(RECENT));
      return Array.isArray(list) ? list : [];
    } catch { return []; }
  }
  function remember(race) {
    if (!race || race === RANDOM) return;
    const list = [race,...recent().filter(r => r !== race)].slice(0,6);
    try { localStorage.setItem(RECENT,JSON.stringify(list)); } catch { /* private tab */ }
  }
  function sample(cards) {
    const seen = new Set();
    return cards.filter(c => {
      if (!c.image || seen.has(c.image)) return false;
      seen.add(c.image);
      return true;
    }).slice(0,3);
  }
  function fan(cards, showcase = false) {
    const wrap = node('span','prep-fan');
    const examples = sample(cards);
    for (const card of examples.slice(0,showcase ? 2 : 3)) wrap.append(image(card.image,card.name,showcase));
    return wrap;
  }
  function exchange(control,value) {
    control.value = value;
    control.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function chooseRace(side,race) {
    const control = raceControl(side);
    exchange(control,race === RANDOM && isExpert(side) ? '' : race);
    if (!isExpert(side)) {
      const keys = optionsFor(race);
      const choice = side === 'Enemy' ? RANDOM :
        keys.find(k => describe(k).standard) || keys.find(k => !describe(k).problem) || keys[0] || '';
      deckControl(side).value = choice;
    }
    remember(race);
    paint(side);
  }

  function paint(side) {
    const enemy = side === 'Enemy';
    const online = enemy && isOnline();
    const expert = enemy && !online && isExpert(side);
    const area = byId('prep'+side);
    const key = online || expert ? '' : keyOf(side);
    const race = online ? '' : (key && key !== RANDOM ? faction(key) : raceOf(side));
    const lottery = !online && !expert && key === RANDOM;
    const info = key && key !== RANDOM ? describe(key,true) : null;
    const mystery = !race || race === RANDOM;
    area.classList.toggle('is-unknown',mystery);
    area.classList.toggle('is-online',online);
    const art = area.querySelector('.prep-art');
    art.replaceChildren();
    const main = node('span','prep-portrait');
    if (mystery) {
      main.append(node('span','prep-coordinates'),icon(online?'shield':'shuffle'));
    } else main.append(image(portrait(race),race+'代表卡',true));
    if (info?.main.length) art.append(fan(info.main,true));
    art.append(main);

    const raceBtn = byId('prep'+side+'Faction');
    const deckBtn = byId('prep'+side+'Deck');
    const preview = byId('prep'+side+'Preview');
    const legend = area.querySelector('.prep-legend');
    const stats = area.querySelector('.prep-counts');
    const name = online ? '線上對手' : mystery ? '隨機種族' : race;
    raceBtn.replaceChildren(node('span','',name));
    const fixed = !enemy && byId('factionSelect').disabled;
    raceBtn.disabled = fixed || online;
    if (!raceBtn.disabled) raceBtn.append(icon('chevron'));
    raceBtn.setAttribute('aria-label', (enemy?'對手':'我方')+'種族，'+name);
    art.disabled = raceBtn.disabled;
    art.setAttribute('aria-label',raceBtn.getAttribute('aria-label'));
    deckBtn.disabled = fixed || online || expert;
    preview.hidden = !info || !info.main.length;
    const deckName = online ? (window.XLW_opponentMultiDeckSelected?'對手已準備':'對手挑選牌組中') :
      expert ? '自動組牌' : label(key);
    deckBtn.replaceChildren(icon('card'), node('span','prep-deck-label',deckName));
    if (!deckBtn.disabled) deckBtn.append(icon('chevron'));
    deckBtn.title = info ? key : deckName;
    stats.replaceChildren();
    legend.textContent = online ? '對手' : enemy ? (expert?'高強度 AI':'一般 AI') : '我方';
    if (online) stats.textContent = '雙方確認後開始對戰';
    else if (info) {
      for (const [title, count] of [['主牌',info.main.length], ['額外',info.extra.length]]) {
        const pair = node('span','',title);
        pair.append(node('b','',count));
        stats.append(pair);
      }
      if (info.problem) stats.append(node('span','prep-warning','需調整'));
    } else if (lottery) {
      const eligible = xlwRandomDeckCandidates(race).length;
      stats.textContent = eligible ? eligible + ' 副可抽選 · 出戰時決定' : '沒有可隨機抽選的牌組';
    } else if (expert) {
      stats.textContent = mystery ? '出戰時選定種族與牌組' : '依我方陣容搭配卡牌';
    } else stats.textContent = '此種族沒有牌組';

    if (enemy) {
      byId('prepDifficulty').hidden = online;
      byId('prepTactic').textContent = online ? '連線對戰' :
        expert ? '依對手種族制定策略' : '使用所選或隨機牌組';
      byId('prepDifficulty').querySelectorAll('button').forEach(el =>
        el.setAttribute('aria-pressed',String(el.dataset.difficulty === byId('aiDifficulty').value)));
    } else {
      byId('prepReady').textContent = info && !info.problem ? '準備就緒' : '請選擇可出戰牌組';
    }
  }

  let previousFocus;
  function closeBrowser() {
    const dialog = byId('prepBrowser');
    dialog.hidden = true;
    dialog.replaceChildren();
    byId('prepStage').inert = false;
    byId('prepBack').setAttribute('data-sky-close','');
    if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
    previousFocus = null;
  }
  function page(title, goBack = closeBrowser, small = false) {
    const dialog = byId('prepBrowser');
    if (dialog.hidden) previousFocus = document.activeElement;
    byId('prepStage').inert = true;
    byId('prepBack').removeAttribute('data-sky-close');
    dialog.hidden = false;
    const box = node('section','sky-panel prep-dialog'+(small?' prep-small':''));
    box.setAttribute('role','dialog');
    box.setAttribute('aria-modal','true');
    box.setAttribute('aria-labelledby','prepBrowserTitle');
    const heading = node('h3','',title);
    heading.id = 'prepBrowserTitle';
    const header = node('header','prep-dialog-head');
    const back = button('返回','back',goBack);
    back.setAttribute('data-sky-close','');
    const close = button('','close',closeBrowser);
    close.id = 'prepClose';
    close.setAttribute('aria-label','關閉選單');
    header.append(back,heading,close);
    const content = node('div','prep-scroll');
    const tools = node('div','prep-tools');
    const actions = node('footer','prep-dialog-actions');
    box.append(header,tools,content,actions);
    dialog.replaceChildren(box);
    back.focus({preventScroll:true});
    return {tools,content,actions};
  }
  function factionPicker(side) {
    const expert = isExpert(side);
    const races = expert ? Array.from(byId('expertRace').options, o=>o.value).filter(Boolean) : listedRaces();
    const {tools,content} = page((side==='Self'?'我方':'對手')+'種族');
    const search = node('input');
    search.id = 'prepSearch';
    search.type = 'search';
    search.placeholder = '搜尋種族';
    search.setAttribute('aria-label','搜尋種族');
    const query = node('label','prep-query');
    query.append(icon('find'),search);
    const grid = node('div','prep-races');
    content.append(grid);
    const history = recent().filter(r=>races.includes(r));
    const eligible = expert ? [] : xlwRandomDeckCandidates(RANDOM);
    const count = race => {
      if (expert) return XLWExpert.profiles.filter(p=>p.race === race).length;
      return optionsFor(race).filter(key=>!describe(key).problem).length;
    };
    const byRace = new Map(races.map(r => [r,count(r)]));
    const selected = raceOf(side);
    let latest = false;
    function use(race) {
      chooseRace(side,race);
      closeBrowser();
      if (!expert && race !== RANDOM) deckPicker(side,() => factionPicker(side));
    }
    const all = button('全部種族',null,()=>filter(false));
    const recentBtn = button('最近使用',null,()=>filter(true));
    const random = button('隨機種族','shuffle',()=>{
      if (side === 'Self') {
        if (!eligible.length) return invalid(side,'隨機種族','所有種族均無符合規定的隨機牌組。');
        const race = faction(eligible[Math.floor(Math.random()*eligible.length)]);
        use(race);
      } else use(RANDOM);
    });
    random.id = 'prepRandomFaction';
    tools.append(query,all,recentBtn,random);
    function filter(showRecent) {
      latest = showRecent;
      all.setAttribute('aria-pressed',String(!latest));
      recentBtn.setAttribute('aria-pressed',String(latest));
      const list = (latest ? history : races).filter(r => r.includes(search.value.trim()));
      grid.replaceChildren();
      content.scrollTop = 0;
      if (!list.length) grid.append(node('p','prep-empty',latest && !history.length?'尚未選擇過種族':'找不到符合的種族'));
      for (const race of list) {
        const tile = button('',null,()=>use(race),'prep-race-tile');
        tile.dataset.faction = race;
        tile.setAttribute('aria-pressed',String(race===selected));
        const crest = node('span','prep-crest');
        const monogram = node('span','prep-mark',Array.from(race)[0]);
        monogram.setAttribute('aria-hidden','true');
        crest.append(image(portrait(race)),monogram);
        tile.append(crest,node('strong','',race),node('small','',byRace.get(race)+(expert?' 套策略':' 副牌組')));
        grid.append(tile);
      }
    }
    search.oninput = ()=>filter(latest);
    search.onkeydown = event => {
      if (event.key!=='Enter' || event.isComposing) return;
      // The next browser page focuses its Back button. Suppress the native
      // Enter click on that new focus target for the same keystroke.
      event.preventDefault();
      grid.querySelector('button')?.click();
    };
    filter(false);
  }

  function deckPicker(side,goBack = closeBrowser) {
    const race = raceOf(side);
    const keys = optionsFor(race);
    const {content,tools} = page((race===RANDOM?'全部種族':race)+' · 選擇牌組',goBack);
    const grid = node('div','prep-decks');
    content.append(grid);
    function settle(key) {
      if (key === RANDOM && side === 'Self') {
        const pool = xlwRandomDeckCandidates(race);
        if (!pool.length) return invalid(side,race+'隨機牌組','沒有符合 20 張主牌、法力上限 15 與神族限制的牌組。');
        key = pool[Math.floor(Math.random()*pool.length)];
      }
      if (key !== RANDOM) {
        const info = describe(key);
        if (info.problem) return invalid(side,key,info.problem);
        if (race !== faction(key)) chooseRace(side,faction(key));
      }
      exchange(deckControl(side),key);
      closeBrowser();
    }
    const pool = xlwRandomDeckCandidates(race);
    const random = button('隨機牌組 · '+pool.length+' 副','shuffle',()=>settle(RANDOM));
    random.id = 'prepRandomDeck';
    tools.append(random);
    if (!keys.length) {
      grid.append(node('p','prep-empty','此種族尚未建立牌組。'));
      tools.append(editor());
    }
    for (const key of keys) {
      const data = describe(key,true);
      const tile = node('article','prep-deck-tile');
      const choice = button('',null,()=>settle(key),'prep-deck-choice');
      choice.dataset.deckKey = key;
      choice.setAttribute('aria-pressed',String(key===keyOf(side)));
      const heading = node('strong','',race===RANDOM?faction(key)+' · '+label(key):label(key));
      heading.title = key;
      const stats = node('small','','主牌 '+data.main.length+'　額外 '+data.extra.length);
      choice.append(data.main.length?fan(data.main):icon('card'),heading,stats);
      if (!data.standard) choice.append(node('small', data.problem?'prep-warning':'',data.problem?'需調整':'限手動選擇'));
      const view = button('預覽牌組','eye',()=>previewDeck(side,key,()=>deckPicker(side,goBack),()=>settle(key)));
      view.dataset.previewKey = key;
      view.disabled = !data.main.length;
      tile.append(choice,view);
      grid.append(tile);
    }
  }

  function previewDeck(side,key,goBack = closeBrowser,confirm = null) {
    const data = describe(key,true);
    const {tools,content,actions} = page(faction(key)+' · '+label(key),goBack);
    const grid = node('div','prep-print-grid');
    content.append(grid);
    function switchPile(pile) {
      for (const tab of tools.children) tab.setAttribute('aria-pressed',String(tab.dataset.pile===pile));
      grid.replaceChildren();
      content.scrollTop = 0;
      for (const card of data[pile]) {
        const print = node('figure');
        print.append(image(card.image,card.name),node('figcaption','',card.name));
        grid.append(print);
      }
      if (!data[pile].length) grid.append(node('p','prep-empty','此牌區沒有卡牌。'));
    }
    for (const [pile,name] of [['main','主要牌組'],['extra','額外牌組']]) {
      const tab = button(name+' · '+data[pile].length,null,()=>switchPile(pile));
      tab.dataset.pile = pile;
      tools.append(tab);
    }
    switchPile('main');
    const submit = button(confirm?'選擇此牌組':'返回陣容','shield',confirm || closeBrowser,'sky-button primary');
    if (confirm) submit.id = 'prepUseDeck';
    actions.append(submit);
  }

  function editor() {
    const a = node('a','sky-button','前往牌組編輯器');
    a.href = '/static/deck_builder.html';
    return a;
  }
  function backHome() {
    if (isOnline()) {
      window.xlwLeaveOnlineRoom(true);
      return;
    }
    closeBrowser();
    root().style.display = 'none';
    window.xlwReturnToTitle(false);
  }
  function invalid(side,key,reason) {
    const {content,actions} = page((side==='Self'?'我方':'對手')+'牌組無法出戰',closeBrowser,true);
    const text = node('p','prep-error-reason', '「'+(key||'尚未選擇')+'」'+reason);
    text.setAttribute('role','alert');
    content.append(text);
    const redo = button('重新選擇','card',()=>factionPicker(side),'sky-button primary');
    actions.append(redo);
    if (side==='Enemy') {
      actions.append(button('重新隨機','shuffle',()=>{
        chooseRace(side,RANDOM);
        if (!isExpert(side) && !xlwRandomDeckCandidates(RANDOM).length) {
          return invalid(side,'全種族隨機牌組','沒有符合 20 張主牌、法力上限 15 與神族限制的牌組。');
        }
        closeBrowser();
      }));
    }
    actions.append(button('返回首頁','back',backHome));
    if (!isOnline()) actions.append(editor());
  }
  function validate() {
    const self = describe(keyOf('Self'));
    if (self.problem) {
      invalid('Self',self.key,self.problem);
      return false;
    }
    if (isOnline()) return true;
    if (isExpert('Enemy')) return true; // XLWExpert.build constructs the real deck once, in newGame.
    const enemy = keyOf('Enemy');
    if (enemy === RANDOM) {
      const race = raceOf('Enemy');
      if (!xlwRandomDeckCandidates(race).length) {
        const first = optionsFor(race)[0];
        invalid('Enemy',first || race+'隨機牌組','沒有可用的隨機牌組。'+
          (first ? describe(first).problem : '')+'主牌需 20 張、法力上限 15，神族限 1 張。');
        return false;
      }
    } else {
      const data = describe(enemy);
      if (data.problem) {
        invalid('Enemy',enemy,data.problem);
        return false;
      }
    }
    return true;
  }

  function setup() {
    root().querySelectorAll('[data-prep-icon]').forEach(el=>el.prepend(icon(el.dataset.prepIcon)));
    for (const side of Object.keys(sides)) {
      const part = id => byId('prep'+side+id);
      part('Faction').onclick = part('Art').onclick = () => factionPicker(side);
      part('Deck').onclick = () => deckPicker(side);
      part('Preview').onclick = () => previewDeck(side,keyOf(side));
      const modalRace = byId(sides[side][0]);
      const modalDeck = deckControl(side);
      modalRace.onchange = () => {
        if (side === 'Self') {
          byId('factionSelect').value = modalRace.value;
          populateLobbyDecksDropdown();
          copyOptions('deckSelect',modalDeck);
        } else {
          byId('aiFactionSelect').value = modalRace.value;
          populateAiDecksDropdown();
        }
        paint(side);
      };
      modalDeck.onchange = () => paint(side);
    }
    byId('prepDifficulty').querySelectorAll('button').forEach(el=>{
      el.onclick = () => exchange(byId('aiDifficulty'),el.dataset.difficulty);
    });
    byId('aiDifficulty').addEventListener('change',()=>paint('Enemy'));
    byId('expertRace').addEventListener('change',()=>paint('Enemy'));
    byId('prepBack').onclick = backHome;
    byId('prepBrowser').onclick = event => {
      if (event.target === event.currentTarget) closeBrowser();
    };
    root().dataset.ready = 'true';
  }
  function copyOptions(original,modal) {
    const model = byId(original);
    modal.replaceChildren(...Array.from(model.options, opt=>opt.cloneNode(true)));
    modal.value = model.value;
  }
  function hide() {
    if (!root()) return;
    closeBrowser();
    root().style.display = 'none';
  }
  function open() {
    copyOptions('factionSelect',raceControl('Self'));
    copyOptions('deckSelect',deckControl('Self'));
    if (!root().dataset.ready) setup();
    closeBrowser();
    byId('prebattleConfirmBtn').disabled = false;
    byId('prebattleEnemyGroup').hidden = isOnline();
    paint('Self');
    paint('Enemy');
  }
  return {open,hide,validate,portrait,faction,label,peerReady(){
    if (root()?.style.display !== 'none' && isOnline()) paint('Enemy');
  }};
})();
