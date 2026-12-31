import * as T from '../../engine/three.module.min.js';
import {clock} from '../../shared/cells/optics.js';

const {sin,cos,PI}=Math;
const {smoothstep:smooth,lerp:mix,clamp}=T.MathUtils;
// One tracer in the same nm coordinate system as the live membrane patch.
// The three atoms and the light around them are enlarged for legibility.
// Over the selected pore the water file replaces the generic solute stream.
export function permeation(scene){
 const marker=new T.Group();
 marker.name='wheat-solute';
 marker.visible=false;
 scene.add(marker);
 const geometry=new T.SphereGeometry(1,24,16);
 const material=new T.ShaderMaterial({
  uniforms:{},
  vertexShader:`
    varying vec3 N,C,V;
    void main(){
      vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*mv;
      N=normalMatrix*mat3(instanceMatrix)*normal;
      C=instanceColor; V=-mv.xyz;
    }`,
  fragmentShader:`
    varying vec3 N,C,V;
    void main(){
      vec3 n=normalize(N),v=normalize(V),l=normalize(vec3(-.4,.75,.53));
      float key=.5+.5*dot(n,l);
      float rim=1.-clamp(dot(n,v),0.,1.);
      float shine=pow(max(0.,dot(n,normalize(l+v))),23.);
      gl_FragColor=vec4(C*(.24+.84*key)+.78*shine+.62*rim*rim,1.);
    }`
 });
 const atoms=new T.InstancedMesh(geometry,material,3*17);
 atoms.frustumCulled=false;
 atoms.instanceMatrix.setUsage(T.DynamicDrawUsage);
 marker.add(atoms);
 const light=new T.ShaderMaterial({
  uniforms:{tint:{value:new T.Color()}},
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
    varying vec2 uv0;
    void main(){
      uv0=uv*2.-1.;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    uniform vec3 tint;
    varying vec2 uv0;
    void main(){
      float r=length(uv0);
      float ring=1.-smoothstep(.007,.025,abs(r-.55));
      float glow=pow(max(0.,1.-r),2.);
      gl_FragColor=vec4(tint,glow*.84+ring*.78);
    }`
 });
 const halo=new T.Mesh(new T.PlaneGeometry(1,1),light);
 marker.add(halo);
 const temp=new T.Object3D(),color=new T.Color();
 function bead(x,y,z,r,col){
  temp.position.set(x,y,z);
  temp.scale.setScalar(r);
  temp.updateMatrix();
  atoms.setMatrixAt(atoms.count,temp.matrix);
  atoms.setColorAt(atoms.count++,color.setHex(col).convertLinearToSRGB())
 }
 function molecule(water,x,y,z,r,tilt,twist){
  bead(x,y,z,r,water?0xf66b54:0x394857);
  for(const sign of [-1,1]){
   const a=water?tilt+sign*104.5*PI/360:tilt+sign*PI/2;
   const d=(water?1.31:1.55)*r;
   bead(x+d*sin(a)*cos(twist),y+d*sin(a)*sin(twist),z+d*cos(a),
    r*(water?.61:.91),water?0xfcffff:0xff6048)
  }
 }
 let start=0,previous='';
 return {marker,show(kind,phase,origin,camera,bearing,span){
  marker.visible=true;
  const water=kind==='water';
  if(previous!==kind){start=clock.value;previous=kind}
  const t=phase==null?(clock.value-start)%8/8:clamp(+phase||0,0,1);
  // One reversible fluctuation path. At the narrowest point waters are in
  // single file and reorient. CO2 dissolves in the lipids away from the pore.
  const height=t<.5?19.9-32.6*t:3.6-21.2*(t-.5);
  const z=height+.32*sin(53*t)+.18*sin(89*t);
  const free=smooth(Math.abs(z),2.6,6.6);
  const drift=free*(1.9*sin(t*16)+.45*sin(t*53)+.22*cos(t*117));
  const x=water?drift+.04*sin(42*t):6.5+drift+.33*sin(t*31);
  const y=water?mix(.17,1.66,free):1.88;
  const r=mix(water?.39:.59,water?.86:.68,free)*clamp(span/31,.67,1);
  // Keep the focus on the exposed plane as the user turns the section.
  marker.position.set(origin.x,origin.y,0);
  marker.rotation.z=bearing;
  atoms.count=0;
  const flip=h=>PI*smooth(h,-1,1)+.14*sin(6*h);
  molecule(water,x,-y,z,r,water?flip(z)+free*1.6*sin(t*16):.72*sin(t*22),.34*cos(33*t));
  if(water){
   for(let i=-8;i<8;i++){
    const h=(z%.76)+.76*i;
    const k=1-smooth(Math.abs(h),3.7,5.2);
    if(k>0&&Math.abs(h-z)>1.05)molecule(true,.045*cos(h*3),-.12,h,.188*k,flip(h),.4*sin(h*2))
   }
  }
  atoms.instanceMatrix.needsUpdate=atoms.instanceColor.needsUpdate=true;
  const diameter=(water?8.6:10.1)*r;
  halo.scale.setScalar(diameter);
  halo.position.set(x,-y-.06,z);
  halo.quaternion.copy(marker.quaternion).invert().multiply(camera.quaternion);
  light.uniforms.tint.value.setHex(water?0x61f5ff:0xffdc6a).convertLinearToSRGB();
  return height
 }}
}
