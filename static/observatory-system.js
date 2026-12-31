/* Local presentation preferences, loading, and modal focus. No decisions are
   serialized here; the duel engine owns all pending choices and deadlines. */
(() => {
  'use strict';
  const ui = window.Observatory ||= {};
  const root = document.documentElement;
  const storageKey = 'xlw.observatory.settings.v1';
  const defaultSettings = { intro:true, speed:1, particles:'normal', lowPower:false, reduced:false };
  const prefs = {...defaultSettings};
  const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const economicalDevice = navigator.hardwareConcurrency <= 2 || navigator.deviceMemory <= 2 || navigator.connection?.saveData === true;
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (data) {
      for (const k of ['intro','lowPower','reduced']) if (typeof data[k] === 'boolean') prefs[k] = data[k];
      if ([.75,1,1.5,2].includes(data.speed)) prefs.speed = data.speed;
      if (['normal','low','off'].includes(data.particles)) prefs.particles = data.particles;
    }
  } catch { /* Storage is optional in private windows. */ }

  function settings() {
    const reduced = prefs.reduced || systemMotion.matches;
    const lowPower = prefs.lowPower || economicalDevice;
    const particles = reduced ? 'off' : lowPower && prefs.particles === 'normal' ? 'low' : prefs.particles;
    return { ...prefs, reduced, lowPower, particles };
  }
  function updateMotion() {
    const current = settings();
    root.dataset.reduced = String(current.reduced);
    root.dataset.lowPower = String(current.lowPower);
    root.dataset.particles = current.particles;
    root.style.setProperty('--battle-speed', current.speed);
    window.dispatchEvent(new CustomEvent('observatory-settings',{detail:current}));
  }
  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({...prefs, audio:window.XLWAudio?.settings}));
    } catch {
      const note = document.querySelector('#xlwAudioSettings [data-save-note]');
      if (note) note.textContent = '目前只能在本頁保存設定';
    }
  }
  ui.saveSettings = persist;
  ui.settings = settings;
  systemMotion.addEventListener?.('change', updateMotion);
  updateMotion();

  // Only opted-in dialogs join this stack. Native <dialog> previews retain
  // their browser focus/escape behavior. A board target is never a modal.
  const stack = [];
  const focusable = 'button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])';
  const shown = el => el?.isConnected && !el.hidden && !el.inert && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  const targets = el => Array.from(el.querySelectorAll(focusable)).filter(node=>shown(node) && !node.closest('[inert]'));
  const focus = node => node?.focus({preventScroll:true});
  function open(el, options={}) {
    if (!el || !shown(el)) return;
    const existing = stack.find(item=>item.el===el);
    if (existing) { Object.assign(existing, options); return; }
    const item = {el, previous:document.activeElement, ...options};
    stack.push(item);
    if (!el.hasAttribute('role') && !el.querySelector('[role="dialog"]')) el.setAttribute('role','dialog');
    if (el.getAttribute('role') === 'dialog') el.setAttribute('aria-modal','true');
    if (!el.hasAttribute('tabindex')) el.tabIndex = -1;
    if (!el.contains(document.activeElement)) {
      focus(item.focus || el.querySelector('[autofocus]') || targets(el)[0] || el);
    }
  }
  function close(el) {
    const index = stack.findIndex(item=>item.el===el);
    if (index < 0) return;
    const [{previous}] = stack.splice(index,1);
    if (index===stack.length) {
      const active = stack.at(-1)?.el;
      if (shown(previous) && (!active || active.contains(previous))) focus(previous);
      else if (shown(active)) focus(targets(active)[0] || active);
    }
  }
  // Detach live prompts from engine selectors synchronously, even when a
  // cosmetic fade is playing. No cloned cards, callbacks, or duplicate IDs.
  function dismiss(el) {
    close(el);
    if (!shown(el) || settings().reduced || document.hidden || !el.animate) { el.remove(); return; }
    el.inert = true;
    el.removeAttribute('data-sky-dialog');
    el.setAttribute('aria-hidden','true');
    el.classList.remove('xlw-premium-choice-overlay','xlw-premium-confirm-overlay');
    el.classList.add('sky-retiring');
    el.removeAttribute('id');
    for (const node of el.querySelectorAll('[id]')) node.removeAttribute('id');
    const fade = el.animate([{opacity:1},{opacity:0}],{duration:140,easing:'ease-out',fill:'forwards'});
    const remove = () => el.remove();
    fade.finished.then(remove, remove);
  }
  document.addEventListener('keydown', event=>{
    if (!stack.length || !['Tab','Escape'].includes(event.key) || document.querySelector('dialog[open]')) return;
    const item = stack.at(-1);
    if (!shown(item.el)) { close(item.el); return; }
    if (item.el.classList.contains('inspecting') && shown(document.getElementById('xlwLeftCardPanel'))) {
      if (event.key==='Escape') { event.preventDefault(); event.stopPropagation(); window.xlwCloseLeftPanel?.(); }
      return;
    }
    if (event.key==='Escape') {
      if (item.el.dataset.nativeEscape) return;
      event.preventDefault();
      event.stopPropagation();
      if (item.close) item.close();
      else {
        const dismiss = item.el.querySelector('[data-sky-close]:not(:disabled)');
        if (shown(dismiss)) dismiss.click();
      }
      return;
    }
    const list = targets(item.el);
    const index = list.indexOf(document.activeElement);
    if (index===-1 || (event.shiftKey ? index===0 : index===list.length-1)) {
      event.preventDefault();
      event.stopPropagation();
      focus((event.shiftKey ? list.at(-1) : list[0]) || item.el);
    }
  }, true);

  const watched = new Map();
  function watch(element) {
    if (!element.matches?.('[data-sky-dialog]') || watched.has(element)) return;
    const update = () => {
      if (element.hasAttribute('data-sky-dialog') && shown(element)) open(element);
      else close(element);
    };
    const observer = new MutationObserver(update);
    observer.observe(element,{attributes:true,attributeFilter:['hidden','style','class','data-sky-dialog']});
    watched.set(element, observer);
    update();
  }
  // All game overlays are mounted at body level. Observe only their roots
  // rather than every card repaint, timer label, or frame of the battlefield.
  new MutationObserver(records=>{
    for (const [element,observer] of watched) {
      if (!element.isConnected) {
        observer.disconnect(); watched.delete(element); close(element);
      }
    }
    for (const record of records) for (const el of record.addedNodes) watch(el);
  }).observe(document.body,{childList:true});
  document.querySelectorAll('[data-sky-dialog]').forEach(watch);
  ui.dialog = {open,close,dismiss};

  const icon = name => ui.icon?.(name) || '';
  const check = (name, label) => '<label class="obs-toggle"><span>'+label+'</span><input type="checkbox" '+name+'></label>';
  const slider = (name,label) => '<label>'+label+' <output data-output="'+name+'"></output><input type="range" min="0" max="100" data-volume="'+name+'" aria-label="'+label+'"></label>';

  // Leave sound generation, unlocking, previews and mixing to XLWAudio.
  ui.buildSettings = (panel, closePanel) => {
    panel.className='sky-screen sky-pop obs-settings';
    panel.dataset.skyDialog='';
    panel.innerHTML = `
      <section class="sky-panel sky-window">
        <header class="sky-window-head">
          <h2 id="xlwAudioTitle">${icon('settings')}遊戲設定</h2>
          <button type="button" class="sky-button" data-close data-sky-close aria-label="關閉設定">${icon('close')}</button>
        </header>
        <div class="obs-settings-tabs" role="group" aria-label="設定分類">
          <button type="button" data-page="sound" aria-pressed="true">${icon('sound')}聲音</button>
          <button type="button" data-page="motion" aria-pressed="false">${icon('star')}畫面與動態</button>
        </div>
        <div class="sky-window-body">
          <div data-tab="sound" class="obs-settings-grid">
            ${check('data-enabled','啟用聲音')}
            ${slider('volume','總音量')}
            ${check('data-music-enabled','對戰背景樂')}
            ${slider('music','背景樂音量')}
            ${slider('battle','戰鬥與卡牌')}
            ${slider('ui','操作提示音量')}
            <label class="obs-dropdown">聽感模式<select data-mode>
              <option value="standard">標準</option><option value="soft">柔和</option>
            </select></label>
            <div class="obs-preview">
              <select aria-label="試聽音效" data-sound>
                <option value="summon">召喚</option><option value="attack">戰鬥</option><option value="spell">魔法</option>
                <option value="counter">反制</option><option value="shield">防禦</option><option value="yuki">雪女</option>
                <option value="emperor">始皇帝</option><option value="candy">糖果女孩</option>
                <option value="annie">小哀妮</option><option value="victory">勝利</option>
              </select>
              <button type="button" class="sky-button" data-preview>試聽</button>
            </div>
            <button type="button" class="sky-button obs-enable" data-enable-all>啟用聲音與背景樂</button>
          </div>
          <div data-tab="motion" class="obs-settings-grid" hidden>
            ${check('data-pref="intro"','開場對決演出')}
            ${check('data-pref="reduced"','減少動態效果')}
            <label class="obs-dropdown">戰鬥動畫速度<select data-pref="speed">
              <option value="0.75">0.75 倍</option><option value="1">1 倍</option><option value="1.5">1.5 倍</option><option value="2">2 倍</option>
            </select></label>
            <label class="obs-dropdown">粒子特效<select data-pref="particles">
              <option value="normal">標準</option><option value="low">精簡</option><option value="off">關閉</option>
            </select></label>
            ${check('data-pref="lowPower"','低耗能模式')}
            <small>動畫速度只影響畫面，對戰計時維持不變。</small>
            <small class="obs-mode-note" data-motion-note></small>
          </div>
        </div>
        <footer class="sky-window-foot">
          <small data-save-note>設定自動儲存於此裝置</small>
          <button type="button" class="sky-button" data-reset>恢復預設</button>
          <button type="button" class="sky-button primary" data-done>完成</button>
        </footer>
      </section>`;
    panel.querySelector('[data-close]').onclick=closePanel;
    panel.querySelector('[data-done]').onclick=closePanel;
    panel.onclick = event=>{ if (event.target===panel) closePanel(); };
    const fields = panel.querySelectorAll('[data-pref]');
    const render = ()=>{
      for (const el of fields) {
        if (el.type==='checkbox') el.checked=prefs[el.dataset.pref];
        else el.value=prefs[el.dataset.pref];
      }
      panel.querySelector('[data-motion-note]').textContent = systemMotion.matches
        ? '目前依裝置設定減少動態效果。'
        : settings().reduced ? '已停用開場與裝飾動態。'
          : settings().lowPower ? '低耗能模式已精簡粒子與裝飾動態。' : '';
    };
    for (const el of fields) el.onchange=()=>{
      prefs[el.dataset.pref] = el.type==='checkbox' ? el.checked : el.dataset.pref==='speed' ? Number(el.value) : el.value;
      persist(); updateMotion(); render();
    };
    for (const tab of panel.querySelectorAll('[data-page]')) tab.onclick=()=>{
      for (const el of panel.querySelectorAll('[data-page]')) el.setAttribute('aria-pressed',String(el===tab));
      for (const el of panel.querySelectorAll('[data-tab]')) el.hidden=el.dataset.tab!==tab.dataset.page;
      panel.querySelector('.sky-window-body').scrollTop=0;
      render();
    };
    panel.querySelector('[data-reset]').addEventListener('click',()=>{
      Object.assign(prefs,defaultSettings); updateMotion(); render();
    });
    render();
  };
  ui.openSettings = () => window.xlwOpenAudioSettings();

  // A token ensures that completion of an older request cannot clear a newer one.
  function loading(label, cancellable = false) {
    const veil = document.createElement('div');
    veil.className='sky-screen obs-loading';
    veil.setAttribute('role','status');
    veil.innerHTML = `<div class="obs-loading-emblem"><strong>星靈王</strong></div><p></p>
      <small>點起手牌下方的卡名，就能查看完整效果。</small>`;
    veil.querySelector('p').textContent=label;
    if (cancellable) {
      veil.dataset.skyDialog = '';
      veil.setAttribute('role','dialog');
      veil.setAttribute('aria-label',label);
      const leave = document.createElement('button');
      leave.className = 'sky-button';
      leave.textContent = '離開房間';
      leave.onclick = () => window.xlwLeaveOnlineRoom(true);
      veil.append(leave);
    }
    document.body.appendChild(veil);
    return () => veil.remove();
  }
  ui.loading = loading;
  let waiting;
  ui.waitingForDeck = active => {
    if (active) waiting ||= loading('正在等待對手確認牌組', true);
    else { waiting?.(); waiting = null; }
  };
  if (typeof xlwGameReady !== 'undefined' && !allCards.length && location.protocol!=='file:') {
    const finish=loading('正在準備星靈卡牌與種族資料');
    xlwGameReady.then(finish,finish);
  }
  let resetting = false;
  ui.restart = async ()=>{
    if (resetting || isMultiplayer || !mulliganActive) return;
    resetting=true;
    try {
      const previousHand=hand;
      const approved=await showXLWConfirm('重新開始','本局將結束，並以目前的牌組設定重新開局。','重新開局','繼續本局');
      if (approved && previousHand===hand && !isMultiplayer && mulliganActive) newGame();
    } finally { resetting=false; }
  };
})();
