// The sentry is built from turned profiles, curved armour plates and machined rings.
function buildSentry(canvas){
 const T=THREE,PI=Math.PI,{sin,cos}=Math;
 const opts={alpha:true,antialias:true,preserveDrawingBuffer:false};
 const context=canvas.getContext('webgl2',opts)||canvas.getContext('webgl',opts);
 if(!context)return null;
 const renderer=new T.WebGLRenderer({canvas,context,...opts});
 const world=new T.Scene(),camera=new T.OrthographicCamera(-4,4,2.5,-2.5,.1,40);
 camera.position.z=12;
 function group(parent){const g=new T.Group();parent.add(g);return g}
 const body=group(world),head=group(body),hat=group(head);
 const night={value:0},beam={value:-4};
 let seed=63;
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const pixels=new Uint8Array(256*256*4);
 for(let i=0;i<pixels.length;i+=4){pixels[i]=rand()*255;pixels[i+1]=rand()*255;pixels[i+2]=rand()*255;pixels[i+3]=255}
 const noise=new T.DataTexture(pixels,256,256);noise.wrapS=noise.wrapT=T.RepeatWrapping;
 noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipmapLinearFilter;noise.generateMipmaps=true;noise.needsUpdate=true;
 function metal(tone,polish,fabric=0){
   return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{night,beam,noise:{value:noise},tone:{value:tone},polish:{value:polish},fabric:{value:fabric}},
    vertexShader:`
      varying vec3 normalV,pos,local;
      void main(){
        normalV=normalMatrix*normal;local=position;
        vec4 point=vec4(position,1.);
        #ifdef USE_INSTANCING
          point=instanceMatrix*point;
        #endif
        pos=(modelViewMatrix*point).xyz;
        gl_Position=projectionMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      uniform float night,beam,tone,polish,fabric;
      uniform sampler2D noise;
      varying vec3 normalV,pos,local;
      void main(){
        vec3 n=normalize(normalV);if(n.z<0.)n=-n;
        vec2 uv=(local.xy+vec2(.39,.14)*local.z);
        vec3 grain=texture2D(noise,uv*1.8).rgb-.5;
        float patina=texture2D(noise,uv*.073).r;
        float line=texture2D(noise,uv*vec2(.69,.009)).r;
        n=normalize(n+(grain*.033+vec3(line-.5,patina-.5,.0)*.039)*(1.1-polish*.39));
        vec3 r=reflect(vec3(0.,0.,-1.),n);
        float rim=pow(1.-n.z,3.);
        float key=pow(max(0.,dot(n,normalize(vec3(-.52,.75,.41)))),2.);
        float edge=pow(max(0.,dot(n,normalize(vec3(.8,.32,.22)))),2.);
        float sky=smoothstep(-.20,.45,r.y)*(.23+.77*abs(r.x));
        float strip=exp(-pow(abs(r.x+.74)*8.,2.))*.48+exp(-pow(abs(r.x-.91)*14.,2.))*.62;
        strip*=smoothstep(-.58,.03,r.y);
        float band=exp(-abs(r.y-.18)*15.)*(.3+.6*abs(r.x));
        float shine=(strip+sky*.42+band*.25+rim*.61)*polish;
        float shadow=mix(.51,1.,smoothstep(.25,1.17,pos.y));
        if(pos.y<1.07)shadow=1.-.61*smoothstep(.45,1.07,pos.y);
        float grainLight=.86+.21*patina+.34*grain.x+.115*line;
        float base=tone*(.48+.71*key+.60*edge+.24*n.y);
        vec3 color=vec3(.85,.955,1.)*(base+shine)*grainLight*shadow;
        color+=vec3(.043,.065,.078)*edge;
        color+=vec3(.09,.026,.03)*smoothstep(.6,1.,-r.x)*polish;
        if(fabric>.5)color*=.91+.23*grain.y;
        color*=mix(vec3(1.),vec3(.49,.68,.85),night);
        color+=night*vec3(.48,.069,.059)*max(0.,-n.x)*(.22+rim);
        color+=vec3(.65,.026,.007)*exp(-abs(pos.y-beam)*32.);
        gl_FragColor=vec4(color,1.);
      }`});
 }
 const lacquer=metal(.105,.76),carbon=metal(.079,.35),edge=metal(.29,.82),gun=metal(.18,.6),
 black=metal(.035,.06),cloth=metal(.088,.095,1),rubber=metal(.063,.18),stitch=metal(.19,.22,1);
 function solid(col){return new T.MeshBasicMaterial({color:col,side:T.DoubleSide})}
 const red=solid(0xff1f27),ruby=solid(0x740910),white=solid(0xffc4a9),ink=solid(0x090c0e);
 function mesh(parent,geo,mat,x=0,y=0,z=0){
  const obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);parent.add(obj);return obj
 }
 function box(parent,x,y,z,w,h,d,mat){return mesh(parent,new T.BoxGeometry(w,h,d),mat,x,y,z)}
 function grid(parent,U,V,get,mat){
  const pos=[],tri=[];
  for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
    pos.push(...get(i/U,j/V));
    if(i<U&&j<V){const a=j*(U+1)+i,b=a+U+1;tri.push(a,a+1,b,b,a+1,b+1)}
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(tri);geo.computeVertexNormals();
  return mesh(parent,geo,mat)
 }
 function lathe(parent,rows,mat,segments=120){
  return grid(parent,segments,rows.length-1,(u,v)=>{
   const [y,x,z=x,offset=0]=rows[Math.round(v*(rows.length-1))],a=2*PI*u;
   return [sin(a)*x,y,cos(a)*z+offset]
  },mat)
 }
 const tube=(parent,points,width,mat,n=24)=>mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),n,width,7,false),mat);
 function disk(parent,x,y,z,r,d,mat,side=false){
   const o=mesh(parent,new T.CylinderGeometry(r,r,d,r>.12?64:16),mat,x,y,z);
   if(side)o.rotation.z=PI/2;else o.rotation.x=PI/2;
   return o
 }
 function ring(parent,x,y,z,r,t,mat,side=false){
   const o=mesh(parent,new T.TorusGeometry(r,t,9,64),mat,x,y,z);if(side)o.rotation.y=PI/2;return o
 }
 function panel(points,z,mat,curve=.44,bevel=.012,parent=head){
   const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));shape.closePath();
   const geo=new T.ExtrudeGeometry(shape,{depth:.026,bevelSegments:3,bevelThickness:bevel,bevelSize:bevel});
   const a=geo.attributes.position;
   for(let i=0;i<a.count;i++)a.setZ(i,a.getZ(i)-curve*a.getX(i)**2);
   geo.computeVertexNormals();return mesh(parent,geo,mat,0,0,z)
 }
 // Broad sloping shell with a rolled lip and concentric lacquer seams.
 const peak=r=>1.024+1.002*(1-Math.pow(r/4.14,.77));
 const cap=Array.from({length:54},(_,i)=>{let r=.015+4.125*i/53;return [peak(r),r]});
 lathe(hat,[...cap,[1.013,4.16],[.99,4.16],[.971,4.13],[.965,4.08],[1.38,.05]],carbon,196);
 for(const r of [.25,.31,.44,1.02,2.43,3.73,3.98,4.11,4.145]){
   lathe(hat,[[peak(r)+.009,r-.013],[peak(r)+.018,r],[peak(r)-.008,r+.008]],r>4?gun:rubber,180)
 }
 lathe(hat,[[1.06,4.027],[1.035,4.14],[1.022,4.16],[1,4.16]],lacquer,196);
 // Radial flutes catch strips of sky along the brim.
 grid(hat,1152,14,(u,v)=>{
   const r=.28+v*3.82,a=2*PI*u;
   const h=peak(r)+.003+.008*Math.pow(.5+.5*cos(144*a),3);
   return [r*sin(a),h,r*cos(a)]
 },carbon);
 hat.rotation.x=-.017;hat.rotation.z=.024;
 // Inner shell, gasket, neck and fluted collar.
 lathe(head,[[-1.12,.24,.41,.23],[-.95,.53,.60,.11],[-.57,.76,.76,.03],[-.1,.92,.85],[.55,1,.91],[1.09,.969,.9],[1.36,.72]],black);
 lathe(body,[[-2.6,.72],[-.7,.51]],gun);
 for(let i=0;i<12;i++)lathe(body,[[-1.99+i*.094,.60],[-1.95+i*.094,.64],[-1.92+i*.094,.59]],carbon,56);
 function collar(a,v){
   const front=Math.max(0,cos(a)),notch=Math.pow(front,6);
   const r=1.32+.37*(1-v)**5+2.95*v**4+.032*cos(a*98);
   const y=-.29-2.78*v+.242*sin(a+.19)*(1-v)-1.15*notch*(1-v)**1.5;
   return [r*sin(a),y,r*.69*cos(a)-.27]
 }
 grid(body,784,44,(u,v)=>collar(u*PI*2,v),cloth);
 for(let i=0;i<3;i++){
  const path=Array.from({length:145},(_,k)=>collar(2*PI*k/144,.003+i*.014));
  tube(body,path,i?.007:.019,i?rubber:stitch,288)
 }
 // Chin shell with a folded centre and a bevel around its lower edge.
 const jaw=[[-1.13,.176,.818],[-1.08,.258,.899],[-.99,.358,.966],[-.83,.472,1.018],[-.54,.654,1.048],[-.29,.766,1.035],[.01,.875,.99],[.08,.894,.985]];
 grid(head,80,jaw.length-1,(u,v)=>{
   const [y,w,d]=jaw[Math.round(v*(jaw.length-1))],k=u*2-1;
   return [k*w,y+.09*k*k,d-.46*Math.abs(k)**1.61-.025*Math.abs(k)]
 },lacquer);
 panel([[-.81,.71],[-.94,.62],[-.79,.306],[-.594,.246],[.594,.246],[.79,.306],[.94,.62],[.81,.71],[.67,1.088],[-.67,1.088]],.96,carbon,.47);
 panel([[-.68,.63],[-.55,.368],[0,.326],[.55,.368],[.68,.63],[.59,1.07],[-.59,1.07]],1.004,lacquer,.39);
 for(const s of [-1,1]){
   const mirrored=(pts,z,mat,c=.48,b=.011)=>panel(pts.map(([x,y])=>[x*s,y]),z,mat,c,b);
   // Layered temple housings, rotary couplers and fasteners.
   for(const [x,r,depth,mat] of [[.93,.385,.32,rubber],[1.066,.35,.1,gun],[1.115,.317,.08,black],[1.159,.242,.04,lacquer],[1.183,.147,.034,gun],[1.204,.085,.016,black]]){
     disk(head,s*x,.277,.012,r,depth,mat,true)
   }
   ring(head,s*1.158,.277,.012,.288,.017,edge,true);
   ring(head,s*1.208,.277,.012,.071,.012,gun,true);
   for(let k=0;k<10;k++)disk(head,s*1.162,.277+.27*cos(k*.628),.012+.27*sin(k*.628),.014,.017,black,true);
   mirrored([[.47,.268],[.672,.34],[.876,.658],[.963,.53],[.915,.31],[.69,.119],[.516,.154]],1.026,gun);
   mirrored([[.135,.517],[.567,.697],[.467,.481],[.179,.409]],1.048,black);
   mirrored([[.22,.522],[.505,.628],[.437,.543],[.234,.474]],1.086,rubber);
   mirrored([[.874,.249],[.656,.034],[.38,-.048],[.259,-.225],[.163,-.779],[.355,-.932],[.718,-.549],[.86,-.213]],.99,carbon,.50);
   mirrored([[.829,.138],[.692,-.026],[.507,-.098],[.346,-.442],[.263,-.742],[.52,-.565],[.742,-.29]],1.018,black,.51);
   mirrored([[.778,.048],[.642,-.108],[.498,-.219],[.333,-.677],[.571,-.454],[.704,-.238]],1.046,gun,.51);
   mirrored([[.913,.197],[.868,-.225],[.671,-.617],[.323,-1.015],[.175,-1.098],[.263,-.857],[.543,-.625],[.784,-.213]],1.019,gun,.55);
   mirrored([[.165,-.82],[.207,-.559],[.305,-.183],[.421,-.091],[.314,-.295],[.237,-.754]],1.066,rubber,.5);
   mirrored([[.292,-.843],[.435,-.714],[.68,-.473],[.51,-.718],[.314,-.928]],1.036,black,.45);
   for(let k=0;k<6;k++){
     const x=.449+k*.045,y=-.46+.062*k;
     mirrored([[x,y],[x+.034,y+.106],[x+.043,y+.095],[x+.012,y-.008]],1.101,black,.54,.002)
   }
   for(const [x,y,z] of [[.823,.317,.757],[.728,-.114,.797],[.602,-.55,.898],[.308,-.911,1.01],[.458,.788,.96],[.148,-.827,1.044]]){
     disk(head,s*x,y,z,.026,.015,black);ring(head,s*x,y,z+.012,.017,.004,edge);disk(head,s*x,y,z+.014,.01,.009,gun);
   }
   tube(head,[[s*.86,.75,.45],[s*1.008,.578,.34],[s*1.011,.045,.39],[s*.784,-.412,.584]],.026,carbon)
 }
 // Recessed optical assembly.
 function slot(w,y,h,z,m,bevel=.009){
    return panel([[-w,y+h],[w,y+h],[w*.84,y-h],[-w*.84,y-h]],z,m,.08,bevel)
 }
 slot(.51,.192,.12,1.042,gun);slot(.481,.192,.096,1.089,black);slot(.425,.192,.071,1.135,ruby,.005);
 slot(.402,.191,.063,1.151,ink,.003);
 box(head,0,.198,1.19,.693,.021,.013,red);box(head,0,.199,1.2,.537,.005,.012,white);
 for(let i=-10;i<=10;i++)box(head,i*.034,.195,1.202,.002,.029,.003,ruby);
 panel([[-.176,-.927],[.176,-.927],[.118,-1.155],[-.118,-1.155]],.967,black,.4);
 box(head,0,-.919,1.018,.257,.043,.05,gun);
 for(let i=-3;i<4;i++)box(head,i*.029,-.919,1.049,.01,.017,.012,black);
 // Draw like materials together, retaining separate head and brim pivots.
 for(const parent of [body,head,hat]){
   const batches=new Map();
   for(const obj of [...parent.children]){
     if(!obj.isMesh)continue;
     obj.updateMatrix();
     const g=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry;
     g.applyMatrix4(obj.matrix);
     if(!batches.has(obj.material))batches.set(obj.material,[]);
     batches.get(obj.material).push(g);parent.remove(obj)
   }
   for(const [mat,parts] of batches){
     const geo=new T.BufferGeometry();
     for(const attr of ['position','normal']){
       const data=new Float32Array(parts.reduce((n,g)=>n+g.attributes[attr].array.length,0));
       let at=0;for(const g of parts){const d=g.attributes[attr].array;data.set(d,at);at+=d.length}
       geo.setAttribute(attr,new T.BufferAttribute(data,3))
     }
     mesh(parent,geo,mat)
   }
 }
 // Red lens bloom is additive and occluded by the helmet.
 const source=document.createElement('canvas');source.width=256;source.height=64;
 const ctx=source.getContext('2d');ctx.scale(4,1);
 const gradient=ctx.createRadialGradient(32,32,0,32,32,32);
 gradient.addColorStop(0,'#ff4033');gradient.addColorStop(.28,'#ed10108a');gradient.addColorStop(1,'#ff000000');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
 const glow=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(source),blending:T.AdditiveBlending,depthWrite:false}));
 head.add(glow);glow.position.set(0,.195,1.25);glow.scale.set(1.12,.20,1);
 const dot=disk(head,0,.2,1.224,.013,.007,white);
 // Suspended water beads on the rim, with smaller drops on the cheek guards.
 const drops=new T.InstancedMesh(new T.SphereGeometry(1,8,6),metal(.16,1.25),390);
 const marker=new T.Object3D();
 for(let i=0;i<390;i++){
   const r=.006+rand()**3*(i<215?.033:.014);
   if(i<215){
     const a=rand()*PI-PI/2;
     marker.position.set(4.136*sin(a),.966-r*.88+.099*sin(a)+.07*cos(a),4.136*cos(a));
   }else{
     const x=(rand()-.5)*1.47;
     marker.position.set(x,rand()*.63+.353,1.046-.37*x*x);
   }
   marker.scale.set(r,r*(1+rand()*.79),r);marker.updateMatrix();drops.setMatrixAt(i,marker.matrix)
 }
 head.add(drops);
 const lens=new T.Vector3();
 function resize(w,h){
   renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65,2240/w));
   renderer.setSize(w,h,false);
   const half=w/h<.8?Math.max(2.59,1.40*h/w):2.63;
   camera.top=half;camera.bottom=-half;camera.right=half*w/h;camera.left=-camera.right;camera.updateProjectionMatrix()
 }
 function draw(v){
  night.value=v.dark;beam.value=v.scan?2.35-((v.t*.38)%1)*4.7:-5;
  drops.visible=!!v.rain;
  body.position.x=v.offset*camera.right;body.position.y=v.base;
  body.scale.setScalar(v.size);
  head.rotation.order='YXZ';
  head.rotation.y=v.turn;head.rotation.x=v.pitch;head.rotation.z=.026*sin(v.t*.68);
  dot.position.x=sin(v.t*2.4)*.234;
  glow.position.x=dot.position.x*.46;glow.material.opacity=.66+.12*sin(v.t*4.5);
  renderer.render(world,camera);dot.getWorldPosition(lens).project(camera);
  return [(lens.x+1)*.5,(1-lens.y)*.5]
 }
 return {resize,draw,stats:renderer.info.render}
}
