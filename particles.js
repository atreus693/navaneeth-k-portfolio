// The capture provides surface landmarks in a 1770 x 1022 reference frame.
// The renderer projects the measured samples afresh for each camera and pointer pose.
function createPortrait(canvas) {
  const {sin,cos,exp,min,max,floor,abs,PI}=Math;
  const mix=(a,b,f)=>a+(b-a)*f;
  const clamp=v=>max(0,min(1,v));
  const smooth=v=>clamp(v)**2*(3-2*clamp(v));
  const [body,left,right,poses,leftPairs,rightPairs,flowKeys]=scanData.map((b64,i)=>{
    const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    return i===6?new Int8Array(bytes.buffer):new Int16Array(bytes.buffer);
  });
  const stride=53,rows=57,poseSize=stride*rows;
  const pose=new Float32Array(poseSize);
  const count=body.length/6;
  const particles=new Float32Array(count*12);
  const vertices=new Float32Array(count*3*9);
  const velocity=new Float32Array(rows*50);
  function connect(data,pairs){
    const map=new Int32Array(count).fill(-1),angle=new Float32Array(count);
    for(let n=0;n<pairs.length;n+=2){
      map[pairs[n]]=n/2*5;angle[pairs[n]]=pairs[n+1]/10000;
    }
    return {map,angle,data};
  }
  const details=[connect(left,leftPairs),connect(right,rightPairs)];
  const cameraBand=new Float32Array(count);
  for(let i=0;i<count;i++){
    const y=particles[i*12+1];
    cameraBand[i]=smooth((y-206)/159);
  }
  let contact=0,hovering=false;
  let seed=98;
  function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
  for(let i=0;i<count;i++){
    const o=i*12;
    const x=body[i*6]/8,y=body[i*6+1]/8,z=body[i*6+2]/8;
    const row=clamp((y-poses[2])/(poses[56*stride+2]-poses[2]))*55.999;
    const bi=floor(row)*stride,bf=row-floor(row);
    const lo=mix(poses[bi],poses[bi+stride],bf),hi=mix(poses[bi+1],poses[bi+stride+1],bf);
    particles.set([x,y,z,bi,bf,clamp((x-lo)/max(1,hi-lo)),random()-.5,random()-.5,random()*6.28,0,0,0],o);
  }
  // A single point batch. Wide particles retain the square edges in the close-ups.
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
        float d=max(p.x,p.y*shape.w);
        float alpha=(1.-smoothstep(shape.z-.135,shape.z+.105,d))*color.a;
        if(haze>0.)alpha=exp(-4.2*dot(uv,uv))*.136*color.a;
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
        ctx.globalAlpha=v[j+7];ctx.fillRect(-s/2,-s/2/v[j+8],s,s/v[j+8]);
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
    const {time,dt,scale,size,cx,cy,motion,pointer,paused,yaw,pitch,zoom,side,dust,burst,travel}=view;
    const s=size*scale;
    const glint=paused?0:1;
    const phase=mix(time%3.56,2.35,view.settle);
    const live=pointer&&!paused&&motion>.01;
    contact=paused?0:mix(contact,live&&hovering?1:0,1-exp(-dt*(live&&hovering?7.8:3.8)));
    hovering=false;
    const auto=motion*glint*(1-smooth((phase-2.4)/.68))*smooth(phase/.19)*(1-contact*.9);
    if(auto>0)resolvePose(phase);
    const detail=smooth((zoom-.76)/.24)*(1-smooth((dust-.28)/.55));
    const edgeFade=smooth((zoom-.75)/.145)*(1-smooth((dust-.48)/.38));
    const {map,angle,data}=details[side>0?1:0];
    const macroScale=view.height/1022*scale;
    const edge=side>0?view.width*scale:0;
    const shift=(view.width*scale-1770*macroScale)*.43;
    const fixedX=edge-side*(405*macroScale+shift);
    const fixedY=180*macroScale;
    const cameraRatio=min(1,s/(macroScale*2.76));
    const mx=pointer?(pointer.x-cx)/size:0,my=pointer?(pointer.y-cy)/size:0;
    const vx=pointer?.vx||0,vy=pointer?.vy||0;
    const ca=cos(yaw),sa=sin(yaw),ct=cos(pitch),st=sin(pitch);
    const join=1-exp(-dt*9),relax=1-exp(-dt*3.85);
    const flow=motion*glint;
    const mist=flow*(1-detail);
    for(let i=0;i<count;i++){
      const m=map[i];
      const j=i*12,k=i*6;
      const x=particles[j],y=particles[j+1],z=particles[j+2];
      if(detail>.9999&&m<0&&405-2.76*x*side>=57&&180+2.76*y>=64)continue;
      const f=particles[j+6],g=particles[j+7],r=particles[j+8];
      const head=1-smooth((y-164)/207);
      const bend=head*.92+.08;
      const rz=z*ca-x*sa;
      let X=mix(x,x*ca+z*sa,bend),Y=mix(y,y*ct-rz*st,bend);
      let R=body[k+3],G=body[k+4],B=body[k+5];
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
        density=mix(1,.48+.67*smooth((light-100)/126),auto);
        const amp=clamp(.57+light/530);
        R=mix(R,amp*mix(235,244,tone),auto);
        G=mix(G,amp*mix(210,250,tone),auto);
        B=mix(B,amp*mix(255,151,tone),auto);
        X+=(targetX-x)*auto;Y+=(targetY-y)*auto;
      }
      const pulse=sin(time*3.5+y*.019+x*.006);
      const ripple=sin(time*4.5+z*.039-x*.012);
      X+=flow*(3.2*pulse+2*ripple+6*f)+hot*6*f+flowX*f*.45;
      Y+=flow*(2.4*ripple+6*g)+hot*10*g+flowY*f*.45;
      // Advect nearby points with the brush. Per-particle inertia keeps a moving
      // crest behind the cursor, then returns each sample to its own surface.
      const rx=mx-X,ry=my-Y,dist=rx*rx+ry*ry;
      if(live&&dist<121)hovering=true;
      const reach=live&&contact>.001&&dist<110000?exp(-dist/20900)*contact*motion:0;
      const spread=r<4.084?.22:r<5.715?.65:1.28;
      const dx=reach*(rx*.39+ry*.24+f*88*spread+vx*.168+26*pulse);
      const dy=reach*(ry*.44-rx*.24+g*94*spread+vy*.168+22*ripple);
      const rate=reach>.025?join:relax;
      particles[j+9]=paused?0:mix(particles[j+9],dx,rate);
      particles[j+10]=paused?0:mix(particles[j+10],dy,rate);
      particles[j+11]=paused?0:mix(particles[j+11],reach,rate);
      const heat=particles[j+11];
      X+=particles[j+9]+burst*155*f;
      Y+=particles[j+10]+burst*155*g;
      if(dust>0){
        const wind=sin(y*.012+view.sweep*6.28+z*.015);
        X+=dust*(45*f+wind*28);
        Y+=dust*(47*g+16*sin(x*.01+view.sweep*5.9));
        const fall=1-smooth((y-60)/355)*.75;
        R=mix(R,190*fall,dust);G=mix(G,167*fall,dust);B=mix(B,196*fall,dust);
      }
      const center=1-smooth((y-339)/155);
      const scattered=(hot+heat)*.64+flow*.24;
      const tilt=.28*sin(.008*x+.006*y)+r*scattered;
      const luma=(1+.053*glint*sin(time*1.75+r)+hot*.18+heat*.14-.17*dust);
      const extent=(3.63+.52*f+scattered*(.34+g)+heat*.23-(gl?.64*mist:0)-.24*zoom)*density;
      const radius=max(1.1,s*extent*(1-.51*dust)*(1+abs(ripple)*.55*dust));
      const alpha=(.86+.14*center)*(1-dust*.22);
      let px=(cx+X*size)*scale,py=(cy+Y*size)*scale;
      const base=1-center;
      const speed=Math.min(1,Math.hypot(flowX,flowY)/16);
      let rotation=mix(tilt,Math.atan2(flowY,flowX),speed);
      let diam=radius*(1+base*2.8)*(1+speed*.54);
      let opacity=alpha*(1-base*.88);
      R*=luma;G*=luma;B*=luma;
      // Each enlarged square has a unique parent vertex. Follow its trajectory
      // through the zoom, then release it into the cross-screen drift.
      if(detail>0&&m>=0){
        const u=data[m]/8,v=data[m+1]/8;
        const ripple=sin(.009*v+time*.58)*glint;
        const rim=smooth((u-576)/200);
        const dx=view.parallax+3*ripple;
        const dy=2*ripple-5*travel;
        // Apply the measured residual in camera space. All vertices keep moving
        // with the camera, including those just outside the close-up crop.
        const refX=edge-side*((u+dx)*macroScale+shift);
        const refY=(v+dy)*macroScale;
        px+=detail*cameraRatio*(refX-fixedX-2.76*x*macroScale);
        py+=detail*cameraRatio*(refY-fixedY-2.76*y*macroScale);
        diam=mix(diam,macroScale*(10.25+f*.84+rim*1.45-4.2*dust),detail);
        rotation=mix(rotation,angle[i]+dust*r,detail);
        opacity=mix(opacity,1-.78*smooth((v-836)/179),detail);
        R=mix(R,data[m+2],detail);G=mix(G,data[m+3],detail);B=mix(B,data[m+4],detail);
      }else{
        // Continue the scan beyond the top and outer edge of the detail crop.
        // Those particles travel off screen naturally as the lens closes in.
        const outer=1-smooth((405-2.76*x*side+22)/79);
        const top=1-smooth((180+2.76*y+33)/97);
        const continuation=max(top,outer);
        opacity*=1-edgeFade*(1-continuation);
        if(zoom>0){
          const falloff=1-smooth((y-241)/126);
          opacity*=mix(1,falloff,zoom*(1-dust));
          px-=side*view.parallax*macroScale*detail*cameraRatio;
          R*=1-.17*zoom;G*=1-.19*zoom;B*=1-.12*zoom;
        }
      }
      if(zoom>0){
        const falloff=1-zoom*(1-dust)*cameraBand[i]*.31;
        R*=falloff;G*=falloff;B*=falloff;
      }
      point(px,py,diam,mix(rotation,-.28+pulse*.32,dust),R,G,B,opacity,1+dust*1.4+speed*1.05);
      if(gl&&mist>.003){
        // Smaller wisps follow the parent sample at different rates.
        const spread=s*(4.8+hot*4+heat*16);
        const ax=sin(r+time*2.2),ay=cos(r-time*2.05);
        const speed=1+hot*.46;
        const glow=alpha*mist*(1-base*.96)*(.89-heat*.39);
        point(px+spread*(ax+g),py+spread*(ay-f),radius*.92*speed,r,R,G,B,glow,1.15);
        point(px-spread*(ay+f),py-spread*(ax+g),radius*.86*speed,r,R,G,B,glow,1.13);
      }
    }
    draw();
  };
}

