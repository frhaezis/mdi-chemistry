import {bindRibosomes} from './ribosome-cloud.js';
import {bakedSurface} from './model-data.js';
import {assemble,finish} from './assembly.js';
import {nuclearParts} from './nuclear.js';
import {segmentedProfile,segmentedInterior,segmentedExport} from './segmented.js';
import * as T from '../../engine/three.module.min.js';

// The surface bounds the perinuclear space and the entire ER lumen.
// A common displacement keeps attached ribosomes with the membrane.
const vertex=`
  attribute float occlusion;
  uniform float elapsed;
  varying float shadow;
  varying vec3 P,V,N;
  void main(){
    vec3 p=position;
    #ifdef PORE
      p=(instanceMatrix*vec4(position,1.)).xyz;
    #endif
    P=p;
    float t=.47*elapsed;
    p+=.011*smoothstep(2.,3.2,length(p))*sin(p.yzx*4.2+vec3(t,-t*.86,t*.55));
    shadow=occlusion;
    N=normalMatrix*normal;
    V=-(modelViewMatrix*vec4(p,1.)).xyz;
    gl_Position=projectionMatrix*vec4(-V,1.);
  }`;

const fragment=`
  varying vec3 P,V,N;
  varying float shadow;
  uniform highp sampler3D grain;
  uniform float shell,lining,plane,section;
  #ifdef CELL
    uniform float envelope;
  #endif
  uniform bool slice;
  float noise3(vec3 p){return texture(grain,p/64.).r-.5;}
  void main(){
    float depth=V.z-plane;
    if(slice&&depth<section)discard;
    vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
    vec3 v=normalize(V);
    vec3 key=normalize(vec3(-.62,.76,.44));
    float low=noise3(P*6.)+.55*noise3(P*17.);
    float high=noise3(P*73.)+.58*noise3(P*152.)+.29*noise3(P*326.);
    float relief=low*.46+high*.38+.49*noise3(P*33.);
    vec3 dx=dFdx(-V),dy=dFdy(-V);
    vec3 u=cross(dy,n),w=cross(n,dx);
    float det=dot(dx,u);
    vec3 grad=sign(det)*(u*dFdx(relief)+w*dFdy(relief));
    n=normalize(n-.005*grad/(abs(det)+.009*length(grad)+1.e-9));
    float rim=pow(1.-clamp(dot(n,v),0.,1.),2.);
    float sun=clamp(.52+.54*dot(n,key)+.15*low,0.,1.);
    float glint=pow(max(0.,dot(n,normalize(key+v))),19.);
    float r=length(P);
    #ifdef SEGMENTED
      r=1.945-.115*shadow;
    #endif
    vec3 ice=vec3(.69,.78,1.);
    vec3 gold=vec3(1.,.79,.65);
    float alpha=1.;
    vec3 c;
    #ifdef PORE
      c=mix(vec3(.29,.13,.24),vec3(.86,.59,.56),sun)+.19*rim+.18*glint;
    #else
      float er=smoothstep(1.96,2.04,r);
      float smoothER=smoothstep(2.94,3.15,r);
      vec3 lilac=mix(vec3(.65,.52,.76),vec3(.40,.63,.79),smoothER);
      vec3 color=mix(vec3(.81,.48,.54),lilac,er);
      c=color*(.37+.73*sun+.20*high+.18*low);
      c+=gold*(glint*.27+rim*.29)+ice*(rim*.16+.055);
      c*=1.-.49*shadow;
      if(!gl_FrontFacing)c=c*.34+vec3(.049,.028,.052);
      #if defined(CELL) || defined(ISOLATED)
        // The rose and plum domains of the v3 nucleus, on the porous ER mesh.
        float domains=.66*noise3(P*5.)+.6*noise3(P*15.)+.49*noise3(P*26.)+.46*high;
        vec3 rose=mix(vec3(.426,.226,.389),vec3(.913,.599,.577),smoothstep(-.38,.38,domains));
        rose*=.58+.56*sun+.23*high;
        rose+=vec3(.36,.26,.33)*rim+.24*glint;
        c=mix(rose,c,er);
        float coat=clamp(.62+.31*rim+.32*domains,.38,1.);
        #ifdef CELL
          coat*=envelope;
          #ifdef SEGMENTED
            if(!gl_FrontFacing||r<1.91)coat*=slice?.84:.18;
          #else
            if(!gl_FrontFacing||r<1.91)coat*=.16;
          #endif
        #else
          coat*=shell;
          if(!gl_FrontFacing||r<1.91)coat*=slice?.84:.18;
        #endif
        alpha=mix(coat,shell,er);
      #else
        alpha=mix(1.,shell,er);
      #endif
    #endif
    #if defined(ISOLATED) && defined(PORE)
      alpha=sqrt(shell);
    #endif
    if(alpha<=.001)discard;
    c=mix(c,vec3(.09,.065,.16),smoothstep(-.52,2.9,depth)*.61);
    #ifndef PORE
      if(slice){
        float edge=1.-smoothstep(.004,.012+min(.018,fwidth(depth)),depth-section);
        c=mix(c,vec3(1.,.82,.73),edge);
      }
    #endif
    vec3 over=max(c-.77,vec3(0.));
    gl_FragColor=vec4(min(c,vec3(.77))+.23*over/(.23+over),alpha);
  }`;

