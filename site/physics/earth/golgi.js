import * as T from '../../engine/three.module.min.js';

// The seven lumen boundaries are the same closed surfaces in both views.
// Only the camera-facing clipping plane changes for a section.
// A vesicle and its cargo follow exactly the same trajectory, including
// when the cell is rotated, paused or intersected by the section plane.
const motion=`
  uniform float elapsed;
  vec3 drift(float k){
    float t=elapsed*(.62+.19*cos(k*8.));
    return .011*vec3(sin(k*3.+t),cos(k*9.-t*.7),sin(2.42*k+t*.81));
  }`;
const vertex=`
  attribute vec2 detail;
  varying vec3 P,N,V;
  varying vec2 info;
  ${motion}
  void main(){
    vec3 p=position;
    info=detail;
    N=normalMatrix*normal;
    #ifdef BUBBLE
      float k=float(gl_InstanceID);
      p=(instanceMatrix*vec4(position,1.)).xyz;
      p+=drift(k);
      info=vec2(7.,.1);
    #endif
    P=p;
    V=-(modelViewMatrix*vec4(p,1.)).xyz;
    gl_Position=projectionMatrix*vec4(-V,1.);
  }`;
const fragment=`
  varying vec3 P,N,V;
  varying vec2 info;
  uniform highp sampler3D grain;
  uniform float shell,lining,plane,section;
  uniform bool slice;
  float noiseAt(vec3 p){return texture(grain,p/64.).r-.5;}
  void main(){
    float depth=V.z-plane;
    if(slice&&depth<section)discard;
    bool lumen=!gl_FrontFacing;
    vec3 n=normalize(N)*(lumen?-1.:1.),v=normalize(V);
    float broad=noiseAt(P*19.)+.45*noiseAt(P*37.);
    float fine=noiseAt(P*123.)+.72*noiseAt(P*271.);
    float relief=.58*broad+.43*noiseAt(P*60.)+.36*fine;
    vec3 dx=dFdx(-V),dy=dFdy(-V);
    vec3 U=cross(dy,n),W=cross(n,dx);
    float det=dot(dx,U);
    n=normalize(n-.0029*sign(det)*(U*dFdx(relief)+W*dFdy(relief))/(abs(det)+1.e-8));
    vec3 key=normalize(vec3(-.64,.8,.42)),fill=normalize(vec3(.77,.37,-.5));
    float sun=clamp(.45+.55*dot(key,n)+.18*broad,.0,1.);
    float shine=pow(max(0.,dot(n,normalize(key+v))),23.);
    float rim=pow(1.-clamp(dot(n,v),0.,1.),2.1);
    float back=pow(max(0.,dot(n,fill)),2.);
    vec3 honey=vec3(1.,.79,.58),ice=vec3(.64,.69,1.);
    float alpha;
    #ifdef BUBBLE
      vec3 tone=vec3(.87,.53,.366);
      alpha=lining;
    #else
      float k=info.x/6.;
      vec3 tone=mix(vec3(.68,.40,.45),vec3(.96,.54,.31),k);
      alpha=shell;
    #endif
    if(alpha<=0.)discard;
    vec3 color=tone*(.36+.77*sun+.13*fine+.18*broad);
    color+=honey*(.33*shine+(.29+.27*sun)*rim)+ice*(.18*back+.04);
    color*=1.-.56*info.y;
    if(lumen)color=color*.39+vec3(.069,.024,.044);
    color=mix(color,vec3(.105,.066,.132),smoothstep(-.28,.6,depth)*.60);
    if(slice){
      float lip=1.-smoothstep(.001,.0035+min(.006,fwidth(depth)),depth-section);
      color=mix(color,vec3(1.,.83,.605),lip);
    }
    vec3 excess=max(color-.76,vec3(0.));
    gl_FragColor=vec4(min(color,vec3(.76))+.24*excess/(.24+excess),alpha);
  }`;

