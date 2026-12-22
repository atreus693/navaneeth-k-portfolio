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
 const night={value:0},wet={value:1};
 let seed=63;
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const pixels=new Uint8Array(256*256*4);
 for(let i=0;i<pixels.length;i+=4){pixels[i]=rand()*255;pixels[i+1]=rand()*255;pixels[i+2]=rand()*255;pixels[i+3]=255}
 const noise=new T.DataTexture(pixels,256,256);noise.wrapS=noise.wrapT=T.RepeatWrapping;
 noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipmapLinearFilter;noise.generateMipmaps=true;noise.needsUpdate=true;
 function metal(tone,polish,fabric=0){
   return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{night,wet,noise:{value:noise},tone:{value:tone},polish:{value:polish},fabric:{value:fabric}},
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
      uniform float night,wet,tone,polish,fabric;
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
        float shine=(strip*.84+sky*.45+band*.52+rim*.65)*polish;
        float shadow=1.;
        if(fabric<.5)shadow=1.-.51*smoothstep(.61,1.24,pos.y);
        float grainLight=.96+.06*patina+.14*grain.x+.063*line;
        float base=tone*(.58+.78*key+.67*edge+.24*n.y);
        vec3 color=vec3(.85,.955,1.)*(base+shine)*grainLight*shadow;
        color+=vec3(.043,.065,.078)*edge;
        color+=vec3(.09,.026,.03)*smoothstep(.6,1.,-r.x)*polish;
        if(fabric>.5 && fabric<1.5){
          float thread=abs(sin(atan(local.x,(local.z+.44)/.76)*39.));
          color=vec3(.112,.124,.138)*(.47+max(0.,n.y)*.54+abs(n.x)*.41+pow(thread,9.)*1.17)
               *(.86+grain.x*.48+patina*.10);
          color+=vec3(.12,.15,.17)*pow(1.-abs(n.z),3.)*thread;
        }
        if(fabric>1.5){
          float flute=.5+.5*cos(atan(local.x,local.z)*191.);
          float glint=pow(max(0.,dot(n,normalize(vec3(.21,.94,.22)))),18.);
          color=vec3(.39,.445,.527)*(.49+flute*.27+glint*.54+grain.y*.21+patina*.19);
          color*=.66+.34*smoothstep(0.,.12,flute);
          color+=vec3(.37,.39,.42)*pow(max(0.,grain.x*2.),10.)*wet;
        }
        color*=mix(vec3(1.),vec3(.49,.68,.85),night);
        color+=night*vec3(.48,.069,.059)*max(0.,-n.x)*(.22+rim);

        gl_FragColor=vec4(color,1.);
      }`});
 }
 const lacquer=metal(.105,.76),carbon=metal(.079,.35),edge=metal(.29,.82),gun=metal(.18,.6),
 black=metal(.035,.06),slate=metal(.21,.55,2),cloth=metal(.088,.095,1),rubber=metal(.063,.18),stitch=metal(.19,.22,1);
 function solid(col){return new T.MeshBasicMaterial({color:col,side:T.DoubleSide})}
 const red=solid(0xe11821),ruby=solid(0x3a1117),white=solid(0xffc4a9),ink=solid(0x090c0e);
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
 const peak=r=>.692+.259*(3.56-r)+.014*(3.56-r)**2;
 // High frequency grooves fan out across the crown. The underside and rolled
 // lip share the same radius so tilting the helmet exposes the dark inner shell.
 grid(hat,1528,9,(u,v)=>{
   const a=u*PI*2,r=.03+v*3.53;
   return [r*sin(a),peak(r)+.010*cos(191*a),r*cos(a)]
 },slate);
 lathe(hat,[[.695,3.55],[.68,3.567],[.651,3.57],[.622,3.55],[.622,3.52],[1.17,.57]],carbon,224);
 lathe(hat,[[.64,3.565],[.633,3.57],[.624,3.558]],gun,224);
 hat.rotation.z=.047;
 // Inner shell, gasket, neck and fluted collar.
 lathe(head,[[-1.12,.24,.41,.23],[-.95,.53,.60,.11],[-.57,.76,.76,.03],[-.1,.92,.85],[.55,1,.91],[1.09,.969,.9],[1.36,.72]],black);
 lathe(body,[[-2.6,.49,.49,-.32],[-.7,.42,.42,-.1]],black);
 for(let i=0;i<16;i++){
   const a=i*PI/8;
   tube(body,[[.46*sin(a),-.84,.46*cos(a)-.1],[.53*sin(a),-1.46,.53*cos(a)-.22],[.57*sin(a),-2.46,.57*cos(a)-.32]],.037,i%3?black:carbon,8)
 }
 function smooth(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
 function collar(a,v){
   const front=Math.max(0,cos(a)),notch=Math.pow(Math.max(0,1-Math.abs(sin(a+.11))*1.27),1.72)*front;
   const r=1.225+.33*(1-v)**3+2.24*smooth((v-.39)/.57)+.021*cos(a*78);
   const y=-.46-2.32*v-3.0*smooth((v-.8)/.2)+.121*sin(a+.19)*(1-v)-1.26*notch*(1-v)**1.46+.14*front*(1-notch)*(1-v);
   return [r*sin(a),y,r*.76*cos(a)-.44]
 }
 grid(body,624,50,(u,v)=>collar(u*PI*2,v),cloth);
 for(let i=0;i<3;i++){
  const path=Array.from({length:145},(_,k)=>collar(2*PI*k/144,.003+i*.014));
  tube(body,path,i?.007:.019,i?rubber:stitch,288)
 }
 // Chin shell with a folded centre and a bevel around its lower edge.
 const jaw=[[-1.15,.176,.818],[-1.08,.258,.899],[-.99,.358,.966],[-.83,.472,1.018],[-.54,.654,1.048],[-.29,.766,1.035],[.01,.875,.99],[.08,.894,.985]];
 grid(head,80,jaw.length-1,(u,v)=>{
   const [y,w,d]=jaw[Math.round(v*(jaw.length-1))],k=u*2-1;
   return [k*w,y+.09*k*k,d-.46*Math.abs(k)**1.61-.025*Math.abs(k)]
 },lacquer);
 panel([[-.81,.71],[-.94,.62],[-.79,.306],[-.594,.246],[.594,.246],[.79,.306],[.94,.62],[.81,.71],[.67,1.088],[-.67,1.088]],.96,carbon,.47);
 panel([[-.68,.63],[-.55,.368],[0,.326],[.55,.368],[.68,.63],[.59,1.07],[-.59,1.07]],1.004,lacquer,.39);
 for(const s of [-1,1]){
   const mirrored=(pts,z,mat,c=.48,b=.011)=>panel(pts.map(([x,y])=>[x*s,y]),z,mat,c,b);
   disk(head,s*.365,.49,1.056,.048,.020,carbon);
   ring(head,s*.365,.49,1.069,.036,.006,gun);
   disk(head,s*.365,.49,1.076,.022,.008,black);
   // Layered temple housings, rotary couplers and fasteners.
   for(const [x,r,depth,mat] of [[.93,.385,.32,rubber],[1.066,.35,.1,gun],[1.115,.317,.08,black],[1.159,.242,.04,lacquer],[1.183,.147,.034,gun],[1.204,.085,.016,black]]){
     disk(head,s*x,.277,.012,r,depth,mat,true)
   }
   ring(head,s*1.158,.277,.012,.288,.017,edge,true);
   ring(head,s*1.208,.277,.012,.071,.012,gun,true);
   for(let k=0;k<10;k++)disk(head,s*1.162,.277+.27*cos(k*.628),.012+.27*sin(k*.628),.014,.017,black,true);
   mirrored([[.49,.303],[.665,.38],[.865,.559],[.918,.531],[.894,.397],[.718,.266],[.566,.239]],1.043,edge);
   mirrored([[.184,.492],[.553,.598],[.516,.493],[.234,.394]],1.048,black);
   mirrored([[.216,.473],[.49,.561],[.454,.495],[.245,.43]],1.086,rubber);
   mirrored([[.874,.249],[.656,.034],[.38,-.048],[.259,-.225],[.163,-.779],[.355,-.932],[.718,-.549],[.86,-.213]],.99,carbon,.50);
   mirrored([[.829,.138],[.692,-.026],[.507,-.098],[.346,-.442],[.263,-.742],[.52,-.565],[.742,-.29]],1.018,black,.51);
   mirrored([[.778,.048],[.642,-.108],[.498,-.219],[.333,-.677],[.571,-.454],[.704,-.238]],1.046,gun,.51);
   mirrored([[.913,.197],[.868,-.225],[.671,-.617],[.323,-1.015],[.175,-1.098],[.263,-.857],[.543,-.625],[.784,-.213]],1.019,gun,.55);
   mirrored([[.165,-.82],[.207,-.559],[.305,-.183],[.421,-.091],[.314,-.295],[.237,-.754]],1.066,rubber,.5);
   mirrored([[.292,-.843],[.435,-.714],[.68,-.473],[.51,-.718],[.314,-.928]],1.036,black,.45);
   mirrored([[.326,-.632],[.461,-.24],[.574,-.18],[.411,-.612]],1.07,black,.54,.004);
   tube(head,[[s*.391,-.575,1.01],[s*.475,-.36,.976],[s*.531,-.226,.945]],.023,rubber,8);
   for(let k=0;k<3;k++){
     const x=.41+k*.044,y=-.523+.115*k;
     mirrored([[x-.016,y+.018],[x+.038,y+.001],[x+.033,y-.01],[x-.02,y+.006]],1.116,carbon,.54,.003)
   }
   for(const [x,y,z] of [[.823,.317,.757],[.814,.107,.71],[.728,-.114,.797],[.602,-.55,.898],[.308,-.911,1.01],[.458,.788,.96],[.116,-.735,1.052]]){
     disk(head,s*x,y,z,.026,.015,black);ring(head,s*x,y,z+.012,.017,.004,edge);disk(head,s*x,y,z+.014,.01,.009,gun);
   }
   tube(head,[[s*.86,.75,.45],[s*1.008,.578,.34],[s*1.011,.045,.39],[s*.784,-.412,.584]],.026,carbon)
 }
 // Recessed optical assembly.
 function slot(w,y,h,z,m,bevel=.009){
    return panel([[-w,y+h],[w,y+h],[w*.84,y-h],[-w*.84,y-h]],z,m,.08,bevel)
 }
 slot(.41,.192,.107,1.042,gun);slot(.389,.192,.092,1.089,black);slot(.345,.192,.069,1.135,ruby,.005);
 slot(.339,.191,.056,1.151,ink,.003);
 box(head,0,.198,1.19,.541,.012,.013,red);box(head,.077,.199,1.2,.223,.004,.012,white);

 panel([[-.114,-.927],[.114,-.927],[.169,-1.155],[-.169,-1.155]],.967,black,.4);
 box(head,0,-.87,1.018,.264,.065,.05,gun);
 for(let i=-3;i<4;i++)box(head,i*.029,-.87,1.049,.01,.017,.012,black);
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
 head.add(glow);glow.position.set(0,.195,1.25);glow.scale.set(.83,.123,1);
 const dot=disk(head,0,.2,1.224,.013,.007,white);
 // Convex rain beads with an inverted horizon, a bright caustic and sky reflections.
 const water=new T.ShaderMaterial({uniforms:{night},vertexShader:`
   varying vec3 n;
   void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}
 `,fragmentShader:`
   uniform float night;
   varying vec3 n;
   void main(){
     vec3 v=normalize(n);
     float rim=pow(1.-abs(v.z),2.);
     float shine=pow(max(0.,dot(v,normalize(vec3(-.52,.63,.7)))),16.);
     float caustic=smoothstep(.29,.78,-v.y)*.86;
     float horizon=.47*(1.-smoothstep(-.30,.14,v.y));
     vec3 light=vec3(.06,.09,.12)+(1.-night*.65)*vec3(.94,.98,1.)*(shine+caustic+horizon*.54+rim*.78);
     gl_FragColor=vec4(light,clamp(.39+shine*.83+rim+caustic,.25,.99));
   }`,transparent:true,depthWrite:false});
 const droplets=(parent,n)=>{
   const set=new T.InstancedMesh(new T.SphereGeometry(1,7,5),water,n);
   set.frustumCulled=false;parent.add(set);return set
 };
 const crown=droplets(hat,3400),rim=droplets(hat,207),face=droplets(head,486),streams=droplets(hat,207);
 const marker=new T.Object3D();
 function drop(set,i,x,y,z,r,h){
   marker.position.set(x,y,z);marker.scale.set(r,h,r);marker.updateMatrix();set.setMatrixAt(i,marker.matrix)
 }
 for(let i=0;i<crown.count;i++){
   const a=(rand()-.5)*PI,r=1.1+2.46*Math.sqrt(rand()),d=.002+rand()**3*.011;
   drop(crown,i,r*sin(a),peak(r)+.010+.010*cos(191*a),r*cos(a),d,d*.86)
 }
 for(let i=0;i<face.count;i++){
   const x=(rand()-.5)*1.61,y=.69-rand()*.72,d=.0018+rand()**5*.007;
   drop(face,i,x,y,1.039-.365*x*x,d,d*(1+rand()))
 }
 const run=Array.from({length:rim.count},()=>({a:(rand()-.5)*PI,phase:rand(),speed:.18+rand()*.43,r:.006+rand()**1.8*.022}));
 function rain(t){
   for(const [i,o] of run.entries()){
     const f=(o.phase+t*o.speed)%1,r=o.r*(.41+.59*Math.min(1,f*1.27));
     // Keep falling drops alive until they clear the hero, even at the
     // fastest release interval.
     const dt=Math.max(0,f-.82)/(.18*1.6);
     const x=3.544*sin(o.a),z=3.544*cos(o.a);
     const tail=Math.min(.25,dt*dt*6.3)*Math.max(0,1-dt*5);
     drop(streams,i,x,.624-tail*.5,z,r*.23,tail*.54);
     drop(rim,i,x,.624-r*.66-14*dt*dt,z,r,r*(1+.18*f+Math.min(.41,dt*4)))
   }
   rim.instanceMatrix.needsUpdate=streams.instanceMatrix.needsUpdate=true;
 }
 const left=new T.Vector3(),right=new T.Vector3();
 function resize(w,h){
   renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65,2240/w));
   renderer.setSize(w,h,false);
   const half=w/h<.8?Math.max(2.02,1.39*h/w):Math.max(1.77,2.48*h/w);
   camera.top=half;camera.bottom=-half;camera.right=half*w/h;camera.left=-camera.right;camera.updateProjectionMatrix()
 }
 function draw(v){
  night.value=v.dark;wet.value=v.rain;
  crown.visible=rim.visible=face.visible=streams.visible=!!v.rain;
  if(v.rain)rain(v.t);
  body.position.x=v.offset*camera.right;body.position.y=v.base*camera.top;
  body.scale.setScalar(v.size);
  head.rotation.order='YXZ';
  head.rotation.y=v.turn;head.rotation.x=v.pitch;head.rotation.z=.009*sin(v.t*.68);
  hat.rotation.x=v.pitch*.64-.036;
  hat.rotation.z=.053+v.turn*.047;
  hat.scale.x=.977;hat.scale.z=.977;
  dot.position.x=.083+.025*sin(v.t*1.9)+v.turn*.14;
  glow.position.x=dot.position.x;glow.material.opacity=.71+.065*sin(v.t*4.5);
  renderer.render(world,camera);
  const project=(point,x)=>{
   point.set(x,.49,1.09).applyMatrix4(head.matrixWorld).project(camera);
   return [(point.x+1)*.5,(1-point.y)*.5]
  };
  return [project(left,-.365),project(right,.365)]
 }
 // Draw the same helmet without its brim into the scan instrument.
 function instrument(target){
   const scanScene=new T.Scene(),mini=new T.Group();scanScene.add(mini);
   const cam=new T.OrthographicCamera(-1.65,1.65,1.66,-1.64,.1,16);cam.position.z=6;
   const material=new T.ShaderMaterial({side:T.DoubleSide,
    vertexShader:`
      varying vec3 n,p;
      void main(){
       n=normalMatrix*normal;p=position;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 n,p;
      void main(){
       vec3 N=normalize(n);
       float rim=pow(1.-abs(N.z),1.8);
       float bands=pow(.5+.5*cos((p.y+.06*p.z)*93.),6.);
       float light=.56+.29*max(N.y,0.)+.38*bands+.58*rim;
       gl_FragColor=vec4(vec3(.72,.94,1.)*light+.18*bands,1.);
      }`});
   for(const m of head.children)if(m.isMesh&&!m.isInstancedMesh){
     const copy=m.clone();copy.material=material;mini.add(copy)
   }
   const out=new T.WebGLRenderer({canvas:target,alpha:true,antialias:true});
   out.setSize(336,336,false);
   return angle=>{mini.rotation.y=angle*PI/180;mini.rotation.x=.13;out.render(scanScene,cam)}
 }
 return {resize,draw,instrument,stats:renderer.info.render}
}
