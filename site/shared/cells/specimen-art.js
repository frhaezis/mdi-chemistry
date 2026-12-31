import * as T from '../../engine/three.module.min.js';
import {sequence} from './optics.js';
import {leaflets} from './leaflet.js';

export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),tau=Math.PI*2;
export const ring=(a,r,z=0)=>V(r*Math.cos(a),r*Math.sin(a),z);
export const path=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i));

// Shared specimen-space illumination and a camera-facing plane. Keep
// local texture coordinates attached to the specimen on every orbit.
const vertex=`
  varying vec3 P,N,V,C;
  uniform float elapsed;
  uniform vec3 hue;
  uniform float life;
  void main(){
    vec3 n=normal;
    vec3 p=position;
    C=hue;
    #ifdef USE_INSTANCING
      p=(instanceMatrix*vec4(p,1.)).xyz;
      n=mat3(instanceMatrix)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),
        dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)));
      C=instanceColor;
    #endif
    P=p;
    p+=life*sin(p.zxy*5.+elapsed*vec3(.39,.66,-.48));
    N=normalMatrix*n;
    V=-(modelViewMatrix*vec4(p,1.)).xyz;
    gl_Position=projectionMatrix*vec4(-V,1.);
  }`;
const fragment=`
  ${leaflets}
  varying vec3 P,N,V,C;
  uniform float section,plane,shell,lining,opacity,layer,span,unitScale;
  uniform bool slice;
  #ifdef PLASTID_RIBOSOMES
    uniform bool highlightRibosomes;
  #endif
  uniform highp sampler3D grain;
  float noise3(vec3 p){return texture(grain,p/64.).r-.5;}
  void main(){
    float z=V.z-plane;
    if(slice&&z<section)discard;
    #ifdef PLASTID_RIBOSOMES
      if(highlightRibosomes){
        float light=.87+.33*max(0.,dot(normalize(N),normalize(vec3(-.6,.7,.5))));
        gl_FragColor=vec4(C*light+.10,1.);
        return;
      }
    #endif
    float alpha=opacity*(layer<.5?1.:layer<1.5?shell:lining);
    if(alpha<.001)discard;
    vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
    vec3 v=normalize(V);
    vec3 key=normalize(vec3(-.69,.75,.39));
    float low=noise3(P*6.)+.62*noise3(P*17.);
    float fine=noise3(P*86.)+.64*noise3(P*157.)+.37*noise3(P*315.);
    float relief=.4*low+.4*noise3(P*31.)+.42*fine;
    vec3 dx=dFdx(-V)/unitScale,dy=dFdy(-V)/unitScale;
    vec3 u=cross(dy,n),w=cross(n,dx);
    float det=dot(dx,u);
    vec3 grad=sign(det)*(u*dFdx(relief)+w*dFdy(relief));
    n=normalize(n-.0029*grad/(abs(det)+.007*length(grad)+1.e-10));
    float rim=pow(1.-clamp(dot(n,v),0.,1.),2.2);
    float sun=clamp(.44+.58*dot(n,key)+.15*low,0.,1.);
    float sheen=pow(max(0.,dot(n,normalize(key+v))),23.);
    vec3 color=C*(.29+.84*sun+.17*low+.18*fine);
    color+=vec3(1.,.80,.64)*(.25*sheen+.27*rim)+vec3(.56,.68,.94)*(.05+.18*rim);
    if(!gl_FrontFacing)color*=.48;
    color=mix(color,vec3(.083,.041,.108),.63*smoothstep(-.23,1.12,z/span));
    #ifdef LEAFLET
      color=leafletTone(color,P,-V,n,v);
    #endif
    if(slice){
      float lip=1.-smoothstep(.001,.004+min(.009,fwidth(z)),z-section);
      color=mix(color,vec3(1.,.84,.63),lip*.84);
    }
    vec3 over=max(color-.8,vec3(0.));
    gl_FragColor=vec4(min(color,vec3(.8))+.2*over/(.2+over),alpha);
  }`;

const blankSpheres=new Map();
// Subdivide one triangular face at a time. This preserves the ordering
// used by the baked LOD index buffers, including seam vertices. Building
// all 132,540 corners in one constructor blocked input during the approach.
export function* prepareSphere(detail){
  if(blankSpheres.has(detail))return;
  const f=(1+Math.sqrt(5))*.5;
  const vertices=[-1,f,0,1,f,0,-1,-f,0,1,-f,0,0,-1,f,0,1,f,0,-1,-f,0,1,-f,f,0,-1,f,0,1,-f,0,-1,-f,0,1];
  const faces=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,
               3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];
  const g=new T.IcosahedronGeometry(1,0);
  g.parameters.detail=detail;
  for(let i=0;i<20;i++){
    const piece=new T.PolyhedronGeometry(vertices,faces.slice(3*i,3*i+3),1,detail);
    for(const [name,{array,itemSize}] of Object.entries(piece.attributes)){
      if(!i)g.setAttribute(name,new T.BufferAttribute(new Float32Array(array.length*20),itemSize));
      g.attributes[name].array.set(array,i*array.length);
    }
    yield;
  }
  blankSpheres.set(detail,g);
}

