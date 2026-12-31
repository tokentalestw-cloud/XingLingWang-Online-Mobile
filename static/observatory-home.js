(() => {
  'use strict';
  const home = document.getElementById('xlwWelcomeOverlay');
  const status = document.getElementById('xlwWelcomeLoadingStatus');
  const settings = home.querySelector('#homeSettings');
  const logo = home.querySelector('.home-title');
  for (const target of home.querySelectorAll('[data-emblem]')) {
    target.insertAdjacentHTML('afterbegin', Observatory.icon(target.dataset.emblem));
  }
  const editor = document.getElementById('xlwLocalCardEditor');
  if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    fetch('/api/deck-account', {cache:'no-store'}).then(r => r.ok ? r.json() : null).then(account => {
      if (account?.local) editor.hidden = false;
    }).catch(() => {});
  } else editor.remove();

  settings.onclick = () => Observatory.openSettings?.();
  let pending = false;
  window.xlwRequestWelcomeAction = async action => {
    if (pending) return;
    if (!window.xlwRunWelcomeAction) {
      window.xlwQueuedWelcomeAction = action;
      status.textContent = '正在準備遊戲資料…';
      return;
    }
    pending = true;
    const button = home.querySelector('[data-mode="'+action+'"]');
    button?.setAttribute('aria-busy','true');
    try {
      await window.xlwRunWelcomeAction(action);
    } finally {
      button?.removeAttribute('aria-busy');
      pending = false;
    }
  };
  home.addEventListener('click', event => {
    const control = event.target.closest('.home-key');
    if (!control) return;
    if (control.dataset.mode) window.xlwRequestWelcomeAction(control.dataset.mode);
    else if (!event.metaKey && !event.ctrlKey && !event.shiftKey) control.setAttribute('aria-busy','true');
  });
  window.addEventListener('pageshow', () => {
    for (const link of home.querySelectorAll('a[aria-busy]')) link.removeAttribute('aria-busy');
  });
  function fallback(img) {
    if (img.closest('.home-title')) logo.textContent = '星靈王';
    else if (img.closest('.home-key')) img.replaceWith(document.createRange().createContextualFragment(
      Observatory.icon(img.closest('.solo') ? 'crystal' : 'swords')));
    else if (img.closest('.home-cards') && !img.src.endsWith('assets/ui/frames/contract.svg')) img.src='/static/assets/ui/frames/contract.svg';
    else img.hidden=true;
  }
  home.addEventListener('error', e => { if (e.target instanceof HTMLImageElement) fallback(e.target); }, true);
  for (const img of home.querySelectorAll('img')) if (img.complete && !img.naturalWidth) fallback(img);
  // Only the first arrival gets a title reflection, including when the screen is revisited.
  logo.addEventListener('animationend', () => logo.classList.add('settled'), {once:true});
  home.addEventListener('click', () => logo.classList.add('settled'), {once:true});
})();
