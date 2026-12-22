(()=>{
 const $=s=>document.querySelector(s);
 const canvas=$('#render'),storm=$('#storm'),ctx=storm.getContext('2d');
 const root=document.body,home=$('#home'),sections=[...document.querySelectorAll('main>section')];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const v={dark:0,rain:1,scan:false,t:0,offset:0,base:0,size:1,turn:-.11,pitch:0};
 let model,w,h,scale,mobile,paused=reduced.matches,id=0,last=0,px=0,py=0,drag=null,angle=0,stops=[];
 let aimAngle=null,scanAngle=-.25;
 let seed=77;
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const streaks=Array.from({length:400},()=>[rand(),rand(),rand(),rand()]);
 const clamp=x=>Math.max(0,Math.min(x,1));
 const smooth=x=>clamp(x)**2*(3-2*clamp(x));
 const bind=(key,fn)=>{$(key).onclick=()=>{fn();request()}};
 // A separate transparent plane puts the drops in front of the frosted controls.
 const glass=document.createElement('canvas'),water=glass.getContext('2d');
 glass.className='water';glass.setAttribute('aria-hidden','true');root.append(glass);
 const controls=[...document.querySelectorAll('.frost')];
 const beads=controls.flatMap((el,i)=>Array.from({length:i===1?11:6},()=>({el,x:.09+rand()*.82,phase:rand(),speed:.07+.08*rand(),r:.85+2*rand()})));
 let rects;
 try{model=buildSentry(canvas)}catch(e){console.warn('Using the static portrait.',e)}
 if(!model){root.classList.add('still');canvas.style.background='center / cover no-repeat url(assets/sentry.webp)'}
 function resize(){
   w=innerWidth;h=home.clientHeight;scale=Math.min(devicePixelRatio||1,1.6);
   mobile=matchMedia('(max-width:720px),(max-aspect-ratio:4/5)').matches;
   storm.width=w*scale;storm.height=h*scale;ctx.setTransform(scale,0,0,scale,0,0);
   glass.width=storm.width;glass.height=storm.height;water.setTransform(scale,0,0,scale,0,0);
   model?.resize(w,h);
   stops=sections.map(s=>s.offsetTop);
   rects=new Map(controls.map(el=>[el,el.getBoundingClientRect()]));
   request()
 }
 function weather(lens){
   ctx.clearRect(0,0,w,h);water.clearRect(0,0,w,h);
   if(v.rain){
     ctx.lineWidth=1;
     for(let i=0;i<(mobile?117:320);i++){
       const [a,b,c,d]=streaks[i],f=(b+v.t*(.43+.92*c))%1;
       const y=f*(h+65)-50,x=(a*w-f*91+50+16*Math.sin(v.t*.57+d*2));
       ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-1.8*c,y+3+26*c*c);
       ctx.strokeStyle='rgba(245,251,255,'+(.11+.39*d*c)+')';ctx.stroke()
     }
     for(const b of beads){
       const rect=rects.get(b.el),f=(b.phase+v.t*b.speed)%1;
       const r=b.r*(.45+f*.7),x=rect.left+b.x*rect.width;
       const y=rect.top+f*rect.height+Math.max(0,f-.91)**2*16800;
       water.fillStyle='#1327334a';water.beginPath();water.ellipse(x,y,r,r*(1+.7*f),0,0,7);water.fill();
       water.fillStyle='#f6ffffd9';water.beginPath();water.arc(x-r*.24,y-r*.5,r*.42,0,7);water.fill()
     }
   }
   if(v.scan){
     const x=lens[0]*w,y=lens[1]*h,a=scanAngle;
     ctx.save();ctx.translate(x,y);ctx.rotate(a);
     const ray=ctx.createLinearGradient(0,0,w*.72,0);
     ray.addColorStop(0,'#f43a2e85');ray.addColorStop(1,'#f9352000');
     ctx.fillStyle=ray;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(w,-w*.12);ctx.lineTo(w,w*.12);ctx.fill();
     ctx.fillRect(0,0,w,1.3);ctx.restore()
   }
 }
 function request(){if(!id&&!document.hidden&&!$('dialog[open]'))id=requestAnimationFrame(tick)}
 function tick(ts){
   id=0;
   const dt=Math.min(.06,(ts-(last||ts-16.7))/1000);last=ts;
   if(!paused)v.t+=dt;
   const y=scrollY;
   let step=0;
   const fades=stops.slice(1).map((top,i)=>{
     const p=clamp((y-stops[i])/(top-stops[i]));
     if(p>.49)step=i+1;
     return smooth((p-.13)/.71)
   });
   const [one,two,three]=fades;
   root.classList.toggle('away',y>.42*h);
   // Keep the new column legible as the figure crosses between sections.
   for(let i=1;i<sections.length;i++){
     const delta=stops[i]-y;
     const sheet=sections[i].firstElementChild;
     const alpha=paused?1:smooth((.84-delta/h)/.58);
     sheet.style.opacity=alpha;
     sheet.style.transform='translateY('+((1-alpha)*28)+'px)';
   }
   document.querySelectorAll('.topline nav a').forEach((a,i)=>{
     if(step===i+1)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')
   });
   v.offset=mobile?0:-.565*one+1.13*two-1.13*three;
   v.base=mobile?-.025:0;
   v.size=mobile?1+.07*one:1+.25*one+.11*(two-three);
   const cover=Math.abs(v.offset)/.565;
   const mask=v.offset>0?'to left':'to right';
   canvas.style.maskImage=mobile||cover<.01?'none':'linear-gradient('+mask+', black 34%,rgba(0,0,0,'+(1-cover)+') 51%)';
   $('.world').style.setProperty('--veil',mobile?one*.88:0);
   if(!model)canvas.style.transform='translateX('+(v.offset*50)+'%)';
   const ease=paused?1:1-Math.exp(-dt*6.9);
   const aim=paused?0:px*.285+Math.sin(v.t*.67)*.041;
   v.turn+=(-.103+.57*one-1.01*two+.95*three+aim+angle-v.turn)*ease;
   v.pitch+=((paused?0:py*.065+Math.cos(v.t*.84)*.009)-v.pitch)*ease;
   const lens=model?.draw(v)||[.5+v.offset*.5,.47];
   if(v.scan){
     const desired=aimAngle===null?scanAngle+dt*.92:Math.atan2((py*.5+.5-lens[1])*h,(px*.5+.5-lens[0])*w);
     const diff=desired-scanAngle;
     scanAngle+=Math.atan2(Math.sin(diff),Math.cos(diff))*(aimAngle===null?1:ease)
   }
   weather(lens);
   if(!paused)request()
 }
 function pointer(e){
   if(!e.isPrimary)return;
   px=e.clientX/w*2-1;py=e.clientY/h*2-1;
   if(v.scan)aimAngle=true;
   if(drag)angle=Math.max(-.88,Math.min(.88,drag.angle+(e.clientX-drag.x)*3.14/w));
   if(drag||v.scan&&paused)request()
 }
 addEventListener('pointermove',pointer,{passive:true});
 home.onpointerdown=e=>{
   if(!e.isPrimary||e.target.closest('a,button'))return;
   drag={x:e.clientX,angle};home.setPointerCapture(e.pointerId);
 };
 home.onlostpointercapture=home.onpointercancel=()=>{drag=null;angle=0;request()};
 document.documentElement.addEventListener('pointerleave',()=>{px=py=0;aimAngle=null});
 function pressed(s,x){$(s).setAttribute('aria-pressed',String(!!x))}
 bind('#day',()=>{v.dark=+!v.dark;root.classList.toggle('night',!!v.dark);pressed('#day',v.dark)});
 bind('#rain',()=>{v.rain=+!v.rain;pressed('#rain',v.rain)});
 bind('#optic',()=>{aimAngle=null;v.scan=!v.scan;pressed('#optic',v.scan)});
 function pause(){
   pressed('#motion',paused);const el=$('#motion');
   el.title=paused?'Resume motion':'Pause motion';el.setAttribute('aria-label',el.title);
   el.querySelector('path').setAttribute('d',paused?'M6 4L19 12L6 20Z':'M9 5v14m6-14v14');
 }
 bind('#motion',()=>{paused=!paused;pause()});pause();
 reduced.addEventListener('change',()=>{paused=reduced.matches;pause();request()});
 for(const button of document.querySelectorAll('[data-dialog]')){
   const dialog=document.getElementById(button.dataset.dialog);
   button.onclick=()=>{dialog.showModal();dialog.scrollTop=0};
   dialog.querySelector('.close').onclick=()=>dialog.close();
   dialog.onclick=e=>{
     const r=dialog.getBoundingClientRect();
     if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close()
   };
   dialog.onclose=request
 }
 addEventListener('resize',resize);addEventListener('scroll',request,{passive:true});
 document.addEventListener('visibilitychange',request);
 resize();document.fonts.ready.then(resize)
})();