export function atelier(group,uniforms,seed=851,span=1,compact=false){
  const random=sequence(seed),range=(a,b)=>a+(b-a)*random();
  const color=hex=>new T.Color(hex).convertLinearToSRGB();
  const pick=a=>a[Math.floor(random()*a.length)];
  function direction(){
    const z=range(-1,1);
    return ring(tau*random(),Math.sqrt(1-z*z),z);
  }
  const ball=(radius=1)=>direction().multiplyScalar(radius*Math.cbrt(random()));
  const batches=new Map(),tubes=new Map();
  function paint(hex,layer,opacity,life){
    return new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
      uniforms:{unitScale:{value:1},...uniforms,hue:{value:color(hex)},layer:{value:layer},opacity:{value:opacity},life:{value:life},span:{value:span}},
      transparent:true,side:T.DoubleSide,depthWrite:true});
  }
  function mesh(geo,hex,layer=0,order=0,opacity=1,life=0){
    const object=new T.Mesh(geo,paint(hex,layer,opacity,life));
    object.renderOrder=order;
    group.add(object);
    return object;
  }
  function bead(pos,size,hex,layer=0,rotation=null,order=0,life=0,resolution){
    const detail=resolution??(!compact&&(typeof size==='number'?size:size.x)>.047?2:0);
    const key=[layer,order,detail,life].join('/');
    if(!batches.has(key))batches.set(key,{layer,order,detail,life,items:[]});
    const scale=typeof size==='number'?V(size,size,size):size;
    const matrix=new T.Matrix4().compose(pos,rotation||new T.Quaternion(),scale);
    batches.get(key).items.push([matrix,color(hex)]);
  }
  function blob(origin,scale,hex,layer=0,rough=.08,order=0,opacity=1){
    const detail=compact?5:scale.length()>1?46:17;
    if(!blankSpheres.has(detail))blankSpheres.set(detail,new T.IcosahedronGeometry(1,detail));
    const geo=blankSpheres.get(detail).clone();
    const v=geo.attributes.position,p=V(),a=random()*tau;
    for(let i=0;i<v.count;i++){
      p.fromBufferAttribute(v,i);
      const {x,y,z}=p;
      const shape=rough?1+rough*(.52*Math.sin(5*x+4*y+a)*Math.cos(6*z-a)+.34*Math.sin(7*y-3*z+6*x)+
        .21*Math.cos(16*z+9*y+4*x+a)+.122*Math.sin(24*x-17*y+18*z)):1;
      p.multiplyScalar(shape).multiply(scale).add(origin);
      v.setXYZ(i,p.x,p.y,p.z);
    }
    geo.computeVertexNormals();
    return mesh(geo,hex,layer,order,opacity);
  }
  // Merge fibres by material. Thousands of short independent draw calls
  // would otherwise dominate the time to orbit a chromosome on a phone.
  function tube(points,radius,hex,layer=0,sides=6,order=0,closed=false){
    const key=[hex,layer,order].join('/');
    if(!tubes.has(key))tubes.set(key,{hex,layer,order,positions:[],normals:[],faces:[]});
    const batch=tubes.get(key),base=batch.positions.length/3;
    const curve=new T.CatmullRomCurve3(points,closed);
    const geo=new T.TubeGeometry(curve,Math.max(4,Math.floor((points.length-1)/(compact?3:1))),radius,compact?3:sides,closed);
    for(const n of geo.attributes.position.array)batch.positions.push(n);
    for(const n of geo.attributes.normal.array)batch.normals.push(n);
    for(const j of geo.index.array)batch.faces.push(base+j);
  }
  function finish(){
    for(const {layer,order,detail,life,items} of batches.values()){
      const mat=paint(0xffffff,layer,1,life);
      mat.side=T.FrontSide;
      const beads=new T.InstancedMesh(new T.IcosahedronGeometry(1,detail),mat,items.length);
      items.forEach(([m,c],i)=>{beads.setMatrixAt(i,m);beads.setColorAt(i,c)});
      beads.renderOrder=order;group.add(beads);
    }
    for(const {hex,layer,order,positions,normals,faces} of tubes.values()){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      g.setIndex(faces);mesh(g,hex,layer,order);
    }
    batches.clear();tubes.clear();
  }
  return {random,range,direction,ball,pick,bead,mesh,blob,tube,paint,finish};
}