export function buildER(...args){
  return finish(reticulum(...args));
}
export function assembleER(buffer,group,uniforms,isolated=false,pause){
  return assemble(reticulum(buffer,group,uniforms,isolated),pause);
}
function* reticulum(buffer,group,uniforms,isolated=false){
  const view=new DataView(buffer);
  const segmented=view.getUint32(0)===0x53454731;
  if(!segmented&&view.getUint32(0)!==(isolated?0x52455431:0x52455432))throw Error('ER mesh version');
  const n=view.getUint32(4,true),triangles=view.getUint32(8,true),count=view.getUint32(12,true);
  const body=bakedSurface(buffer,16,n,triangles,false);
  yield;
  const offset=16+n*8+triangles*12;
  const sites=isolated?new Float32Array(buffer,offset,count*3):new Uint32Array(buffer,offset,count);
  const paint=defines=>new T.ShaderMaterial({defines:uniforms.envelope?{...defines,CELL:1}:isolated?{...defines,ISOLATED:1}:defines,uniforms,vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:true,side:T.DoubleSide});
  const shell=new T.Mesh(body,paint(segmented?{SEGMENTED:1}:{}));
  if(uniforms.envelope){
    shell.userData.part=isolated?'nucleus':'er';shell.userData.reticulum=true;group.userData.hasShell=true;
    if(segmented)shell.userData.segmented=true
  }
  const bead=new T.IcosahedronGeometry(.021,uniforms.envelope?1:0);
  bead.setAttribute('occlusion',new T.BufferAttribute(new Float32Array(bead.attributes.position.count),1));
  const data=new Float32Array(buffer,sites.byteOffset+sites.byteLength);
  shell.renderOrder=1;
  if(segmented){
    const axes=segmentedProfile(data);
    yield* segmentedInterior(group,uniforms,axes);
    const pore=new T.InstancedMesh(bead,paint({PORE:1}),8*axes.pores.length);
    const up=new T.Vector3(0,0,1),p=new T.Vector3(),rotation=new T.Quaternion(),m=new T.Matrix4();
    for(const [i,site] of axes.pores.entries()){
      rotation.setFromUnitVectors(up,site.normal);
      for(let j=0;j<8;j++){
        const a=Math.PI*j/4;
        p.set(.066*Math.cos(a),.066*Math.sin(a),.033).multiplyScalar(1/axes.unit).applyQuaternion(rotation).add(site.p);
        pore.setMatrixAt(i*8+j,m.makeScale(.73,.73,.73).setPosition(p))
      }
    }
    pore.renderOrder=2;
    group.add(shell,pore);
    return {shell,pore,axes,cycle:segmentedExport}
  }
  yield* nuclearParts(group,uniforms,isolated);
  yield;
  const ribosomes=bindRibosomes(group,uniforms,body,sites,isolated);
  const m=new T.Matrix4();
  // Eightfold outer rims leave the actual openings in the envelope unobstructed.
  const axes=data;
  const pore=new T.InstancedMesh(bead,paint({PORE:1}),8*axes.length/3);
  const up=new T.Vector3(0,0,1),axis=new T.Vector3(),p=new T.Vector3(),rotation=new T.Quaternion();
  for(let i=0;i<axes.length/3;i++){
    axis.fromArray(axes,i*3);
    rotation.setFromUnitVectors(up,axis);
    for(let j=0;j<8;j++){
      const angle=Math.PI*j/4;
      p.set(.066*Math.cos(angle),.066*Math.sin(angle),1.946).applyQuaternion(rotation);
      pore.setMatrixAt(i*8+j,m.makeScale(1.28,1.28,1.28).setPosition(p));
    }
  }
  pore.renderOrder=2;
  group.add(shell,pore);
  return {scatter:ribosomes,shell,pore,axes};
}
