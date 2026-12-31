/* Presentation only. Play permissions and click dispatch stay with renderHand. */
window.XLWHandView = (() => {
  const icons = {
    inspect: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M10 6v8M6 10h8"/>',
    summon: '<path d="M12 2 2 19h20ZM5 13h14M12 8v13M8 17l4-4 4 4"/>',
    cast: '<path d="m12 1 3 8 7 3-7 3-3 8-3-8-7-3 7-3Z"/><circle cx="12" cy="12" r="2"/>',
    upgrade: '<path d="m3 13 9-9 9 9M5 20l7-7 7 7"/>',
    exchange: '<path d="M4 8h16l-5-5M20 16H4l5 5"/>'
  };
  const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">${icons[name]}</svg>`;
  function prepare(container,count) {
    container.style.setProperty('--count', Math.max(1,count));
    while (container.childElementCount > count) container.lastElementChild.remove();
  }
  function paint(el,card,stats,index,count) {
    const t = count < 2 ? 0 : 2*index/(count-1)-1;
    el.style.setProperty('--tilt', (t * Math.min(6,(count-1)*1.35))+'deg');
    el.style.setProperty('--drop', (t*t*Math.min(7,(count-1)*1.5))+'%');
    const key = JSON.stringify([card.image,card.name,stats]);
    if (el.dataset.face !== key) {
      el.dataset.face=key;
      el.replaceChildren();
      if (card.image) {
        const img = new Image();
        img.alt = card.name;
        img.onerror = () => { img.onerror = null; img.src = '/static/card_back.jpeg'; };
        img.src = card.image;
        el.append(img);
      }
      const caption = document.createElement('div');
      caption.className = 'hand-caption';
      const name = document.createElement('strong');
      name.textContent=card.name;
      name.style.setProperty('--letters',Math.max(1,Math.ceil([...card.name].length/2)));
      const detail = document.createElement('span');
      detail.textContent=stats.replaceAll(' | ',' ').replace(/([攻星祭]) /g,'$1');
      detail.style.setProperty('--length', [...detail.textContent].reduce((n,ch)=>n+(/[ -~]/.test(ch)?.58:1),0));
      caption.append(name,detail);
      el.append(caption);
      el.title=card.name+'　'+stats;
    }
    el.querySelectorAll('.mulligan-status-badge,.mulligan-card-inspect-btn').forEach(n=>n.remove());
  }
  function closeMenu() {
    document.getElementById('xlwHandCardQuickMenu')?.remove();
    document.querySelector('#hand .choosing')?.classList.remove('choosing');
  }
  function openMenu(menu,el,action,actionClass,upgrade) {
    const caption=document.createElement('div');
    caption.textContent=el.title;
    menu.append(caption);
    const add=(type,label,cls)=>{
      const button=document.createElement('button');
      button.className='xlw-quick-btn '+cls;
      button.innerHTML=icon(type);
      button.append(label);
      menu.append(button);
    };
    if (action) add(actionClass==='cast-btn'?'cast':'summon',action,actionClass);
    if (upgrade) add('upgrade','升級','upgrade-btn');
    add('inspect','檢視','inspect-btn');
    el.classList.add('choosing');
    document.body.append(menu);
  }
  document.addEventListener('pointerdown',e=>{
    if (!e.target.closest('#xlwHandCardQuickMenu,#hand .choosing')) closeMenu();
  },true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape') closeMenu();});
  return {icon,prepare,paint,closeMenu,openMenu};
})();
