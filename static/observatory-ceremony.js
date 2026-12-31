/* UI-only projections of the selected decks, turn-order and local opening hand.
 * No draws, shuffles, choices or multiplayer messages originate in animation callbacks.
 */
window.XLWCeremony = (() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const icon = name => window.Observatory?.icon(name) || '';
  const settings = () => window.Observatory?.settings() || {};
  const reduced = () => settings().reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const back = '/static/assets/ui/frames/contract.svg';
  function art(img, src, label) {
    img.alt = label;
    img.draggable = false;
    img.onerror = () => {img.onerror = null; img.src = back;};
    img.src = src || back;
  }
  function screen(id, cls, name, markup) {
    const overlay = document.createElement('div');
    overlay.id = id;
    overlay.className = 'sky-screen ' + cls;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', name);
    overlay.setAttribute('data-sky-dialog', '');
    overlay.innerHTML = markup;
    return overlay;
  }
  const ornaments = '<div class="ritual-dial" aria-hidden="true"></div><div class="ritual-dust" aria-hidden="true"></div>';

  // The server doesn't publish the remote deck until both players have drawn.
  // Never consult a peer's private hand or the previous match's deck for a portrait.
  function side(multi, opponent) {
    if (multi && opponent) return {name:'線上對手', title:'牌組已確認', badge:'對手', src:back};
    const deck = opponent ? window.XLW_ENEMY.deckName : byId('deckSelect').value;
    const expert = opponent && window.XLW_ENEMY.expert;
    const name = expert?.race || window.XLWPrep?.faction(deck) || normDeckName(deck);
    const title = expert?.title || window.XLWPrep?.label(deck) || deck;
    const badge = opponent ? (expert ? '高強度 AI' : '一般 AI') : '我方';
    const src = window.XLWPrep?.portrait(name) ||
      '/static/race_cards/' + encodeURIComponent(name.replace('蒸汽','蒸氣')) + '.png';
    return {name, title, badge, src};
  }
  const vsPortrait = `<div class="vs-portrait">
      <div class="vs-frame"><img alt=""></div>
      <div class="vs-details"><span></span><h2></h2><p></p></div>
    </div>`;
  let introSession;
  function cancelIntro() {
    if (!introSession) return;
    clearTimeout(introSession.timeout);
    introSession.overlay.remove();
    introSession = null;
  }
  function skipIntro() {
    const play = introSession?.play;
    cancelIntro();
    play?.();
  }
  function intro(multi, play) {
    if (settings().intro === false || reduced() || document.hidden) return false;
    const overlay = screen('xlwBattleIntro', 'battle-intro', '雙方出戰陣容', `
      ${ornaments}
      <div class="vs-stage">${vsPortrait}
        <div class="versus-core" aria-hidden="true">
          <span class="versus-wave"></span><strong>VS</strong>
        </div>
        ${vsPortrait}
      </div>
      <button type="button" class="sky-button" id="xlwSkipIntro" data-sky-close>跳過 ${icon('chevron')}</button>`);
    overlay.querySelectorAll('.vs-portrait').forEach((node,i) => {
      const {name,title,badge,src} = side(multi, i === 1);
      art(node.querySelector('img'),src,name);
      node.querySelector('span').textContent = badge;
      node.querySelector('h2').textContent = name;
      node.querySelector('p').textContent = title;
    });
    overlay.onclick = skipIntro;
    introSession = {overlay, play, timeout:setTimeout(skipIntro, 1850)};
    document.body.append(overlay);
    return true;
  }

  // Inspection is separate from the select target. It reads the card by index
  // and calls the same game action as the public selection UI only on request.
  let opening, inspector;
  function closeInspector() {
    if (!inspector) return;
    inspector.remove();
    inspector = null;
    window.xlwCurrentMulliganInspectIndex = null;
  }
  function inspect(index) {
    if (!opening || !opening.cards[index]) return;
    if (!inspector) {
      inspector = screen('xlwOpeningInspector', 'opening-details', '檢視起手牌', `
        <section class="sky-panel">
          <div class="opening-enlargement"><img alt=""></div>
          <div class="opening-reading">
            <header><strong></strong><button type="button" class="sky-button inspect-close" aria-label="關閉檢視" data-sky-close>${icon('close')}</button></header>
            <article tabindex="0"><h2></h2><p class="opening-stats"></p><p class="opening-text"></p></article>
            <div class="opening-pages">
              <button type="button" class="sky-button" aria-label="上一張">${icon('back')}</button>
              <button type="button" class="sky-button primary" id="xlwMulliganToggleBtn"></button>
              <button type="button" class="sky-button" aria-label="下一張">${icon('chevron')}</button>
            </div>
          </div>
        </section>`);
      inspector.querySelector('.inspect-close').onclick = closeInspector;
      inspector.onclick = e => { if (e.target === inspector) closeInspector(); };
      inspector.onkeydown = e => {
        const current = window.xlwCurrentMulliganInspectIndex;
        if (e.key === 'ArrowLeft') inspect(current-1);
        if (e.key === 'ArrowRight') inspect(current+1);
      };
      document.body.append(inspector);
    }
    window.xlwCurrentMulliganInspectIndex = index;
    const card = opening.cards[index];
    const unit = card.type === 'unit';
    art(inspector.querySelector('img'), card.image, card.name);
    const stats = unit ? `攻 ${card.attack}　星 ${card.score}　祭 ${getCardTributeCost(card)}` : xlwMagicPointLabel(card);
    inspector.querySelector('header strong').textContent = `起手牌　${index+1} / ${opening.cards.length}`;
    inspector.querySelector('h2').textContent = card.name;
    inspector.querySelector('.opening-stats').textContent = [card.faction || card.deck, unit?'單位':'魔法', stats].filter(Boolean).join(' · ');
    inspector.querySelector('.opening-text').textContent = card.effect_text?.trim() || card.effect || card.rule || '無額外效果文字。';
    inspector.querySelector('article').scrollTop = 0;
    const [prev,toggle,next] = inspector.querySelectorAll('.opening-pages button');
    prev.disabled = index === 0;
    prev.onclick = () => inspect(index-1);
    next.disabled = index === opening.cards.length-1;
    next.onclick = () => inspect(index+1);
    toggle.textContent = opening.selected.has(index) ? '取消替換' : '標記替換';
    toggle.onclick = () => toggleMulliganCard(index);
  }
  function clearOpening() {
    closeInspector();
    opening?.overlay.remove();
    opening = null;
  }
  function createTile(card,index) {
    const tile = document.createElement('div');
    tile.className = 'opening-tile';
    tile.innerHTML = `<button class="opening-card" type="button">
      <span class="opening-flip">
        <span class="opening-side opening-face"><img alt=""></span>
        <span class="opening-side opening-back">
          <img alt="" src="${back}" draggable="false">
          <span>${icon('shuffle')}預定替換</span>
        </span>
      </span>
    </button>
    <button class="opening-inspect" type="button"><span></span>${icon('eye')}</button>`;
    const choice = tile.querySelector('.opening-card');
    const examine = tile.querySelector('.opening-inspect');
    art(choice.querySelector('img'),card.image,card.name);
    choice.setAttribute('aria-label', '替換'+card.name);
    choice.dataset.index = index;
    choice.onclick = () => toggleMulliganCard(index);
    examine.setAttribute('aria-label', '檢視'+card.name);
    examine.querySelector('span').textContent = card.name;
    examine.onclick = () => inspect(index);
    return tile;
  }
  function mount(cards,multi,first) {
    clearOpening();
    const overlay = screen('xlwOpeningHand','opening-stage','起手換牌',`
      ${ornaments}
      <div class="opening-layout">
        <header>
          <div class="ritual-kicker">${first?'我方先攻':'我方後攻　＋0.5 星'}</div>
          <h2 class="ritual-title">起手換牌</h2>
          <p>點擊卡牌切換替換狀態，點卡名檢視效果</p>
        </header>
        <div class="opening-spread"></div>
        <footer>
          <div class="opening-count" role="status" aria-live="polite"></div>
          <button type="button" class="sky-button primary" id="stableActionMulliganConfirm">${icon('card')}<span></span></button>
        </footer>
      </div>
      <button type="button" class="sky-button opening-home">${icon('back')}返回</button>
      ${multi?'':'<button type="button" class="sky-button opening-reset">'+icon('shuffle')+'重開</button>'}`);
    const spread = overlay.querySelector('.opening-spread');
    cards.forEach((card,i) => spread.append(createTile(card,i)));
    overlay.querySelector('.opening-home').onclick = () => window.xlwReturnToTitle();
    const reset = overlay.querySelector('.opening-reset');
    if (reset) reset.onclick = () => window.Observatory?.restart ? window.Observatory.restart() : newGame();
    overlay.querySelector('#stableActionMulliganConfirm').onclick = e => {
      e.stopPropagation();
      if (opening?.overlay === overlay) void confirmMulligan();
    };
    window.XLWTouchActions?.bind(overlay);
    opening = {overlay, cards:cards.slice(), spread};
    document.body.append(overlay);
  }
  function sync(cards, selected, multi, first) {
    if (!cards) { clearOpening(); return; }
    if (!opening || cards.length !== opening.cards.length || cards.some((card,i) => opening.cards[i] !== card)) {
      mount(cards,multi,first);
    }
    opening.selected = selected;
    const {overlay,spread} = opening;
    [...spread.children].forEach((tile,i) => {
      tile.querySelector('.opening-card').setAttribute('aria-pressed',String(selected.has(i)));
    });
    overlay.querySelector('.opening-count').textContent = `已選 ${selected.size} / ${cards.length} 張`;
    overlay.querySelector('#stableActionMulliganConfirm span').textContent =
      selected.size ? `確認替換 ${selected.size} 張` : '保留全部手牌';
    if (inspector) {
      byId('xlwMulliganToggleBtn').textContent = selected.has(window.xlwCurrentMulliganInspectIndex) ? '取消替換' : '標記替換';
    }
  }

  // The existing rules append replacements after kept cards. Map them back to
  // the chosen visual slots for the reveal, then gather in actual hand order.
  // These temporary cards are inert and never delay turns, input or the clock.
  let flight;
  function clearFlight() {
    if (!flight) return;
    cancelAnimationFrame(flight.frame);
    clearTimeout(flight.timeout);
    flight.overlay.remove();
    flight = null;
  }
  function exchange(cards, indexes) {
    if (!opening) return;
    clearFlight();
    closeInspector();
    if (reduced() || document.hidden) {clearOpening();return;}
    const {overlay,spread} = opening;
    opening = null;
    overlay.inert = true;
    overlay.removeAttribute('data-sky-dialog');
    overlay.removeAttribute('role');
    overlay.removeAttribute('id');
    overlay.querySelector('#stableActionMulliganConfirm').removeAttribute('id');
    overlay.classList.add('dealing');
    const chosen = new Set(indexes);
    const next = cards.slice();
    const spin = Math.max(.5,Math.min(2, Number(settings().speed) || 1));
    const length = (chosen.size ? 1020 : 410) / spin;
    flight = {overlay,timeout:setTimeout(clearFlight,length+160)};
    flight.frame = requestAnimationFrame(()=>{
      const deck = byId('playerDeck')?.getBoundingClientRect();
      const hand = document.querySelectorAll('#hand > .card');
      if (!deck || hand.length !== next.length) {clearFlight();return;}
      let kept=0, replaced=next.length-chosen.size;
      for(const [index,tile] of [...spread.children].entries()){
        const swap=chosen.has(index);
        const target=swap ? replaced++ : kept++;
        const node=tile.querySelector('.opening-card');
        const rect=node.getBoundingClientRect();
        const moveTo=r=>`translate(${r.x-rect.x+(r.width-rect.width)/2}px,${r.y-rect.y+(r.height-rect.height)/2}px) scale(${r.width/rect.width})`;
        const frames=[{offset:0,transform:'none'}];
        if(swap){
          const atDeck=moveTo(deck);
          art(node.querySelector('img'),next[target].image,next[target].name);
          frames.push({offset:.22,transform:atDeck,opacity:0},{offset:.31,transform:atDeck,opacity:.65},{offset:.55,transform:'none'});
          node.querySelector('.opening-flip').animate(
            [{transform:'rotateY(180deg)'},{transform:'rotateY(0deg)'}],
            {duration:260/spin,delay:355/spin,fill:'both',easing:'ease-in-out'});
        }
        frames.push({offset:chosen.size?.69:.07,transform:'none',opacity:1},
          {offset:1,transform:moveTo(hand[target].getBoundingClientRect()),opacity:0});
        node.animate(frames,{duration:length,easing:'ease-in-out',fill:'forwards'});
      }
    });
  }
  function dismiss() {
    cancelIntro();
    clearOpening();
    clearFlight();
  }
  addEventListener('resize',clearFlight,{passive:true});
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) {skipIntro();clearFlight();}
  });
  addEventListener('observatory-settings',()=>{
    if (settings().intro === false || reduced()) skipIntro();
    if (reduced()) clearFlight();
  });
  return {intro,cancelIntro,reduced,sync,inspect,closeInspector,exchange,dismiss};
})();
