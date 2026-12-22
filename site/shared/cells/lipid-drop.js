import * as T from '../../engine/three.module.min.js';

// A white adipocyte holds one large, eccentric lipid droplet. At the
// cytosolic rim the monolayer fills the field. Its texture stays in the
// droplet's coordinates and is filtered at the current optical resolution.
export function lipidDrop(inside){
 const uniforms={
  alpha:{value:1},grain:{value:inside.userData.grain},cut:{value:0},clock:{value:0}
 };
 const skin=new T.ShaderMaterial({
  uniforms,
  vertexShader:`
   varying vec3 normalView,positionView,local;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    normalView=normalMatrix*normal;
    local=vec3(22.25,22.28,21.21)*position;
    positionView=p.xyz;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform highp sampler3D grain;
   uniform float alpha;
   uniform float cut,clock;
   varying vec3 normalView,positionView,local;
   float sampleAt(vec3 p){return texture(grain,p/64.).r-.5;}
   void main(){
    if(-positionView.z<cut)discard;
    vec3 n=normalize(normalView),eye=normalize(-positionView);
    vec3 p=local;
    float slope=max(length(dFdx(p)),length(dFdy(p)));
    float close=1.-smoothstep(.004,.045,slope);
    float broad=sampleAt(p*.87)+.51*sampleAt(p*2.3);
    float soft=sampleAt(p*18.)+.53*sampleAt(p*58.);
    // The finer correlated patches suggest surface proteins. A lipid
    // droplet has one leaflet, no second membrane or transport pores.
    vec3 x=p*86.+vec3(.39,.17,.22)*sin(clock*.36+p.z);
    float cluster=sampleAt(x)+.4*sampleAt(x*1.35)+.14*soft;
    float coat=smoothstep(.22,.37,cluster)*close;
    float granules=sampleAt(p*280.)+.44*sampleAt(p*718.);
    float height=broad*.33+soft*.26+close*(.16*granules+.62*coat);
    vec3 a=dFdx(positionView),b=dFdy(positionView);
    vec3 u=cross(b,n),v=cross(n,a);
    float det=dot(a,u);
    vec3 g=sign(det)*(u*dFdx(height)+v*dFdy(height));
    n=normalize(n-(.014+.84*slope)*g/(abs(det)+(.012+.88*slope)*length(g)+1.e-12));
    vec3 light=normalize(vec3(-.72,.79,.64));
    float spec=pow(max(0.,dot(n,normalize(light+eye))),24.);
    vec3 base=mix(vec3(.99,.7,.31),vec3(.68,.32,.28),coat);
    float diffuse=clamp(.65+.37*dot(n,light)+.14*broad+.13*soft+.12*close*granules,.2,1.3);
    float rim=pow(1.-clamp(dot(n,eye),0.,1.),2.);
    gl_FragColor=vec4(base*diffuse+vec3(.22,.24,.31)*rim+vec3(.28,.26,.23)*spec,alpha);
   }`
 });
 const mesh=new T.Mesh(new T.SphereGeometry(1,128,80),skin);
 mesh.position.set(2.33,0,0);
 mesh.scale.set(22.25,22.28,21.21);
 mesh.userData.part='lipid';
 inside.add(mesh);
 const part={label:'Липидная капля',fixed:1,part:'lipid',set(f){
  mesh.visible=f>0;
  uniforms.alpha.value=f;
  for(const mat of [skin,section.material]){mat.opacity=f;mat.transparent=f<1;mat.depthWrite=f>.75}
 }};
 // The section exposes neutral fat on the cut plane. Intersect the
 // ellipsoid in its local frame, including the eccentric offset.
 const section=new T.Mesh(new T.CircleGeometry(1,128),new T.ShaderMaterial({
  uniforms,vertexShader:`
   varying vec2 uv0;
   void main(){
    uv0=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform highp sampler3D grain;
   uniform float alpha;
   varying vec2 uv0;
   void main(){
    float rim=smoothstep(.975,.99,length(uv0));
    vec3 p=vec3(uv0,0.);
    float g=texture(grain,p*.4).r*.52+texture(grain,p*1.46).r*.48;
    gl_FragColor=vec4(mix(vec3(1.,.72,.37)*(.79+.31*g),vec3(1.,.87,.55),rim),alpha);
   }`,side:T.DoubleSide}));
 mesh.add(section);section.visible=false;
 const normal=new T.Vector3(),eye=new T.Vector3(0,0,1);
 function update(t){
  if(!mesh.visible)return;
  uniforms.cut.value=inside.userData.cutDepth;
  uniforms.clock.value=t;
  section.visible=false;
  if(!uniforms.cut.value)return;
  mesh.updateWorldMatrix(true,false);
  const a=mesh.matrixWorld.elements;
  normal.set(a[2],a[6],a[10]);
  const gap=(inside.userData.camera.position.z-uniforms.cut.value-a[14])/normal.length();
  if(Math.abs(gap)>=1)return;
  normal.normalize();
  section.position.copy(normal).multiplyScalar(gap);
  section.quaternion.setFromUnitVectors(eye,normal);
  section.scale.setScalar(Math.sqrt(1-gap**2));
  section.visible=true
 }
 return {part,update}
}
