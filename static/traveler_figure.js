/* Presentation-only, dependency-free 3D mesh renderer. No game state or network writes. */
(function (global) {
  'use strict';
  const PI=Math.PI, standing=new WeakMap(), flights=new Map();
  const palette={red:[164,39,32],trim:[220,116,65],skin:[255,213,169],hair:[80,43,27],boot:[88,49,27],pack:[98,62,34],gold:[209,158,76],white:[247,239,215],black:[29,29,31],leaf:[72,126,61]};
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  function available(s) {
    return !!s && s.started && !s.mulligan && !s.gameOver && !s.needsDraw && s.hasSpace &&
      ((s.phase==='召喚階段'&&!s.normalUsed)||(s.phase==='戰術佈陣'&&!s.tacticalUsed));
  }
  // Ellipsoid rings are actual closed surfaces; painter sorting and face normals
  // provide volume without a continuously running GPU context on either phone.
  function model(step=0,yaw=-.18,detail=1) {
    const faces=[];
    const rotate=(p,origin,angle)=>{const [x,y,z]=p,[ox,oy,oz]=origin,c=Math.cos(angle),s=Math.sin(angle);return[x,oy+(y-oy)*c-(z-oz)*s,oz+(y-oy)*s+(z-oz)*c];};
    function ball(x,y,z,rx,ry,rz,color,limb) {
      const rings=Math.round(10*detail),slices=Math.round(18*detail),vertices=[];
      for(let j=0;j<=rings;j++)for(let i=0;i<slices;i++){
        const a=PI*j/rings,b=2*PI*i/slices;
        let p=[x+rx*Math.sin(a)*Math.cos(b),y+ry*Math.cos(a),z+rz*Math.sin(a)*Math.sin(b)];
        if(limb)p=rotate(p,limb.origin,limb.angle);vertices.push(p);
      }
      for(let j=0;j<rings;j++)for(let i=0;i<slices;i++){
        const k=j*slices+i,n=j*slices+(i+1)%slices;
        faces.push({p:[vertices[k],vertices[n],vertices[n+slices],vertices[k+slices]],color:palette[color]||color});
      }
    }
    const swing=Math.sin(step)*.46;
    for(const sign of [-1,1]){
      const limb={origin:[sign*.19,.8,0],angle:sign*swing};
      ball(sign*.19,.52,0,.145,.4,.15,'boot',limb);
      ball(sign*.19,.16,.09,.19,.15,.29,'boot',limb);
      ball(sign*.19,.1,.1,.195,.055,.285,[51,35,26],limb);
    }
    ball(0,1.07,0,.48,.59,.32,'red'); // cloth, shoulders and hem
    ball(0,.65,.025,.52,.13,.35,'red');
    ball(.27,1.28,-.3,.34,.51,.25,'pack');
    ball(.27,1.6,-.25,.36,.14,.27,'boot');
    ball(.53,1.34,-.12,.065,.09,.025,'gold');
    for(const x of [-.31,.31])ball(x,1.29,.27,.045,.22,.035,'pack');
    ball(.35,1.7,-.39,.09,.47,.1,[191,137,76]); // baguette
    for(let j=0;j<3;j++)ball(.355,1.52+j*.17,-.3,.07,.015,.02,'trim');
    ball(-.3,1.8,-.35,.035,.4,.035,'boot');
    ball(-.3,2.12,-.36,.14,.17,.055,[133,146,139]); // shovel
    ball(-.43,1.2,.02,.17,.3,.2,'red',{origin:[-.4,1.4,0],angle:-swing*.5});
    ball(.43,1.2,.02,.17,.3,.2,'red',{origin:[.4,1.4,0],angle:swing*.5});
    ball(-.47,1.04,.19,.12,.13,.12,'skin');ball(.45,1.02,.17,.12,.13,.12,'skin');
    ball(0,1.91,0,.61,.62,.48,'red'); // hood shell behind the face
    ball(.08,2.39,-.08,.28,.25,.27,'red');
    ball(0,1.89,.365,.47,.48,.19,'trim');
    ball(0,1.88,.405,.435,.445,.2,'skin');
    // Brown fringe follows the curve of the face opening.
    for(let i=0;i<7;i++){const x=(i-3)*.11;ball(x,2.17+Math.sqrt(Math.max(0,.13-x*x))*.2,.52,.095,.14,.055,'hair');}
    for(const sign of [-1,1]){
      ball(sign*.21,1.96,.567,.205,.23,.06,'hair');
      ball(sign*.21,1.96,.612,.175,.2,.038,'white');
      ball(sign*.21,1.965,.646,.123,.153,.026,'black');
      ball(sign*.21-.035,2.026,.671,.042,.052,.012,'white');
      ball(sign*.32,1.76,.59,.08,.035,.014,[230,143,116]);
    }
    ball(0,1.96,.644,.07,.026,.024,'gold');
    ball(0,1.8,.62,.055,.06,.045,'skin');
    ball(0,1.7,.593,.07,.018,.018,'hair');
    ball(0,1.38,.35,.075,.075,.04,'gold');
    // Crooked staff with leafy crown, in front of the left hand.
    ball(-.62,.97,.21,.045,.94,.045,'boot');
    ball(-.66,1.91,.21,.12,.075,.055,'boot');
    ball(-.73,2.02,.21,.075,.13,.055,'boot');
    ball(-.67,2.18,.21,.14,.065,.045,'leaf');
    ball(-.48,2.08,.21,.13,.06,.04,'leaf');
    const c=Math.cos(yaw),s=Math.sin(yaw);
    for(const f of faces) f.p=f.p.map(([x,y,z])=>[x*c+z*s,y+.025*Math.abs(Math.sin(step)),z*c-x*s]);
    return faces;
  }
  const idle=model();
  // Baked from these same articulated meshes, like the Trophy artwork. Each
  // phone only blits a small frame while walking, rather than sorting 7k faces.
  const atlas=global.Image ? new Image() : null;
  let atlasReady=false;
  if(atlas){
    atlas.onload=()=>{atlasReady=true;document.querySelectorAll('.traveler-3d-standee canvas').forEach(c=>paint(c));};
    atlas.src='/static/traveler_figure.webp?v=20261130-traveler-figure-v4';
  }
  function paint(canvas,step=0,yaw=-.18,walking=false,forceMesh=false){
    const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');if(!ctx)return;
    ctx.clearRect(0,0,w,h);
    if(atlasReady&&!forceMesh){
      const frame=walking ? (yaw<0?1:13)+Math.round(((step%(2*PI)+2*PI)%(2*PI))/(2*PI)*12)%12 : 0;
      ctx.drawImage(atlas,(frame%4)*240,Math.floor(frame/4)*360,240,360,0,0,w,h);return;
    }
    const scale=Math.min(w/1.9,h/2.95),baseline=h*.94;
    const project=([x,y,z])=>[w*.52+x*scale,baseline-(y*.96-z*.25)*scale];
    const shadow=ctx.createRadialGradient(w*.52,baseline,0,w*.52,baseline,w*.32);
    shadow.addColorStop(0,'rgba(0,0,0,.65)');shadow.addColorStop(1,'rgba(0,0,0,0)');
    ctx.save();ctx.translate(w*.52,baseline);ctx.scale(1,.25);ctx.translate(-w*.52,-baseline);ctx.fillStyle=shadow;ctx.fillRect(0,baseline-w*.4,w,w*.8);ctx.restore();
    const shapes=(forceMesh?model(step,walking?yaw:-.18,2):walking?model(step,yaw):idle).map(f=>{
      const [a,b,c]=f.p,u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...n)||1;
      const light=clamp(.66+(-n[0]*.45+n[1]*.7+n[2]*.55)/len*.38,.32,1.05);
      return {p:f.p.map(project),depth:f.p.reduce((sum,p)=>sum+p[2]+p[1]*.26,0)/4,color:`rgb(${f.color.map(c=>Math.round(clamp(c*light,0,255))).join(',')})`};
    }).sort((a,b)=>a.depth-b.depth);
    for(const f of shapes){ctx.beginPath();f.p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=f.color;ctx.fill();ctx.strokeStyle=f.color;ctx.lineWidth=.55;ctx.stroke();}
  }
  function canvas(){const c=document.createElement('canvas');c.width=240;c.height=360;c.className='xlw-traveler-model';c.setAttribute('aria-hidden','true');paint(c);return c;}
  function update(states){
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
    if(!start||!end||document.hidden){onFinish();return;}
    const reduced=global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const figure=canvas();figure.classList.add('xlw-traveler-walking');
    const width=Math.max(55,forest.offsetWidth*1.12),height=width*1.5;
    start.y+=forest.offsetHeight*.41-height*.06;end.y+=target.offsetHeight*.22;
    figure.style.width=width+'px';figure.style.height=height+'px';root.appendChild(figure);
    const duration=reduced?180:clamp(Math.hypot(end.x-start.x,end.y-start.y)*1.7,850,1500),begin=performance.now();
    let raf,timer,finished=false,lastPaint=0;
    const finish=()=>{if(finished)return;finished=true;cancelAnimationFrame(raf);clearTimeout(timer);figure.remove();if(flights.get(key)?.figure===figure)flights.delete(key);onFinish();};
    flights.set(key,{forest,figure,finish});forest.querySelector('.traveler-3d-standee')?.setAttribute('hidden','');
    const tick=now=>{
      const t=clamp((now-begin)/duration,0,1),ease=t*t*(3-2*t);
      figure.style.left=(start.x+(end.x-start.x)*ease-width/2)+'px';
      figure.style.top=(start.y+(end.y-start.y)*ease-height*.94)+'px';
      figure.style.opacity=t>.88?String((1-t)/.12):'1';
      if(now-lastPaint>(atlasReady?32:100)){paint(figure,reduced?0:t*PI*8,(end.x >= start.x ? 0.4 : -0.4),true);lastPaint=now;}
      if(t<1)raf=requestAnimationFrame(tick);else finish();
    };
    timer=setTimeout(finish,duration+300);raf=requestAnimationFrame(tick);
  }
  function clear(){for(const f of [...flights.values()])f.finish();}
  global.addEventListener?.('resize',clear);global.addEventListener?.('pagehide',clear);
  global.document?.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
  global.XLWTravelerFigure={available,update,walk,clear,paint,model};
})(typeof window==='undefined'?globalThis:window);
