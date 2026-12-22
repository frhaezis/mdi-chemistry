import * as T from '../../engine/three.module.min.js';
import {surfaceBlocks} from './visible-surfaces.js';

// All cell-scale 80S complexes use the same two overlapping lobes. The
// transcript sits between them. Units are µm, including in the scaled ER.
// Shade analytic spheres on instanced quads: the projected radius, depth and
// section all come from the physical size, with no minimum pixel diameter.
export const largeRadius=.0096,smallRadius=.0076,offset=.006;
export function ribosomeCloud(parent,uniforms,count,motion,ownLayer=false){
  const material=new T.ShaderMaterial({
    uniforms:{...uniforms,umToScene:{value:1},detailIds:{value:new Float32Array(8).fill(-1)},detailMix:{value:new Float32Array(8)}},defines:{[motion]:1,...(ownLayer?{OWN_LAYER:1}:{})},transparent:true,depthWrite:true,
    vertexShader:`
      uniform float elapsed,umToScene;
      uniform float detailIds[8],detailMix[8];
      varying vec3 axis;
      varying vec2 xy;
      varying float depth,coverage;
      void main(){
        coverage=1.;
        #ifdef OWN_LAYER
          for(int k=0;k<8;k++)if(detailIds[k]==float(gl_InstanceID))coverage-=detailMix[k];
          if(coverage<=.001){gl_Position=vec4(3.,3.,3.,1.);return;}
        #endif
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
        #ifdef BOUND
          // Store attachment sites, not translated centres. Apply the
          // physical separation along the transformed normal, even when
          // the host has an eccentric or highly flattened nucleus.
          axis=normalize(normalMatrix*instanceMatrix[1].xyz);
          mv.xyz-=axis*(${offset+largeRadius}*umToScene);
        #else
          axis=normalize(mat3(modelViewMatrix)*instanceMatrix[1].xyz);
        #endif
        depth=-mv.z;
        xy=position.xy;
        mv.xy+=xy*umToScene;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 axis;
      varying vec2 xy;
      varying float depth,coverage;
      uniform mat4 projectionMatrix;
      uniform float plane,section,shell,lining,umToScene;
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
        float z=max(a,b),d=depth-z*umToScene;
        if(z<-.05||(slice&&d-plane<section))discard;
        vec3 n=normalize(vec3(xy,z)+(a>b?-shift:shift));
        vec3 tone=a>b?vec3(.78,.54,.73):vec3(.43,.75,.78);
        float diffuse=.57+.48*dot(n,normalize(vec3(-.6,.8,.55)));
        vec3 color=tone*diffuse+.25*pow(max(0.,dot(n,normalize(vec3(-.3,.4,1.)))),12.);
        float alpha=1.;
        #ifdef BOUND
          alpha=shell;
          #ifdef OWN_LAYER
            alpha*=lining;
          #endif
          if(alpha<=.001)discard;
        #endif
        gl_FragColor=vec4(color,alpha*coverage);
        gl_FragDepth=.5+.5*(projectionMatrix[3][2]/d-projectionMatrix[2][2]);
      }`
  });
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(.032,.032),material,count);
  mesh.userData.part='ribosome';
  mesh.userData.bound=motion==='BOUND';
  mesh.renderOrder=4;
  mesh.frustumCulled=false;
  parent.add(mesh);
  return mesh;
}

