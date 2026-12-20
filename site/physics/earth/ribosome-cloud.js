import * as T from '../../engine/three.module.min.js';

// All cell-scale 80S complexes use the same two overlapping lobes. The
// transcript sits between them. Units are µm, including in the scaled ER.
// Shade analytic spheres on instanced quads: the projected radius, depth and
// section all come from the physical size, with no minimum pixel diameter.
export const largeRadius=.0096,smallRadius=.0076,offset=.006;
export function ribosomeCloud(parent,uniforms,count,motion){
  const material=new T.ShaderMaterial({
    uniforms,defines:{[motion]:1},transparent:true,depthWrite:true,
    vertexShader:`
      uniform float elapsed;
      varying vec3 axis;
      varying vec2 xy;
      varying float depth;
      void main(){
        vec3 p=instanceMatrix[3].xyz;
        #ifdef BOUND
          float t=.47*elapsed;
          p+=.011*smoothstep(2.,3.2,length(p))*sin(p.yzx*4.2+vec3(t,-t*.86,t*.55));
        #endif
        #ifdef FREE
          float i=float(gl_InstanceID);
          p+=.014*sin(elapsed*vec3(1.,.73,.54)*(1.+fract(i*.618))+i*vec3(1.33,2.4,4.2));
        #endif
        vec4 mv=modelViewMatrix*vec4(p,1.);
        depth=-mv.z;
        axis=normalize(mat3(modelViewMatrix)*instanceMatrix[1].xyz);
        xy=position.xy;
        mv.xy+=xy;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 axis;
      varying vec2 xy;
      varying float depth;
      uniform mat4 projectionMatrix;
      uniform float plane,section,shell;
      uniform bool slice;
      const float offset=${offset};
      float front(vec3 c,float radius){
        vec2 delta=xy-c.xy;
        float r=radius*radius-dot(delta,delta);
        return r<0.?-1.:c.z+sqrt(r);
      }
      void main(){
        vec3 shift=offset*axis;
        float a=front(shift,${largeRadius}),b=front(-shift,${smallRadius});
        float z=max(a,b),d=depth-z;
        if(z<-.05||(slice&&d-plane<section))discard;
        vec3 n=normalize(vec3(xy,z)+(a>b?-shift:shift));
        vec3 tone=a>b?vec3(.94,.63,.61):vec3(.48,.79,.81);
        float diffuse=.57+.48*dot(n,normalize(vec3(-.6,.8,.55)));
        vec3 color=tone*diffuse+.25*pow(max(0.,dot(n,normalize(vec3(-.3,.4,1.)))),12.);
        float alpha=1.;
        #ifdef BOUND
          alpha=shell;
          if(alpha<=.001)discard;
        #endif
        gl_FragColor=vec4(color,alpha);
        gl_FragDepth=.5+.5*(projectionMatrix[3][2]/d-projectionMatrix[2][2]);
      }`
  });
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(.032,.032),material,count);
  mesh.renderOrder=4;
  mesh.frustumCulled=false;
  parent.add(mesh);
  return mesh;
}

// Recover the cytoplasmic side of each baked attachment (exported 19 nm
// along the vertex normal). Transform the normal before applying the 80S
// offset so the compressed nuclear frame cannot shrink bound ribosomes.
export function bindRibosomes(parent,u,body,sites){
  const mesh=ribosomeCloud(parent,u,sites.length/3,'BOUND');
  const {position,normal}=body.attributes;
  const scale=200;
  const key=(x,y,z)=>x+2048*y+4194304*z;
  const hash=v=>key(Math.round(v.x*scale),Math.round(v.y*scale),Math.round(v.z*scale));
  const indices=new Map(),p=new T.Vector3(),n=p.clone(),site=p.clone();
  // Include adjacent bins for normals quantized at a mesh seam. The
  // exporter keeps the sites at least 44 nm apart.
  for(let i=0;i<mesh.count;i++){
    const base=hash(site.fromArray(sites,i*3));
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)
      indices.set(base+key(x,y,z),i);
  }
  const inverse=parent.matrix.clone().invert();
  const transform=new T.Matrix3().getNormalMatrix(parent.matrix);
  const up=new T.Vector3(0,1,0),q=new T.Quaternion();
  const axis=p.clone(),m=new T.Matrix4(),best=new Float32Array(mesh.count).fill(Infinity);
  for(let k=0;k<position.count;k++){
    n.fromBufferAttribute(normal,k);
    p.fromBufferAttribute(position,k).addScaledVector(n,.019);
    const i=indices.get(hash(p));
    if(i===undefined)continue;
    const d=p.distanceToSquared(site.fromArray(sites,i*3));
    if(d>=best[i])continue;
    best[i]=d;
    axis.copy(n).applyNormalMatrix(transform).negate();
    p.fromBufferAttribute(position,k).applyMatrix4(parent.matrix)
      .addScaledVector(axis,-offset-largeRadius).applyMatrix4(inverse);
    axis.transformDirection(inverse);
    mesh.setMatrixAt(i,m.makeRotationFromQuaternion(q.setFromUnitVectors(up,axis)).setPosition(p));
  }
  if(best.includes(Infinity))throw Error('Missing ER ribosome attachment');
  return mesh;
}
