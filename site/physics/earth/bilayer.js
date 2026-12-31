import * as T from '../../engine/three.module.min.js';
import {pigment,sequence,cut,patchFocus} from '../../shared/cells/optics.js';
import {envelopes} from '../../shared/cells/envelopes.js';
import {levelsFor} from '../../shared/cells/cell-detail.js';
import {visibleSurfaces} from '../../shared/cells/visible-surfaces.js';
import folded from './channel-mesh.js';

const {sin,cos,PI}=Math, tau=2*PI;
const v=(...a)=>new T.Vector3(...a);
const tiny=new T.IcosahedronGeometry(1,1);
function add(parent,geo,mat,center=v(),size=v(1,1,1)){
  const obj=new T.Mesh(geo,mat);
  obj.position.copy(center);obj.scale.copy(size);parent.add(obj);
  return obj;
}
function scatter(parent,geo,mat,points){
  const cloud=new T.InstancedMesh(geo,mat,points.length);
  const x=new T.Object3D();
  points.forEach(([p,s,angle=0,flip=0],i)=>{
    x.position.copy(p);x.scale.setScalar(s);x.rotation.set(flip,0,angle,'ZXY');
    x.updateMatrix();cloud.setMatrixAt(i,x.matrix);
  });
  parent.add(cloud);
  return cloud;
}
function tube(points,r,steps=24,sides=7){
  return new T.TubeGeometry(new T.CatmullRomCurve3(points),steps,r,sides,false);
}

