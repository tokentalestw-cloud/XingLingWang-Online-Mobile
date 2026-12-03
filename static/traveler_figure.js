/* Illustrated Little Traveler. Presentation only: no rules, network writes or live mesh work. */
(function (global) {
  'use strict';
  const PI=Math.PI, standing=new WeakMap(), flights=new Map();
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  function available(s) {
    return !!s && s.started && !s.mulligan && !s.gameOver && !s.needsDraw && s.hasSpace &&
      ((s.phase==='召喚階段'&&!s.normalUsed)||(s.phase==='戰術佈陣'&&!s.tacticalUsed));
  }
  // Source alpha bounds align each pose at the feet without stretching its shape.
  const spriteFrames=/* PACKAGED_FRAMES_BEGIN */[[41,40,310,412],[425,41,310,410],[806,41,315,414],[1189,41,318,414],[39,552,317,407],[423,552,316,415],[807,553,316,410],[1192,553,315,411]]/* PACKAGED_FRAMES_END */;
  const atlas=global.Image ? new Image() : null;
  let atlasReady=false,latestStates=null;
  if(atlas){
    atlas.onload=()=>{atlasReady=true;document.querySelectorAll('.traveler-3d-standee canvas').forEach(c=>paint(c));};
    atlas.src='/static/traveler_illustrated.webp?v=20261201-traveler-illustrated-v2';
  }
  function frameFor(step,walking){
    if(!walking)return 0;
    const cycle=((step%(2*PI))+2*PI)%(2*PI);
    return Math.floor(cycle/(2*PI)*spriteFrames.length)%spriteFrames.length;
  }
  function paint(canvas,step=0,yaw=-.18,walking=false){
    const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');if(!ctx)return;
    ctx.clearRect(0,0,w,h);
    // Missing or still-loading artwork never blocks a summon or its peer response.
    if(!atlasReady)return;
    const [sx,sy,sw,sh]=spriteFrames[frameFor(step,walking)];
    const scale=Math.min(w*.98/sw,h*.88/sh),dw=sw*scale,dh=sh*scale;
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.save();
    // The illustrated atlas faces left; mirror only for rightward travel.
    if(walking&&yaw>0){ctx.translate(w,0);ctx.scale(-1,1);}
    const shadow=ctx.createRadialGradient(w/2,h*.94,0,w/2,h*.94,w*.31);
    shadow.addColorStop(0,'rgba(0,0,0,.4)');shadow.addColorStop(1,'rgba(0,0,0,0)');
    ctx.save();ctx.translate(w/2,h*.94);ctx.scale(1,.18);ctx.translate(-w/2,-h*.94);
    ctx.fillStyle=shadow;ctx.fillRect(w*.15,h*.94-w*.35,w*.7,w*.7);ctx.restore();
    ctx.drawImage(atlas,sx,sy,sw,sh,(w-dw)/2,h*.94-dh,dw,dh);
    ctx.restore();
  }
  // Backing pixels exceed the actual forest size even on high-density phones.
  // Standing canvases are drawn once; only an active walk runs a capped 30fps loop.
  function canvas(){const c=document.createElement('canvas');c.width=384;c.height=576;c.className='xlw-traveler-model';c.setAttribute('aria-hidden','true');paint(c);return c;}
  function update(states){
    latestStates=states;
    if(!['player','enemy'].some(side=>states[side]?.started&&!states[side].mulligan&&!states[side].gameOver))clear();
    for(const side of ['player','enemy']){
      const forest=document.getElementById(side+'Forest');if(!forest)continue;
      const host=forest.querySelector('.traveler-3d-standee');if(!host)continue;
      if(!standing.has(host)){host.replaceChildren(canvas());standing.set(host,true);}
      const show=available(states[side])&&!Array.from(flights.values()).some(f=>f.forest===forest);
      host.hidden=!show;host.dataset.available=String(show);
      forest.classList.toggle('xlw-traveler-ready',show);
    }
  }
  // Measure the board's affine coordinate system, including forced portrait rotation.
  function coordinates(root,rect){
    const probes=[[0,0],[100,0],[0,100]].map(([x,y])=>{const e=document.createElement('i');e.style.cssText=`position:absolute;left:${x}px;top:${y}px;width:0;height:0;pointer-events:none`;root.appendChild(e);const r=e.getBoundingClientRect();e.remove();return[r.left,r.top];});
    const [o,x,y]=probes,a=(x[0]-o[0])/100,b=(x[1]-o[1])/100,c=(y[0]-o[0])/100,d=(y[1]-o[1])/100,det=a*d-b*c;
    if(Math.abs(det)<.00001)return null;
    const px=rect.left+rect.width/2-o[0],py=rect.top+rect.height/2-o[1];
    return {x:(d*px-c*py)/det,y:(a*py-b*px)/det};
  }
  function walk(forest,target,key,onFinish){
    if(!forest||!target){onFinish();return;}
    flights.get(key)?.finish();
    const root=forest.parentElement,start=coordinates(root,forest.getBoundingClientRect()),end=coordinates(root,target.getBoundingClientRect());
    if(!start||!end||document.hidden||!atlasReady){onFinish();return;}
    const reduced=global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const figure=canvas();figure.classList.add('xlw-traveler-walking');
    const width=Math.max(55,forest.offsetWidth*1.12),height=width*1.5;
    start.y+=forest.offsetHeight*.41-height*.06;end.y+=target.offsetHeight*.22;
    figure.style.width=width+'px';figure.style.height=height+'px';
    figure.style.left='0px';figure.style.top='0px';
    figure.style.willChange='transform,opacity';
    root.appendChild(figure);
    const duration=reduced?180:clamp(Math.hypot(end.x-start.x,end.y-start.y)*1.7,850,1500),begin=performance.now();
    let raf,timer,finished=false,lastPaint=0;
    const finish=()=>{if(finished)return;finished=true;cancelAnimationFrame(raf);clearTimeout(timer);figure.remove();if(flights.get(key)?.figure===figure)flights.delete(key);onFinish();if(latestStates)update(latestStates);};
    flights.set(key,{forest,figure,finish});forest.querySelector('.traveler-3d-standee')?.setAttribute('hidden','');
    const tick=now=>{
      const t=clamp((now-begin)/duration,0,1),ease=t*t*(3-2*t);
      const x=start.x+(end.x-start.x)*ease-width/2,y=start.y+(end.y-start.y)*ease-height*.94;
      figure.style.transform=`translate3d(${x}px,${y}px,0)`;
      figure.style.opacity=t>.88?String((1-t)/.12):'1';
      if(now-lastPaint>32){paint(figure,reduced?0:t*PI*8,(end.x >= start.x ? 0.4 : -0.4),true);lastPaint=now;}
      if(t<1)raf=requestAnimationFrame(tick);else finish();
    };
    timer=setTimeout(finish,duration+300);raf=requestAnimationFrame(tick);
  }
  function clear(){for(const f of [...flights.values()])f.finish();}
  global.addEventListener?.('resize',clear);global.addEventListener?.('pagehide',clear);
  global.document?.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
  global.XLWTravelerFigure={available,update,walk,clear,paint,frameFor,get ready(){return atlasReady;}};
})(typeof window==='undefined'?globalThis:window);
