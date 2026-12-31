const TAU=Math.PI*2, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b)), mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>x*x*(3-2*x), S=(a,b,v)=>ease(clamp((v-a)/(b-a)));
function surface(w,h=w,options){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',options)
}
const images={};
const $=q=>document.querySelector(q);
function createGlobe(){
 const canvas=document.createElement('canvas');
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,preserveDrawingBuffer:false,premultipliedAlpha:false,depth:true,stencil:false});
 if(!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096)return software();
 const ext=gl.getExtension('WEBGL_debug_renderer_info');
 const cpu=ext&&/SwiftShader|llvmpipe|Software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
 const prog=gl.createProgram();
 function shader(type,src){
  const sh=gl.createShader(type);gl.shaderSource(sh,'#version 300 es\n'+src);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(prog,sh)
 }
 shader(gl.VERTEX_SHADER,`
   out vec2 tex;
   void main(){
     vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
     tex=vec2(v.x,1.-v.y);
     gl_Position=vec4(2.*v-1.,0.,1.);
   }`);
 shader(gl.FRAGMENT_SHADER,`
   precision highp float;
   in vec2 tex;
   uniform sampler2D day,night,terrain,skyMap;
   uniform vec4 view;
   uniform float centerX;
   uniform vec4 look;
   uniform vec2 light;
   uniform vec4 clearing;
   out vec4 frag;
   ${tileShader}
   ${regionalShader}
   const float PI=3.14159265359;
   vec2 atlas(vec3 n) {
     float sn=look.z,cs=look.w;
     return vec2(atan(n.x,n.z*cs+n.y*sn)/(2.*PI)+look.x+.5,asin(clamp(n.y*cs-n.z*sn,-1.,1.))/PI+.5);
   }
   void main(){
     vec2 v=(tex-vec2(centerX,view.z))*view.xy;
     float rr=dot(v,v), edge=length(v);

     vec3 L=normalize(vec3(light.x,-.4,light.y));
     if(edge>1.){
       float twilight=smoothstep(-.5,.9,dot(v,L.xy));
       vec2 aspect=vec2(view.x/view.y/1.5,1.);
       vec3 sky=texture(skyMap,vec2(.5)+(tex-.5)*aspect/max(aspect.x,1.)*.95).rgb;
       frag=vec4(sky+vec3(.28,.65,1.)*(.16+.48*twilight)*exp((1.-edge)*150.),1.);
       return;
     }
     float D=sqrt(1.+view.w*view.w);
     float t=view.w*view.w/(D+sqrt(max(0.,1.-rr)));
     vec3 n=vec3(v*t/view.w,D-t);
     vec2 uv=atlas(n);
     float illum=dot(n,L);
     float sunrise=smoothstep(-.18,.22,illum);
     vec3 cd=texture(day,uv).rgb;
     vec3 cn=texture(night,uv).rgb;
     vec3 props=texture(terrain,uv).rgb;
     float land=smoothstep(.15,.83,props.g);
     // A local breeze affects only the weather layer and its shadow.
     vec2 gust=v-clearing.xy;
     float opening=clearing.w*(1.-smoothstep(.10,1.,length(gust)*clearing.z));
     vec3 cloudNormal=normalize(n+vec3(-gust*opening*.48,.0045));
     vec2 cloudUv=atlas(cloudNormal)+vec2(look.y,0.);
     float cloud=texture(terrain,cloudUv).b;
     float fog=smoothstep(.07,.97,cloud);
     float shadow=texture(terrain,cloudUv+vec2(-.0009,-.0005)).b;
     fog*=1.-.78*opening;
     shadow*=1.-.74*opening;
     vec3 sea=cd*vec3(.29,.50,.84);
     vec3 base=mix(sea,cd*vec3(1.17,1.14,1.13),land);
     vec3 V=normalize(vec3(0.,0.,D)-n);
     float rim=1.-clamp(dot(n,V),0.,1.);
     float shine=pow(max(dot(normalize(L+V),n),0.),64.)*(1.-land);
     base=base*(1.-.41*shadow)+vec3(.41,.44,.47)*shine;
     base=mix(base,vec3(1.05,1.065,1.09),fog*.91);
     vec3 daytime=base*(.22+1.05*sqrt(max(illum,0.)));
     vec3 dark=cn*vec3(1.12,.98,.69)*(.92-.55*fog)+vec3(.005,.011,.029)+base*.045;
     // Soft highlight roll-off on snow, desert and the sun-facing cloud layer.
     daytime=min(daytime,vec3(.69))+.31*(1.-exp(-max(daytime-.69,vec3(0.))/.31));
     vec3 color=mix(dark+base*.042,daytime,sunrise);
     float air=pow(rim,2.6)*(.09+sunrise*.39)+pow(rim,11.)*(.25+.46*sunrise);
     color+=vec3(.41,.68,1.)*air*(1.-.7*color);
     if(mapped)color=detail(uv,color);
     frag=vec4(regionAt(color,n,D),1.);
   }`);
 gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);
 const loc=name=>gl.getUniformLocation(prog,name);
 ['day','night','terrain','skyMap'].forEach((name,i)=>{
   const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[name]);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
   gl.uniform1i(loc(name),i)
 });
 const atlas=gpuAtlas(gl,loc),region=regionalGPU(gl,loc);
 const centerX=loc('centerX'),uv=loc('view'),look=loc('look'),light=loc('light'),clearing=loc('clearing');
 canvas.id='globe';canvas.setAttribute('aria-hidden','true');
 screenCanvas.before(canvas);
 let soft=null;
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();soft=software();draw.tongariki=null;repaint=true});
 canvas.addEventListener('webglcontextrestored',()=>{canvas.remove();globe=createGlobe();repaint=true});
 function sizeBuffer(w,h){
   const dw=w,dh=h,budget=cpu&&moving?380000:2020000;
   const scale=Math.min(dpr,Math.sqrt(budget/(dw*dh)));
   const cw=Math.round(dw*scale),ch=Math.round(dh*scale);
   if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;gl.viewport(0,0,cw,ch)}
 }
 const draw=(ctx,p)=>{
   if(soft){canvas.style.visibility='hidden';soft(ctx,p);return}
   const {w,h,y,r,lon,lat,L,f,t}=p;
   const dw=w,dh=h;
   sizeBuffer(w,h);
   gl.uniform4f(uv,dw/r,dh/r,y/dh,f/r);
   gl.uniform1f(centerX,(p.x??w*.5)/w);
   gl.uniform4f(look,lon/360,t*.000055,Math.sin(lat),Math.cos(lat));
   gl.uniform2f(light,-.84+.51*L,.425+.53*L);
   gl.uniform4f(clearing,(probe.x-dw*.5)/r,(probe.y-y)/r,r/(80*probe.scale),
     !target&&!paused?probe.clearing:0);
   atlas(p);region(p);
   gl.drawArrays(gl.TRIANGLES,0,3);

 }
 let terrain,platform;
 let crop;
 draw.wheat=(progress,time)=>{
  if(soft||crop===false)return false;
  try{
   sizeBuffer(W,H);
   crop??=wheatField(gl,cpu);
   crop(progress,time);
   return true
  }catch(error){console.warn(error);crop=false;return false}
  finally{gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);gl.useProgram(prog)}
 };
 draw.tongariki=(k,duration)=>{
  if(soft)return false;
  try{
   sizeBuffer(W,H);
   platform??=tongariki(gl);
   platform(k,duration);
   return true
  }catch(error){console.warn(error);draw.tongariki=null;return false}
  finally{gl.useProgram(prog)}
 };
 draw.tongariki.ready=()=>!!platform;
 draw.relief=(key,span,step,orbit)=>{
  if(soft||terrain===false||!images['relief-'+key])return false;
  try{
   sizeBuffer(W,H);
   terrain??=terrainRenderer(gl,cpu);
   terrain(key,span,step,orbit);
   return true
  }catch(error){console.warn(error);terrain=false;return false}
  finally{gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);gl.useProgram(prog)}
 };
 return draw
}
// Same viewing geometry on computers where WebGL is disabled.
function software(){
 const map=name=>{
   const g=surface(4096,2048);g.drawImage(images[name],0,0,4096,2048);
   return g.getImageData(0,0,4096,2048).data
 };
 const day=map('day'),night=map('night'),data=map('terrain');
 let g,buf;
 const atlas=cpuAtlas(),region=regionalCPU();
 return (ctx,view)=>{
  const {w,h,y,r,lon,lat,L,f,t}=view;
  const detailed=atlas.paint(view),regional=region(view);
  plane(stars,1.05);
  const wide=Math.min(w,2.08*r),high=Math.min(h,2.08*r),top=clamp(y-high*.5,0,h-high);
  const center=view.x??w*.5,left=clamp(center-wide*.5,0,w-wide);
  const k=Math.min(dpr,Math.sqrt((moving?138000:680000)/(wide*high)));
  const W=Math.round(wide*k),H=Math.round(high*k),s=Math.sin(lat),c=Math.cos(lat),q=f/r,d=Math.sqrt(1+q*q);
  if(!g||W!==g.canvas.width||H!==g.canvas.height){g=surface(W,H);buf=g.createImageData(W,H)}
  const out=buf.data;
  for(let j=0;j<H;j++){
   let b=((j+.5)/k+top-y)/r;
   for(let i=0;i<W;i++){
    let a=((i+.5)/k+left-center)/r,h2=1-a*a-b*b,o=(j*W+i)*4;
    if(h2<0){out[o]=68;out[o+1]=146;out[o+2]=230;out[o+3]=120*Math.exp(h2*75);continue}
    const m=Math.sqrt(h2),u=q*q/(d+m),x=a*u/q,v=b*u/q,z=d-u;
    const U=Math.atan2(x,z*c+v*s)/TAU+.5+lon/360,V=Math.asin(clamp(v*c-z*s,-1,1))/Math.PI+.5;
    const X=Math.floor(U*4096)&4095,Y=clamp(Math.floor(V*2048),0,2047);
    let id=(Y*4096+X)*4,fog=S(17,248,data[id+2])*.86,l=data[id+1]/255;
    let sun=(-.84+.51*L)*x-.4*v+(.425+.53*L)*z,dawn=S(-.18,.22,sun);
    const air=((1-m)**3*(.10+dawn*.43)+(1-m)**11*(.25+.45*dawn))*255;
    let lum=dawn*(.22+1.04*Math.sqrt(Math.max(0,sun)))+.035,nightK=(1-dawn)*(.92-fog*.52);
    out[o]=mix(day[id]*(.29+.85*l),243,fog)*lum+night[id]*nightK+air*.41;
    out[o+1]=mix(day[id+1]*(.50+.62*l),249,fog)*lum+night[id+1]*nightK+air*.68+2;
    out[o+2]=mix(day[id+2]*(.84+.27*l),254,fog)*lum+night[id+2]*nightK*.7+air+5;
    if(detailed)atlas.shade(U,V,out,o);
    if(regional)regional(x,v,z,out,o);
    out[o+3]=255
   }
  }
  g.putImageData(buf,0,0);ctx.drawImage(g.canvas,left,top,wide,high)
 }
}
