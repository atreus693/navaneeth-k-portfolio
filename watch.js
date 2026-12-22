(()=>{
 const $=s=>document.querySelector(s);
 const canvas=$('#render'),storm=$('#storm'),ctx=storm.getContext('2d');
 const root=document.body,home=$('#home'),sections=[...document.querySelectorAll('main>section')];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const v={dark:0,rain:1,scan:false,t:0,offset:0,base:0,size:1,turn:-.11,pitch:0};
 let model,w,h,scale,mobile,paused=reduced.matches,id=0,last=0,px=0,py=0,drag=null,angle=0,stops=[];
 const panel=$('#scanner'),mini=$('#mini'),options=$('#options');
 let scanAt=Infinity,automatic=true,rotate=null,azimuth=-50,miniDraw,scanRect;
 let targetX=0,targetY=0;
 function rotateScan(degrees){
   azimuth=Math.round(((degrees+540)%360+360)%360-180);
   $('#degrees').textContent=azimuth+'°';mini.setAttribute('aria-valuenow',azimuth);
   panel.style.setProperty('--tick',((azimuth+180)/3.6)+'%');
   miniDraw?.(azimuth)
 }
 function scan(on){
   v.scan=on;pressed('#optic',on);automatic=false;
   if(on){
     if(!miniDraw&&model){
       try{miniDraw=model.instrument(mini)}catch(e){console.warn('Using still scan',e)}
     }
     // Pre-rendered poses let visitors rotate the scan without WebGL.
     if(!miniDraw){
       mini.style.background='url(assets/scan-poses.webp) no-repeat 0 0 / 600% 600%';
       miniDraw=degrees=>{
         const frame=Math.round((degrees+180)/10)%36;
         mini.style.backgroundPosition=(frame%6)*20+'% '+Math.floor(frame/6)*20+'%'
       }
     }
     panel.hidden=false;scanRect=panel.getBoundingClientRect();rotateScan(azimuth);
     scanAt=paused?v.t-2:v.t;
   }
   if(!on)rotate=null;
   panel.hidden=!on;root.classList.toggle('scanning',on);
   request()
 }
 panel.onpointerdown=e=>{
   if(!e.isPrimary)return;
   panel.setPointerCapture(e.pointerId);
   rotate={x:e.clientX,initial:azimuth}
 };
 panel.onpointermove=e=>{
   if(rotate&&e.isPrimary)rotateScan(rotate.initial+(e.clientX-rotate.x)*360/scanRect.width)
 };
 panel.onlostpointercapture=panel.onpointercancel=()=>rotate=null;
 mini.onkeydown=e=>{
   if(!['ArrowRight','ArrowLeft','Home'].includes(e.key))return;
   e.preventDefault();rotateScan(e.key==='Home'?-50:azimuth+(e.key==='ArrowRight'?5:-5))
 };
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
 const beads=controls.flatMap((el,i)=>Array.from({length:i===1?15:8},()=>({el,x:.09+rand()*.82,phase:rand(),speed:.07+.08*rand(),r:.85+2*rand()})));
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
   if(v.scan)scanRect=panel.getBoundingClientRect();
   request()
 }
 // The optical readout starts with a short strike above the glass. Both rays
 // follow the projected lens positions as the head pitches towards the panel.
 function trace(eyes,age){
   const {left:x,top:y,width:b,height:d}=scanRect;
   const progress=smooth((age-.545)/1.31);
   panel.style.setProperty('--progress',progress);
   if(age>=1.87)return;
   const top=y-53*(1-smooth((age-.31)/.2))+d*progress;
   const cx=x+b*.5;
   const span=b*.465*smooth(age/.59);
   water.save();
   water.globalAlpha=smooth(age/.09)*(1-smooth((age-1.69)/.15));
   function beam(x0,y0,x1,y1,width){
     water.beginPath();water.moveTo(x0,y0);water.lineTo(x1,y1);
     water.shadowColor='#ff001a';water.shadowBlur=10;
     water.lineWidth=width*4.3;water.strokeStyle='#ff1c4026';water.stroke();
     water.lineWidth=width*1.95;water.strokeStyle='#ff153b9c';water.stroke();
     water.lineWidth=width;water.strokeStyle='#fffbef';water.stroke()
   }
   for(let i=0;i<2;i++){
     const ax=eyes[i][0]*w,ay=eyes[i][1]*h;
     const dest=cx+(i?1:-1)*span*.24;
     const ray=water.createLinearGradient(ax,ay,dest,top);
     ray.addColorStop(0,'#ff214100');ray.addColorStop(1,'#ff274b29');
     water.shadowColor="transparent";water.fillStyle=ray;water.beginPath();water.moveTo(ax,ay);
     water.lineTo(cx-span*.65,top);water.lineTo(cx+span*.65,top);water.fill();
     beam(ax,ay,dest,top,1.15);
     const star=water.createRadialGradient(ax,ay,0,ax,ay,17);
     star.addColorStop(0,'white');star.addColorStop(.1,'#fff');star.addColorStop(.2,'#ff122f');star.addColorStop(1,'#ff153100');
     water.shadowColor="transparent";water.fillStyle=star;water.fillRect(ax-18,ay-18,36,36);
     water.fillStyle='#ff213e8c';water.fillRect(ax-32,ay,64,1)
   }
   beam(cx-span,top,cx+span,top,2.25);
   water.restore()
 }
 function weather(lens){
   ctx.clearRect(0,0,w,h);water.clearRect(0,0,w,h);
   if(v.rain){
     ctx.lineCap='round';
     for(let i=0;i<(mobile?104:287);i++){
       const [a,b,c,d]=streaks[i],f=(b+v.t*(.58+1.1*c))%1;
       const y=f*(h+137)-100,x=a*(w+.19*h)-f*.19*h;
       const len=(.011+.076*c*c)*h;
       ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-.177*len,y+len);
       ctx.lineWidth=.42+1.17*c*c;
       ctx.strokeStyle='rgba(255,255,255,'+(.055+.41*d*c)+')';ctx.stroke();
       if(c>.91){ctx.strokeStyle='#ffffff12';ctx.lineWidth=4;ctx.stroke()}
     }
     for(const b of beads){
       const rect=rects.get(b.el),f=(b.phase+v.t*b.speed)%1;
       if(!rect.width||b.el.hidden)continue;
       const r=b.r*(.51+f*.67),x=rect.left+b.x*rect.width;
       const y=rect.top+Math.min(1,Math.max(0,(f-.39)*1.95))*rect.height+Math.max(0,f-.91)**2*31800;
       water.fillStyle='#1327334a';water.beginPath();water.ellipse(x,y,r,r*(1+.7*f),0,0,7);water.fill();
       water.fillStyle='#f6ffffd9';water.beginPath();water.arc(x-r*.24,y-r*.5,r*.42,0,7);water.fill()
     }
   }
   if(v.scan)trace(lens,v.t-scanAt);
 }
 function request(){if(!id&&!document.hidden&&!$('dialog[open]'))id=requestAnimationFrame(tick)}
 function tick(ts){
   id=0;
   const dt=Math.min(.25,(ts-(last||ts-16.7))/1000);last=ts;
   if(!paused)v.t+=dt;
   const y=scrollY;
   if(!paused&&automatic&&v.t>3.68&&y<h*.08)scan(true);
   if(v.scan&&y>.14*h)scan(false);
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
   v.offset=(mobile?0:.043)*(1-one)+(mobile?0:-.565*one+1.13*two-1.13*three);
   v.base=(mobile?.125:.282)*(1-one)+.048*one;
   v.size=mobile?1:1-.086*one+.07*(two-three);
   const cover=clamp(Math.abs(v.offset)*one/.565);
   const mask=v.offset>0?'to left':'to right';
   canvas.style.maskImage=mobile||cover<.01?'none':'linear-gradient('+mask+', black 34%,rgba(0,0,0,'+(1-cover)+') 51%)';
   $('.world').style.setProperty('--veil',mobile?one*.88:0);
   if(!model)canvas.style.transform='translateX('+((v.offset-.043*(1-one))*50)+'%)';
   const age=v.t-scanAt;
   const tracking=v.scan&&age<1.87&&!paused?smooth(age/.23)*(1-smooth((age-1.48)/.36)):0;
   const ease=paused?1:1-Math.exp(-dt*7.8);
   px+=(targetX-px)*(1-Math.exp(-dt*13));
   py+=(targetY-py)*(1-Math.exp(-dt*13));
   const aim=paused?-.118:-.117+.536*px+.012*Math.sin(v.t*1.14);
   const look=aim+(.241-aim)*tracking;
   v.turn+=(look+.55*one-.94*two+.86*three+angle-v.turn)*ease;
   v.pitch+=((paused?0:.139*py*(1-tracking)+.018*tracking+.004*Math.cos(v.t*1.01))-v.pitch)*ease;
   const lens=model?model.draw(v):stillLenses();
   weather(lens);
   if(!paused)request()
 }
 // The cover image uses background-size:cover. Keep both beams anchored
 // to its eyes when a tall or wide viewport crops the image.
 function stillLenses(){
   const height=mobile?h:Math.max(h,w*998/1920);
   const width=height*1920/998;
   return [-.0505,.056].map(x=>[.5+x*width/w,.5-.279*height/h])
 }
 function pointer(e){
   if(!e.isPrimary)return;
   targetX=e.clientX/w*2-1;targetY=e.clientY/h*2-1;
   if(drag)angle=Math.max(-.88,Math.min(.88,drag.angle+(e.clientX-drag.x)*3.14/w));
   if(drag||v.scan&&paused)request()
 }
 addEventListener('pointermove',pointer,{passive:true});
 home.onpointerdown=e=>{
   if(!e.isPrimary||e.target.closest('a,button'))return;
   drag={x:e.clientX,angle};home.setPointerCapture(e.pointerId);
 };
 home.onlostpointercapture=home.onpointercancel=()=>{drag=null;angle=0;request()};
 document.documentElement.addEventListener('pointerleave',()=>{targetX=targetY=0});
 function pressed(s,x){$(s).setAttribute('aria-pressed',String(!!x))}
 function forecast(){
   $('#weather span').textContent=(v.dark?'Night':'Afternoon')+' · '+(v.rain?'Rain':'Clear')
 }
 function toggleMenu(open){
   options.hidden=!open;
   $('#weather').setAttribute('aria-expanded',open);
   rects=new Map(controls.map(el=>[el,el.getBoundingClientRect()]))
 }
 bind('#weather',()=>toggleMenu(options.hidden));
 document.addEventListener('pointerdown',e=>{if(!options.hidden&&!e.target.closest('#weather,#options'))toggleMenu(false)});
 addEventListener('keydown',e=>{
   if(e.key!=='Escape'||$('dialog[open]'))return;
   if(!options.hidden){toggleMenu(false);$('#weather').focus()}
   else if(v.scan)scan(false)
 });
 bind('#day',()=>{v.dark=+!v.dark;root.classList.toggle('night',!!v.dark);pressed('#day',v.dark);forecast()});
 bind('#rain',()=>{v.rain=+!v.rain;pressed('#rain',v.rain);forecast()});
 bind('#optic',()=>{
   if(!v.scan&&scrollY>.14*h)window.scrollTo({top:0,behavior:'instant'});
   scan(!v.scan)
 });
 function pause(){
   if(paused&&v.scan)scanAt=v.t-2;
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