// Evaluate the same two spherical caps in the camera frame for pointer
// targeting. A plane raycast would select invisible corners, and a
// centre-only test misses the large subunit on a tilted cisterna.
export function ribosomeHits(mesh,camera,rect,x,y,margin=0,limit=1,only){
  const {defines,uniforms:u}=mesh.material;
  const bound=defines.BOUND;
  if(!mesh.count||!mesh.visible||bound&&(u.shell.value<.01||defines.OWN_LAYER&&u.lining.value<.01))return [];
  const view=new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld);
  const transform=new T.Matrix3().getNormalMatrix(view);
  const {width:w,height:h}=rect,projection=camera.projectionMatrix.elements;
  const unit=u.umToScene.value;
  const cut=u.slice?.value?u.plane.value+u.section.value:0;
  const values=mesh.instanceMatrix.array,site=new T.Vector3(),axis=new T.Vector3();
  const candidates=[],time=u.elapsed?.value??0,t=time*.47;
  let worst=Infinity;
  for(let i=only??0;i<mesh.count&&(only==null||i===only);i++){
    const start=16*i;
    site.fromArray(values,start+12);
    if(bound){
      const {x,y,z}=site,f=.011*T.MathUtils.smoothstep(site.length(),2,3.2);
      site.x+=f*Math.sin(y*4.2+t);site.y+=f*Math.sin(z*4.2-t*.86);site.z+=f*Math.sin(x*4.2+t*.55)
    }else if(defines.FREE){
      const k=time*(1+(i*.618)%1);
      site.x+=.014*Math.sin(k+i*1.33);site.y+=.014*Math.sin(.73*k+i*2.4);site.z+=.014*Math.sin(.54*k+i*4.2)
    }
    site.applyMatrix4(view);
    if(site.z>-.01||-site.z+unit*.035<cut)continue;
    axis.fromArray(values,start+4);
    if(bound){
      axis.applyNormalMatrix(transform);
      site.addScaledVector(axis,-unit*(offset+largeRadius))
    }else axis.transformDirection(view);
    const scale=unit*h*projection[5]/(-2*site.z),radius=scale*(offset+largeRadius);
    if(!margin&&radius<2.4)continue;
    const cx=(1-projection[8]-projection[0]*site.x/site.z)*w/2;
    const cy=(1+projection[9]+projection[5]*site.y/site.z)*h/2;
    const dx=x-cx,dy=cy-y,reach=radius+margin;
    if(dx*dx+dy*dy>reach*reach)continue;
    const l=dx/scale,s=dy/scale,ax=offset*axis.x,ay=offset*axis.y,az=offset*axis.z;
    const a=largeRadius**2-(l-ax)**2-(s-ay)**2,b=smallRadius**2-(l+ax)**2-(s+ay)**2;
    const hit=a>=0||b>=0;
    if(!hit&&!margin)continue;
    const z=hit?Math.max(a>=0?az+Math.sqrt(a):-1,b>=0?-az+Math.sqrt(b):-1):0;
    const distance=-site.z-z*unit;
    if(distance<Math.max(camera.near,cut)||distance>camera.far)continue;
    const score=margin?(hit?0:Math.hypot(dx,dy))+distance*.01:distance;
    if(score>=worst)continue;
    const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis);
    candidates.push({part:'ribosome',ribosome:true,bound:!!bound,index:i,distance,radius,rotation,x:cx,y:cy,score,site:site.clone(),elapsed:time});
    candidates.sort((a,b)=>a.score-b.score);
    if(candidates.length>=limit){candidates.length=limit;worst=candidates.at(-1).score}
  }
  return candidates
}

// A neighbouring cisterna can hide the closest projected attachment.
// Test the line of sight against the actual displaced membrane, taking
// the current cutting plane into account. Candidate sites are in view space.
export function exposedSite(mesh,shell,camera,rect,x,y,margin,only){
  const options=ribosomeHits(mesh,camera,rect,x,y,margin,36,only);
  return exposedSites(mesh,shell,camera,options,1)[0]
}
export function exposedSites(mesh,shell,camera,options,count){
  if(!options.length)return [];
  const g=shell.geometry,{position}=g.attributes,indices=g.index.array;
  const u=mesh.material.uniforms,t=.47*u.elapsed.value;
  const d=u.slice.value?u.plane.value+u.section.value:0;
  const inverse=new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse,shell.matrixWorld).invert();
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),p=new T.Vector3(),ray=new T.Ray();
  function vertex(v,i){
    v.fromBufferAttribute(position,indices[i]);
    const {x,y,z}=v,f=.011*T.MathUtils.smoothstep(v.length(),2,3.2);
    v.x+=f*Math.sin(y*4.2+t);v.y+=f*Math.sin(z*4.2-t*.86);v.z+=f*Math.sin(x*4.2+t*.55)
  }
  const blocks=surfaceBlocks(g);
  const hidden=({site})=>{
    ray.origin.copy(site).multiplyScalar(-d/site.z).applyMatrix4(inverse);
    ray.direction.copy(site).applyMatrix4(inverse).sub(ray.origin);
    const lengthSq=ray.direction.lengthSq();
    ray.direction.normalize();
    for(const {bounds,faces} of blocks){
      if(!ray.intersectsBox(bounds))continue;
      for(const i of faces){
        vertex(a,i);vertex(b,i+1);vertex(c,i+2);
        if(ray.intersectTriangle(a,b,c,false,p)&&p.distanceToSquared(ray.origin)<lengthSq)return true
      }
    }
    return false
  };
  const found=[];
  for(const candidate of options){
    if(!hidden(candidate))found.push(candidate);
    if(found.length===count)break
  }
  return found
}

// The ER exporter records the membrane vertex underneath each ribosome.
// The isolated envelope uses radial offsets from the outer leaflet.
export function bindRibosomes(parent,u,body,sites,isolated=false){
  const count=isolated?sites.length/3:sites.length;
  const mesh=ribosomeCloud(parent,u,count,'BOUND',!u.envelope&&!isolated);
  const {position,normal}=body.attributes;
  const up=new T.Vector3(0,1,0),q=new T.Quaternion(),m=new T.Matrix4();
  const p=new T.Vector3(),n=p.clone();
  for(let i=0;i<count;i++){
    if(isolated){
      p.fromArray(sites,i*3).divideScalar(1.009);
      n.copy(p).normalize();
    }else{
      const k=sites[i];
      if(k>=position.count)throw Error('Invalid ER ribosome attachment');
      p.fromBufferAttribute(position,k);
      // The float32 normal can be very slightly off unit length. The
      // shortest rotation is sensitive to that near the antipodal pole.
      n.fromBufferAttribute(normal,k).normalize();
    }
    mesh.setMatrixAt(i,m.makeRotationFromQuaternion(q.setFromUnitVectors(up,n.negate())).setPosition(p));
  }
  return mesh;
}
