import * as T from '../../engine/three.module.min.js';
import {envelopes} from '../../shared/cells/envelopes.js';
import {cut,patchFocus,sequence} from '../../shared/cells/optics.js';
import {channels,period} from './bilayer.js';

// A patch occupies the same nanometre coordinates as the lipid leaflets.
// +Z faces the outside. Follow the moving cut instead of baking it into
// a billboard. Wrap short segments independently as the user pans.
const material=()=>new T.ShaderMaterial({
  uniforms:{cut,patchFocus,period:{value:period}},
  side:T.DoubleSide,
  vertexShader:`
    uniform vec2 patchFocus,period;
    varying vec3 N,C,V;
    varying float front;
    void main(){
      vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
      vec2 c=instanceMatrix[3].xy;
      p.xy-=period*floor((c-patchFocus)/period+.5);
      vec2 direction=normalize(cameraPosition.xy-patchFocus+vec2(.0001));
      front=dot(p.xy-patchFocus,direction);
      mat3 m=mat3(instanceMatrix);
      N=normalMatrix*m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
      vec4 mv=modelViewMatrix*vec4(p,1.);
      V=-mv.xyz;
      C=instanceColor*(.97+.052*sin(5.*c.x+4.*c.y));
      gl_Position=projectionMatrix*mv;
    }`,
  fragmentShader:`
    uniform float cut;
    varying vec3 N,C,V;
    varying float front;
    void main(){
      if(front>cut-.7)discard;
      vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
      vec3 v=isOrthographic?vec3(0.,0.,1.):normalize(V);
      vec3 light=normalize(vec3(-.43,.78,.62));
      float key=.5+.5*dot(n,light);
      float rim=1.-max(0.,dot(n,v));
      float shine=pow(max(0.,dot(n,normalize(light+v))),23.);
      vec3 rgb=C*(.29+.78*key)+.17*rim*rim+.26*shine;
      if(!isOrthographic)rgb*=.58+.42*smoothstep(-18.,.0,front);
      gl_FragColor=vec4(rgb,1.);
    }`
});

