// A cursor-sized window of moving vapour. The field stores velocity in RG,
// density in A. Shift the old window in screen space as the pointer moves,
// so a wisp stays over the terrain after the cursor has gone past it.
function silkGL(canvas,gl){
const vertex=`#version 300 es
out vec2 uv;
void main(){
 vec2 pos=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 uv=pos;gl_Position=vec4(pos*2.-1.,0,1);
}`;
const shared=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 outColor;
uniform float time, dt, opacity;
uniform vec2 shift,origin;
uniform vec3 globe;
uniform vec4 focus[3];
uniform sampler2D state,air,stratus;
const vec2 size=vec2(1024.);
const vec2 mouse=size*.5;
vec2 perp(vec2 x){return vec2(-x.y,x.x);}
float sq(vec2 x){return dot(x,x);}
float bell(float x){return exp(-x*x);}
float fade(float a,float b,float t){return 1.-smoothstep(a,b,t);}
vec3 noiseAt(vec2 x){return texture(air,x).rgb-.5;}
`;
const advect=shared+`
void main(){
 vec2 p=uv*size;
 vec2 wind=vec2(9.,-3.);
 vec3 n=noiseAt((p+origin)*.00152+vec2(-.024,.018)*time);
 vec3 m=noiseAt((p+origin)*.00083+vec2(.022,.007)*time);
 vec2 impulse=shift;
 vec2 r=p-mouse;
 float along=clamp(-dot(r,impulse)/(sq(impulse)+.01),0.,1.);
 vec2 rel=r+along*impulse;
 float dist=length(rel);
 float drive=min(length(impulse)/max(dt,.0001),1050.);
 float inject=opacity*(.55+.45*smoothstep(0.,320.,drive));
 float radius=48.;
 float disk=bell(dist/radius);
 vec2 ambient=wind+vec2(n.xy*48.+m.xy*29.);
 vec2 vel=(texture(state,uv+shift/size).rg*255.-128.)*3.;
 vec2 influence=vec2(0.);
 float amount=0.,guide=0.;
 for(int i=0;i<3;i++){
  vec2 aim=focus[i].xy,delta=aim-mouse;
  float strong=focus[i].z;
  if(strong<.003)continue;
  vec2 to=aim-p;
  float L=max(length(delta),1.);
  float d=length(to);
  vec2 dir=delta/L;
  float u=clamp(dot(r,dir)/L,0.,1.);
  float arch=4.*u*(1.-u);
  float signB=mod(focus[i].w,2.)<.5?1.:-1.;
  float pulse=time*3.1+focus[i].w*2.1;
  float contour=dot(perp(dir),r);
  float range=fade(0.,33.,abs(dot(r,dir)-u*L))*smoothstep(5.,33.,L);
  float curl=(.15*sin(pulse*.37)+.33*signB)*min(93.,L*.52);
  float jitter=arch*(n.z*16.+m.y*26.);
  float travel=pulse-6.*u;
  float a=strong*range;
  float path=contour-arch*(curl*1.48+12.*sin(travel*.93))-jitter*.34;
  float w=3.+arch*6.;
  float lifted=.63*bell(path/w)+.45*bell((path-arch*19.*sin(.76*travel+1.6))/(w*.57))+
       .34*bell((path+arch*(18.+10.*cos(travel*.8)))/(w*.73));
  lifted*=.74+.26*sin(travel+n.y*3.);
  influence+=a*bell(path/44.)*(dir*218.+perp(dir)*(curl*(1.-2.*u)+sin(travel*2.)*32.));
  guide+=lifted*a;
  amount=max(amount,strong*fade(7.,46.,d));
 }
 vec2 push=rel/max(10.,dist)*disk*opacity*126.;
 vec2 pull=impulse/max(.001,dt);
 pull*=min(1.,560./max(length(pull),.1));
 vec2 force=influence+push+pull*disk*.27*opacity;
 vec2 v0=vel+ambient;
 vec4 old=texture(state,clamp(uv+(shift-v0*dt)/size,0.,1.));
 vec2 flow=mix((old.rg*255.-128.)*3.,force,1.-exp(-dt*10.));
 vec2 back=uv+shift/size-(ambient+mix(v0-ambient,flow,.58))*dt/size;
 float history=texture(state,clamp(back,0.,1.)).a;
 float ridge=bell((dist-radius*.92)/(radius*.29))*inject;
 float mist=ridge*(.16+.35*smoothstep(155.,440.,drive))+guide*1.65;
 float density=history*exp(-dt*3.26);
 density=1.-(1.-density)*exp(-mist*dt*6.8*clamp(.97+1.04*n.x+.73*m.z,.12,1.8));
 density*=exp(-dt*(amount*5.+disk*opacity*4.));
 density=max(0.,density-dt*.032)*fade(452.,506.,length(r));
 outColor=vec4((clamp(flow/3.,-127.,127.)+128.)/255.,0.,density);
}`;
const compose=shared+`
void main(){
 vec2 coord=vec2(uv.x,1.-uv.y);
 vec2 p=coord*size;
 float centre=length(p-mouse);
 float mask=fade(455.,506.,centre);
 if(globe.z>0.)mask*=fade(globe.z-11.,globe.z,distance(p,globe.xy));
 if(mask<.001){outColor=vec4(0.);return;}
 vec2 world=p+origin;
 vec2 gust=vec2(-.024,.012)*time;
 vec3 n=noiseAt(world*.00152+gust);
 vec3 m=noiseAt(world*.00083+vec2(.022,.007)*time);
 vec3 fine=noiseAt(world*.0029+.32*gust);
 vec2 offset=n.xy*9.+m.xy*15.+fine.xy*3.;
 vec4 field=texture(state,coord+offset*.48/size);
 vec2 motion=(field.rg*255.-128.)*3.;
 float plume=field.a;
 vec2 billow=vec2(-time*12.,time*3.)+motion*.17+offset;
 vec3 veil=texture(stratus,(world+billow)/596.+vec2(.43,.614)).rgb;
 float vapor=plume*clamp(.88+.56*fine.z+.53*n.z+.48*m.x+.27*veil.r,.08,1.66);
 float penumbra=texture(state,coord-vec2(10.,12.)/size).a;
 penumbra+=texture(state,coord-vec2(4.,8.)/size).a*.45;
 vec3 highlight=mix(vec3(.64,.784,.85),vec3(1.,.995,.95),.39+veil.g*.46+fine.b*.26);
 // Premultiplied shadow and highlights over the live globe or coast.
 float alpha=clamp(1.-exp(-vapor*1.24),0.,.84);
 vec3 color=highlight*alpha;
 alpha+=(1.-alpha)*penumbra*.32;
 for(int i=0;i<3;i++){
  vec4 hit=focus[i];
  float near=hit.z;
  if(near<.003)continue;
  // Fine, freshly released vapour catches the light before the coarse
  // advection grid has time to diffuse it. All older motion is in the grid.
  vec2 axis=hit.xy-mouse;
  float len=max(1.,length(axis));
  axis/=len;
  float s=mod(hit.w,2.)<.5?1.:-1.;
  float ph=time*3.1+hit.w*2.1;
  float u=clamp(dot(p-mouse,axis)/len,0.,1.);
  float hump=4.*u*(1.-u);
  float curl=(.15*sin(ph*.37)+.33*s)*min(93.,len*.52);
  float wave=ph-u*6.;
  float path=dot(perp(axis),p-mouse)-hump*(curl*1.48+12.*sin(wave*.93)+n.z*5.+m.y*9.+fine.z*3.);
  float w=2.+hump*4.;
  float lum=bell(path/w)*(.50+.23*sin(wave*1.4))+.39*bell((path-hump*21.*sin(.76*wave+1.6))/(w*.57))+
    .21*bell((path+hump*(18.+10.*cos(wave*.8)))/(w*.73));
  lum*=smoothstep(0.,.20,u)*fade(.92,1.,u);
  lum*=near*smoothstep(10.,48.,len)*smoothstep(10.,30.,centre)*clamp(.96+m.z*.55+fine.x*.65,.2,1.3);
  float bright=1.-exp(-lum*1.83);
  color=mix(color,vec3(.86,.973,1.),bright);
  alpha+=(1.-alpha)*bright;
 }
 outColor=vec4(color,alpha)*mask;
}`;
function program(body){
 const p=gl.createProgram();
 function attach(type,source){
  const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  gl.attachShader(p,shader)
 }
 attach(gl.VERTEX_SHADER,vertex);attach(gl.FRAGMENT_SHADER,body);
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 gl.useProgram(p);
 const u={};
 for(const name of ['time','dt','opacity','shift','origin','globe','focus[0]'])u[name]=gl.getUniformLocation(p,name);
 for(const [i,name] of ['state','air','stratus'].entries())gl.uniform1i(gl.getUniformLocation(p,name),i);
 return {p,u}
}
function texture(unit,wrap=false){
 const tex=gl.createTexture();
 gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
 for(const prop of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,prop,wrap?gl.REPEAT:gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 return tex
}
 const ext=gl.getExtension('WEBGL_debug_renderer_info');
 const cpu=ext&&/SwiftShader|llvmpipe|Software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
 const mw=cpu?256:512;
 canvas.width=canvas.height=cpu?508:896;
function buffer(){
 const tex=texture(0);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,mw,mw,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer');
 return {tex,fbo}
}
 const step=program(advect),display=program(compose);
 let src=buffer(),dst=buffer(),time=0;
 for(const [i,name] of ['silk-noise','silk-cloud'].entries()){
  texture(i+1,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[name]);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 }
 const taps=new Float32Array(12);
 return ({x,y,dx,dy,dt,opacity,sites,clip,reset})=>{
  if(reset){
   gl.bindFramebuffer(gl.FRAMEBUFFER,src.fbo);
   gl.clearColor(128/255,128/255,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
  }
  if(!paused)time+=dt;
  taps.fill(0);
  for(let i=0;i<sites.length;i++)taps.set(sites[i],i*4);
  function draw({p,u},target,w){
   gl.bindFramebuffer(gl.FRAMEBUFFER,target);
   gl.viewport(0,0,w,w);
   gl.useProgram(p);
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,src.tex);
   gl.uniform1f(u.dt,dt);gl.uniform1f(u.time,time);
   gl.uniform1f(u.opacity,opacity);
   gl.uniform2f(u.shift,dx,dy);gl.uniform2f(u.origin,x-512,y-512);
   gl.uniform3fv(u.globe,clip);
   gl.uniform4fv(u['focus[0]'],taps);
   gl.drawArrays(gl.TRIANGLES,0,3)
  }
  draw(step,dst.fbo,mw);
  [src,dst]=[dst,src];
  draw(display,null,canvas.width)
 }
}

// Static, feathered ribbons also work with reduced motion or without WebGL.
function silkStill(canvas){
 canvas.width=canvas.height=600;
 const ctx=canvas.getContext('2d');
 const brush=surface(64),falloff=brush.createRadialGradient(32,32,0,32,32,32);
 falloff.addColorStop(0,'#f3fcff');falloff.addColorStop(.38,'#d7f0ff66');falloff.addColorStop(1,'#b3d4ff00');
 brush.fillStyle=falloff;brush.fillRect(0,0,64,64);
 return ({sites,clip})=>{
  ctx.save();
  ctx.scale(600/1024,600/1024);ctx.clearRect(0,0,1024,1024);
  if(clip[2]){ctx.beginPath();ctx.arc(...clip,0,TAU);ctx.clip()}
  for(const [x,y,a,i] of sites){
   const dx=x-512,dy=y-512,len=Math.hypot(dx,dy);
   if(len<18)continue;
   ctx.save();ctx.translate(512,512);ctx.rotate(Math.atan2(dy,dx));
   for(let j=0;j<3;j++){
    for(let d=0;d<len;d+=3){
     const u=d/len,arch=4*u*(1-u),w=6+arch*(j?13:25);
     const offset=arch*((i%2?-1:1)*.27*Math.min(len,138)+j*10*Math.sin(6*u+j*2));
     ctx.globalAlpha=a*(j?.24:.36)*S(0,24,d)*S(0,8,len-d);
     ctx.drawImage(brush.canvas,d-w/2,offset-w/2,w,w)
    }
   }
   ctx.restore()
  }
  ctx.restore()
 }
}

function createSilkLayer(){
 let canvas=$('#silk'),draw=null,loading=false;
 let lastX=0,lastY=0,lastScale=0,until=0;
 function fallback(){
  if(!canvas.isConnected)return;
  const replacement=canvas.cloneNode(false);
  canvas.replaceWith(replacement);canvas=replacement;
  draw=silkStill(canvas);
  canvas.dataset.renderer='still'
 }
 async function load(){
  loading=true;
  if(reduced||!$('#globe')){fallback();return}
  try{
   await Promise.all(['silk-noise','silk-cloud'].map(k=>loadImage(k,k+'.jpg')));
   const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false});
   if(!gl){fallback();return}
   draw=silkGL(canvas,gl);
   canvas.dataset.renderer='flow';
   canvas.addEventListener('webglcontextlost',fallback,{once:true})
  }catch(e){console.warn('Silk',e);fallback()}
 }
 return (t,dt,scale,view,active,points)=>{
  if(active&&!loading)load();
  const still=canvas.dataset.renderer==='still';
  if(active)until=t+1100;
  if(!view||!draw||still&&!points.length||!active&&(still||t>=until)){
   canvas.hidden=true;return
  }
  const x=probe.x/scale,y=probe.y/scale;
  const dx=x-lastX,dy=y-lastY;
  const reset=canvas.hidden||scale!==lastScale||Math.hypot(dx,dy)>400;
  if((still||paused)&&!reset&&!dx&&!dy&&!moving&&!wasMoving&&active)return;
  canvas.hidden=false;
  canvas.style.width=canvas.style.height=1024*scale+'px';
  canvas.style.transform='translate3d('+(x-512)*scale+'px,'+(y-512)*scale+'px,0)';
  const clip=view.r?[512+W*.5/scale-x,512+view.y/scale-y,view.r/scale]:[0,0,0];
  draw({x,y,dx:reset?0:dx,dy:reset?0:dy,dt:Math.min(dt,.065),opacity:active?1:0,sites:points,clip,reset});
  lastX=x;lastY=y;lastScale=scale
 }
}