export function buildGolgi(buffer,group,uniforms){
  const view=new DataView(buffer);
  if(view.getUint32(0)!==0x474f4c31)throw Error('Golgi mesh version');
  const n=view.getUint32(4,true),triangles=view.getUint32(8,true);
  const position=Float32Array.from(new Int16Array(buffer,12,n*3),x=>x/20000);
  const detail=Float32Array.from(new Uint8Array(buffer,12+n*6,n*2),(x,i)=>i%2?x/255:x);
  const body=new T.BufferGeometry();
  body.setAttribute('position',new T.BufferAttribute(position,3));
  body.setAttribute('detail',new T.BufferAttribute(detail,2));
  body.setIndex(new T.BufferAttribute(new Uint32Array(buffer,12+n*8,triangles*3),1));
  body.computeVertexNormals();
  const off=12+n*8+triangles*12;
  const count=view.getUint32(off,true),cargo=view.getUint32(off+4,true);
  const sites=new Float32Array(buffer,off+8,count*4);
  function paint(bubble){
    return new T.ShaderMaterial({uniforms,defines:bubble?{BUBBLE:1}:{},vertexShader:vertex,
      fragmentShader:fragment,side:T.DoubleSide,transparent:true,depthWrite:true});
  }
  const stack=new T.Mesh(body,paint(false));
  group.add(stack);
  const sphere=new T.SphereGeometry(1,26,18);
  sphere.setAttribute('detail',new T.BufferAttribute(new Float32Array(sphere.attributes.position.count*2),2));
  const buds=new T.InstancedMesh(sphere,paint(true),count);
  const m=new T.Matrix4();
  for(let i=0;i<count;i++){
    const [x,y,z,r]=sites.subarray(i*4,i*4+4);
    buds.setMatrixAt(i,m.makeScale(r,r,r).setPosition(x,y,z));
  }
  buds.renderOrder=2;
  group.add(buds);
  // Illustrative soluble cargo in each free vesicle. Offsets, displacements
  // and sphere radii together never exceed the lumen radius.
  const packets=[],seeds=[];
  for(let i=0;i<count;i++){
    const [x,y,z,r]=sites.subarray(i*4,i*4+4);
    const total=5+Math.round(22*(r/.058)**3);
    for(let j=0;j<total;j++){
      const h=1-2*(j+.5)/total,a=j*2.39996+i*7.31;
      const t=r*(.41+.24*Math.cos(8.11*j+i));
      const w=t*Math.sqrt(1-h*h);
      packets.push(x+w*Math.cos(a),y+w*Math.sin(a),z+t*h);
      seeds.push(i,r);
    }
  }
  const contents=new T.BufferGeometry();
  contents.setAttribute('position',new T.Float32BufferAttribute(packets,3));
  contents.setAttribute('owner',new T.Float32BufferAttribute(seeds,2));
  const soluble=new T.Points(contents,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      ${motion}
      uniform float plane,pixels;
      attribute vec2 owner;
      varying float depth,seed;
      void main(){
        seed=fract(float(gl_VertexID)*.61803);
        float a=seed*52.+elapsed*(1.1+seed);
        vec3 p=position+drift(owner.x)+.051*owner.y*vec3(sin(a),cos(a*1.1),sin(1.32*a));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=clamp(owner.y*(.24+.17*seed)*pixels*projectionMatrix[1][1]/gl_Position.w,1.,48.);
        depth=gl_Position.w-plane;
      }`,
    fragmentShader:`
      varying float depth,seed;
      uniform float section,lining;
      uniform bool slice;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float r=dot(d,d);
        if(!slice||depth<section||r>1.)discard;
        float shine=pow(max(0.,1.-length(d+.28)),2.);
        vec3 c=mix(vec3(.94,.53,.21),vec3(1.,.88,.59),seed)*(.99-.45*r)+.65*shine;
        gl_FragColor=vec4(c,lining*(1.-smoothstep(.59,1.,r)));
      }`
  }));
  // Test against the remaining wall, so cargo is visible only in an
  // opened vesicle. An intact vesicle in front of the cut stays opaque.
  soluble.renderOrder=3;
  group.add(soluble);
  const points=new T.BufferGeometry();
  points.setAttribute('position',new T.BufferAttribute(new Float32Array(buffer,off+8+count*16,cargo*3),3));
  const parcels=new T.Points(points,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float plane,pixels,elapsed;
      varying float depth,seed;
      void main(){
        seed=fract(float(gl_VertexID)*.61803);
        float a=seed*46.+elapsed*1.6;
        vec3 p=position+.0014*vec3(sin(a),cos(a*1.43),sin(a*.78));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=clamp((.003+.004*seed)*pixels*projectionMatrix[1][1]/gl_Position.w,1.,28.);
        depth=gl_Position.w-plane;
      }`,
    fragmentShader:`
      varying float depth,seed;
      uniform float section,shell;
      uniform bool slice;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float r=dot(d,d);
        if(!slice||depth<section||r>1.)discard;
        float shine=pow(max(0.,1.-length(d+.24)),2.);
        gl_FragColor=vec4(vec3(.91,.55,.31)*(.65+.4*seed)+shine*.5,shell*(1.-smoothstep(.51,1.,r)));
      }`
  }));
  parcels.renderOrder=1;group.add(parcels);
  return {film:null,scatter:parcels};
}
