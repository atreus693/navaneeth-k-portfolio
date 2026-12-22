// A single anatomical surface keeps each particle in place during the camera move.
// Positions use 1/8 scan units, normals and ambient occlusion use thousandths.
function createPortrait(canvas) {
  const {sin,cos,exp,min,max,floor,PI}=Math;
  const mix=(a,b,f)=>a+(b-a)*f;
  const clamp=v=>max(0,min(1,v));
  const smooth=v=>clamp(v)**2*(3-2*clamp(v));
  const [body,poses,flowKeys]=scanData.map((b64,i)=>{
    const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    return i===2?new Int8Array(bytes.buffer):new Int16Array(bytes.buffer);
  });
  const stride=53,rows=57,poseSize=stride*rows;
  const pose=new Float32Array(poseSize);
  const count=body.length/7;
  const particles=new Float32Array(count*12);
  const vertices=new Float32Array(count*3*9);
  const velocity=new Float32Array(rows*50);
  let contact=0,hovering=false;
  let seed=98;
  function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
  for(let i=0;i<count;i++){
    const o=i*12;
    const x=body[i*7]/8,y=body[i*7+1]/8,z=body[i*7+2]/8;
    const row=clamp((y-poses[2])/(poses[56*stride+2]-poses[2]))*55.999;
    const bi=floor(row)*stride,bf=row-floor(row);
    const lo=mix(poses[bi],poses[bi+stride],bf),hi=mix(poses[bi+1],poses[bi+stride+1],bf);
    particles.set([x,y,z,bi,bf,clamp((x-lo)/max(1,hi-lo)),random()-.5,random()-.5,random()*6.28,0,0,0],o);
  }
  // A single point batch. Feathered particles stretch along the motion vector.
  let gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true,depth:false});
  let ctx,program,buffer,screen,haze;
  function init(){
    if(!gl){ctx=canvas.getContext('2d');return}
    const shader=(type,src)=>{
      const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,`
      attribute vec4 geom;
      attribute vec4 tint;
      attribute float aspect;
      uniform vec2 screen;
      uniform mediump float haze;
      varying vec4 color;
      varying vec4 shape;
      void main(){
        gl_Position=vec4(geom.xy/screen*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
        gl_PointSize=max(2.,geom.z*mix(1.46,4.5,haze)+1.);
        shape=vec4(cos(geom.w),sin(geom.w),geom.z/gl_PointSize,aspect);
        color=vec4(tint.rgb/255.,tint.a);
      }`));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
      precision mediump float;
      uniform mediump float haze;
      varying vec4 color;
      varying vec4 shape;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        vec2 p=abs(vec2(dot(uv,shape.xy),dot(uv,vec2(-shape.y,shape.x))));
        float d=length(vec2(p.x,p.y*shape.w));
        float alpha=(1.-smoothstep(shape.z-.12,shape.z+.10,d))*color.a;
        if(haze>0.)alpha=exp(-4.2*dot(uv,uv))*.088*color.a;
        gl_FragColor=vec4(color.rgb*alpha,alpha);
      }`));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW);
    for(const [name,n,offset] of [['geom',4,0],['tint',4,16],['aspect',1,32]]){
      const i=gl.getAttribLocation(program,name);
      gl.vertexAttribPointer(i,n,gl.FLOAT,false,36,offset);gl.enableVertexAttribArray(i);
    }
    screen=gl.getUniformLocation(program,'screen');
    haze=gl.getUniformLocation(program,'haze');
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  }
  init();
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored',()=>{init();document.dispatchEvent(new Event('motionchange'))});
  let length=0;
  function point(x,y,size,a,r,g,b,opacity,stretch=1){
    if(x<-size||y<-size||x>canvas.width+size||y>canvas.height+size||opacity<.005)return;
    const v=vertices,j=length;
    v[j]=x;v[j+1]=y;v[j+2]=size;v[j+3]=a;
    v[j+4]=r;v[j+5]=g;v[j+6]=b;v[j+7]=opacity;v[j+8]=stretch;
    length+=9;
  }
  function draw(){
    const w=canvas.width,h=canvas.height;
    if(gl){
      gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(screen,w,h);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices.subarray(0,length));
      gl.uniform1f(haze,1);
      gl.drawArrays(gl.POINTS,0,length/9);
      gl.uniform1f(haze,0);
      gl.drawArrays(gl.POINTS,0,length/9);
    }else{
      // Software renderer for devices with disabled GPU compositing.
      ctx.resetTransform();ctx.clearRect(0,0,w,h);
      const v=vertices;
      for(let j=0;j<length;j+=9){
        const s=v[j+2],a=v[j+3],c=cos(a),t=sin(a);
        ctx.setTransform(c,t,-t,c,v[j],v[j+1]);
        ctx.fillStyle='rgb('+floor(v[j+4])+','+floor(v[j+5])+','+floor(v[j+6])+')';
        ctx.globalAlpha=v[j+7];ctx.beginPath();ctx.ellipse(0,0,s/2,s/2/v[j+8],0,0,2*PI);ctx.fill();
      }
    }
    length=0;
  }
  function resolvePose(t){
    const f=1+min(poses.length/poseSize-2.001,t*30),k=floor(f),start=k*poseSize;
    for(let j=0;j<poseSize;j++)pose[j]=mix(poses[start+j],poses[start+j+poseSize],f-k);
    const offset=k*velocity.length;
    for(let j=0;j<velocity.length;j++)velocity[j]=mix(flowKeys[offset+j],flowKeys[offset+j+velocity.length],f-k)/3;
  }
  return function render(view){
    const {time,dt,scale,size,cx,cy,motion,pointer,paused,yaw,pitch,zoom,dust,burst,travel}=view;
    const s=size*scale;
    const glint=paused?0:1;
    const phase=mix(time%3.56,2.35,view.settle);
    const live=pointer&&!paused&&motion>.01;
    contact=paused?0:mix(contact,live&&hovering?1:0,1-exp(-dt*(live&&hovering?7.8:3.8)));
    hovering=false;
    const auto=motion*glint*(1-smooth((phase-2.4)/.68))*smooth(phase/.19)*(1-contact*.9);
    if(auto>0)resolvePose(phase);
    const detail=smooth(zoom);
    const orbit=1-2*view.pan;
    const keyX=.58*orbit;
    const clock=paused?0:time;
    const breath=clock*.86+travel*1.4;
    const mx=pointer?(pointer.x-cx)/size:0,my=pointer?(pointer.y-cy)/size:0;
    const vx=pointer?.vx||0,vy=pointer?.vy||0;
    const spin=yaw+auto*.14*sin(phase*2.14)+detail*(orbit*(.28+.105*travel)+.025*sin(breath));
    const nod=pitch+detail*(-.046+.018*cos(breath));
    const ca=cos(spin),sa=sin(spin),ct=cos(nod),st=sin(nod);
    const join=1-exp(-dt*9),relax=1-exp(-dt*3.85);
    const flow=motion*glint;
    const mist=flow*(1-detail);
    for(let i=0;i<count;i++){
      const j=i*12,k=i*7;
      const x=particles[j],y=particles[j+1],z=particles[j+2];
      if(detail===1&&y>342)continue;
      const f=particles[j+6],g=particles[j+7],r=particles[j+8];
      const bend=1-smooth((y-177)/168);
      const rz=z*ca-x*sa;
      let X=mix(x,x*ca+z*sa,bend),Y=mix(y,y*ct-rz*st,bend);
      // Light the turned surface. Keep the eye sockets and underside of the
      // nose in shadow while a second, lavender light grazes the outer edge.
      const nx=body[k+3]*.001,ny=body[k+4]*.001,nz=body[k+5]*.001;
      const ao=body[k+6]*.001;
      const facing=(nz*ca-nx*sa)*ct-ny*st;
      const lit=clamp((nx*ca+nz*sa)*keyX+ny*.69+facing*.56);
      const rim=(1-clamp(facing))**2;
      const wave=sin(.022*y+.018*z+.011*x-1.4*clock+travel*4);
      const shine=clamp((.32+.83*lit+.085*wave)*ao+rim*.49);
      const warm=clamp(.12+.76*smooth((y-85)/245)+detail*(.13-.16*orbit+.3*lit));
      let R=mix(204,253,warm)*shine+rim*34;
      let G=mix(164,250,warm)*shine+rim*23;
      let B=mix(255,141,warm)*shine+rim*90;
      // Tiny displacements travel along the surface in bands, preserving landmarks.
      X+=detail*(1.9*wave+f*.64);
      Y+=detail*(1.8*sin(.021*x+.014*y+breath)+g*.64);
      let hot=0,flowX=0,flowY=0,density=1;
      if(auto>0){
        const a=particles[j+3],b=a+stride,frac=particles[j+4],u=particles[j+5];
        const targetX=mix(mix(pose[a],pose[a+1],u),mix(pose[b],pose[b+1],u),frac);
        const targetY=mix(pose[a+2],pose[b+2],frac);
        const ix=3+u*23.999,l=floor(ix),off=ix-l;
        const c=a+l,d=b+l;
        const light=mix(mix(pose[c],pose[c+1],off),mix(pose[d],pose[d+1],off),frac);
        const tone=clamp((mix(mix(pose[c+25],pose[c+26],off),mix(pose[d+25],pose[d+26],off),frac)-59)/191);
        const id=a/stride*50+(l-3)*2;
        flowX=auto*mix(mix(velocity[id],velocity[id+2],off),mix(velocity[id+50],velocity[id+52],off),frac);
        flowY=auto*mix(mix(velocity[id+1],velocity[id+3],off),mix(velocity[id+51],velocity[id+53],off),frac);
        hot=smooth((light-155)/88)*auto;
        density=mix(1,.72+.33*smooth((light-100)/126),auto);
        const amp=clamp(.43+light/500);
        R=mix(R,amp*mix(235,244,tone),auto*.43);
        G=mix(G,amp*mix(210,250,tone),auto*.43);
        B=mix(B,amp*mix(255,151,tone),auto*.43);
        // Keep a stable core under the drifting surface during the opening loop.
        const drag=auto*(.105+.06*hot+.18*smooth((y-200)/130));
        X+=(targetX-x)*drag;Y+=(targetY-y)*drag;
      }
      const pulse=sin(clock*3.5+y*.019+x*.006);
      const ripple=sin(clock*4.5+z*.039-x*.012);
      X+=flow*(3.2*pulse+2*ripple+2.9*f)+hot*3*f+flowX*f*.25;
      Y+=flow*(2.4*ripple+2.9*g)+hot*4*g+flowY*f*.25;
      // Advect nearby points with the brush. Per-particle inertia keeps a moving
      // crest behind the cursor, then returns each sample to its own surface.
      const rx=mx-X,ry=my-Y,dist=rx*rx+ry*ry;
      if(live&&dist<121)hovering=true;
      const reach=live&&contact>.001&&dist<110000?exp(-dist/20900)*contact*motion:0;
      const spread=r<4.084?.22:r<5.715?.65:1.28;
      const dx=reach*(rx*.24+ry*.21+f*69*spread+vx*.099+19*pulse);
      const dy=reach*(ry*.27-rx*.21+g*73*spread+vy*.099+16*ripple);
      const rate=reach>.025?join:relax;
      particles[j+9]=paused?0:mix(particles[j+9],dx,rate);
      particles[j+10]=paused?0:mix(particles[j+10],dy,rate);
      particles[j+11]=paused?0:mix(particles[j+11],reach,rate);
      const heat=particles[j+11];
      X+=particles[j+9]+burst*155*f;
      Y+=particles[j+10]+burst*155*g;
      if(dust>0){
        const wind=sin(y*.026+view.sweep*5.5+z*.015);
        // A drifting outer layer surrounds a slower, still legible face.
        const drift=dust*(.045+1.24*smooth((r-2.72)/2.8));
        X+=drift*(53*f+wind*46+sin(x*.022+y*.014)*23);
        Y+=drift*(34*g+16*sin(x*.01+view.sweep*5.9));
        const fall=1-smooth((y-60)/355)*.75;
        R=mix(R,190*fall,dust*.36);G=mix(G,167*fall,dust*.36);B=mix(B,196*fall,dust*.36);
      }
      const base=smooth((y-335)/165);
      const scattered=(hot+heat)*.64+flow*.24;
      const tilt=.28*sin(.008*x+.006*y)+r*scattered;
      const luma=1+.062*glint*sin(clock*1.75+r)+hot*.085+heat*.14;
      const speed=auto?min(1,Math.hypot(flowX,flowY)/16):0;
      const radius=max(1.05,s*(2.12+.87*shine+.42*f+mist*.22+scattered*.35)*density);
      const px=(cx+X*size)*scale,py=(cy+Y*size)*scale;
      const rotation=speed?mix(tilt,Math.atan2(flowY,flowX),speed):tilt;
      const diam=radius*(1+base*1.5)*(1+speed*.54)*(1+dust*.51);
      // Attenuate grazing samples where the projected spacing contracts.
      const visible=smooth((facing+.06)/.42);
      const opacity=(1-.84*base)*mix(.22+.78*visible,1,auto)*(1-dust*.26)
        *(1-detail*smooth((y-230)/112))*(1-.11*g);
      point(px,py,diam,mix(rotation,-.28+pulse*.32,dust),R*luma,G*luma,B*luma,
        min(1,opacity),1+dust*(.4+1.9*smooth(r/5))+speed*1.05);
      if(gl&&mist>.003){
        // Smaller wisps follow the parent sample at different rates.
        const spread=s*(3.8+hot*5+heat*16);
        const ax=sin(r+time*2.2),ay=cos(r-time*2.05);
        const speed=1+hot*.46;
        const glow=mist*(1-base*.96)*(.29+hot*.12+heat*.19);
        point(px+spread*(ax+g),py+spread*(ay-f),radius*.92*speed,r,R,G,B,glow,1.15);
        point(px-spread*(ay+f),py-spread*(ax+g),radius*.86*speed,r,R,G,B,glow,1.13);
      }
    }
    draw();
  };
}

