// The two observations of Ahu Tongariki have a similar field of view,
// but were made at different heights and distances. Calibrate each eye
// on the foot of the row, the distance between its end figures and the
// horizon. Units here are relative to the width of the far field.
function tongariki(gl){
 const program=gl.createProgram();
 function shader(type,source){
  const sh=gl.createShader(type);
  gl.shaderSource(sh,'#version 300 es\n'+source);
  gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(program,sh);gl.deleteShader(sh)
 }
 shader(gl.VERTEX_SHADER,`
  out vec2 tex;
  void main(){
   vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
   tex=vec2(p.x,1.-p.y);
   gl_Position=vec4(p*2.-1.,0.,1.);
  }`);
 shader(gl.FRAGMENT_SHADER,`
  precision highp float;
  uniform sampler2D aerial, shore;
  uniform vec4 farLens,nearLens,frame;
  uniform vec3 eye;
  uniform float t,blend;
  in vec2 tex;
  out vec4 pixel;

  // The meadow meets the vertical relief of the platform at z=0.
  // Behind the row the surface recedes to the ocean horizon. Homogeneous
  // positions let the same ray reach the sky at infinite distance.
  vec4 intersectGround(vec3 ray,vec3 from){
   float inv=-ray.z/from.z;
   float y=from.y+ray.y/inv;
   if(y<0.)inv=-ray.y/from.y;
   return vec4(inv*from+ray,inv);
  }
  vec2 projectTo(vec4 point,vec4 lens,float range){
   vec2 tilt=normalize(vec2(1.,lens.z));
   float front=range*point.w-dot(point.zy,tilt);
   float up=dot(point.yz,tilt*vec2(1.,-1.));
   return lens.xy+vec2(point.x,-up*lens.w)/max(.001,front);
  }
  float inside(vec2 uv,float width){
   vec2 edge=min(uv,1.-uv);
   return smoothstep(0.,width,min(edge.x,edge.y));
  }
  void main(){
   vec2 p=(tex-frame.xy)*frame.zw;
   vec3 from=vec3(0.,eye.y,eye.x)*eye.z;
   vec3 ray=vec3(p.x,-eye.y-p.y*eye.x,-eye.x+p.y*eye.y);
   vec4 hit=intersectGround(ray,from);
   vec2 a=projectTo(hit,farLens,1.);
   vec2 b=projectTo(hit,nearLens,.43);
   vec3 left=texture(aerial,a).rgb;
   vec3 right=texture(shore,b).rgb;
   float x=inside(a,.001+.14*t);
   float y=inside(b,.001+.14*(1.-t));
   float f=mix(1.,smoothstep(.06,.91,t),x)*y;
   vec3 front=mix(left,right,f);
   float high=.037*(1.-smoothstep(.122,.196,abs(hit.x/hit.w)));
   float sky=smoothstep(high,high+.022,hit.y/hit.w);
   float field=inside(a,.001+.14*(1.-blend));
   if(sky>0.){
    // At higher altitudes the far camera cannot see the water
    // immediately behind the statues. Intersect the top of their
    // silhouette first so that their texture is never sampled twice.
    float sea=mix(.038,-.115,smoothstep(0.,.26,t));
    float inv=max(0.,-ray.y/(from.y-sea));
    vec4 ocean=vec4(inv*from+ray,inv);
    vec2 c=projectTo(ocean,farLens,1.);
    vec2 d=projectTo(ocean,nearLens,.43);
    float clear=mix(.395,.49,smoothstep(.266,.32,abs(d.x-.5)));
    float coast=1.-smoothstep(clear-.07,clear,d.y);
    float shift=1.-inside(c,.078)*(1.-smoothstep(.05,.81,t));
    vec3 water=mix(texture(aerial,c).rgb,texture(shore,d).rgb,
                 shift*inside(d,.033)*mix(coast,1.,smoothstep(.79,1.,t)));
    front=mix(front,water,sky);
    field=mix(field,inside(c,.001+.14*(1.-blend)),sky);
   }
   pixel=vec4(front,blend*mix(field,1.,smoothstep(.94,1.,blend)));
  }`);
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 const loc=k=>gl.getUniformLocation(program,k);
 const eye=loc('eye'),frame=loc('frame'),arrival=loc('t'),alpha=loc('blend');
 gl.useProgram(program);
 function calibratedView(id,unit,lens,x,y,horizon){
  const im=images[id],aspect=im.width/im.height;
  const image=gl.createTexture(),tilt=(y-horizon)/aspect;
  gl.activeTexture(gl.TEXTURE0+unit);
  gl.bindTexture(gl.TEXTURE_2D,image);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.uniform1i(loc(unit===11?'aerial':'shore'),unit);
  gl.uniform4f(loc(lens),x,y,tilt,aspect);
  return {x,y,angle:Math.atan(tilt),width:()=>Math.max(W,H*aspect),aspect}
 }
 const start=calibratedView('rapa-view',11,'farLens',.494,.516,.129);
 const end=calibratedView('rapa-shore',12,'nearLens',.498,.534,.325);
 return (k,duration)=>{
  gl.useProgram(program);
  const t=clamp((k-.16)/(duration-.16));
  const s=t+.25*t*t*(1-t),u=S(0,1,t);
  const z=2**Math.min(k,.16),angle=mix(start.angle,end.angle,u)+.18*(1-S(-.8,.19,k));
  const w=start.width(),h=w/start.aspect;
  const w2=end.width(),h2=w2/end.aspect;
  const focal=mix(w,w2,u);
  const depth=1/z*(z*.43)**s;
  gl.uniform1f(arrival,t);
  gl.uniform1f(alpha,S(-.91,.158,k));
  gl.uniform3f(eye,Math.cos(angle),Math.sin(angle),depth);
  gl.uniform4f(frame,
   .5+mix((start.x-.5)*w*z,(end.x-.5)*w2,u)/W,
   .5+mix((start.y-.5)*h*z,(end.y-.5)*h2,u)/H,W/focal,H/focal);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.disable(gl.BLEND)
 }
}
