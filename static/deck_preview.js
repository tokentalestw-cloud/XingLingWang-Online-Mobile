/* Battle preparation projects the existing deck catalog, keeping original deck keys
   as select values. Neither the preview nor the expert settings draw any cards. */
window.XLWPrep = (() => {
  'use strict';
  const paths = {
    back:'M20 12H4m7-7-7 7 7 7',
    close:'M5 5l14 14M5 19 19 5',
    find:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
    shuffle:'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3 3 3-3-3-3',
    shield:'M12 2 3 6c0 8 3 12 9 16 6-4 9-8 9-16ZM12 6v11M7 8l5 3 5-3',
    card:'M8 3h12v17H8zM5 6l-3 1 3 15 9-1m0-14 3 4-3 4-3-4z',
    swords:'M14.5 8 19 3l3-1-1 4-5 5M2 22l6-6m-4-3 7 7m-5-2-1-1 5-6M2 2l4 1 13 14-2 2L3 6ZM13 20l7-7m-4 3 6 6',
    star:'M12 1l2.4 7.6L22 6l-5.4 6 5.4 6-7.6-2.6L12 23l-2.4-7.6L2 18l5.4-6L2 6l7.6 2.6Z',
    crystal:'M12 1 4 8l2 9 6 6 6-6 2-9ZM4 8l8 4 8-4m-8 4v11M8 10l4-9 4 9',
    chevron:'M8 4l8 8-8 8',
    eye:'M1 12Q11-2 23 12 11 26 1 12Zm15 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
    check:'M3 12l6 6L21 5',
    plus:'M4 12h16M12 4v16'
  };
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
    wrap.innerHTML = '<svg class="sky-symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
    return wrap;
  }
  function image(src, alt = '', eager = false) {
    const img = new Image();
    img.alt = alt;
    img.loading = eager ? 'eager' : 'lazy';
    img.decoding = eager ? 'auto' : 'async';
    if (eager) img.fetchPriority = 'high';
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

  // The declaration card is a distinct print. Never substitute an unrelated race.
  function declaration(race) {
    const name = race.replace('蒸汽','蒸氣');
    return allCards.find(c => c.id?.startsWith('DEC-') && c.race === name);
  }
  function representative(race) {
    return declaration(race) || allCards.find(c => c.faction === race && c.type === 'unit' && c.image);
  }
  function portrait(race) {
    return representative(race)?.image || BACK;
  }
  function inspect(card, race = '') {
    if (!card) return;
    const dialog = byId('prepInspect');
    const isDeclaration = card.id.startsWith('DEC-');
    const name = node('h3','',isDeclaration ? race+' · 種族宣言卡' : card.name);
    name.id = 'inspectName';
    const text = dialog.querySelector('section');
    text.replaceChildren(name);
    if (race && !isDeclaration) text.append(node('p','prep-warning',race+'代表卡 · 暫無種族宣言原圖'));
    if (!isDeclaration) {
      const stats = card.type === 'unit'
        ? [['攻擊',card.attack],['星數',card.score],['祭品',card.tribute]]
        : [['魔法點數',card._xlwNoManaValue ? null : card.mana]];
      text.append(node('small','',card.id),node('p','',stats.filter(([,v])=>v!=null && v!=='')
        .map(([key,v])=>key+' '+v).join('　')));
    }
    if (card.effect_text && !isDeclaration) text.append(node('p','',card.effect_text));
    if (race) {
      const keys = optionsFor(race);
      text.append(node('h4','','可選牌組 · '+keys.length));
      for (const key of keys) {
        const data = describe(key,true);
        const line = node('div','inspect-deck');
        line.append(node('strong','',label(key)),node('span','','主牌 '+data.main.length+'　額外 '+data.extra.length));
        text.append(line);
      }
    }
    dialog.querySelector('.inspect-art').replaceChildren(image(card.image,card.name,true));
    dialog.showModal();
    text.scrollTop = 0;
  }
  function describe(key, includeExtra = false) {
    const main = key && Array.isArray(decks[key]) ? strictSourceCards(key) : [];
    const extra = includeExtra && key ? xlwInitExtraDeck(key) : [];
    const problem = !main.length ? '沒有可用主牌。' : XLWGodRules.count(main)>1
      ? '主牌組只能放 1 張神族（含中立及異圖）。' : '';
    return {key,main,extra,problem};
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
  function fan(cards) {
    const wrap = node('span','prep-fan');
    const examples = sample(cards);
    for (const card of examples.slice(0,2)) wrap.append(image(card.image,card.name,true));
    return wrap;
  }
  function exchange(control,value) {
    control.value = value;
    control.dispatchEvent(new Event('change',{bubbles:true}));
  }

  // A highlighted gallery entry is a draft. Only confirmation writes to the
  // original select elements. Previewing a different race cannot change a match.
  function commit(side,race,key) {
    if (side==='Enemy' && isOnline()) return;
    exchange(raceControl(side),isExpert(side) && race===RANDOM ? '' : race);
    if (!isExpert(side)) exchange(deckControl(side),key);
    remember(race);
    paint(side);
    closeBrowser();
  }
  function randomFrom(values) {
    return values[Math.floor(Math.random()*values.length)];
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
    if (info?.main.length) art.append(fan(info.main));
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
    const artName = declaration(race) ? '種族提示卡' : '代表卡';
    if (!mystery) main.append(node('span','prep-art-caption',artName+' ＋'));
    art.disabled = online;
    art.setAttribute('aria-label', mystery ? raceBtn.getAttribute('aria-label') : '放大'+race+artName);
    art.onclick = () => mystery ? factionPicker(side) : inspect(representative(race),race);
    deckBtn.disabled = fixed || online;
    preview.hidden = !info || !info.main.length;
    const deckName = online ? (window.XLW_opponentMultiDeckSelected?'對手已準備':'對手挑選牌組中') :
      expert ? '策略牌組' : label(key);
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
      const eligible = optionsFor(race).length;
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

    if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
    previousFocus = null;
  }
  function page(title, goBack = closeBrowser) {
    const dialog = byId('prepBrowser');
    if (dialog.hidden) previousFocus = document.activeElement;
    byId('prepStage').inert = true;

    dialog.hidden = false;
    const box = node('section','sky-panel prep-dialog');
    box.setAttribute('role','dialog');
    box.setAttribute('aria-modal','true');
    box.setAttribute('aria-labelledby','prepBrowserTitle');
    const heading = node('h3','',title);
    heading.id = 'prepBrowserTitle';
    const header = node('header','prep-dialog-head');
    const back = button('返回','back',goBack);
    back.id = 'prepPrevious';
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
    if (side==='Enemy' && isOnline()) return;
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
    const eligible = side==='Self' ? races.filter(r=>optionsFor(r).some(k=>!describe(k).problem)) : [];
    const count = race => {
      if (expert) return XLWExpert.profiles.filter(p=>p.race === race).length;
      return optionsFor(race).length;
    };
    const byRace = new Map(races.map(r => [r,count(r)]));
    const selected = raceOf(side);
    let latest = false;
    function use(race) {
      if (race === RANDOM) return commit(side,race,RANDOM);
      deckPicker(side,race,()=>factionPicker(side));
    }
    const all = button('全部種族',null,()=>filter(false));
    const recentBtn = button('最近使用',null,()=>filter(true));
    const random = button('隨機種族','shuffle',()=>{
      if (side === 'Self') {
        if (eligible.length) use(randomFrom(eligible));
      } else use(RANDOM);
    });
    random.disabled = side==='Self' && !eligible.length;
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
        crest.append(image(portrait(race),race));
        if (!declaration(race)) crest.append(node('span','prep-mark','代表卡'));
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

  // High-strength AI builds a deck only at kickoff. Browse its authored
  // strategy pools here without calling build(), consuming RNG, or locking a plan.
  function strategy(profile) {
    const cards = profile.ids.map(id=>allCards.find(c=>c.id===id)).filter(Boolean);
    // Generic strategies list their opening and core cards by name only.
    if (!cards.length) {
      const pool = allCards.filter(c=>c.deck_eligible!==false && [profile.race,'中立'].includes(c.faction));
      for (const name of [...profile.open,...profile.core]) {
        const card = pool.find(c=>c.name===name) || pool.find(c=>c.name.includes(name));
        if (card && !cards.includes(card)) cards.push(card);
      }
    }
    return {key:profile.id, name:profile.title, race:profile.race, main:cards};
  }
  function deckPicker(side,race=raceOf(side),goBack=closeBrowser) {
    if (side==='Enemy' && isOnline()) return;
    const expert = isExpert(side);
    const {content,tools,actions} = page((side==='Self'?'我方':'電腦')+' · '+
      (race===RANDOM?'全部種族':race)+(expert?'策略':'牌組'),goBack);
    const entries = expert
      ? XLWExpert.profiles.filter(p=>race===RANDOM || p.race===race).map(strategy)
      : optionsFor(race).map(key=>({...describe(key,true),race:faction(key),name:label(key)}));
    const choices = node('div','prep-choices');
    const gallery = node('div','prep-gallery');
    const tabs = node('div','prep-tabs');
    const note = node('span','prep-note');
    const title = node('strong','prep-selected-title');
    const use = button('選擇此牌組','check',()=>commit(side,current.race,current.key),'sky-button primary');
    use.id = 'prepUseDeck';
    if (expert) use.lastChild.textContent = '選擇此種族';
    content.classList.add('prep-catalog');
    content.append(choices,gallery);
    tools.append(tabs);
    actions.append(title,use);
    let current;
    const main = button('',null,()=>show('main'));
    const extra = button('',null,()=>show('extra'));
    const hint = button('種族提示卡',null,()=>inspect(representative(current.race),current.race));
    main.dataset.pile = 'main';
    extra.dataset.pile = 'extra';
    extra.hidden = expert;
    tabs.append(main,extra,hint);
    const eligible = entries.filter(d=>!d.problem);
    const random = button(expert?'隨機種族':'隨機牌組','shuffle',()=>{
      if (side==='Enemy') commit(side,expert ? RANDOM : race,RANDOM);
      else {
        choose(randomFrom(eligible));
        choices.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'});
      }
    });
    random.id='prepRandomDeck';
    random.disabled = !eligible.length;
    tools.prepend(random);
    if (!entries.length) {
      tools.hidden = actions.hidden = true;
      content.classList.remove('prep-catalog');
      content.replaceChildren(node('p','prep-empty','此種族尚無可選牌組。'));
      return;
    }
    function show(pile) {
      main.setAttribute('aria-pressed',String(pile==='main'));
      extra.setAttribute('aria-pressed',String(pile==='extra'));
      const cards = current[pile];
      const grid = document.createDocumentFragment();
      if (expert) {
        note.textContent = '策略參考卡池 · 出戰時依對手自動組牌';
        grid.append(note);
      }
      for (const card of cards) {
        const tile = button('',null,()=>inspect(card),'prep-print');
        tile.dataset.print = card.id;
        tile.append(image(card.image),node('span','',card.name));
        grid.append(tile);
      }
      if (!cards.length) grid.append(node('p','prep-empty','這個牌區沒有卡牌。'));
      gallery.replaceChildren(grid);
      gallery.scrollTop = 0;
    }
    function choose(entry) {
      current = entry;
      for (const tile of choices.children) tile.setAttribute('aria-pressed',String(tile.dataset.deckKey===entry.key));
      main.textContent = (expert?'策略卡池':'主牌組')+' · '+entry.main.length;
      extra.textContent = expert?'':'額外牌組 · '+entry.extra.length;
      hint.textContent = declaration(entry.race)?'種族提示卡':'種族代表卡';
      hint.prepend(image(portrait(entry.race)));
      use.disabled = !!entry.problem || (side==='Self' && byId('deckSelect').disabled);
      title.textContent = entry.problem || entry.race+' · '+entry.name;
      title.classList.toggle('prep-warning',!!entry.problem);
      show('main');
    }
    for (const entry of entries) {
      const tile = button('',null,()=>choose(entry),'prep-option');
      tile.dataset.deckKey = entry.key;
      const art = node('span','prep-thumbs');
      art.append(image(portrait(entry.race)));
      for (const card of sample(entry.main).slice(0,2)) art.append(image(card.image));
      const heading = node('strong','',race===RANDOM?entry.race+' · '+entry.name:entry.name);
      tile.title = expert ? entry.name : entry.key;
      const count = expert?'策略卡池 '+entry.main.length:'主牌 '+entry.main.length+'　額外 '+entry.extra.length;
      tile.append(art,heading,node('small',entry.problem?'prep-warning':'',entry.problem?'需調整':count));
      choices.append(tile);
    }
    choose(entries.find(d=>d.key===keyOf(side)) || eligible[0] || entries[0]);
    choices.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'});
  }

  function backHome() {
    if (isOnline()) return window.xlwLeaveOnlineRoom(true);
    root().style.setProperty('display','none','important');
    byId('xlwWelcomeAiBtn').focus({preventScroll:true});
  }
  function start() {
    if (!byId('prepBrowser').hidden || byId('prebattleConfirmBtn').disabled) return;
    for (const side of ['Self','Enemy']) {
      if (side==='Enemy' && (isOnline() || isExpert(side) || keyOf(side)===RANDOM)) continue;
      if (describe(keyOf(side)).problem) return deckPicker(side);
    }
    byId('prebattleConfirmBtn').disabled = true;
    window.xlwConfirmPreBattle();
  }
  function setup() {
    root().querySelectorAll('[data-prep-icon]').forEach(el=>el.prepend(icon(el.dataset.prepIcon)));
    for (const side of Object.keys(sides)) {
      const part = id => byId('prep'+side+id);
      part('Faction').onclick = () => factionPicker(side);
      part('Deck').onclick = part('Preview').onclick = () => deckPicker(side);
      for (const name of ['Faction','Deck']) part(name).setAttribute('aria-haspopup','dialog');
    }
    byId('prepDifficulty').querySelectorAll('button').forEach(el=>{
      el.onclick = () => exchange(byId('aiDifficulty'),el.dataset.difficulty);
    });
    byId('aiDifficulty').addEventListener('change',()=>paint('Enemy'));
    byId('prepBack').onclick = backHome;
    byId('prebattleConfirmBtn').onclick = start;
    byId('prepInspect').querySelector('button').onclick = ()=>byId('prepInspect').close();
    byId('prepBrowser').onclick = event => {
      if (event.target === event.currentTarget) closeBrowser();
    };
    root().addEventListener('keydown',event=>{
      const browsing = !byId('prepBrowser').hidden;
      if (event.key==='Escape' && !event.isComposing) {
        event.preventDefault();
        if (browsing) byId('prepPrevious').click();
        else if (!isOnline()) backHome();
      }
      if (event.key!=='Tab') return;
      const items = Array.from(byId(browsing?'prepBrowser':'prepStage')
        .querySelectorAll('button:enabled,input:enabled')).filter(el=>el.getClientRects().length);
      if (event.shiftKey && document.activeElement===items[0]) {
        event.preventDefault(); items.at(-1).focus();
      } else if (!event.shiftKey && document.activeElement===items.at(-1)) {
        event.preventDefault(); items[0].focus();
      }
    });
    // A disconnect or return to the lobby can dismiss the roster externally.
    new MutationObserver(()=>{
      if (root().style.display!=='none') return;
      byId('prepInspect').close();
      if (!byId('prepBrowser').hidden) closeBrowser();
    }).observe(root(),{attributes:true,attributeFilter:['style']});
    root().dataset.ready='true';
  }
  function open() {
    if (!root().dataset.ready) setup();
    closeBrowser();
    byId('prebattleConfirmBtn').disabled = false;
    byId('prebattleEnemyGroup').hidden = isOnline();
    paint('Self');
    paint('Enemy');
    byId('prepSelfFaction').focus({preventScroll:true});
  }
  return {open,peerReady(){
    if (root()?.style.display!=='none' && isOnline()) paint('Enemy');
  }};
})();