const {sin,cos,PI}=Math,tau=2*PI;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const up=v(0,1,0);
export function wallPatch(id){
  const profile=envelopes[id];
  if(!profile)return null;
  const group=new T.Group(),mat=material(),rng=sequence(12371);
  const beads={length:0,matrices:[],colors:[]},rods={length:0,matrices:[],colors:[]},q=new T.Quaternion(),m=new T.Matrix4(),d=v(),mid=v();
  const color=new T.Color(),size=v(),noise=n=>(rng()-.5)*n;
  // Collect just the transforms. There are two draw calls per specimen.
  function add(data,p,x,y,z,tint,orientation){
    m.compose(p,orientation,size.set(x,y,z));
    m.toArray(data.matrices,data.length*16);
    color.setHex(tint).convertLinearToSRGB().toArray(data.colors,data.length*3);
    data.length++;
  }
  function bead(p,r,tint,z=r){
    add(beads,p,r,r,z,tint,q.identity());
  }
  function strand(a,b,r,tint){
    d.subVectors(b,a);
    const length=d.length();
    q.setFromUnitVectors(up,d.normalize());
    add(rods,mid.lerpVectors(a,b,.5),r,length+r*.28,r,tint,q);
  }
  function branch(p,n,step,tint){
    for(let i=0;i<n;i++){
      const b=p.clone().add(v(noise(step),noise(step),step));
      strand(p,b,.095,tint);bead(b,.19,tint);
      if(i===2){
        const c=b.clone().add(v(.64,.19,.3));
        strand(b,c,.09,tint);bead(c,.18,0xffdca3)
      }
      p=b
    }
  }

  function fibres(fungus){
    // Crossing lamellae of cellulose or chitin. Long bundles are made of
    // continuous parallel fibrils, bridged by thinner matrix polymers.
    const hues=fungus?[0xffc580,0xe89a65,0xffdfae]:[0xa6ce83,0x92be6b,0xd3e99b];
    const angles=fungus?[.22,-.54]:[.34,-.53,.1];
    const height=fungus?[6.9,10.8]:[7.1,12.3,17.4];
    for(const [j,angle] of angles.entries()){
      const c=cos(angle),s=sin(angle);
      for(let k=-8;k<=8;k++){
        const w=k*7+noise(2.6),phase=rng()*tau,h=height[j]+noise(1.05);
        for(let l=0;l<5;l++){
          let last;
          for(let i=-21;i<=21;i++){
            const t=i*2.8,twist=l*tau/5+t*.095;
            const y=w+.66*cos(twist)+.82*sin(.18*t+phase);
            const p=v(c*t-s*y,s*t+c*y,h+.64*sin(twist)+.49*cos(.25*t+phase));
            if(last&&Math.abs(p.x+last.x)<period.x&&Math.abs(p.y+last.y)<period.y){
              strand(last,p,.36,hues[l%3]);
              bead(p,.363,hues[l%3])
            }
            last=p
          }
        }
      }
    }
    const tint=fungus?0xe98377:0x5abfa4;
    for(let i=0;i<320;i++){
      let p=v(noise(period.x),noise(period.y),6.1+rng()*12.2);
      let angle=rng()*tau;
      for(let j=0;j<13;j++){
        angle+=noise(1.95);
        const b=v(p.x+cos(angle)*1.31,p.y+sin(angle)*1.31,T.MathUtils.clamp(p.z+noise(2.1),5.4,19.5));
        strand(p,b,.134,tint);bead(b,.169,tint);
        if(fungus&&j%5===1)branch(b,3,.43,0xe3a0c4);
        // Arabinose side chains on a xylan backbone in grass primary walls.
        if(id==='syria'&&j%4===2)branch(b,1,.48,0xbfe59c);
        p=b
      }
    }
    if(fungus)for(let i=0;i<130;i++){
      const p=v(noise(period.x),noise(period.y),17.6+noise(1.8));
      bead(p,.93,0xb889c3,1.14);branch(p,5,.59,0xffad81)
    }
  }

  function murein(thick){
    // Peptide bridges join NAM sites in adjacent glycan chains.
    const heights=thick?[6.7,10.1,13.4,16.9,20.3]:[10.9,13.5];
    for(const [layer,z] of heights.entries()){
      const slope=[.18,-.21,.04,-.36,.1][layer],hue=thick?0x8ed4bd:0xffc283;
      const previous=[];
      const steps=64;
      for(let j=0;j<18;j++){
        const phase=rng()*tau;
        let last;
        for(let i=0;i<=steps;i++){
          const x=(i/steps-.5)*period.x;
          const p=v(x,(j/18-.5)*period.y+slope*x+.74*sin(i*.36+phase),z+.53*cos(i*.49+j));
          if(i<steps)bead(p,.47,i%2?hue:thick?0x54aeb2:0xd98b66,.425);
          if(last)strand(last,p,.22,hue);
          last=p;
          if(i%2!==1)continue;
          if(previous[i]&&rng()<.36){
            const other=previous[i],k=p.clone().lerp(other,.5).add(v(noise(1.4),0,noise(1.38)));
            strand(p,k,.14,0xffac73);strand(k,other,.14,0xf39379);bead(k,.23,0xffd79c);
          }
          previous[i]=p;
          if(thick&&layer===3&&rng()<.20)branch(p,10,.81,0xd4a0ed);
        }
      }
    }
  }

  function outerMembrane(){
    // The cyanobacterial outer leaflet carries LPS. Omit lipids under
    // the porins. The periplasm and its murein are below this sheet.
    for(let i=0;i<78;i++)for(let j=0;j<82;j++){
      const x=((i+.5*(j%2))/78-.5)*period.x+noise(.08),y=(j/82-.5)*period.y+noise(.08);
      if(channels.some(([u,w])=>(x-u)**2+(y-w)**2<4.2))continue;
      const z=22+.2*sin(x*.73+y*.48)+noise(.14);
      const hi=v(x,y,z+1.86),lo=v(x+.1,y,z-1.86);
      bead(hi,.5,0x86b6e4);bead(lo,.5,0x6a9dc9);
      strand(hi,lo,.31,0x6a72a3);
      if(rng()<.072)branch(hi,4,.54,0x98dad0)
    }
    for(const [x,y] of channels){
      for(let j=0;j<10;j++){
        const a=tau*j/10;
        bead(v(x+1.5*cos(a),y+1.5*sin(a),22),.64,0x9b85cd,2.9)
      }
    }
  }

  function lattice(){
    // Hexagonal surface units with membrane anchors and external glycans.
    for(let j=-5;j<5;j++)for(let i=-4;i<4;i++){
      const x=(i+.5*(j&1))*period.x/8,y=j*period.y/10;
      const z=10.6+.41*cos(i+j);
      for(let k=0;k<6;k++){
        const angle=tau*k/6;
        const at=(r,h)=>v(x+r*cos(angle),y+r*sin(angle),h);
        const foot=at(2.4,2.25),core=at(2.8,z),edge=at(4.14,z+.56);
        if(k%2===0&&!channels.some(([u,w])=>(foot.x-u)**2+(foot.y-w)**2<13)){
          strand(foot,core,.41,0xb86586);bead(at(2.62,6.6),.82,0xd07f80,1.66)
        }
        bead(core,1.68,profile.tint,2.22);bead(edge,1.13,0xffb38c);
        if(k%2===1)branch(edge,5,.74,0xc0e2b0)
      }
    }
  }
  if(profile.part==='plantwall'||profile.part==='fungalwall')fibres(profile.part==='fungalwall');
  else if(id==='ocean'||id==='taiga'){
    murein(id==='taiga');
    if(id==='ocean')outerMembrane()
  }else lattice();

  // Cull whole instances on the CPU. Short segments touching the plane
  // are clipped exactly by the shader. Full arrays are retained separately
  // for the periodic overhead image and when the cut moves backwards.
  const batches=[];
  function batch(data,geometry,low){
    const cloud=new T.InstancedMesh(geometry,mat,data.length);
    const transforms=new Float32Array(data.matrices),colors=new Float32Array(data.colors);
    const radii=new Float32Array(data.length);
    for(let i=0;i<data.length;i++){
      size.setFromMatrixScale(m.fromArray(transforms,16*i));
      radii[i]=data===rods?Math.hypot(size.x,size.y*.5):Math.max(size.x,size.z)
    }
    cloud.instanceMatrix.setUsage(T.DynamicDrawUsage);
    cloud.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colors.length),3).setUsage(T.DynamicDrawUsage);
    cloud.frustumCulled=false;
    group.add(cloud);
    batches.push({cloud,geometry,low,transforms,colors,radii});
  }
  batch(rods,new T.CylinderGeometry(1,1,1,6,1),new T.CylinderGeometry(1,1,1,4,1,true));
  batch(beads,new T.SphereGeometry(1,7,5),new T.IcosahedronGeometry(1,0));
  group.name=profile.part;
  const clip=new T.Frustum(),vp=new T.Matrix4(),previous=new T.Matrix4();
  let lastCut=-1,lastLow;
  function restore(){
    lastCut=-1;
    for(const {cloud,geometry,transforms,colors,radii} of batches){
      cloud.geometry=geometry;
      cloud.count=radii.length;
      cloud.instanceMatrix.array.set(transforms);cloud.instanceColor.array.set(colors);
      cloud.instanceMatrix.needsUpdate=cloud.instanceColor.needsUpdate=true
    }
  }
  restore();
  function cull(camera,detail=0){
    // The lipid sheet has already updated this camera's world transform.
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const low=detail>=2;
    if(vp.equals(previous)&&lastCut===cut.value&&lastLow===low)return;
    previous.copy(vp);lastCut=cut.value;lastLow=low;
    clip.setFromProjectionMatrix(vp);
    const {x:cx,y:cy}=patchFocus.value;
    const dx=camera.position.x-cx+.0001,dy=camera.position.y-cy+.0001;
    const length=Math.hypot(dx,dy);
    for(const {cloud,geometry,low:coarse,transforms,colors,radii} of batches){
      cloud.geometry=low?coarse:geometry;
      const matrices=cloud.instanceMatrix.array,tints=cloud.instanceColor.array;
      let n=0;
      next:for(let i=0;i<radii.length;i++){
        const j=i*16,r=radii[i],z=transforms[j+14];
        const u=transforms[j+12]-cx,w=transforms[j+13]-cy;
        const x=u-period.x*Math.floor(u/period.x+.5),y=w-period.y*Math.floor(w/period.y+.5);
        if(dx*x+dy*y>length*(cut.value-.7+r))continue;
        for(const plane of clip.planes){
          const a=plane.normal;
          if(a.x*(x+cx)+a.y*(y+cy)+a.z*z+plane.constant< -r)continue next
        }
        for(let l=0;l<16;l++)matrices[n*16+l]=transforms[j+l];
        for(let l=0;l<3;l++)tints[n*3+l]=colors[i*3+l];
        n++
      }
      cloud.count=n;
      if(n)cloud.instanceMatrix.needsUpdate=cloud.instanceColor.needsUpdate=true
    }
  }
  function dispose(){
    group.removeFromParent();
    for(const {cloud,geometry,low} of batches){geometry.dispose();low.dispose();cloud.dispose()}
    mat.dispose()
  }
  return {group,dispose,cull,restore}
}
