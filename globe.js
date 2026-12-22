(() => {
  'use strict';
  const canvas = document.getElementById('network');
  const ctx = canvas.getContext('2d');
  const base = document.createElement('canvas');
  const surface = base.getContext('2d');
  const marker = document.getElementById('marker');
  const scene = document.querySelector('.globe');
  const {sin,cos,PI,sqrt,hypot} = Math;
  const rad = PI/180, tau = 2*PI;
  const R = 264, middle = 376;
  let seed = 65553;
  const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  // A fixed star field keeps the image still while the routes move.
  const sky = document.createElement('canvas');
  sky.width=1100; sky.height=800;
  const s=sky.getContext('2d');
  for(let i=0;i<1080;i++){
    let x=rand()*1100, y=rand()*800, size=rand()**5*1.45+.42;
    s.fillStyle='rgba(142,202,255,'+(rand()*.75+.17)+')';
    s.fillRect(x,y,size,size);
    if (i%105===0){
      s.fillStyle='rgba(125,193,255,.38)';
      s.fillRect(x-4,y,9,1);s.fillRect(x,y-4,1,9);
    }
  }
  document.querySelector('.sky').style.setProperty('--stars','url('+sky.toDataURL()+')');
  const home = [54,20];
  let lon=home[0],lat=home[1],scale=1;
  let cl,sl,ct,st;
  const roll = -.14, cr=cos(roll), sr=sin(roll);
  function sphere(lng,latitude,r=R) {
    const a=lng*rad, b=latitude*rad;
    return [sin(a)*cos(b)*r,sin(b)*r,cos(a)*cos(b)*r];
  }
  function project(p){
    const x=cl*p[0]-sl*p[2], rear=sl*p[0]+cl*p[2];
    const y=st*rear-ct*p[1];
    return [cr*x-sr*y,sr*x+cr*y,st*p[1]+ct*rear];
  }
  const raw = atob(typeof landData==='string'?landData:'');
  const land=[];
  const u16 = i => raw.charCodeAt(i) + raw.charCodeAt(i+1)*256;
  for(let i=0;i<raw.length;i+=4) {
    const pt=sphere(u16(i)*.01-180,u16(i+2)*.01-90);
    land.push([...pt,rand(),rand()]);
  }
  const locations = [
    [78.04,15.83],[-.1,51.5],[139.7,35.7],[103.8,1.35],[18.42,-33.93],[-17.46,14.7],
    [31.2,30.05],[55.3,25.27],[90.4,23.8],[37.6,55.75],[116.4,39.9],[151,-33.86],
    [36.82,-1.29],[-74,40.7],[-46.63,-23.5],[-122.4,37.8],[28.98,41],[106.83,-6.18],
    [72.88,19.07],[77.2,28.61],[-99.13,19.43],[-70.66,-33.45],[-123.1,49.28],[126.98,37.56]
  ];
  const nodes=locations.map(p=>sphere(...p));
  const cities=['Kurnool, IN','London','Tokyo','Singapore','Cape Town','Dakar','Cairo','Dubai','Dhaka','Moscow','Beijing','Sydney','Nairobi','New York','São Paulo','San Francisco','Istanbul','Jakarta','Mumbai','New Delhi','Mexico City','Santiago','Vancouver','Seoul'];
  let selected=0;
  const label=marker.querySelector('span');
  const connections = [[1,0,65],[0,3,45],[0,2,68],[0,4,74],[0,7,26],[1,2,98],[4,12,37],
    [6,5,39],[6,16,27],[7,12,48],[3,11,57],[10,9,47],[1,13,68],[5,14,91],[2,17,54],
    [4,14,84],[14,21,34],[13,14,64],[13,15,63],[15,20,45],[15,2,98],[20,21,51],[13,22,51],
    [3,10,34],[9,7,33],[1,5,50],[16,18,49],[23,2,28],[18,19,22],[19,8,23],[12,3,57]];
  const routes = connections.map(([i,j,alt],k) => {
    const a=nodes[i], b=nodes[j], points=[];
    for(let n=0;n<=100;n++) {
      const t=n/100,v=a.map((x,k)=>x*(1-t)+b[k]*t);
      const size=(R+alt*4*t*(1-t))/hypot(...v);
      points.push(v.map(x=>x*size));
    }
    return {points, speed:.14+rand()*.19, phase:rand(), main:k<5};
  });
  const lines=[];
  for(let i=-75;i<=75;i+=15)lines.push(Array.from({length:181},(_,n)=>sphere(n*2-180,i)));
  for(let i=0;i<360;i+=15)lines.push(Array.from({length:91},(_,n)=>sphere(i,n*2-90)));
  const dust=Array.from({length:1700},()=>{
    const a=rand()*tau, d=R+rand()**1.75*100;
    return [cos(a)*d,sin(a)*d,rand()**3*1.7+.38,rand()*(R+100-d)/108];
  });
  const circle=(c,x,y,r,fill) => { c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill(); };
  function glow(c,x,y,r,stops) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    for(const [where,color] of stops)g.addColorStop(where,color);
    circle(c,x,y,r,g);
  }
  function startContext(c) {
    c.setTransform(scale,0,0,scale,scale*middle,scale*middle);
  }
  function paths(c,arr,color,width){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();
    let connected=false;
    for(const p of arr){
      if(!p){connected=false;continue;}
      if(connected)c.lineTo(p[0],p[1]);
      else c.moveTo(p[0],p[1]);
      connected=true;
    }
    c.stroke();
  }
  const dotColors = ['#0b3966','#0e477e','#12548d','#1861a4','#1b72ba','#2786d4','#3299e5','#43aff5','#5dc8ff','#82deff','#cdf5ff'];
  function build(){
    cl=cos(lon*rad);sl=sin(lon*rad);ct=cos(lat*rad);st=sin(lat*rad);
    const c=surface;
    startContext(c);
    c.clearRect(-middle,-middle,2*middle,2*middle);
    glow(c,0,0,375,[[0,'#096aff44'],[.7,'#0679ff47'],[.79,'#1867ff11'],[1,'#0a52ff00']]);
    c.fillStyle='#71caff';
    for(const [x,y,w,a] of dust){c.globalAlpha=a*.8;c.fillRect(x,y,w,w);}
    c.globalAlpha=1;
    // Faint orbital paths, behind the sphere.
    for(const [tilt,ry] of [[-.48,119],[.73,186],[-1.16,247]]){
      c.beginPath();c.ellipse(0,0,349,ry,tilt,0,tau);c.lineWidth=.72;c.strokeStyle='#6aafff36';c.stroke();
    }
    c.save();
    c.beginPath();c.arc(0,0,R,0,tau);c.clip();
    const ocean=c.createLinearGradient(-100,-240,60,260);
    ocean.addColorStop(0,'#092a54');ocean.addColorStop(.45,'#05172f');ocean.addColorStop(1,'#020919');
    c.fillStyle=ocean;c.fillRect(-R,-R,2*R,2*R);
    glow(c,-90,-140,315,[[0,'#0b42854b'],[1,'#092f6300']]);
    for(const line of lines)paths(c,line.map(p=>{const q=project(p);return q[2]>0?q:null;}),'#398ada47',.67);
    const groups=dotColors.map(()=>[]);
    for(const p of land) {
      const [x,y,z]=project(p);
      if(z<0)continue;
      const tone=4.85-3.35*y/R-1.15*x/R+1.8*(1-z/R)+3.7*(p[3]-.5)+.67*sin(x*.036)*cos(y*.028);
      const bucket=Math.min(10,Math.max(0,Math.floor(tone)));
      groups[bucket].push(x,y,(.81+.53*p[4])*(.73+.32*z/R));
    }
    groups.forEach((group,n)=>{
      c.beginPath();
      for(let i=0;i<group.length;i+=3){
        c.moveTo(group[i]+group[i+2],group[i+1]);
        c.arc(group[i],group[i+1],group[i+2],0,tau);
      }
      c.fillStyle=dotColors[n];c.fill();
    });
    glow(c,0,0,R,[[0,'#01132b00'],[.72,'#0570ea00'],[.92,'#0083f51e'],[.99,'#158eff56'],[1,'#70ddffb5']]);
    c.restore();
    const rim=c.createLinearGradient(-64,-R,85,R);
    rim.addColorStop(0,'#a1f6ff');rim.addColorStop(.39,'#127afd88');rim.addColorStop(.8,'#085fc133');rim.addColorStop(1,'#1a93f671');
    c.strokeStyle=rim;c.lineWidth=1.4;c.shadowBlur=13*scale;c.shadowColor='#2eb4ff';
    c.beginPath();c.arc(0,0,R,0,tau);c.stroke();c.shadowBlur=0;
    for(const route of routes){
      route.projected=route.points.map(p=>{
        const q=project(p);
        return q[2]>0||q[0]**2+q[1]**2>=R**2?q:null;
      });
      paths(c,route.projected,route.main?'#54d6ffde':'#49aaff99',route.main?1.4:1.08);
    }
    nodes.forEach((node,i)=>{
      const [x,y,z]=project(node);
      if(i===selected){
        marker.hidden=z<40;
        marker.classList.toggle('flipped',x>R*.48);
        marker.style.left=(.5+x/(2*middle))*100+'%';
        marker.style.top=(.5+y/(2*middle))*100+'%';
      }
      if(z<0)return;
      const size=i===selected?5:i<7?3.4:2.4;
      glow(c,x,y,size*6,[[0,'#ecfdff'],[.15,'#54e7ffec'],[.36,'#17b5ff9e'],[1,'#0073ff00']]);
      circle(c,x,y,size,'#f1ffff');
      c.strokeStyle=i!==selected?'#52d9ff99':'#9bfaff';c.lineWidth=i!==selected ? .8 : 1.4;
      c.beginPath();c.arc(x,y,size*2.35,0,tau);c.stroke();
    });
  }
  let elapsed=0, last=0,frame=0,visible=false;
  let flight=null;
  // Travel along the shorter arc when returning from a dragged position.
  function center(id=0) {
    selected=id;
    label.textContent=cities[id];
    const goal=id?locations[id]:home;
    const delta=(((goal[0]-lon)%360+540)%360)-180;
    if(portfolioMotion.paused || (Math.abs(delta)<.1 && Math.abs(goal[1]-lat)<.1)) {
      rotate(...goal);
      return;
    }
    flight={from:lon, north:lat, delta, duration:720, time:0,goal};
  }
  function travel(dt) {
    const f=flight;
    f.time+=dt;
    const t=Math.min(1,f.time/f.duration);
    const k=1-(1-t)**3;
    lon=f.from+f.delta*k;
    lat=f.north+(f.goal[1]-f.north)*k+Math.sin(Math.PI*k)*3;
    if(t===1){flight=null;[lon,lat]=f.goal;}
    build();
  }
  function paint(){
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(base,0,0);
    startContext(ctx);
    for(const route of routes){
      const t=(elapsed*route.speed+route.phase)%1;
      const at=Math.floor(t*100), p=route.projected[at],next=route.projected[at+1];
      if(!p||!next)continue;
      const frac=t*100-at,x=p[0]+(next[0]-p[0])*frac,y=p[1]+(next[1]-p[1])*frac;
      const tail=route.projected.slice(Math.max(0,at-13),at+1);
      const start=tail.find(Boolean);
      if(!start)continue;
      const g=ctx.createLinearGradient(start[0],start[1],x,y);
      g.addColorStop(0,'#20a3ff00');g.addColorStop(.9,'#60edff');g.addColorStop(1,'#fff');
      paths(ctx,[...tail,[x,y]],g,route.main?2.1:1.5);
      glow(ctx,x,y,7,[[0,'#b4faff'],[1,'#0cbaff00']]);
      circle(ctx,x,y,1.48,'#eaffff');
    }
    const [x,y,z]=project(nodes[selected]);
    if(z>0){
      const k=(elapsed*.5)%1;
      ctx.beginPath();ctx.arc(x,y,12+16*k,0,tau);ctx.lineWidth=1.5;
      ctx.strokeStyle='rgba(121,247,255,'+(1-k)*.85+')';ctx.stroke();
    }
  }
  function resize(){
    const width=scene.clientWidth;
    if(!width)return;
    const pixels=Math.min(1600,Math.round(width*Math.max(1.45,devicePixelRatio)));
    if(pixels===base.width&&canvas.width===pixels)return;
    scale=pixels/(2*middle);
    canvas.width=canvas.height=base.width=base.height=pixels;
    build();paint();
  }
  function tick(t){
    if(!last)last=t;
    const dt=t-last;
    if(dt>=32){
      elapsed+=Math.min(dt,80)/1000;
      last=t;
      if(flight) travel(Math.min(dt,120));
      paint();
    }
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(frame);
    last=0;
    if(portfolioMotion.paused && flight) rotate(...flight.goal);
    if(!portfolioMotion.paused && visible && !document.hidden && !document.querySelector('dialog[open]') && !document.body.classList.contains('figure-only')) frame=requestAnimationFrame(tick);
  }
  document.addEventListener('motionchange',sync);
  document.addEventListener('globevisibility',sync);
  document.addEventListener('visibilitychange',sync);
  document.querySelectorAll('dialog').forEach(d=>new MutationObserver(sync).observe(d,{attributes:true,attributeFilter:['open']}));
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(canvas);
  new ResizeObserver(resize).observe(scene);
  function rotate(a,b){flight=null;lon=a%360;lat=Math.min(72,Math.max(-72,b));build();paint();}
  document.getElementById('reset').onclick=()=>center();
  document.getElementById('city').onclick=()=>center((selected+1)%nodes.length);
  function cityAt(e){
    const b=canvas.getBoundingClientRect();
    const u=((e.clientX-b.left)/b.width-.5)*2*middle;
    const v=((e.clientY-b.top)/b.height-.5)*2*middle;
    let near=-1,best=e.pointerType==='touch'?44:24;
    nodes.forEach((node,i)=>{
      const [x,y,z]=project(node),d=hypot(u-x,v-y);
      if(z>0&&d<best){near=i;best=d;}
    });
    return near;
  }
  canvas.onkeydown=e=>{
    const delta={ArrowRight:[-10,0],ArrowLeft:[10,0],ArrowUp:[0,-8],ArrowDown:[0,8]};
    if(e.key==='Home'){e.preventDefault();center();}
    if(!delta[e.key])return;
    e.preventDefault();rotate(lon+delta[e.key][0],lat+delta[e.key][1]);
  };
  let drag=null,pending=0;
  canvas.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;
    flight=null;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,lon,lat,id:e.pointerId};
  };
  canvas.onpointermove=e=>{
    if(!drag){
      canvas.style.cursor=canvas.dataset.mode==='globe'&&cityAt(e)>=0?'pointer':'';
      return;
    }
    if(!drag||drag.id!==e.pointerId)return;
    if(hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
    const k=180/scene.clientWidth;
    const a=drag.lon-(e.clientX-drag.x)*k, b=drag.lat+(e.clientY-drag.y)*k;
    cancelAnimationFrame(pending);pending=requestAnimationFrame(()=>rotate(a,b));
  };
  canvas.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId||hypot(e.clientX-drag.x,e.clientY-drag.y)>6)return;
    const id=cityAt(e);
    if(id>=0){cancelAnimationFrame(pending);center(id);}
  };
  canvas.onlostpointercapture=()=>{drag=null};
  resize();sync();
})();
