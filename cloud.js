(() => {
  const q=s=>document.querySelector(s);
  const main=q('#home'), stage=q('.stage'),frame=q('#frame'),canvas=q('#cloud');
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const back=q('#back'),intro=q('#intro'),headline=q('h1'),title=q('.frame-title');
  const workspace=q('.workspace'),floats=[...workspace.querySelectorAll('.float')];
  const memory=q('.memory'),agents=q('.agents'),halo=q('.halo');
  const {min,max,cos,sin,abs,exp,floor,PI}=Math;
  const clamp=v=>max(0,min(1,v));
  const ramp=(v,a,b)=>{const f=clamp((v-a)/(b-a));return f*f*(3-2*f)};
  const lerp=(a,b,f)=>a+(b-a)*f;
  const glow=document.createElement('canvas'),light=glow.getContext('2d');
  const ease=(rate,dt)=>1-exp(-rate*dt);
  const bytes=Uint8Array.from(atob(bust),ch=>ch.charCodeAt(0));
  const src=new Int16Array(bytes.buffer);
  const pts=new Float32Array(src.length*2);
  const exposure=new Float32Array(src.length/4);
  let seed=17;
  function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  for(let j=0;j<src.length;j+=4){
    const i=j*2;
    for(let k=0;k<4;k++)pts[i+k]=src[j+k]/10000;
    pts[i+4]=rand()-.5;pts[i+5]=rand()-.5;pts[i+6]=rand();pts[i+7]=rand()*6.28;
  }
  const palette=[],batches=[];
  for(let a=0;a<12;a++){
    for(let b=0;b<24;b++){
      const l=a/11,k=(b+1)/24;
      palette.push('rgb('+[lerp(235,244,l),lerp(211,250,l),lerp(255,163,l)].map(n=>Math.round(n*k)).join(',')+')');
      batches.push([]);
    }
  }
  let width,height,scale,mobile,progress=0,dirty=true,paused=false;
  let time=0,last=0,raf=0,angle=0,pitch=0,dx=0,dy=0,drag=null;
  let pointer=null,px=0,py=0,hit=false,burstAt=-100;
  let size=0,cx=0,cy=0,zoom=0,dust=0,blend=0,fade=1,ghost=0,displayW=0,displayH=0;
  function measure(){
    width=stage.clientWidth;height=stage.clientHeight;
    mobile=width<=680&&height>width;
    scale=min(1.65,devicePixelRatio||1,2120/width);
    canvas.width=Math.round(width*scale);
    canvas.height=Math.round(height*scale);
    glow.width=Math.ceil(canvas.width/11);
    glow.height=Math.ceil(canvas.height/11);
    canvas.style.width=width+'px';canvas.style.height=height+'px';
    dirty=true;sync();
  }
  function reveal(el,amount){
    el.style.opacity=amount;
    if(el.inert!==(amount<.48))el.inert=amount<.48;
    el.style.visibility=amount<.005?'hidden':'visible';
  }
  function story(el,p,start,end){
    const into=ramp(p,start-.5,start),out=end===6.25?0:ramp(p,end-.43,end);
    const a=into*(1-out);
    reveal(el,a);
    if(!a)return;
    const y0=(mobile?.23:.28)*height;
    const y1=min(y0, height*(end===6.25?.9:.87)-el.offsetHeight);
    const y=lerp(y0,y1,clamp((p-start)/(end-start-(end===6.25?.12:.5))))+(1-into)*height*.65-out*height*.55;
    el.style.transform='translateY('+y+'px)';
    el.style.filter=a<.99?'blur('+(1-a)*7+'px)':'none';
    el.style.setProperty('--grow',ramp(p,start-.16,start+.31));
  }
  function layout(){
    const p=paused?(progress<.54?0:progress<2.1?1.1:progress<4.36?min(3.68,max(2.98,progress)):max(5.03,progress)):progress;
    const pull=ramp(p,.18,.92)*(1-ramp(p,1.36,2.02));
    const cards=ramp(p,.57,.98)*(1-ramp(p,1.23,1.87));
    const open=1-ramp(p,.04,.44);
    const close=ramp(p,1.93,2.88)*(1-ramp(p,3.94,4.32));
    const reverse=ramp(p,4.32,4.99);
    zoom=close+reverse;
    dust=ramp(p,3.93,4.32)*(1-ramp(p,4.32,4.79));
    back.style.opacity=pull;
    displayW=width*(1-pull*(mobile?.21:.44));
    displayH=height*(1-pull*(mobile?.47:.436));
    const x0=(width-displayW)*.5,y0=(height-displayH)*.5;
    frame.style.clipPath='inset('+y0+'px '+x0+'px round '+pull*width*.015+'px)';
    title.style.top=(y0+displayH*.055)+'px';
    title.style.opacity=pull;
    title.style.filter=pull===1?'none':'blur('+(1-pull)*9+'px)';
    headline.style.opacity=open;
    headline.style.filter=open===1?'none':'blur('+(1-open)*10+'px)';
    intro.style.opacity=open;intro.style.transform='translateY('+(1-open)*40+'px)';
    intro.style.visibility=open<.02?'hidden':'visible';
    stage.style.setProperty('--cover',open);
    reveal(workspace,cards);
    if(cards>0){
      floats.forEach((el,i)=>{
        const motion=1-ramp(cards,.03+(i%3)*.09,.98);
        const x=[-1,-.7,-1,.63,1,.78,0][i];
        el.style.transform='translate('+(motion*x*width*.14)+'px,'+(motion*(i===6?.15:-.02)*height)+'px) scale('+(1+motion*.15)+')';
        el.style.filter=motion<.01?'none':'blur('+motion*14+'px)';
        el.style.opacity=1-motion;
      });
      workspace.style.setProperty('--grow',cards);
    }
    story(memory,p,2.98,4.16);
    story(agents,p,5.03,6.25);
    const wide=min(height,width*.75);
    const base=mobile?min(displayH*.205,displayW*lerp(.315,.213,pull)):min(wide*.22,displayH*(.22-.016*pull));
    size=lerp(base, min(height*.83,width*.83),zoom);
    cx=width*(.5-close*(mobile?.42:.429)+reverse*(mobile?.42:.417));
    cy=lerp(y0+displayH*(mobile?.56:.657),height*(mobile?.16:.22),zoom);
    if(mobile)cy=lerp(cy,height*.49,open);
    if(pull>0&&mobile)cy=lerp(cy,y0+displayH*.66,pull);
    if(pull>0)cy=max(cy,title.offsetTop+title.offsetHeight+size*1.74+height*.011);
    if(dust>0)cy+=height*.13*dust;
    fade=mobile?1-zoom*.77:1;
    canvas.style.opacity=fade;
    halo.style.cssText='width:'+size*6+'px;height:'+size*5+'px;left:'+(cx-size*3)+'px;top:'+(cy-size*2.55)+'px;opacity:'+(fade*(1-zoom*.64));
    blend=pull;ghost=reverse;
    dirty=false;
  }

  // The camera and the pointer act on the same sampled 3D surface throughout.
  function paint(dt){
    const motion=paused?0:1;
    const wave=(time-burstAt)*1.35,burst=wave<1?sin(wave*PI):0;
    const wobble=motion*(1-zoom*.96)*(1-blend*.84);
    const yaw=sin(time*.89)*.19*wobble+dx*.4+angle+(zoom-2*ghost)*.21;
    const tilt=.015+cos(time*.72)*.043*wobble-dy*.18+pitch;
    const ca=cos(yaw),sa=sin(yaw),ct=cos(tilt),st=sin(tilt);
    const sq=size*scale;
    const w=canvas.width,h=canvas.height;
    const u=cx*scale,v=cy*scale;
    const brushing=pointer&&!paused&&hit;
    const rise=ease(7.8,dt),fall=ease(3.9,dt);
    let touched=false;
    const mx=(px-cx)/size,my=(py-cy)/size;
    const motionShift=sin(1.49*time)*wobble;
    const twinkle=motion*.085;
    const grain=(1-zoom)*.014+.0015+dust*.055+burst*.08;
    const step=max(1.06,sq*.0165*(1.14-zoom*.37-dust*.6));
    const threshold=zoom>.83?2.15:3.55;
    for(let i=0;i<pts.length;i+=8){
      const x=pts[i],y=pts[i+1],z=pts[i+2],l=pts[i+3];
      const f=pts[i+4],g=pts[i+5],id=pts[i+6],r=pts[i+7];
      const neck=clamp((y+1.28)*2.65);
      const rx=x*ca+z*sa;
      const rz=z*ca-x*sa;
      const facing=lerp(x,rx,neck*.82+.18);
      let X=facing+motionShift*.037*neck+grain*f;
      let Y=-(y*ct+rz*st*neck)+grain*g;
      if(abs(X)>threshold)continue;
      const curl=sin(4.2*y+3*z+time*2.8);
      const flow=wobble*.027;
      X+=flow*curl+zoom*.083*sin(2.8*y+3*z);
      Y+=flow*sin(x*4+time*2.5)+zoom*.055*sin(4*x+z*2);
      // Pick the undisturbed projection so moving grains never erase the hit area.
      const dist=(X-mx)**2+(Y-my)**2;
      if(pointer&&dist<.0016)touched=true;
      const target=brushing?1-ramp(dist+.026*curl,.006,.31):0;
      const n=i>>3,old=exposure[n];
      const field=exposure[n]=paused?0:old+(target-old)*(target>old?rise:fall);
      const travel=(id<.65?.14:id<.91?.56:1.32)*field*(1-zoom*.62);
      X+=travel*(.28*curl+f+.15*x)+burst*f*.88+dust*f*.7;
      Y+=travel*(g-.16+.14*curl)+burst*g*.88+dust*g*.73;
      const a=u+sq*X,b=v+sq*Y;
      if(a<-step||a>w||b<-step||b>h)continue;
      const shade=clamp(.56+.36*l+.32*f+.15*rz+twinkle*sin(time*2+r)+field*.5-zoom*.13-.075*blend);
      const lower=1-ramp(Y,1.43,1.775)*.96;
      const tone=clamp(.06+.88*ramp(Y+.28*sin(X*2+time*1.5)*wobble+.46*abs(X),.78,2.16)+.1*g+.3*field-zoom*.3);
      const slot=floor(tone*11)*24+floor(shade*lower*22.99);
      batches[slot].push(a,b,step*(1+(1-zoom)*.36*g+field*.32));
    }
    ctx.clearRect(0,0,w,h);
    hit=touched;
    for(let j=0;j<batches.length;j++){
      const buf=batches[j];
      if(!buf.length)continue;
      ctx.fillStyle=palette[j];
      for(let k=0;k<buf.length;k+=3)ctx.fillRect(buf[k],buf[k+1],buf[k+2],buf[k+2]);
      buf.length=0;
    }
    if(zoom<.98){
      light.clearRect(0,0,glow.width,glow.height);
      light.drawImage(canvas,0,0,glow.width,glow.height);
      ctx.globalCompositeOperation='lighter';
      ctx.globalAlpha=(1-zoom)*(.29-.15*blend);
      ctx.drawImage(glow,0,0,w,h);
      ctx.globalAlpha=1;
      ctx.globalCompositeOperation='source-over';
    }
  }
  function tick(ts){
    raf=0;
    const dt=min(.12,(ts-(last||ts))/1000);
    if(!dirty&&dt<.028&&last&&!paused){raf=requestAnimationFrame(tick);return}
    last=ts;
    if(!paused)time+=dt;
    if(dirty)layout();
    if(pointer&&!paused){
      px+=(pointer.x-px)*ease(16,dt);py+=(pointer.y-py)*ease(16,dt);
      dx+=((pointer.x/width-.5)-dx)*ease(5,dt);
      dy+=((pointer.y/height-.5)-dy)*ease(5,dt);
    }else{dx*=exp(-4*dt);dy*=exp(-4*dt)}
    paint(dt);
    if(!paused)raf=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(raf);raf=0;
    paused=document.body.classList.contains('paused');
    if(paused){dx=dy=0;burstAt=-100;}
    if(!document.hidden&&!q('dialog[open]'))raf=requestAnimationFrame(tick);
  }
  function scroll(){
    progress=clamp(scrollY/(main.offsetHeight-height))*6.25;dirty=true;
    if(!raf)sync();
  }
  canvas.onpointermove=e=>{
    if(drag){
      angle=drag.a+Math.max(-.59,min(.59,(e.clientX-drag.x)/width*1.85));
      pitch=max(-.28,min(.28,drag.b+(drag.y-e.clientY)/height*.56));
      if(paused)sync();
    }
    if(!pointer){px=e.clientX;py=e.clientY}
    pointer={x:e.clientX,y:e.clientY};
  };
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return;
    canvas.setPointerCapture(e.pointerId);
    drag={a:angle,b:pitch,x:e.clientX,y:e.clientY};
  };
  canvas.onpointerup=e=>{
    if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6&&!paused)burstAt=time;
    if(e.pointerType!=='mouse')pointer=null;
  };
  const release=()=>{pointer=null;drag=null;hit=false};
  canvas.onpointerleave=canvas.onpointercancel=release;
  addEventListener('blur',release);
  canvas.onlostpointercapture=()=>drag=null;
  canvas.onkeydown=e=>{
    if(e.key==='ArrowLeft')angle-=.09;
    else if(e.key==='ArrowRight')angle+=.09;
    else if(e.key==='Enter'&&!paused)burstAt=time;
    else if(e.key==='Home')angle=pitch=0;
    else return;
    e.preventDefault();sync();
  };
  addEventListener('scroll',scroll,{passive:true});
  addEventListener('resize',()=>{measure();scroll()});
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('motionchange',()=>{dirty=true;sync()});
  document.fonts.ready.then(()=>{measure();scroll()});
  for(const d of document.querySelectorAll('dialog'))new MutationObserver(sync).observe(d,{attributes:true,attributeFilter:['open']});
  measure();scroll();sync();
})();
