/* Bounded CSS-only presentation: no render loop, no extra network assets. */
(function(g){
 g.XLWResultPresentation={decorate(panel,result){
  const box=panel.querySelector('.xlw-result-box');if(!box)return;
  box.querySelector('.xlw-result-hero')?.remove();panel.dataset.result=result.toLowerCase();
  const win=result==='VICTORY',draw=result==='DRAW';
  const hero=document.createElement('div');hero.className='xlw-result-hero';hero.setAttribute('aria-hidden','true');
  hero.innerHTML=`<div class="result-orbit"></div><div class="result-orbit second"></div><svg class="result-emblem" viewBox="0 0 240 240"><defs><linearGradient id="resultMetal" x2=".8" y2="1"><stop stop-color="${win?'#fff7cc':'#e0d4dc'}"/><stop offset=".38" stop-color="${win?'#e6b95d':'#9e8197'}"/><stop offset=".55" stop-color="${win?'#fff1aa':'#4d3f59'}"/><stop offset="1" stop-color="${win?'#785022':'#252a43'}"/></linearGradient></defs><path fill="url(#resultMetal)" stroke="${win?'#ffe9a4':'#af849e'}" stroke-width="2" d="M120 25 146 87 214 94 163 140 177 207 120 172 63 207 77 140 26 94 94 87Z"/><path fill="#fff" opacity=".2" d="M120 25 120 123 26 94 94 87Z"/><path fill="#080e21" opacity=".35" d="M120 123 177 207 163 140 214 94Z"/>${win?'':draw?'':'<path d="m134 33-24 62 28 30-43 41 9 21" fill="none" stroke="#111a2b" stroke-width="8"/>'}</svg><div class="result-hero-caption">${win?'星辰為你加冕':draw?'群星交會':'星光尚未熄滅'}</div>${Array.from({length:24},(_,i)=>`<i class="result-spark" style="--angle:${i*15}deg;--delay:${i%4*.07}s;--reach:${80+i%5*15}px"></i>`).join('')}`;
  box.prepend(hero);
  const title=box.querySelector('.xlw-result-title');title.dataset.english=result;title.textContent=win?'決戰勝利':draw?'勢均力敵':'決戰敗北';
  box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',title.textContent);box.tabIndex=-1;box.focus({preventScroll:true});
 }};
})(window);