// For a moving microscope under load, sample the visible front of each
// lipid along the current line of sight. Both the silhouette and the
// crest have real depth. The chains still follow their own curved axes.
function crest(paths){
  const pos=[],axis=[],side=[],ix=[];
  for(const path of paths){
    const curve=new T.CatmullRomCurve3(path);
    for(let i=0;i<=3;i++){
      const p=curve.getPointAt(i/3),n=curve.getTangentAt(i/3);
      for(const edge of [-1,0,1]){
        const k=side.length;
        if(i&&edge>-1)ix.push(k-4,k-3,k,k-4,k,k-1);
        side.push(edge);pos.push(...p);axis.push(...n)
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(ix);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(axis,3));
  g.setAttribute('edge',new T.Float32BufferAttribute(side,1));
  return g
}
// Merge parts attached to one lipid so that they always move, wrap and
// disappear together. The display-space shader only uses positions/normals.
function joined(parts){
  const pos=[],norm=[],ix=[];
  for(const g of parts){
    const base=pos.length/3;
    pos.push(...g.attributes.position.array);
    norm.push(...g.attributes.normal.array);
    if(g.index)for(const j of g.index.array)ix.push(base+j);
    else for(let j=0;j<g.attributes.position.count;j++)ix.push(base+j);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
  geo.setIndex(ix);
  return geo;
}

// A shared folded domain is reshaped into a family of illustrative pores.
// Changing the sector angle preserves the bore and the subunit interfaces.
// The colors distinguish forms, not specific molecular species.
const pores=[
  {units:5,color:0xef936b,size:1,   flare: .02,twist: .01,height:1,   direction:-1},
  {units:4,color:0x5bc4bf,size:.82, flare: .16,twist:-.09,height:-.87,direction: 1},
  {units:6,color:0xe9b567,size:1.13,flare:-.17,twist: .06,height:.79, direction:-1},
  {units:3,color:0xc186ac,size:.91, flare: .23,twist: .11,height:1.14,direction: 1},
  {units:4,color:0x769bd8,size:1.07,flare:-.06,twist:-.04,height:-1.1,direction:-1}
];
function domain(bytes,shape){
  const data=new DataView(bytes.buffer),count=data.getUint32(0,true);
  const pos=[],ao=[];
  for(let i=0;i<count;i++){
    const j=i*8+8;
    const x=data.getInt16(j,true)/4096,y=data.getInt16(j+2,true)/4096,z=data.getInt16(j+4,true)/4096;
    const a=Math.atan2(y,x)*5/shape.units+z*shape.twist;
    const r=Math.hypot(x,y)*(shape.size+shape.flare*T.MathUtils.smoothstep(z,1,4))+.09;
    pos.push(r*cos(a),r*sin(a),z*shape.height);
    ao.push(bytes[j+6]/255);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('ao',new T.Float32BufferAttribute(ao,1));
  g.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,8+count*8),1));
  // Reverse the winding for the domains pointing towards the cytoplasm.
  if(shape.height<0){
    const ix=g.index.array.slice();
    for(let i=0;i<ix.length;i+=3)[ix[i],ix[i+1]]=[ix[i+1],ix[i]];
    g.setIndex(new T.BufferAttribute(ix,1));
  }
  g.computeVertexNormals();
  return g;
}

// Integrate flux separately so changing the driving force reverses
// transport without teleporting solutes or reversing the membrane itself.
export const transportTime={value:0};
export const exchangeTime={value:0};
export function advanceTransport(dt,gradient){
  transportTime.value+=dt*gradient;
  exchangeTime.value+=dt*(1-Math.abs(gradient))
}
// Solutes wander in solution but pass through a narrow central lumen.
// Each pore has its own direction, speed and phase.
function transport(direction,tile){
  const tint=direction>0?0xffbe5c:0x52f7ed;
  return new T.ShaderMaterial({
    defines:tile?{PATCH:1}:{},
    uniforms:{t:transportTime,exchange:exchangeTime,cut,patchFocus,endZ:{value:9},outerPore:{value:0},signZ:{value:direction},tint:{value:new T.Color(tint).convertLinearToSRGB()}},
    vertexShader:`
      uniform float t,exchange,signZ,cut,endZ,outerPore;
      uniform vec2 patchFocus;
      varying vec3 N,V;
      void main(){
        #ifdef PATCH
          vec2 view=normalize(cameraPosition.xy-patchFocus+vec2(.0001));
          if(dot(modelMatrix[3].xy-patchFocus,view)>cut+2.6){gl_Position=vec4(3.,3.,3.,1.);return;}
        #endif
        float id=float(gl_InstanceID);
        float seed=modelMatrix[0].x;
        // A bounded fluctuation can reverse an entire file of solutes,
        // even at zero net flux. Integrate both clocks across changes of
        // gradient. Positive net flux goes from +Z to the cytosol for
        // either local pore orientation.
        float motion=.36*sin(.95*exchange+9.*seed)+.17*sin(1.87*exchange+7.*seed);
        float run=endZ+9.;
        float pitch=18./run;
        float phase=fract((motion-signZ*t*(.224+.027*seed)+id*.20+.046*sin(id*3.7+seed))*pitch+seed+.23);
        float z=(signZ>0.?phase:1.-phase)*run-9.;
        float wake=smoothstep(3.2,8.5,abs(z));
        if(outerPore>0.)wake*=smoothstep(2.2,5.,abs(z-outerPore));
        float a=seed*19.+id*9.41+.34*sin((t+exchange)*3.);
        vec2 drift=(.046+2.25*wake)*vec2(cos(a),sin(a));
        float radius=(.26+.018*cos(id*2.7))*smoothstep(0.,2.,min(z+9.,endZ-z));
        vec3 p=vec3(drift,z)+radius*position;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        N=normalMatrix*normal; V=-mv.xyz;
      }`,
    fragmentShader:`
      uniform vec3 tint;
      varying vec3 N,V;
      void main(){
        vec3 n=normalize(N),v=isOrthographic?vec3(0.,0.,1.):normalize(V);
        float rim=1.-clamp(dot(n,v),0.,1.);
        float key=max(0.,dot(n,normalize(vec3(-.4,.65,.56))));
        vec3 color=tint*(.81+.38*key)+.55*pow(key,5.)+.46*rim*rim;
        gl_FragColor=vec4(color,1.);
      }`
  });
}
let folds;
export function foldedChannels(){
 if(!folds){
  const bytes=Uint8Array.from(atob(folded),c=>c.charCodeAt(0));
  folds=pores.map(shape=>domain(bytes,shape))
 }
 return folds
}
function proteins(sheet,tile,sites){
  const domains=new Map(),solutes=new Map(),sites3D=[];
  for(const [x,y,index] of sites){
    const group=new T.Group();
    group.position.set(x,y,0);
    const ions=new T.InstancedMesh(tiny,null,tile?11:5);
    ions.boundingSphere=new T.Sphere(v(),9.7);
    ions.visible=!tile;
    group.add(ions);
    sheet.add(group);
    sites3D.push({x,y,index,group,ions,subunits:[]});
  }
  function apply(offset){
    for(const {x,y,index,group,ions,subunits} of sites3D){
      const shape=pores[(index+offset)%pores.length],{units,color,direction}=shape;
      if(!domains.has(shape)){
        const material=pigment(color,5,1,{PROTEIN:1,PORE:1,...(tile?{PATCH:1}:{})});
        material.side=T.DoubleSide;
        domains.set(shape,[foldedChannels()[pores.indexOf(shape)],material]);
      }
      const [geometry,material]=domains.get(shape);
      group.rotation.z=x*.31+y*.14+offset*.53;
      // Preserve the footprint of the pore when reusing the lipid lattice.
      const size=pores[index].size/shape.size;
      for(let i=0;i<units;i++){
        const sub=subunits[i]??=add(group,geometry,material);
        sub.visible=true;
        sub.geometry=geometry;sub.userData.source=geometry;
        sub.material=material;
        sub.scale.set(size,size,1+.042*sin(i*7+x));
        sub.rotation.z=tau*i/units;
      }
      for(let i=units;i<subunits.length;i++)subunits[i].visible=false;
      if(!solutes.has(direction))solutes.set(direction,transport(direction,tile));
      ions.material=solutes.get(direction);
    }
  }
  apply(0);
  return {apply,streams:sites3D.map(site=>site.ions)};
}

// Display tints and relative glycan densities are illustrative. Haloarchaeal
// tails use branched isoprenoid chains instead of the straight chain pair.
const styles={
  pamir:    [0xa092ba,0x7787b5,1,0],
  taiga:    [0x69b6b3,0x4c879e,.27,2],
  salinarum:[0xdb8a9e,0xb25474,.45,1],
  magadi:   [0xe29d78,0xb9757a,.38,4],
  syria:    [0xafd292,0x569b89,.54,3],
  forest:   [0x97be92,0x599a93,.54,3],
  australia:[0xd6ac91,0x9c7d91,.72,4],
  ocean:    [0x6ab7ce,0x5586ac,.42,5]
};
export const membranes=Object.keys(styles);
export const profileFor=id=>Object.hasOwn(styles,id)?id:'pamir';

export function overhead(){
  const top=new T.OrthographicCamera(-period.x/2,period.x/2,period.y/2,-period.y/2,.01,36);
  top.position.z=18;
  return top
}

// An even number of rows lets the staggered leaflets join at both edges.
const colsPerTile=96,rowsPerTile=114;
export const period=new T.Vector2(colsPerTile*.824,rowsPerTile*.72);
export const channels=[
  [0,0,0],[-13,11,1],[19,6,2],[9,-19,3],[-21,-9,4],[28,-27,1],[-7,-23,0],
  [5,26,2],[-25,27,3],[32,19,4],[20,33,1],[-30,-30,2],[33,-6,0],[-32,4,1]
];

// Keep the small bins for wrapping and the overhead pass. In the lens,
// draw all the visible lipids sharing a tile offset in one instanced
// call per material. The matrices remain in their original coordinates,
// including the ones used by the animation shader to derive each phase.
function lipidBatches(scene,sheet,chunks){
  const raw=new T.Group(),merged=new T.Group(),groups=new Map();
  const bounds=new T.Sphere();
  for(const {item,material,source} of chunks){
    if(!source)continue;
    raw.add(item);
    if(!groups.has(material))groups.set(material,new Map());
  }
  sheet.add(raw);scene.add(merged);
  function show(on){
    raw.visible=!on;merged.visible=on
  }
  function collect(clip,camera){
    show(true);
    const view=camera.matrixWorldInverse.elements;
    for(const bins of groups.values())for(const bin of bins.values()){
      bin.items.length=0;bin.size=0
    }
    for(const {item,material,source} of chunks){
      if(!source||!item.visible||!item.count)continue;
      bounds.copy(item.boundingSphere).translate(item.position);
      if(!clip.intersectsSphere(bounds))continue;
      const p=bounds.center;
      item.userData.depth=p.x*view[2]+p.y*view[6]+p.z*view[10];
      const {x,y}=item.position;
      const key=x+'|'+y;
      const bins=groups.get(material);
      if(!bins.has(key))bins.set(key,{items:[],size:0});
      const bin=bins.get(key);
      bin.items.push(item);
      bin.size+=item.count
    }
    for(const bins of groups.values())for(const bin of bins.values()){
      const {items,size}=bin;
      if(!size){bin.mesh.visible=false;continue}
      const {geometry,material,position}=items[0];
      if(!bin.mesh||bin.mesh.instanceMatrix.count<size){
        if(bin.mesh){merged.remove(bin.mesh);bin.mesh.dispose()}
        bin.mesh=new T.InstancedMesh(geometry,material,T.MathUtils.ceilPowerOfTwo(size));
        bin.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        bin.mesh.frustumCulled=false;
        merged.add(bin.mesh)
      }
      const {mesh}=bin;
      mesh.geometry=geometry;mesh.material=material;
      mesh.position.copy(position);mesh.count=size;mesh.visible=true;
      const dst=mesh.instanceMatrix;
      items.sort((a,b)=>b.userData.depth-a.userData.depth);
      let n=0;
      for(const src of items){
        dst.array.set(src.instanceMatrix.array.subarray(0,16*src.count),n);
        n+=16*src.count
      }
      dst.clearUpdateRanges();dst.addUpdateRange(0,n);dst.needsUpdate=true
    }
  }
  show(false);
  return {show,collect}
}
export function membraneWorld(tile=false){
  const rand=sequence(1891255945);
  const scene=new T.Scene();
  const sheet=tile?new T.Group():scene;
  const sites=tile?channels:channels.slice(0,1);
  const {apply,streams}=proteins(sheet,tile,sites);
  const lipids=tile?{LIPID:1,PATCH:1}:{LIPID:1};
  const near=[],far=[],chains=[],tails=[];
  const rows=tile?rowsPerTile/2:38,cols=tile?colsPerTile/2:36;
  for(let j=-rows;j<(tile?rows:rows+1);j++){
    for(let i=-cols;i<(tile?cols:cols+1);i++){
      const x=(i+.5*(j&1))*.824+rand()*.13,y=j*.72+rand()*.13;
      let r2=Infinity;
      for(const [u,w,index] of sites){
        const dist=((x-u)**2+(y-w)**2)/pores[index].size**2;
        r2=Math.min(r2,dist);
      }
      if(r2<3.24**2||(!tile&&r2>28**2))continue;
      for(const sign of [1,-1]){
        const a=tau*rand();
        const p=v(x+rand()*.09,y+rand()*.09,sign*(2+.16*rand()));
        const item=[p,.374+.056*rand(),a,sign<0?PI:0];
        (tile||r2<12**2?near:far).push(item);
        if(tile||r2<12**2){
          tails.push([p,1,a,item[3]]);
          if(sign>0&&rand()<.034&&r2>4.65**2)chains.push([p,.6+rand()*.55,a]);
        }
      }
    }
  }
  const head=pigment(0xa092ba,5,1,lipids);
  // Indexed geometry keeps the cost of the repeated lipids small.
  const pearl=new T.SphereGeometry(1,7,5),p=pearl.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const r=1+.096*sin(5*x+3*z)*cos(y*5);
    p.setXYZ(i,x*r,y*r,z*r*.95);
  }
  // Cull independent patches instead of drawing several full copies of
  // both leaflets. Periodic wrapping moves a chunk only outside the view.
  function batch(geometry,material,items){
    if(!tile)return scatter(sheet,geometry,material,items);
    const bins=new Map();
    for(const item of items){
      const [{x,y}]=item;
      const key=Math.floor(x/8)+32*Math.floor(y/8);
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push(item);
    }
    for(const bin of bins.values())scatter(sheet,geometry,material,bin);
  }
  batch(pearl,head,near);
  if(!tile)scatter(sheet,new T.IcosahedronGeometry(1,0),head,far);
  const tailMat=pigment(0x7787b5,6,1,{...lipids,TAIL:1});
  const strands=[],pair=[],branches=[],shortPair=[],axes=[];
  for(const s of [-1,1]){
    const path=[v(0,0,0),v(.18*s,.02,-.46),v(.19*s,-.06,-.88),v(.175*s,.11*s,-1.46),v(.16*s,.06,-1.99)];
    axes.push(path);
    pair.push(tube(path,.135,7,5));
    if(tile)shortPair.push(tube(path,.135,3,4));
    for(let i=1;i<path.length;i++){
      const p=path[i];
      branches.push(new T.OctahedronGeometry(.125,0).translate(p.x,p.y+(i%2?.15:-.15),p.z));
    }
  }
  const straight=joined(pair),branched=tile?joined([...pair,...branches]):null;
  const strand=batch(straight,tailMat,tails);
  if(strand)strands.push(strand);

  // Branched oligosaccharides on the extracellular face only.
  const sugar=pigment(0xe8a38e,6,1,lipids);
  const tree=[];
  for(const arm of [
    [v(0,0,.24),v(.12,0,.87),v(.45,.16,1.34),v(.19,.35,1.96),v(.43,.5,2.44)],
    [v(.45,.16,1.34),v(.96,0,1.63),v(1.15,.1,2.03)],
    [v(.19,.35,1.96),v(-.22,.55,2.21)]
  ]){
    tree.push(tube(arm,.059,6,5));
    for(const pt of arm.slice(1))tree.push(new T.SphereGeometry(.139,5,4).translate(...pt));
  }
  batch(joined(tree),sugar,chains);
  if(!tile)return {scene,strands};

  const chunks=[],border=new T.Group();
  const lowHead=new T.SphereGeometry(1,5,4);
  const shortTail=joined(shortPair),shortBranches=joined([...shortPair,...branches]);
  const dome=new T.CircleGeometry(1,8),ridges=crest(axes);
  dome.attributes.position.setZ(0,1);
  const movingHead=pigment(0,5,1,{...lipids,DOME:1});
  const movingTail=pigment(0,6,1,{...lipids,TAIL:1,CREST:1});
  movingHead.uniforms=head.uniforms;
  movingTail.uniforms=tailMat.uniforms;
  scene.add(sheet,border);
  visibleSurfaces(scene);
  for(const item of sheet.children){
    const base=item.position.clone();
    if(item.isInstancedMesh){
      item.computeBoundingSphere();
      if(item.material.defines.TAIL)strands.push(item);
    }
    const sphere=item.boundingSphere;
    const c=sphere?.center??base;
    const chunk={item,base,c,material:item.material};
    chunks.push(chunk);
    if(item.material===head||item.material===tailMat||item.material===sugar){
      chunk.source=item.instanceMatrix.array.slice();
      chunk.active=chunk.source.length;
      item.instanceMatrix.setUsage(T.DynamicDrawUsage);
    }
    // Only the overhead texture needs duplicate fragments at its four edges.
    if(!sphere||item.material.defines.TAIL)continue;
    const dx=Math.abs(c.x)+sphere.radius>=period.x*.5?[-Math.sign(c.x),0]:[0];
    const dy=Math.abs(c.y)+sphere.radius>=period.y*.5?[-Math.sign(c.y),0]:[0];
    for(const i of dx)for(const j of dy)if(i||j){
      const copy=item.clone();
      copy.position.set(i*period.x,j*period.y,0);
      border.add(copy);
    }
  }
  const batches=lipidBatches(scene,sheet,chunks);
  // Only the ions above the leaflet are visible to the distant camera.
  // Reuse the same instanced trajectories and clock as the close view.
  const current=new T.Scene();
  for(const ions of streams){
    const cloud=new T.InstancedMesh(ions.geometry,ions.material,ions.count);
    cloud.boundingSphere=ions.boundingSphere;
    current.add(cloud);
  }
  let archaeal=false;
  const clip=new T.Frustum(),vp=new T.Matrix4(),previous=new T.Matrix4();
  let lastCut=-1,lastLow,lastHeight;
  const sphere=new T.Sphere();
  function channelDetail(group,camera,pressure,height){
    group.updateMatrixWorld(true);
    for(const obj of group.children){
      if(!obj.visible||!obj.userData.source)continue;
      const full=obj.userData.source;
      if(!full.boundingSphere)full.computeBoundingSphere();
      sphere.copy(full.boundingSphere).applyMatrix4(obj.matrixWorld);
      const nearest=Math.max(.1,-sphere.center.applyMatrix4(camera.matrixWorldInverse).z-sphere.radius*.4);
      const px=height*camera.projectionMatrix.elements[5]/(2*nearest);
      const levels=pressure&&levelsFor(full);
      const tolerance=pressure===3?3.5:pressure===2?2:1.15;
      if(!levels){obj.geometry=full;continue}
      const [medium,small]=levels;
      const screen=px*obj.matrixWorld.getMaxScaleOnAxis();
      obj.geometry=screen*small.userData.error<tolerance?small:screen*medium.userData.error<tolerance?medium:full
    }
  }
  // The lens can see only a small fraction of a tile. The heads are
  // bounded by spheres, chains by vertical capsules. Keep a margin for
  // the *entire* animated trajectory, including the isoprenoid branches.
  // Index into immutable poses so neither filtering nor a round trip
  // through the membrane changes the lipid arrangement.
  function cull(camera,pressure=0,height=600){
    camera.updateMatrixWorld();
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(lastCut===cut.value&&lastLow===pressure&&lastHeight===height&&vp.equals(previous))return;
    lastCut=cut.value;lastLow=pressure;lastHeight=height;previous.copy(vp);
    const low=pressure===true||pressure>=2;
    const fast=pressure>=2;
    clip.setFromProjectionMatrix(vp);
    const focus=patchFocus.value;
    const dx=camera.position.x-focus.x+.0001,dy=camera.position.y-focus.y+.0001;
    const front=(cut.value+.19)*Math.hypot(dx,dy);
    for(const {item,source,active,material} of chunks){
      if(!source){
        if(item.isGroup)channelDetail(item,camera,pressure,height);
        continue
      }
      const tail=material===tailMat;
      item.material=material;
      if(fast&&material===head){item.geometry=dome;item.material=movingHead}
      else if(fast&&tail&&!archaeal){item.geometry=ridges;item.material=movingTail}
      else if(tail)item.geometry=archaeal?(low?shortBranches:branched):(low?shortTail:straight);
      else if(material===head)item.geometry=low?lowHead:pearl;
      const glycan=material===sugar;
      const out=item.instanceMatrix.array;
      const sx=item.position.x,sy=item.position.y;
      let n=0;
      test:for(let i=0;i<active;i+=16){
        const x=source[i+12]+sx,y=source[i+13]+sy,z=source[i+14];
        if((x-focus.x)*dx+(y-focus.y)*dy>front)continue;
        const mid=tail?z-Math.sign(z):glycan?z+1.25:z;
        for(const plane of clip.planes){
          const a=plane.normal;
          const margin=tail?.72+Math.abs(a.z):glycan?1.7+1.25*Math.abs(a.z):.68;
          if(a.x*x+a.y*y+a.z*mid+plane.constant< -margin)continue test;
        }
        for(let j=0;j<16;j++)out[n*16+j]=source[i+j];
        n++
      }
      item.count=n;
      if(n)item.instanceMatrix.needsUpdate=true;
    }
    if(fast)batches.collect(clip,camera);
    else batches.show(false);
  }
  function setHost(id){
    batches.show(false);
    const [heads,chains,density,offset]=styles[id]??styles.pamir;
    lastCut=-1;archaeal=id==='magadi'||id==='salinarum';
    head.uniforms.tone.value.setHex(heads).convertLinearToSRGB();
    tailMat.uniforms.tone.value.setHex(chains).convertLinearToSRGB();
    apply(offset);
    for(const chunk of chunks){
      const {item,base,source,material}=chunk;
      item.position.copy(base);
      if(!source)continue;
      item.material=material;
      item.instanceMatrix.array.set(source);
      item.instanceMatrix.needsUpdate=true;
      item.count=source.length/16;
      if(item.material===sugar){
        item.count=Math.round(item.count*density);
        chunk.active=item.count*16
      }
      else item.geometry=item.material===head?pearl:archaeal?branched:straight;
    }
    for(const obj of border.children){
      if(obj.material===sugar)obj.count=Math.round(obj.instanceMatrix.count*density)
    }
    streams.forEach((ions,i)=>{
      const end=(envelopes[id]?.surface??6)+3;
      ions.material.uniforms.endZ.value=end;
      ions.material.uniforms.outerPore.value=id==='ocean'?22:0;
      ions.count=Math.round((end+9)/3.6);
      ions.boundingSphere.radius=end+.7;
      ions.visible=false;
      const cloud=current.children[i];
      cloud.count=ions.count;
      cloud.material=ions.material;
      cloud.position.copy(ions.parent.position);
      cloud.rotation.copy(ions.parent.rotation);
    });
    border.visible=true;
  }
  return {scene,strands,current,setHost,cull,centerOn(x,y,trackedPore=-1){
    border.visible=false;
    streams.forEach((ions,index)=>{ions.visible=index!==trackedPore});
    for(const {item,base,c} of chunks){
      item.position.x=base.x+period.x*Math.round((x-c.x)/period.x);
      item.position.y=base.y+period.y*Math.round((y-c.y)/period.y);
    }
  }};
}
