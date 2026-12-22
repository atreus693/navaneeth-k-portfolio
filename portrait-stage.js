(() => {
  const q=s=>document.querySelector(s);
  const stage=q('.stage'),main=q('#home'),frame=q('#frame'),canvas=q('#cloud');
  const render=createPortrait(canvas);
  const title=q('.frame-title'),headline=q('h1'),intro=q('#intro'),back=q('#back'),halo=q('.halo');
  const workspace=q('.workspace'),cards=Array.from(workspace.querySelectorAll('.float'));
  const stories=[q('.memory'),q('.agents')];
  const blocks=stories.map(el=>Array.from(el.children));
  const {min,max,sin,exp,cos,abs,PI}=Math;
  const clamp=v=>max(0,min(1,v));
  const ramp=(p,a,b)=>{const t=clamp((p-a)/(b-a));return t*t*(3-2*t)};
  const mix=(a,b,t)=>a+(b-a)*t;
  const view={time:0};
  let width,height,scale,mobile,paused,raf=0,last=0;
  let goal=0,p=0,dirty=true,tip=null,brush=null,drag=null,yaw=0,pitch=0,turn=0,tilt=0;
  let burstAt=-10;
  // Recording time is mapped to the same reversible scroll playhead as the menu links.
  const timeline=[[0,6.04],[.55,6.6],[1.1,7.36],[1.32,7.62],[1.94,8.133],
    [2.38,8.37],[2.98,8.79],[3.5,9.14],[4.02,9.54],[4.36,9.83],[5.03,10.10],[6.25,10.77]];
  function sample(keys,x,k=0){
    for(let i=1;i<keys.length;i++){
      const a=keys[i-1],b=keys[i];
      if(x<=b[k])return mix(a[1-k],b[1-k],clamp((x-a[k])/(b[k]-a[k])));
    }
    return keys.at(-1)[1-k];
  }
  const pullKeys=[[6.29,0],[6.36,.15],[6.40,.37],[6.50,.83],[6.6,1],[7.6,1],
    [7.70,.95],[7.77,.89],[7.87,.56],[7.97,.30],[8.07,.10],[8.13,0]];
  const zoomKeys=[[8.13,0],[8.21,.067],[8.30,.235],[8.37,.59],[8.42,.77],[8.5,.92],[8.61,1]];
  const panKeys=[[9.53,0],[9.65,.045],[9.73,.325],[9.8,.41],[9.88,.478],[9.93,.65],[10,.91],[10.10,.985],[10.19,1]];
  // Monotone Hermite interpolation keeps camera speed continuous at the
  // measured keyframes, without overshooting on reverse scroll.
  function camera(keys,t){
    const last=keys.length-1;
    if(t<=keys[0][0])return keys[0][1];
    if(t>=keys[last][0])return keys[last][1];
    const slope=i=>(keys[i+1][1]-keys[i][1])/(keys[i+1][0]-keys[i][0]);
    function tangent(i){
      if(i===0||i===last)return 0;
      const a=slope(i-1),b=slope(i);
      return a*b>0?2*a*b/(a+b):0;
    }
    const i=keys.findIndex(key=>key[0]>=t)-1;
    const span=keys[i+1][0]-keys[i][0],u=(t-keys[i][0])/span;
    return mix(keys[i][1],keys[i+1][1],u*u*(3-2*u))
      +span*u*(1-u)*((1-u)*tangent(i)-u*tangent(i+1));
  }
  const enterAt=[6.57,6.63,6.68,6.565,6.63,6.96,6.78];
  const exitAt=[7.91,7.81,7.73,7.96,7.82,7.59,7.6];
  const vx=[-.39,-.36,-.27,.28,.36,.31,0],vy=[-.17,.01,.06,-.1,-.085,.14,.38];
  // Cursor tip samples in the recording's 30 Hz, face-local coordinate system.
  // The blurred part of the fast arc is interpolated between visible samples.
  const stroke=[[116,-80,380],[118,-160,409],[120,-206,417],[124,-288,422],
    [128,-251,407],[133,-228,413],[135,-120,422],[137,26,395],[138,292,261],
    [141,342,-24],[146,166,-218],[150,-84,-239],[154,-216,-114],[156,-175,-44],
    [157,-139,-25],[159,-100,-9],[161,-68,3],[164,-42,11],[166,-40,2],
    [168,-38,-25],[171,-39,-50],[174,-38,-68],[177,-29,-103],[181,-25,-115],[186,-24,-118]];
  function replayPointer(frame){
    const i=stroke.findIndex(a=>a[0]>=frame);
    if(i<0)return null;
    const [t,x,y]=stroke[i], [t0,x0,y0]=stroke[i-1]||stroke[0];
    const u=i?clamp((frame-t0)/(t-t0)):0;
    return {x:view.cx+mix(x0,x,u)*view.size,y:view.cy+mix(y0,y,u)*view.size};
  }
  let playback=null,range=1;
  const play=q('#play-motion');
  function stop(){
    if(playback===null)return;
    playback=null;play.textContent='Play recorded motion';
    if(location.hash==='#play-motion')history.replaceState(null,'',location.pathname+location.search);
  }
  function start(){
    if(paused)q('#pause').click();
    yaw=pitch=turn=tilt=0;tip=brush=drag=null;burstAt=-10;
    view.reset=true;playback=performance.now();play.textContent='Stop playback';
    p=goal=0;view.time=0;window.scrollTo({top:0,behavior:'instant'});sync();
  }
  play.onclick=()=>playback===null?start():stop();
  for(const type of ['wheel','pointerdown','keydown','touchstart']){
    addEventListener(type,e=>{if(e.target!==play)stop()},{passive:true,capture:true});
  }
  function reveal(el,a){
    el.style.opacity=a;
    el.style.visibility=a<.002?'hidden':'visible';
    if(el.inert!==(a<.46))el.inert=a<.46;
  }
  function fly(el,amount,x,y,scale){
    reveal(el,1-amount);
    el.style.transform='translate3d('+x*amount+'px,'+y*amount+'px,0) scale('+(1+amount*scale)+')';
    el.style.filter=amount>.012?'blur('+amount*14+'px)':'none';
  }
  // Each section moves at a different rate from the camera, including on reverse scroll.
  function story(index,t,start,end){
    const el=stories[index];
    const enter=ramp(t,start-.43,start);
    const exit=index===0?ramp(t,end-.22,end):0;
    const a=enter*(1-exit);
    reveal(el,a);
    if(!a)return;
    const y0=height*(mobile?.18:.19);
    const y1=min(y0,height*(index===0?.60:.90)-el.offsetHeight);
    const travel=clamp((t-start)/(end-start-(index===0?.29:.05)));
    const y=mix(y0,y1,travel)+(1-enter)*height*.64-exit*height*.71;
    el.style.transform='translate3d(0,'+y+'px,0)';
    for(const [i,child] of blocks[index].entries()){
      const visibility=paused?1:ramp(t,start-.40+i*.056,start-.201+i*.05);
      const off=1-visibility;
      child.style.opacity=visibility;
      child.style.filter=off<.01?'none':'blur('+off*10+'px)';
      child.style.transform='translate3d('+(index?-1:1)*off*55+'px,'+off*32+'px,0)';
    }
    const bars=paused?1:ramp(t,start-.035,start+.36);
    el.style.setProperty('--grow',bars);
  }
  function layout(){
    const t=paused?(p<.55?0:p<2.1?1.1:p<4.32?min(3.77,max(2.98,p)):max(5.03,p)):p;
    const seconds=sample(timeline,t);
    const introFade=1-ramp(seconds,6.05,6.39);
    const inset=camera(pullKeys,seconds);
    const pan=camera(panKeys,seconds);
    const dust=ramp(seconds,9.49,9.758)*(1-ramp(seconds,9.905,10.214));
    const zoom=camera(zoomKeys,seconds);
    const bottom=height*inset*(mobile?.235:.218),margin=width*inset*(mobile?.105:.22);
    const boxH=height-2*bottom;
    frame.style.clipPath=inset?'inset('+bottom+'px '+margin+'px round '+width*.015*inset+'px)':'none';
    back.style.opacity=ramp(seconds,6.29,6.615)*(1-ramp(seconds,7.68,8.13));
    headline.style.opacity=introFade;
    headline.style.filter=introFade>.999?'none':'blur('+ramp(seconds,6.065,6.3)*11+'px)';
    intro.style.opacity=introFade;intro.style.filter=headline.style.filter;
    intro.style.visibility=introFade<.001?'hidden':'visible';
    stage.style.setProperty('--cover',introFade);
    title.style.top=bottom+boxH*.055+'px';
    const text=ramp(seconds,6.31,6.51)*(1-ramp(seconds,7.56,7.82));
    title.style.opacity=text;title.style.filter=text===1?'none':'blur('+(1-text)*8+'px)';
    const shown=seconds>6.55&&seconds<8.155;
    reveal(workspace,shown?1:0);
    if(shown){
      // Image tiles lead. Composer and the confirmation arrive last.
      cards.forEach((el,i)=>{
        const u=clamp((seconds-enterAt[i])/.285);
        const a=1-(1-u)**3;
        const away=ramp(seconds,exitAt[i],exitAt[i]+.205);
        fly(el,1-a*(1-away),vx[i]*width,vy[i]*height,i===6?.65:.39);
      });
      workspace.style.setProperty('--grow',paused?1:ramp(seconds,6.81,7.16));
    }
    story(0,t,2.98,4.08);story(1,t,5.03,6.25);
    // Camera keys are in the same coordinate system as the scan.
    const unit=min(height/1022,width/1300);
    const hero=mobile?min(width/728,height/975):unit;
    const reduced=mobile?min(width/1320,height/1800):unit*.54;
    const base=mix(hero,reduced,inset);
    // Frame the head inside its own column, including on wide and short displays.
    const closeSize=mobile?min(height/695,width/414):min(height/576,width/920);
    const arc=(pan*2-1)**2;
    const size=mix(base,closeSize*(.74+.26*arc),zoom);
    const cx=width*(.5+zoom*(2*pan-1)*(mobile?.145:.247));
    const baseY=mobile?height*.443:height*.509;
    const projectY=mobile?height*.546:max(height*.52,height*.249+title.offsetHeight+reduced*240+9);
    const cy=mix(mix(baseY,projectY,inset),height*(mobile?.355:.487),zoom);
    const opacity=mobile?1-zoom*(.81-.57*dust):1;
    canvas.style.opacity=opacity;
    const fade=(1-zoom*.32)*(1-dust*.86)*opacity;
    halo.style.cssText='width:'+size*1370+'px;height:'+size*1230+'px;left:'+(cx-size*685)+'px;top:'+(cy-size*552)+'px;opacity:'+fade+';--near:'+zoom;
    Object.assign(view,{width,height,cx,cy,scale,size,zoom,pan,dust,paused,
      travel:ramp(t,2.67,3.97)*(1-pan)+ramp(t,4.92,6.25)*pan,sweep:ramp(seconds,9.55,10.13),
      settle:ramp(seconds,6.045,6.235),
      intensity:1-ramp(seconds,6.19,6.86),inset});
    dirty=false;
  }
  function tick(ts){
    raf=0;
    const dt=min(.08,(ts-(last||ts-16.67))/1000);
    if(!paused&&dt<.013&&last&&!dirty){raf=requestAnimationFrame(tick);return}
    last=ts;
    if(playback!==null){
      const elapsed=max(0,(ts-playback)/1000);
      view.time=elapsed;
      const seconds=elapsed+116/30;
      const progress=sample(timeline,seconds,1);
      if(progress!==p){
        p=goal=progress;dirty=true;
        window.scrollTo({top:range*progress/6.25,behavior:'instant'});
      }
      if(seconds>=10.77)stop();
    }else if(!paused)view.time+=dt;
    if(abs(goal-p)>.0001){
      const gap=goal-p;
      p=paused||abs(gap)<.001?goal:p+gap*(1-exp(-dt*22));
      dirty=true;
    }
    if(dirty)layout();
    const a=1-exp(-dt*18);
    const target=tip||(playback!==null?replayPointer(116+view.time*30):null);
    if(target&&!paused){
      if(!brush)brush={...target,idle:0};
      brush.idle=target===brush.target?brush.idle+dt:0;
      brush.target=target;
      const x=target.x-brush.x,y=target.y-brush.y;
      brush.fromX=brush.x;brush.fromY=brush.y;
      const follow=1-exp(-dt*(30+min(52,Math.hypot(x,y)/view.size*.36)));
      brush.x+=x*follow;brush.y+=y*follow;
    }else brush=null;
    const auto=paused?0:view.intensity;
    const free=(1-view.zoom);
    turn=mix(turn,yaw,paused?1:1-exp(-dt*10));tilt=mix(tilt,pitch,paused?1:a);
    const age=view.time-burstAt;
    Object.assign(view,{dt,pointer:brush,motion:auto,
      burst:!paused&&age<.8?sin(age*PI/.8)*free:0,
      yaw:free*(turn+auto*.021*sin(view.time*2.4)),
      pitch:free*(tilt+auto*.012*cos(view.time*2.9)),replaying:playback!==null&&!tip});
    render(view);view.reset=false;
    if(!paused)raf=requestAnimationFrame(tick);
  }
  function sync(){
    paused=document.body.classList.contains('paused');
    if(raf)cancelAnimationFrame(raf);
    raf=0;
    if(paused){stop();p=goal;burstAt=-10}
    if(paused||document.hidden||q('dialog[open]')){release();view.reset=true}
    dirty=true;last=0;
    if(!document.hidden&&!q('dialog[open]'))raf=requestAnimationFrame(tick);
  }
  function scroll(){
    if(playback!==null)return;
    goal=clamp(scrollY/range)*6.25;
    if(!raf)sync();
  }
  function resize(){
    brush=null;
    width=stage.clientWidth;height=stage.clientHeight;
    range=max(1,main.offsetHeight-height);
    mobile=width<=680&&height>width;
    scale=min(max(1.2,devicePixelRatio||1),2,2430/width);
    canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
    scroll();p=goal;sync();
  }
  canvas.onpointermove=e=>{
    if(!e.isPrimary)return;
    if(drag){
      yaw=max(-.64,min(.64,drag.yaw+(e.clientX-drag.x)*1.65/width));
      pitch=max(-.31,min(.31,drag.pitch+(drag.y-e.clientY)*.91/height));
      if(paused)sync();
    }
    if(!tip||tip.x!==e.clientX||tip.y!==e.clientY){
      if(!tip)brush=null;
      tip={x:e.clientX,y:e.clientY};
    }
  };
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,yaw,pitch};
    canvas.onpointermove(e);
  };
  canvas.onpointerup=e=>{
    if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)burstAt=view.time;
    if(e.pointerType!=='mouse')tip=brush=null;
    drag=null;
  };
  const release=()=>{tip=brush=drag=null};
  canvas.onpointercancel=canvas.onpointerleave=release;
  canvas.onlostpointercapture=()=>drag=null;
  addEventListener('blur',release);
  canvas.onkeydown=e=>{
    if(e.key==='ArrowLeft')yaw=max(-.64,yaw-.09);
    else if(e.key==='ArrowRight')yaw=min(.64,yaw+.09);
    else if(e.key==='Enter')burstAt=view.time;
    else if(e.key==='Home')yaw=pitch=0;
    else return;
    e.preventDefault();sync();
  };
  addEventListener('resize',resize);
  addEventListener('scroll',scroll,{passive:true});
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('motionchange',sync);
  for(const d of document.querySelectorAll('dialog'))new MutationObserver(sync).observe(d,{attributes:true,attributeFilter:['open']});
  resize();document.fonts.ready.then(()=>{
    resize();
    if(location.hash==='#play-motion'&&!paused)start();
  });
  addEventListener('hashchange',()=>{if(location.hash==='#play-motion'&&!paused)start()});
})();
