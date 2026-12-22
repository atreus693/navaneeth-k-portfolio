(() => {
  'use strict';
  const canvas=document.querySelector('#portrait');
  const c=canvas.getContext('2d',{willReadFrequently:true});
  const surface=document.querySelector('#network');
  const home=document.querySelector('#home');
  const hero=home.querySelector('.hero');
  const scene=home.querySelector('.globe');
  const reset=document.querySelector('#reset');
  const swap=document.querySelector('#switch-view');
  const burst=document.querySelector('#burst');
  const city=document.querySelector('#city');
  const hint=document.querySelector('.globe-controls .hint');
  const globeDescription=surface.getAttribute('aria-label');
  const {sin,cos,min,max,abs,PI}=Math;
  const clamp=n=>max(0,min(1,n));
  const smooth=n=>clamp(n)**2*(3-2*clamp(n));
  const read=s=>new DataView(Uint8Array.from(atob(s),v=>v.charCodeAt(0)).buffer);
  if(typeof figurePoints!=='string')return;
  const shape=read(figurePoints), earth=read(typeof landData==='string'?landData:'');
  const N=shape.byteLength/9;
  // Match the rotation and projection of the interactive globe.
  const destinations=[];
  const r=PI/180, tilt=20*r;
  for(let j=0;j<earth.byteLength;j+=4){
    const a=(earth.getUint16(j,true)*.01-180-54)*r;
    const b=(earth.getUint16(j+2,true)*.01-90)*r;
    const x=sin(a)*cos(b), z=cos(a)*cos(b);
    const y=sin(tilt)*z-cos(tilt)*sin(b);
    if(sin(tilt)*sin(b)+cos(tilt)*z>0)
      destinations.push([264*(x*cos(.14)+y*sin(.14)),264*(y*cos(.14)-x*sin(.14))]);
  }
  if (!destinations.length) {
    for(let i=0;i<7800;i++) {
      const distance=264*Math.sqrt(i/7800);
      destinations.push([distance*cos(2.4*i),distance*sin(2.4*i)]);
    }
  }
  const data=new Float32Array(N*12);
  let seed=695;
  function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  for(let i=0;i<N;i++) {
    const j=i*12,p=i*9;
    for(let k=0;k<3;k++){
      data[j+k]=shape.getInt16(p+2*k,true)*.0176;
      data[j+3+k]=shape.getInt8(p+6+k)/126;
    }
    const point=destinations[i%destinations.length];
    data[j+6]=point[0];data[j+7]=point[1];
    data[j+8]=rand()*2-1;data[j+9]=rand()*2-1;data[j+10]=rand();
    data[j+11]=rand()**8;
  }

  const color=(a,b,k)=>a.map((v,i)=>Math.round(v+(b[i]-v)*k));
  const colors=[];
  for(let i=0;i<24;i++){
    const s=i/23;
    const purple=s<.58?color([21,6,50],[140,66,255],s/.58):color([140,66,255],[251,230,255],(s-.58)/.42);
    const ice=s<.58?color([6,22,54],[39,141,228],s/.58):color([39,141,228],[173,251,255],(s-.58)/.42);
    colors.push([purple,ice]);
  }
  const buckets=colors.map(()=>[]);
  let visible=false,frame=0,prev=0,time=0,progress=0,target=0,globeShown=false,zoom=1;
  let yaw=-1.37,pitch=.14,drag=null,turn=0,nod=0,px=0,py=0,mx=0,my=0;
  let manual=null, lastScroll=scrollY;
  const prefer=()=>portfolioMotion.paused;
  let cursor=null,wave=null;
  function point(e){
    const box=surface.getBoundingClientRect();
    return {x:(e.clientX-box.left)*752/box.width-376,y:(e.clientY-box.top)*752/box.height-376};
  }
  function pulse(x=0,y=-53){
    if(!prefer()&&!globeShown)wave={x,y,at:time};
  }
  burst.onclick=()=>pulse();
  function render(){
    const frozen=prefer();
    const t=progress;
    const intro=frozen?1:1-(1-clamp(time/1.28))**3;
    const phase=frozen?0:time;
    const a=yaw+turn+mx*.17+.74*(1-intro)+(frozen?0:sin(phase*.64)*.105);
    const b=pitch+nod-my*.1+(frozen?0:sin(phase*.85)*.036);
    const sa=sin(a),ca=cos(a),sb=sin(b),cb=cos(b);
    const drift=(frozen?0:sin(phase*1.2)*4);
    const scan=310-((phase*121+70)%770);
    const mix=smooth((t-.24)/.66);
    const loose=4*t*(1-t);
    const scale=.96+.04*intro;
    const detail=canvas.width<660?2:1;
    if(frozen||t>.52){cursor=null;wave=null;}
    if(wave && time-wave.at>1.65)wave=null;
    const radius=wave?(time-wave.at)*570:0;
    for(let i=0;i<N*12;i+=12*detail){
      const x=data[i],y=data[i+1],z=data[i+2];
      const nx=data[i+3],ny=data[i+4],nz=data[i+5];
      const id=data[i+10], f=data[i+11];
      const z0=z*ca-x*sa;
      const face=(nz*ca-nx*sa)*cb-ny*sb;
      if(face<-.05 && t<.012)continue;
      const X=x*ca+z*sa;
      const Y=y*cb+sb*z0;
      const front=smooth((face+.04)*5);
      // Blend key, rim and fill lighting on the actual surface normals.
      const normalX=nx*ca+nz*sa;
      const normalY=ny*cb+sb*(nz*ca-nx*sa);
      const light=max(0,.46*face-.63*normalX+.64*normalY);
      const rim=(1-clamp(face))**3;
      const edge=smooth((y+282)/104)*smooth((340-abs(x))/138);
      const profile=z>137 && y<148 && y>-144;
      let intensity=(.13+.65*light+.28*max(normalX,0)+.66*rim+(profile ? .13 : 0))*(.55+.57*id);
      if(!frozen)intensity+=.25*max(0,1-abs(Y-scan)/25)+.08*sin(phase*2.3+id*180);
      intensity*=edge*front;
      const h=smooth(t*1.42-.39*id);
      const split=(1-intro)*(.45+f)+(1-edge)*.33+f*f*(profile ? .04 : .17);
      const scatter=loose*(.18+f*.54);
      const swirl=loose*1.5*(.3+id);
      const dx=data[i+8],dy=data[i+9];
      const sx=X*scale+dx*split*320;
      const sy=-Y*scale+dy*split*310+drift;
      let u=sx+(data[i+6]-sx)*h+scatter*dx*340;
      let v=sy+(data[i+7]-sy)*h+scatter*dy*340;
      if(swirl>.0001){
        const sq=sin(swirl),cq=cos(swirl);
        const q=u*cq-v*sq;
        v=u*sq+v*cq;u=q;
      }
      let amount=intensity*(1-h)+h*(.11+.47*id);
      // A soft repulsion at the pointer and a travelling wave after each tap.
      if(cursor && !drag){
        const ax=u-cursor.x,ay=v-cursor.y,weight=max(0,1-(ax*ax+ay*ay)/6400);
        u+=ax*weight*weight*1.15;v+=ay*weight*weight*1.15;
        amount+=weight*.35;
      }
      if(wave){
        const ax=u-wave.x,ay=v-wave.y,d=Math.sqrt(ax*ax+ay*ay);
        const age=(radius-d)/310;
        if(age>0&&age<1){
          const strength=sin(PI*age)*(1-age)*min(1,(940-radius)/125);
          const push=(.26+id)*strength*80/(d+1);
          u+=ax*push+dx*strength*104;v+=ay*push+dy*strength*104;
          amount+=strength*.63;
        }
      }
      if(amount<.07||abs(u)>374||abs(v)>374)continue;
      const size=(.86+.85*id+.52*f)*((1-h)+.75*h);
      const shade=min(23,Math.floor(amount*23));
      buckets[shade].push(u,v,size);
    }
    c.setTransform(zoom,0,0,zoom,376*zoom,376*zoom);
    c.globalCompositeOperation='source-over';
    c.clearRect(-376,-376,752,752);
    c.globalCompositeOperation='lighter';
    for(let i=1;i<buckets.length;i++){
      const group=buckets[i],rgb=color(colors[i][0],colors[i][1],mix);
      c.fillStyle='rgb('+rgb.join(',')+')';
      for(let p=0;p<group.length;p+=3){
        const size=group[p+2];
        c.fillRect(group[p],group[p+1],size,size);
      }
      group.length=0;
    }
    // Soft bloom is rendered on a small buffer to leave the individual points sharp.
    bloomCtx.clearRect(0,0,bloom.width,bloom.height);
    bloomCtx.drawImage(canvas,0,0,bloom.width,bloom.height);
    c.globalAlpha=.34;
    c.drawImage(bloom,-376,-376,752,752);
    c.globalAlpha=1;
  }
  const bloom=document.createElement('canvas');
  bloom.width=bloom.height=99;
  const bloomCtx=bloom.getContext('2d',{willReadFrequently:true});
  function resize(){
    canvas.width=canvas.height=min(1152,Math.round(scene.clientWidth*max(1.48,devicePixelRatio)));
    zoom=canvas.width/752;
    home.style.setProperty('--hero-height',hero.offsetHeight+'px');
    readScroll();sync();
  }
  function readScroll(){
    if(prefer())return;
    const start=max(0,hero.offsetHeight+document.querySelector('header').offsetHeight-innerHeight);
    const distance=max(1,home.offsetHeight-hero.offsetHeight-document.querySelector('header').offsetHeight);
    const p=clamp((scrollY-start)/distance);
    if(Math.abs(scrollY-lastScroll)>3){manual=null;lastScroll=scrollY;}
    target=manual??p;
    if(visible && !frame)sync();
  }
  function updateLayers(){
    const t=progress;
    const globe=t>=.5, hidden=t<=.64;
    home.style.setProperty('--blend', smooth(t).toFixed(3));
    home.style.setProperty('--world', smooth((t-.64)/.36).toFixed(3));
    canvas.style.opacity=1-smooth((t-.64)/.34);
    if(hidden!==document.body.classList.contains('figure-only')){
      document.body.classList.toggle('figure-only',hidden);
      document.dispatchEvent(new Event('globevisibility'));
    }
    if(globe===globeShown && surface.hasAttribute('data-mode'))return;
    globeShown=globe;
    surface.dataset.mode=globe?'globe':'portrait';
    surface.setAttribute('aria-label',globe?globeDescription+' Select a glowing city to explore.':'A 3D silhouette made of particles. Tap or press Space to scatter. Drag or use the arrow keys to rotate. Press Home to reset.');
    burst.hidden=globe;
    city.hidden=!globe;
    document.getElementById('marker').setAttribute('aria-hidden',String(!globe));
    hint.textContent=globe?'Pick a city or drag':'Tap or drag';
    swap.textContent=globe?'Show figure':'Show globe';
    reset.title=globe?'Recenter on Kurnool':'Recenter figure';
    reset.setAttribute('aria-label',reset.title);
  }
  function tick(ms){
    frame=0;
    const dt=min(230,ms-(prev||ms));
    prev=ms;time+=dt*.001;
    if(dt>0 && progress!==target) {
      progress+=(target-progress)*(1-Math.exp(-dt*.007));
      if(abs(progress-target)<.002) progress=target;
      updateLayers();
    }
    mx+=(px-mx)*.095;my+=(py-my)*.095;
    if(progress<.98 && (ms-lastPaint>31 || !lastPaint)){render();lastPaint=ms;}
    if(progress!==target || progress<.98)frame=requestAnimationFrame(tick);
  }
  let lastPaint=0;
  function sync(){
    cancelAnimationFrame(frame);frame=0;prev=0;
    if(prefer()){
      time=Math.max(time,1.3);
      progress=target=Number(globeShown);manual=target;
      updateLayers();render();return;
    }
    if(visible && !document.hidden && !document.querySelector('dialog[open]'))frame=requestAnimationFrame(tick);
  }
  swap.onclick=()=>{
    manual=globeShown?0:1;target=manual;lastScroll=scrollY;
    if(prefer()){progress=target;updateLayers();}
    sync();
  };
  function resetFigure(){
    cursor=wave=null;
    turn=nod=px=py=mx=my=0;
    render();
  }
  reset.addEventListener('click',e=>{
    if(!globeShown){e.stopImmediatePropagation();resetFigure();}
  },true);
  surface.addEventListener('keydown',e=>{
    if(globeShown)return;
    if(e.key==='Home')resetFigure();
    else if(e.key===' '||e.key==='Enter')pulse();
    else if(e.key==='ArrowRight')turn+=.16;
    else if(e.key==='ArrowLeft')turn-=.16;
    else if(e.key==='ArrowDown')nod=max(-.35,nod-.08);
    else if(e.key==='ArrowUp')nod=min(.35,nod+.08);
    else return;
    e.preventDefault();e.stopImmediatePropagation();render();
  },true);
  surface.addEventListener('pointerdown',e=>{
    if(globeShown||!e.isPrimary||e.button!==0)return;
    e.stopImmediatePropagation();
    surface.setPointerCapture(e.pointerId);
    drag=[e.clientX,e.clientY,turn,nod];
  },true);
  surface.addEventListener('pointermove',e=>{
    if(!globeShown&&e.pointerType==='mouse'&&!prefer())cursor=point(e);
    if(!drag)return;
    turn=drag[2]+(e.clientX-drag[0])*4/scene.clientWidth;
    nod=max(-.32,min(.32,drag[3]-(e.clientY-drag[1])/scene.clientWidth));
    if(prefer())render();
  });
  surface.addEventListener('pointerleave',()=>{cursor=null;});
  surface.addEventListener('pointerup',e=>{
    if(!drag||Math.hypot(e.clientX-drag[0],e.clientY-drag[1])>6)return;
    const {x,y}=point(e);
    pulse(x,y);
  });
  surface.addEventListener('lostpointercapture',()=>{drag=null;});
  home.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||drag||prefer())return;
    px=e.clientX/innerWidth*2-1;py=e.clientY/innerHeight*2-1;
  },{passive:true});
  home.addEventListener('pointerleave',()=>{px=py=0;});
  home.classList.add('story');
  updateLayers();resize();
  new ResizeObserver(resize).observe(scene);
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync();}).observe(home);
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('motionchange',()=>{sync();readScroll();});
  document.querySelectorAll('dialog').forEach(d=>new MutationObserver(sync).observe(d,{attributes:true,attributeFilter:['open']}));
  window.addEventListener('scroll',readScroll,{passive:true});
  window.addEventListener('resize',readScroll);
})();
