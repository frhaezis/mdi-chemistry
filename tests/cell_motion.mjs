// Geometry and time checks independent of WebGL. Run with node --test tests/cell_motion.mjs.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../site/engine/three.module.min.js';
import {blenderWorld} from '../site/shared/cells/cell-world.js';
import {membraneWorld,transportTime,advanceTransport,exchangeTime,foldedChannels} from '../site/physics/earth/bilayer.js';
import {clock,patchFocus,cut} from '../site/shared/cells/optics.js';
import {hosts} from '../site/shared/cells/cell-paths.js';
import {cells,hasPart} from '../site/shared/cells/models.js';
import {pathways,region} from '../site/physics/earth/pathways.js';
import {lensRect,sampleBounds} from '../site/physics/earth/scope-window.js';
import {cellField} from '../site/physics/earth/cell-field.js';
import {fieldDistance} from '../site/physics/earth/observation.js';

globalThis.location=new URL('../site/physics/earth/scene.html',import.meta.url);
globalThis.fetch=async url=>new Response(await readFile(url));

test('Camera pressure adapts to completed frames, full detail returns on pause',async()=>{
 const {frameBudget}=await import('../site/shared/cells/render-budget.js');
 const plan=frameBudget();
 plan.sample(320);
 assert.deepEqual(plan.settings(true,true),[1,0]);
 for(let i=0;i<6;i++)plan.sample(180);
 const [scale,coarse]=plan.settings(true,true);
 assert.ok(scale<1&&coarse>0);
 assert.ok(plan.settings(false,true)[0]>scale);
 assert.deepEqual(plan.settings(false,false),[1,0]);
 for(let i=0;i<96;i++)plan.sample(16);
 assert.deepEqual(plan.settings(true,true),[1,0])
});

test('Projected error selects shared vertices and every physical section restores the source mesh',async()=>{
 const {detailsFor,setDetail,loadSurfaces}=await import('../site/shared/cells/cell-detail.js');
 const {bufferFor,decodeMito}=await import('../site/shared/cells/mito-studio.js');
 assert.ok(await loadSurfaces(bufferFor)>=6);
 for(const full of decodeMito(await bufferFor('mito-cell'),'mito-cell').slice(0,2)){
  const mesh=new T.Mesh(full,new T.MeshBasicMaterial());
  const variants=detailsFor(new T.Group().add(mesh),.1);
  assert.ok(variants[0]?.medium);
  setDetail(variants,1,false);
  const far=mesh.geometry;
  assert.equal(far.attributes.position,full.attributes.position);
  assert.ok(far.index.count<full.index.count*.11);
  setDetail(variants,1.3/far.userData.error,false);
  assert.equal(mesh.geometry,variants[0].medium);
  assert.equal(mesh.geometry.attributes.normal,full.attributes.normal);
  setDetail(variants,1,true,3);
  assert.equal(mesh.geometry,full);
  setDetail(variants,1000,false);
  assert.equal(mesh.geometry,full)
 }
});

test('Culling keeps the visible lipids and restores every pose after leaving a tilted section',()=>{
 const sheet=membraneWorld(true);
 sheet.setHost('magadi');
 const chunks=[];
 sheet.scene.children[0].traverse(obj=>{
  if(obj.isInstancedMesh&&obj.material.defines.LIPID)
   chunks.push([obj,obj.instanceMatrix.array.slice(),obj.count,obj.geometry])
 });
 assert.ok(chunks.length>20);
 const camera=new T.PerspectiveCamera(33,1.3,.04,47);
 const p=new T.Vector3(),v=new T.Vector3();
 for(const [x,y,z,barrier] of [[0,0,20,100],[36,-37,4,1.3],[-32,30,-15,100]]){
  camera.position.set(x,y-14,z);
  camera.lookAt(x,y,0);
  sheet.centerOn(x,y);patchFocus.value.set(x,y);cut.value=barrier;
  sheet.cull(camera,true);
  let total=0,submitted=0,visible=0;
  for(const [obj,raw,count] of chunks){
   submitted+=obj.count;total+=count;
   const chosen=new Set();
   for(let j=0;j<obj.count;j++)chosen.add(obj.instanceMatrix.array[j*16+12]);
   for(let i=0;i<count;i++){
    p.fromArray(raw,i*16+12).add(obj.position);
    if(y-p.y>barrier)continue;
    if(obj.material.defines.TAIL)p.z-=Math.sign(p.z);
    v.copy(p).project(camera);
    if(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))>1)continue;
    visible++;
    assert.ok(chosen.has(raw[i*16+12]))
   }
  }
  assert.ok(visible>100&&submitted<total*.5);
 }
 sheet.setHost('magadi');
 for(const [obj,raw,count,g] of chunks){
  assert.equal(obj.count,count);assert.equal(obj.geometry,g);
  assert.deepEqual(obj.instanceMatrix.array,raw)
 }
 patchFocus.value.set(0,0);cut.value=45
});

test('Batching retains all lipid transforms, phases and tile offsets across the seam',()=>{
 const film=membraneWorld(true);
 const eye=new T.PerspectiveCamera(42,1.56,.04,52);
 function poses(){
  const clip=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
  const points=[];
  let draws=0;
  film.scene.traverseVisible(obj=>{
   if(!obj.isInstancedMesh||!obj.material.defines.LIPID||!obj.count)return;
   if(obj.frustumCulled&&!clip.intersectsSphere(obj.boundingSphere.clone().translate(obj.position)))return;
   const prefix=[obj.material.uniforms.tone.value.getHex(),...obj.position.toArray()];
   draws++;
   for(let j=0;j<obj.count;j++){
    const transform=obj.instanceMatrix.array.subarray(j*16,j*16+16);
    points.push(prefix.join(',')+':'+transform.join(','))
   }
  });
  return {draws,points:points.sort()}
 }
 try{
  for(const [host,x,y,z] of [['forest',0,0,9],['ocean',39,-38,3],['magadi',-39,39,-6]]){
   film.setHost(host);
   eye.position.set(x,y-17,z);
   eye.lookAt(x,y,.4);
   patchFocus.value.set(x,y);cut.value=1.3;
   film.centerOn(x,y);film.cull(eye,0,320);
   const ref=poses();
   assert.ok(ref.points.length>100);
   for(const quality of [2,3,0]){
    film.cull(eye,quality,320);
    const actual=poses();
    assert.equal(actual.points.length,ref.points.length);
    for(let i=0;i<ref.points.length;i++)assert.equal(actual.points[i],ref.points[i]);
    if(quality)assert.ok(actual.draws<ref.draws);
    else assert.equal(actual.draws,ref.draws)
   }
  }
 }finally{patchFocus.value.set(0,0);cut.value=45}
});

test('Moving lipid shells retain every visible pose, both chains and the host palette',()=>{
 const film=membraneWorld(true);
 const eye=new T.PerspectiveCamera(42,1.56,.04,41);
 eye.position.set(0,-18,1);eye.lookAt(0,0,.4);
 patchFocus.value.set(0,0);cut.value=1.3;
 const clouds=()=>{
  const found=[];
  film.scene.children[0].traverse(obj=>{
   if(obj.isInstancedMesh&&obj.material.defines.LIPID&&obj.count)found.push(obj)
  });
  return found
 };
 let last;
 for(const host of ['pamir','magadi','ocean']){
  film.setHost(host);
  const initial=clouds().map(o=>[o,o.material,o.geometry,o.count]);
  assert.ok(initial.every(([,m])=>!m.defines.DOME&&!m.defines.CREST));
  film.centerOn(0,0);film.cull(eye,0,320);
  const actual=clouds().map(o=>[o,o.material,o.geometry,o.instanceMatrix.array.slice(0,16*o.count)]);
  const color=actual[0][1].uniforms.tone.value.getHex();
  assert.notEqual(color,last);last=color;
  for(const detail of [3,0,3]){
   film.cull(eye,detail,320);
   let heads=0,tails=0;
   for(const [o,m,g,poses] of actual){
    assert.equal(o.material.uniforms.tone.value,m.uniforms.tone.value);
    assert.equal(o.count*16,poses.length);
    assert.deepEqual(o.instanceMatrix.array.subarray(0,poses.length),poses);
    if(!detail){
     assert.equal(o.material,m);assert.equal(o.geometry,g);
    }else if(o.material.defines.DOME){
     heads+=o.count;
     assert.equal(o.geometry.index.count,8*3);
    }else if(o.material.defines.TAIL){
     tails+=o.count;
     if(host==='magadi')assert.ok(!o.material.defines.CREST);
     else{
      assert.equal(o.material.defines.CREST,1);
      assert.equal(o.geometry.attributes.position.count,2*4*3);
      assert.equal(o.geometry.index.count,2*3*4*3)
     }
    }
   }
   if(detail)assert.ok(heads>100&&tails>100)
  }
  film.setHost(host);
  for(const [o,m,g,n] of initial){
   assert.equal(o.geometry,g);assert.equal(o.material,m);assert.equal(o.count,n)
  }
 }
 cut.value=45
});

test('Distant pores keep all five bore shapes, per-vertex shading and ion trajectories',async()=>{
  const {loadSurfaces,levelsFor}=await import('../site/shared/cells/cell-detail.js');
  await loadSurfaces();
  const models=foldedChannels();
  assert.equal(models.length,5);
  for(const g of models){
    const [medium,small]=levelsFor(g);
    for(const level of [medium,small]){
      for(const k of ['position','normal','ao'])assert.equal(level.attributes[k],g.attributes[k]);
      assert.ok(level.index.count<g.index.count*.25);
      assert.ok(level.userData.error<.11)
    }
    assert.ok(medium.userData.error<small.userData.error)
  }
  const map=membraneWorld(true);
  const camera=new T.PerspectiveCamera(42,1.3,.04,90);
  camera.position.z=51;
  for(const {id} of hosts){
    map.setHost(id);map.centerOn(0,0);
    const ring=[];
    map.scene.traverseVisible(o=>{if(o.material?.defines.PORE)ring.push([o,o.geometry])});
    map.cull(camera,3,480);
    for(const [sub,source] of ring)assert.equal(sub.geometry,levelsFor(source)[1]);
    map.cull(camera,0,480);
    for(const [sub,source] of ring)assert.equal(sub.geometry,source)
  }
});

test('A lateral membrane cut retains every moving vertex visible in the pore and restores the complete domain',()=>{
 const film=membraneWorld(true),eye=new T.PerspectiveCamera(42,1.35,.04,60);
 const point=new T.Vector3(),normal=new T.Vector3(),screen=new T.Vector3();
 const row=film.scene.children[0].children[0];
 try{
  for(const [cell,x,y] of [['forest',0,-16],['pamir',12,12],['magadi',-16,3]]){
   film.setHost(cell);film.centerOn(0,0);
   eye.position.set(x,y,1);eye.lookAt(0,0,0);eye.updateMatrixWorld();
   patchFocus.value.set(0,0);cut.value=1.3;
   film.cull(eye,0,720);film.scene.updateMatrixWorld();
   const before=row.children.filter(o=>o.visible&&o.userData.source).map(o=>[o,o.geometry]);
   film.scene.onBeforeRender(null,null,eye);
   const dir=new T.Vector2(x+.0001,y+.0001).normalize();
   let total=0,kept=0,visible=0;
   for(const [o,g] of before){
    const n=o.visible?Math.min(o.geometry.index.count,o.geometry.drawRange.count):0;
    total+=g.index.count;kept+=n;
    const ids=new Set(o.geometry.index.array.subarray(0,n));
    for(const i of new Set(g.index.array))for(const t of [.043,1.91,3.83]){
     point.fromBufferAttribute(g.attributes.position,i);
     normal.fromBufferAttribute(g.attributes.normal,i);
     point.addScaledVector(normal,.022*Math.sin(t*1.6+point.z*2+point.y)).applyMatrix4(o.matrixWorld);
     if(point.x*dir.x+point.y*dir.y>.02)continue;
     screen.copy(point).project(eye);
     if(Math.max(Math.abs(screen.x),Math.abs(screen.y),Math.abs(screen.z))>1)continue;
     visible++;assert.ok(ids.has(i),'lost a visible pore vertex')
    }
   }
   assert.ok(visible>1000&&kept<total*.8);
   film.scene.onAfterRender();
   for(const [o,g] of before){assert.ok(o.visible);assert.equal(o.geometry,g)}
  }
 }finally{patchFocus.value.set(0,0);cut.value=45}
});

test('The nucleus and centrosome use the original meshes in a section, including the eightfold pore rings',async()=>{
 const {loadSurfaces,detailsFor,setDetail}=await import('../site/shared/cells/cell-detail.js');
 const {buildER}=await import('../site/shared/cells/er.js');
 const {bufferFor}=await import('../site/shared/cells/mito-studio.js');
 const {centrosome}=await import('../site/shared/cells/skeleton.js');
 const {atelier}=await import('../site/shared/cells/specimen-art.js');
 await loadSurfaces();
 for(const name of ['nucleus','centrosome']){
  const g=new T.Group();
  if(name==='nucleus')buildER(await bufferFor('er'),g,{envelope:{value:1}});
  else{const art=atelier(g,{});centrosome(art);art.finish()}
  const initial=g.children.map(o=>[o.geometry,o.material,o.instanceMatrix]);
  const variants=detailsFor(g,.03);
  assert.ok(variants.filter(v=>v.medium).length>=8);
  setDetail(variants,20,false);
  assert.ok(variants.some(v=>v.obj.material===v.proxy));
  assert.ok(variants.some(v=>v.medium&&v.obj.geometry===v.small));
  setDetail(variants,10,true,3);
  g.children.forEach((o,j)=>{
   assert.equal(o.geometry,initial[j][0]);assert.equal(o.material,initial[j][1]);assert.equal(o.instanceMatrix,initial[j][2])
  })
 }
});

test('Incremental ER assembly preserves all attachment sites and independent microscope controls',async()=>{
 const {assembleER,buildER}=await import('../site/shared/cells/er.js');
 const {bufferFor}=await import('../site/shared/cells/model-data.js');
 const data=await bufferFor('er'),header=new DataView(data);
 const n=header.getUint32(4,true),triangles=header.getUint32(8,true),count=header.getUint32(12,true);
 const sites=new Uint32Array(data,16+8*n+12*triangles,count);
 assert.ok(count>7000);
 assert.equal(new Set(sites).size,count);
 const parent=new T.Group(),other=new T.Group();
 const cell={envelope:{value:.75},elapsed:{value:42},slice:{value:true}};
 const studio={elapsed:{value:3},slice:{value:false}};
 let breaks=0;
 const a=await assembleER(data,parent,cell,false,async()=>{breaks++});
 const b=buildER(data,other,studio);
 assert.ok(breaks>=2);
 assert.equal(a.shell.geometry,b.shell.geometry);
 assert.notEqual(a.shell.material,b.shell.material);
 assert.equal(a.scatter.count,count);
 assert.notEqual(a.scatter.instanceMatrix,b.scatter.instanceMatrix);
 assert.deepEqual(a.scatter.instanceMatrix.array,b.scatter.instanceMatrix.array);
 a.scatter.count=0;
 assert.equal(b.scatter.count,count);
 const g=a.shell.geometry;
 const reference=new T.BufferGeometry();
 reference.setAttribute('position',g.attributes.position);
 reference.setIndex(g.index);
 reference.computeVertexNormals();
 assert.deepEqual(g.attributes.normal.array,reference.attributes.normal.array);
 const m=new T.Matrix4(),p=new T.Vector3(),v=p.clone(),axis=p.clone();
 for(const [i,k] of sites.entries()){
  b.scatter.getMatrixAt(i,m);
  assert.ok(p.setFromMatrixPosition(m).equals(v.fromBufferAttribute(g.attributes.position,k)));
  axis.set(0,1,0).transformDirection(m);
  assert.ok(axis.distanceTo(v.fromBufferAttribute(g.attributes.normal,k).negate())<1e-6);
 }
 for(const [group,controls] of [[parent,cell],[other,studio]]){
  const domains=group.children.filter(o=>o.userData.chromatin);
  assert.ok(domains.length>0);
  for(const domain of domains){
   assert.equal(domain.material.uniforms.elapsed,controls.elapsed);
   assert.equal(domain.material.uniforms.slice,controls.slice);
  }
 }
});

test('The cell, the catalogue and optical entry share the actual nuclear surface and proportions',async()=>{
 const {nuclearProfile,nuclearDepth,nuclearProjection}=await import('../site/shared/cells/nuclear-view.js');
 const {specimenModel}=await import('../site/shared/cells/mito-studio.js');
 for(const id of ['neutrophil','lymphocyte','adipocyte','smooth-muscle']){
  const host=await blenderWorld(id);
  host.inside.updateMatrixWorld(true);
  const profile=nuclearProfile(host);
  assert.equal(profile.segmented,id==='neutrophil');
  const {group,camera,axes}=await specimenModel('nucleus',undefined,profile);
  let real;
  host.inside.traverse(o=>{if(o.userData.reticulum)real=o});
  const actual=real.geometry.attributes.position;
  const shell=group.children.find(o=>o.geometry?.name==='reticulum');
  const surface=shell.geometry.attributes.position;
  if(profile.segmented||id==='lymphocyte')assert.deepEqual(surface.array,actual.array);
  group.scale.copy(profile.stretch);
  const front=new T.Vector3(0,0,1),side=new T.Vector3(1,0,0);
  const pose=new T.Quaternion(),w=920,h=625;
  const original=nuclearProjection(group,pose,camera,w,h,24,false,profile.segmented?surface:null);
  const rotated=nuclearProjection(group,pose.setFromAxisAngle(front,Math.PI/2),camera,w,h,24,false,profile.segmented?surface:null);
  assert.ok(Math.abs(rotated.diameter/original.diameter-1)<.001);
  if(id==='adipocyte')assert.ok(profile.stretch.x<profile.stretch.y*.5);
  if(id==='smooth-muscle')assert.ok(profile.stretch.x>profile.stretch.y*2);
  if(!profile.segmented)continue;
  assert.equal(axes.lobes.length,4);
  assert.equal(axes.pores.length,240);
  assert.ok(nuclearDepth(front,axes)<.62*nuclearDepth(side,axes));
  assert.equal(group.userData.fibers.length,76);
  // Test geometrical openings. A decorative ring on top of a closed
  // surface would hit the shell both on the axis and on the rim.
  group.scale.setScalar(1);
  group.updateMatrixWorld(true);
  for(const {p,normal} of axes.pores.filter((_,i)=>i%17===0)){
   const ray=new T.Raycaster(p.clone().addScaledVector(normal,.075),normal.clone().negate(),0,.15);
   assert.equal(ray.intersectObject(shell,false).length,0);
   const tangent=new T.Vector3().crossVectors(normal,front).normalize();
   ray.ray.origin.addScaledVector(tangent,.060);
   assert.ok(ray.intersectObject(shell,false).length>=2)
  }
 }
});

test('each membrane has distinct pores and both directions of transport on the simulation clock',()=>{
  const membrane=membraneWorld(true);
  for(const {id} of hosts){
    membrane.setHost(id);
    membrane.centerOn(0,0);
    const directions=new Set(),domains=new Set();
    membrane.scene.traverseVisible(obj=>{
      if(obj.material?.defines.PORE)domains.add(obj.geometry);
      const uniforms=obj.material?.uniforms;
      if(uniforms?.signZ){
        directions.add(uniforms.signZ.value);
        assert.equal(uniforms.t,transportTime);
        assert.equal(uniforms.exchange,exchangeTime);
      }
    });
    assert.equal(domains.size,5,id);
    assert.deepEqual(directions,new Set([-1,1]),id);
  }
});

class Control {
  children=[];
  get valueAsNumber(){return Number(this.value)}
  append(...items){this.children.push(...items)}
  setAttribute(){}
  getRootNode(){return globalThis.document}
}
globalThis.document={createElement:()=>new Control(),querySelector:()=>new Control()};

for(const {id,name} of cells.values())test(name+' · internal motion, pause, population and active sites',async()=>{
  const model=await blenderWorld(id==='animal'?null:id);
  const parts=new Control(),density=new Control();
  density.value=12;
  model.controls(parts,density,()=>{},()=>{});
  assert.ok(parts.children.length>=(id==='erythrocyte'?2:3));
  const cam=new T.PerspectiveCamera(88,1,.003,model.radius*3);
  cam.position.z=model.width*.93;
  const ray=new T.Raycaster(new T.Vector3(0,0,model.radius*2),new T.Vector3(0,0,-1));
  assert.ok(ray.intersectObject(model.skin,false)[0]?.point.z>0);
  function frame(t){
    clock.value=t;
    model.animate(cam,0,600);
    model.inside.updateMatrixWorld(true);
    const transforms=[];
    model.inside.traverseVisible(o=>{
      if(!o.geometry)return;
      transforms.push(...o.matrixWorld.elements);
      if(o.isInstancedMesh){
        assert.ok(o.count<=o.instanceMatrix.count);
        transforms.push(o.count,...o.instanceMatrix.array.subarray(0,16));
      }
    });
    assert.ok(transforms.length>0&&transforms.every(Number.isFinite));
    return transforms;
  }
  for(const level of [12,100]){
    density.value=level;
    density.oninput();
    const before=frame(.6);
    const active=new Set(['membrane']);
    for(const root of [model.inside,model.cell])root.traverseVisible(o=>{
      if(o.userData.part&&o.count!==0)active.add(o.userData.part)
    });
    const h=cells.get(id);
    for(const p of pathways.values())if(p.rule(h))for(const s of p.steps){
      const [place,k]=region(s,id);
      if(k)assert.ok(active.has(k)&&hasPart(h,k),[p.title,s.title,place,id,level].join(' · '))
    }
    assert.deepEqual(frame(.6),before,'time held on pause');
    assert.ok(frame(2).some((v,i)=>v!==before[i]),'contents move with camera fixed');
  }
  checkField(model,cells.get(id),parts);
  model.dispose();
});

test('Glucose changes subsequent beta-cell fusion frequency without moving a paused granule or plasma cell',async()=>{
 const {humanCell}=await import('../site/shared/cells/human.js');
 for(const id of ['beta','plasma']){
  const inside=new T.Group(),outside=new T.Group();
  const h=await humanCell(id,inside,outside);
  inside.userData.camera=new T.PerspectiveCamera(88,1,.003,h.radius*3);
  const granules=inside.children.find(o=>o.userData.part==='vesicle'&&o.isInstancedMesh);
  const released=outside.getObjectByName(id==='beta'?'insulin':'antibodies');
  const meter=inside.userData.secretion;
  assert.equal(!!meter,id==='beta');
  const step=(t,glucose)=>{
   h.condition({glucose});h.update(t);
   return [granules.instanceMatrix.array.slice(0,12*16),released.count,released.instanceMatrix.array.slice(0,released.count*16)]
  };
  step(0,.7);
  const [pose]=step(33,.6);
  for(const g of [0,.9,.2,1])assert.deepEqual(step(33,g)[0],pose);
  if(!meter){
   // The independent clock has one 1/.071-second period. The same
   // granule returns irrespective of the glucose changes along the way.
   const [again]=step(33+1/.071,.1);
   assert.ok(pose.every((v,i)=>Math.abs(v-again[i])<1e-5));
   continue
  }
  function run(begin,g){
   step(begin,g);
   const current=meter.start();
   let emitted=0;
   for(let i=1;i<=83;i++){
    const time=begin+i*.121;
    const image=step(time,g);
    if(image[1]>0){
     emitted++;
     assert.deepEqual(step(time,g),image,'both sides of the membrane freeze')
    }
   }
   assert.ok(emitted>0);
   assert.equal(current.seconds,10);
   return current.total
  }
  const low=run(33,.1),high=run(44,.9);
  assert.ok(low>=2&&low<=3,low);
  assert.ok(high>=12&&high<=13,high);
  const trial=meter.start();
  step(55,.9);step(56,.1);
  assert.ok(trial.cancelled)
 }
});

function checkField(model,host,parts){
 model.host=host;
 const field=model.field=cellField(model,host);
 for(const frame of [
  sampleBounds(910,630),sampleBounds(390,812),
  sampleBounds(1060,782,{right:330,width:290}),sampleBounds(390,812,{top:455,width:372},115)
 ]){
  Object.assign(lensRect,frame);
  const {x,y,width:w,height:h}=frame;
  const camera=new T.PerspectiveCamera(20,w/h,.04,1000);
  function draw(depth=-1.85,n=5){
   camera.position.z=fieldDistance(model,w/h,depth,n);
   camera.zoom=Math.exp(depth*.77);
   camera.updateMatrixWorld();camera.updateProjectionMatrix();
   model.cell.rotation.set(host.id==='erythrocyte'?.72:host.human?.17:0,
    host.id==='erythrocyte'?-.43:host.human?-.11:0,
    host.human&&host.axes[1]>2*host.axes[0]?.106:.193,'YXZ');
   field.update(depth,n,w/h,0);
   model.inside.quaternion.copy(model.cell.quaternion);
   model.scene.updateMatrixWorld(true);model.inside.updateMatrixWorld(true)
  }
  if(w===910){
   if(host.human&&model.exterior?.children.length){
    field.reset();draw(0);
    const renderer={setRenderTarget(){},render(){}};
    model.prepare(renderer,camera,0,0,w,h);
    model.exterior.traverseVisible(o=>{
     if(!o.isMesh||!o.material.transparent||o.material.opacity<=.45)return;
     assert.ok(o.material.depthWrite,host.id+' projection needs depth for the lens');
     if(o.isInstancedMesh)return;
     const v=new T.Vector3(),p=o.geometry.attributes.position;
     for(let i=0;i<p.count;i+=9){
      v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).project(camera);
      assert.ok(Math.abs(v.x)<.88&&Math.abs(v.y)<.67,host.id+' projection clear of controls')
     }
    });
    model.hideExterior();
    assert.equal(model.exterior.visible,false);
    model.prepare(renderer,camera,0,0,w,h);
    assert.equal(model.exterior.visible,true)
   }
   field.reset();draw();
   checkMirrors(model,host,parts,camera)
  }
  for(let n=2;n<=5;n++){
   field.reset();draw(-1.85,n);
   const visible=field.neighbours.filter(s=>s.shell.visible);
   assert.equal(visible.length,n-1);
   for(const {shell,own} of visible){
    const loc=shell.position.clone().project(camera);
    assert.ok(Math.max(Math.abs(loc.x),Math.abs(loc.y))<.96,host.id+' camera '+w+' '+n+' '+shell.userData.slot);
    assert.ok(shell.matrixWorld.elements.every((a,k)=>Math.abs(a-own.matrixWorld.elements[k])<1e-6));
   }
  }
  for(const slot of [1,2,3,4]){
   field.reset();draw();
   const target=field.neighbours[slot-1].shell;
   const at=target.matrixWorld.clone();
   const p=target.position.clone().project(camera);
   const clientX=x+(p.x+1)*w/2,clientY=y+(1-p.y)*h/2;
   assert.ok(field.pick(camera,clientX-lensRect.x,clientY-lensRect.y,-1.85));
   assert.equal(field.selected,slot,host.id+' pick '+w+' '+slot);
   draw();
   assert.ok(model.skin.matrixWorld.elements.every((a,k)=>Math.abs(a-at.elements[k])<1e-6),'switch in place');
   draw(-.91);const intermediate=model.skin.matrixWorld.clone();
   draw(0);assert.ok(model.cell.position.length()<1e-6);
   draw(-.91);
   assert.ok(model.skin.matrixWorld.elements.every((a,k)=>Math.abs(a-intermediate.elements[k])<1e-6),'retrace chosen cell');
  }
 }
}

// The population is editable after the field has already been created.
// A still image with the right number of cell outlines would miss both a
// frozen population and all the chloroplasts collapsing at the origin.
function checkMirrors(model,host,controls,camera){
 const {id}=host;
 const knobs=controls.children.filter(row=>row.children[2]);
 const at=(value,t)=>{
  for(const row of knobs){
   const input=row.children[2];
   input.value=value;input.oninput()
  }
  clock.value=t;
  model.animate(camera,0,630);
  model.inside.updateMatrixWorld(true);model.scene.updateMatrixWorld(true);
  const primary=[];
  const views=model.field.neighbours;
  const skip=views[0].own.parent;
  for(const group of model.inside.children)if(group!==skip)group.traverseVisible(o=>{if(o.isMesh)primary.push(o)});
  const inverse=model.inside.matrixWorld.clone().invert();
  for(const {own,shell} of views){
   const back=own.matrixWorld.clone().invert(),kinds=new Set();
   own.traverseVisible(o=>{
    if(!o.isMesh||o.count===0)return;
    const k=o.userData.fieldKind;
    assert.ok(k&&!o.userData.part);
    const local=back.clone().multiply(o.matrixWorld);
    const same=primary.find(s=>{
     if(s.material!==o.material||s.count!==o.count)return false;
     const pose=inverse.clone().multiply(s.matrixWorld);
     return pose.elements.every((x,i)=>Math.abs(local.elements[i]-x)<1e-5)
    });
    assert.ok(same,id+' '+k+' live position, count and pigment '+value);
    if(o.isInstancedMesh){
     assert.equal(o.instanceMatrix,same.instanceMatrix);
     if(k==='chloroplast'){
      const points=new Set();
      for(let i=0;i<o.count;i++){
       const p=new T.Vector3().setFromMatrixPosition(new T.Matrix4().fromArray(o.instanceMatrix.array,16*i));
       assert.ok(p.length()>3);points.add(p.toArray().join(','))
      }
      assert.equal(points.size,o.count);assert.ok(o.count>5)
     }
    }
    if(o.geometry.name==='reticulum'){
     kinds.add('envelope');
     assert.equal(o.geometry.attributes.position,same.geometry.attributes.position);
     assert.equal(!!o.material.defines.SEGMENTED,id==='neutrophil')
    }
    if(o.geometry.name==='mitoOuter')kinds.add('outer');
    if(k==='nucleoid')assert.equal(o.geometry.attributes.color,same.geometry.attributes.color);
    if(id==='animal'&&k==='lysosome'&&!o.isInstancedMesh){
     o.geometry.computeBoundingSphere();assert.ok(o.geometry.boundingSphere.radius<.4)
    }
    kinds.add(k)
   });
   shell.traverseVisible(o=>{if(o.userData.fieldKind&&o.count!==0)kinds.add(o.userData.fieldKind)});
   if(hasPart(host,'mito'))assert.equal(kinds.has('outer'),!!value,id+' mito');
   if(hasPart(host,'nucleus')&&value)assert.ok(kinds.has('envelope'),id+' envelope');
   for(const kind of ['chloroplast','nucleoid','plasmid','thylakoid','carboxysome','flagellum','archaellum','cilium']){
    if(hasPart(host,kind))assert.equal(kinds.has(kind),!!value,id+' '+kind+' '+value)
   }
  }
 };
 if(id!=='erythrocyte'){at(100,2.1);at(0,2.4);at(75,3.8)}
}

test('A zoom follows the visible shell even with the nucleus centre offscreen and a zero-scale vesicle in front',async()=>{
 const {structureProbe}=await import('../site/physics/earth/scope-pick.js');
 const camera=new T.PerspectiveCamera(20,1,.003,100);
 camera.position.set(0,0,3);camera.updateMatrixWorld();
 const small=new T.Mesh(new T.SphereGeometry(),new T.MeshBasicMaterial());
 small.scale.setScalar(0);small.position.set(0,0,2.4);small.userData.part='vesicle';small.updateMatrixWorld();
 const shape=new T.SphereGeometry(1,36,26);
 const envelope={value:1},shell={value:1};
 const reticulum=new T.Mesh(shape,new T.ShaderMaterial({uniforms:{envelope,shell}}));
 reticulum.userData={part:'er',reticulum:true};
 reticulum.position.x=.74;reticulum.updateMatrixWorld();
 assert.ok(reticulum.position.clone().project(camera).x>1);
 const probe=structureProbe();
 const saved={...lensRect};
 Object.assign(lensRect,sampleBounds(500,500));
 try{
  probe.use({tagged:[small,reticulum]},camera,0);
  assert.equal(probe.pick(250,250).part,'nucleus');
  envelope.value=0;assert.equal(probe.pick(250,250),undefined);
  envelope.value=1;probe.use({tagged:[small,reticulum]},camera,4.2);
  assert.equal(probe.pick(250,250),undefined);
  probe.clear();assert.equal(probe.pick(250,250),undefined)
 }finally{
  Object.assign(lensRect,saved)
 }
});

test('A red-cell ray must hit a moving subunit, not a gap, a hidden layer or an empty cell',async()=>{
 const {globinCloud,subunits}=await import('../site/shared/cells/globin-cloud.js');
 const {chains,center}=await import('../site/shared/cells/oxyhemoglobin.js');
 const {sequence}=await import('../site/shared/cells/optics.js');
 const scene=new T.Scene(),eye=new T.PerspectiveCamera(88,1.4,.001,8);
 const cloud=globinCloud(new T.Vector3(3.85,3.85,1.15),p=>p,scene,sequence(202));
 const [global,local]=scene.children;
 const {globins}=scene.userData;
 const rect={width:840,height:600};
 for(const [index,unit] of subunits.entries()){
  const trace=chains[index%2].backbone;
  const c=trace.reduce((p,[a,b,d])=>p.add(new T.Vector3(a-center,b-center,d)),new T.Vector3());
  if(index>1)c.set(c.y,c.x,-c.z);
  assert.ok(c.multiplyScalar(1/(1e4*trace.length)).distanceTo(new T.Vector3(...unit))<.001)
 }
 eye.position.z=.29;eye.zoom=11;
 eye.setViewOffset(rect.width,rect.height,-40,70,rect.width,rect.height);eye.updateMatrixWorld();
 scene.userData.camera=eye;
 const pose=new T.Matrix4().makeRotationY(.8);
 global.count=local.count=1;
 global.setMatrixAt(0,pose);
 local.setMatrixAt(0,pose.clone().setPosition(.21,.21,.21));
 for(const t of [0,.5,1.06,5.1]){
  scene.userData.cutDepth=0;
  scene.rotation.set(.71,.48+t,.04);
  cloud.update(t);
  const spot=globins.pick(eye,rect,0,0,0,0);
  const point=new T.Vector3(...subunits[0]).applyQuaternion(spot.rotation).multiplyScalar(.001);
  const scale=rect.height/spot.field*1000;
  const x=spot.x+scale*point.x,y=spot.y-scale*point.y;
  const hit=globins.pick(eye,rect,x,y);
  assert.equal(hit?.index,0);assert.ok(hit.gap<0);
  assert.equal(globins.pick(eye,rect,x+120,y+120),undefined);
  scene.userData.cutDepth=.36;cloud.update(t);
  assert.equal(globins.pick(eye,rect,x,y),undefined);
 }
 scene.userData.cutDepth=0;global.count=0;
 local.setMatrixAt(0,pose);
 cloud.update(0);
 const spot=globins.pick(eye,rect,460,230);
 assert.equal(spot?.index,72000);
 globins.show(spot,eye,1);
 assert.equal(scene.children[2].visible,true);
 cloud.set(0);cloud.update(0);
 assert.equal(scene.children[2].visible,false);
 assert.equal(globins.pick(eye,rect,460,230),undefined);
});

test('A subpixel hemoglobin draw retains every covered pixel and restores all sites for picking',async()=>{
 const {globinCloud}=await import('../site/shared/cells/globin-cloud.js');
 const {sequence}=await import('../site/shared/cells/optics.js');
 const {visibleSurfaces}=await import('../site/shared/cells/visible-surfaces.js');
 const scene=new T.Scene(),eye=new T.PerspectiveCamera(20,1,.04,110);
 const cloud=globinCloud(new T.Vector3(3.85,3.85,1.15),p=>p,scene,sequence(202));
 const [sample]=scene.children,source=sample.instanceMatrix.array,uniforms=sample.material.uniforms;
 const release=visibleSurfaces(scene);
 cloud.set(.45);const total=sample.count;
 scene.userData.camera=eye;
 for(const [w,h,zoom,cut,t] of [[512,384,1,0,0],[390,812,2,70,2.4],[840,610,4,0,12.58],[640,485,15,0,23.5]]){
  eye.position.z=70;eye.zoom=zoom;
  eye.setViewOffset(w,h,zoom===1?0:w*.15,-h*.13,w,h);eye.updateMatrixWorld();
  scene.userData.cutDepth=cut;
  scene.rotation.set(.71,.48+t,.04);
  cloud.update(t);scene.updateMatrixWorld();
  const expected=[],view=new T.Matrix4().multiplyMatrices(eye.matrixWorldInverse,sample.matrixWorld);
  for(let i=0;i<total;i++){
   const j=i*16+12,x=source[j],y=source[j+1],z=source[j+2];
   const pt=new T.Vector3(x+.006*Math.sin(y*79+x*45+t*1.37),y+.006*Math.sin(z*79+y*45+t*2.1),
    z+.006*Math.sin(x*79+z*45+t*1.51)).applyMatrix4(view);
   if(-pt.z+.00372<cut)continue;
   const r=.00372*h*eye.projectionMatrix.elements[5]/(-2*pt.z);
   pt.applyMatrix4(eye.projectionMatrix);
   const u=w*(1+pt.x)/2,v=h*(1-pt.y)/2;
   const hit=(p,max)=>Math.max(0,Math.ceil(p-.5-r))<=Math.min(max-1,Math.floor(p-.5+r));
   if(hit(u,w)&&hit(v,h))expected.push(i)
  }
  assert.ok(expected.length>0);
  const selected=expected[Math.floor(expected.length/2)];
  uniforms.selected.value=selected;
  scene.onBeforeRender(null,scene,eye,{width:w,height:h,samples:0});
  const packed=sample.instanceMatrix.array;
  const present=new Map(Array.from({length:sample.count},(_,i)=>[packed[i*16+12],i]));
  if(zoom===1)assert.ok(sample.count<total/8);
  for(const i of expected)assert.ok(present.has(source[i*16+12]));
  assert.equal(packed[uniforms.selected.value*16+12],source[selected*16+12]);
  scene.onAfterRender();
  assert.equal(sample.count,total);
  assert.equal(sample.instanceMatrix.array,source);
  assert.equal(uniforms.selected.value,selected)
 }
 release()
});

test('Measured human globin tetramer has four separated hemes and can bind or release four O₂',async()=>{
 const {buildHemoglobin,oxygenExchange}=await import('../site/shared/cells/hemoglobin.js');
 const {occupancy,conditions}=await import('../site/shared/cells/education.js');
 const {chains}=await import('../site/shared/cells/oxyhemoglobin.js');
 assert.deepEqual(chains.map(chain=>chain.backbone.length),[141,146]);
 const g=new T.Group();
 const {axes}=buildHemoglobin(g,{});
 const {hemeLens}=await import('../site/shared/cells/heme-lens.js');
 const camera=new T.PerspectiveCamera(24,1.5,.1,80);
 camera.position.z=8;camera.updateMatrixWorld();
 g.rotation.set(.22,-.1,.81);g.updateMatrixWorld();
 const lens=hemeLens(axes,g,camera,{slice:{value:false},lining:{value:1},plane:{value:8}},{width:960,height:640});
 assert.equal(axes.length,4);
 for(const [i,{o1,o2}] of axes.entries()){
  assert.ok(Math.abs(o1.distanceTo(o2)*32-1.23)<.03);
  for(const other of axes.slice(i+1))assert.ok(other.o1.distanceTo(o1)*32>12);
  const {ligand,heme}=chains[i%2];
  const [fe]=heme.filter(([s])=>s==='FE');
  const fo=Math.hypot(...ligand[0].map((c,k)=>(c-fe[k+1])/1000));
  assert.ok(fo>1.55&&fo<1.96)
 }
 for(const o of g.children)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
 const last=conditions.oxygen;
 try{
  assert.equal(occupancy(0),0);assert.equal(occupancy(.3),.5);
  for(const oxygen of [0,30,100]){
   conditions.oxygen=oxygen;
   const atoms=[];
   oxygenExchange(2.44,(_,r)=>{if(r>.029)atoms.push(r)},axes);
   assert.equal(atoms.length,oxygen===0?0:oxygen===30?4:8)
   const sites=axes.map((s,i)=>lens.at(i));
   assert.equal(sites.filter(p=>p.occupied).length,atoms.length/2);
   for(const [i,p] of sites.entries()){
    const axis=axes[i].o2.clone().sub(axes[i].o1).normalize().applyQuaternion(g.quaternion);
    assert.ok(new T.Vector3(1,0,0).applyQuaternion(p.rotation).distanceTo(axis)<1e-8);
    if(p.occupied)assert.equal(lens.closest(p.x,p.y).index,i)
   }
  }
 }finally{conditions.oxygen=last}
});

test('A section through the large fat droplet stays on the same plane after rotation',async()=>{
 const {lipidDrop}=await import('../site/shared/cells/lipid-drop.js');
 const inside=new T.Scene(),eye=new T.PerspectiveCamera();
 inside.userData.camera=eye;
 eye.position.z=72;
 const {update,part}=lipidDrop(inside);
 const [drop]=inside.children,[slice]=drop.children;
 for(let i=0;i<8;i++){
  inside.rotation.set(i*.3,.24*i,1.31*i);
  inside.userData.cutDepth=66+i;
  update(i);inside.updateMatrixWorld();
  assert.ok(slice.visible);
  for(const [x,y] of [[0,0],[1,0],[0,-1]]){
   const p=new T.Vector3(x,y,0).applyMatrix4(slice.matrixWorld);
   assert.ok(Math.abs(p.z-(6-i))<1e-6);
   if(x||y)assert.ok(Math.abs(drop.worldToLocal(p).length()-1)<1e-6)
  }
 }
 part.set(0);assert.equal(drop.visible,false);
 part.set(1);inside.userData.cutDepth=0;update(9);assert.equal(slice.visible,false)
});

test('A grazing close-up preserves the ordered faces of the moving ER, cristae and cisternae',async()=>{
 const {visibleSurfaces}=await import('../site/shared/cells/visible-surfaces.js');
 const {buildER}=await import('../site/shared/cells/er.js');
 const {buildGolgi}=await import('../site/shared/cells/golgi.js');
 const {bufferFor,decodeMito}=await import('../site/shared/cells/mito-studio.js');
 const scene=new T.Scene(),group=new T.Group();
 scene.add(group);
 const close=visibleSurfaces(scene);
 const er=buildER(await bufferFor('er'),new T.Group(),{}).shell.geometry;
 const golgi=new T.Group();
 buildGolgi(await bufferFor('golgi'),golgi,{});
 const stack=golgi.children.find(o=>o.geometry?.name==='stack').geometry;
 const inner=decodeMito(await bufferFor('mito-cell'),'mito-cell')[1];
 const eye=new T.PerspectiveCamera(12,1.45,.04,20);
 eye.position.z=4;eye.updateMatrixWorld();
 const clip=new T.Matrix4(),point=new T.Vector3(),frustum=new T.Frustum();
 for(const g of [er,stack,inner]){
  const o=new T.Mesh(g);
  group.add(o);
  for(const [a,b,z] of [[.45,.07,6],[1.22,-.56,4.2],[-1.42,.51,3.8]]){
   group.rotation.set(a,b,.41);
   o.scale.set(1.09,.92,.78);
   const v=g.attributes.position;
   point.fromBufferAttribute(v,Math.floor(v.count*.49)).multiply(o.scale);
   o.position.copy(point).negate();
   scene.updateMatrixWorld(true);
   eye.zoom=z;eye.updateProjectionMatrix();
   clip.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse).multiply(o.matrixWorld);
   frustum.setFromProjectionMatrix(clip);
   scene.onBeforeRender(null,null,eye);
   const faces=o.geometry.index.array,n=o.geometry.drawRange.count;
   assert.ok(n>0&&n<g.index.count*.75,[g.name,n,g.index.count].join(' '));
   const indices=g.index.array;
   let k=0,visible=0;
   for(let i=0;i<indices.length;i+=3){
    const same=k<n&&indices[i]===faces[k]&&indices[i+1]===faces[k+1]&&indices[i+2]===faces[k+2];
    if(same){k+=3;continue}
    // Probe the extreme envelope at a different phase on each face.
    point.fromBufferAttribute(v,indices[i+(i%7)%3]);
    const d=i%2?1:-1;
    if(g===inner){point.y+=d*.18;point.z-=d*.08}
    if(g===er){point.x+=d*.011;point.y-=d*.011}
    if(frustum.containsPoint(point))visible++
   }
   assert.equal(visible,0,g.name+' missing moving vertices');
   assert.equal(k,n,g.name+' face order');
   scene.onAfterRender();
   assert.equal(o.geometry,g);
   assert.equal(o.frustumCulled,true)
  }
  group.remove(o)
 }
 close()
});

test('A section culls only faces entirely in front of the plane, including an oblique cut',async()=>{
 const {visibleSurfaces}=await import('../site/shared/cells/visible-surfaces.js');
 const scene=new T.Scene(),eye=new T.PerspectiveCamera(54,1,.04,30);
 const g=new T.SphereGeometry(1,158,121);
 g.name='stack';
 const u={slice:{value:true},plane:{value:6},section:{value:.08}};
 const mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms:u}));
 mesh.scale.set(1.13,.53,.9);mesh.position.set(.13,-.09,.04);
 scene.add(mesh);
 const release=visibleSurfaces(scene),v=new T.Vector3(),m=new T.Matrix4();
 eye.position.set(1,1,1).setLength(6);eye.lookAt(0,0,0);eye.updateMatrixWorld();
 for(const a of [0,.38,1.3,1.85]){
  mesh.rotation.set(a,.31,.06);scene.updateMatrixWorld();
  m.multiplyMatrices(eye.matrixWorldInverse,mesh.matrixWorld);
  scene.onBeforeRender(null,null,eye);
  const {count}=mesh.geometry.drawRange,keep=new Set(mesh.geometry.index.array.subarray(0,count));
  assert.ok(count>0&&count<g.index.count*.8);
  // UV spheres include unused copies of the poles. Verify vertices
  // actually referenced by a triangle in the uncut surface.
  for(const i of new Set(g.index.array)){
   v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m);
   if(-v.z>6.08)assert.ok(keep.has(i),'lost visible vertex '+i+' at '+a)
  }
  scene.onAfterRender();
  assert.equal(mesh.geometry,g)
 }
 release()
});

test('The isolated mitochondrial membranes resolve to the original at rest and zoomed in',async()=>{
 const {studioDetail,loadSurfaces}=await import('../site/shared/cells/cell-detail.js');
 const {bufferFor,decodeMito}=await import('../site/shared/cells/mito-studio.js');
 await loadSurfaces();
 const full=decodeMito(await bufferFor('mito-v2'),'mito-v2').slice(0,2);
 const group=new T.Group().add(...full.map(g=>new T.Mesh(g)));
 const lod=studioDetail(group);
 lod.select(250,3);
 for(const [i,o] of group.children.entries()){
  assert.equal(o.geometry.attributes.position,full[i].attributes.position);
  assert.equal(o.geometry.attributes.normal,full[i].attributes.normal);
  assert.ok(o.geometry.index.count<full[i].index.count/8);
  assert.ok(o.geometry.userData.error*250<=1.42)
 }
 for(const [pixels,pressure] of [[250,0],[3600,3]]){
  lod.select(195,2);lod.select(pixels,pressure);
  for(const [i,o] of group.children.entries())assert.equal(o.geometry,full[i])
 }
 lod.dispose()
});

test('ATP synthase pairs straddle a moving crista, with the two heads facing the matrix',async()=>{
 const {bufferFor,decodeMito}=await import('../site/shared/cells/mito-studio.js');
 const {cristaSites}=await import('../site/shared/cells/energy-sites.js');
 const {siteFrame}=await import('../site/shared/cells/energy-cloud.js');
 const {complexShape}=await import('../site/shared/cells/energy-machinery.js');
 const {bend}=await import('../site/shared/cells/mito-motion.js');
 const inner=decodeMito(await bufferFor('mito-v2'),'mito-v2')[1];
 const sites=cristaSites(inner),unit=1000;
 const ids=new Set(sites.map(site=>site.id));
 assert.deepEqual(ids,new Set(pathways.get('respiration').steps.map(s=>s.key)));
 const pose=new T.Matrix4().makeRotationFromEuler(new T.Euler(.23,.48,-.89)).scale(new T.Vector3(1,.86,.92));
 const motion={elapsed:{value:1.75},variant:{value:1.02},hostMotion:{value:true}};
 const head=frame=>new T.Vector3(0,-12.1/unit,0).applyQuaternion(frame.q).add(frame.p);
 const axis=new T.Vector3(0,1,0);
 for(const [i,site] of sites.entries()){
  if(!site.side){assert.ok(Math.abs(site.n.x)>=.85);continue}
  if(site.side===-1)continue;
  assert.ok(Math.abs(site.n.x)<=.26);
  const b=sites[i+1];assert.equal(b.side,-1);assert.equal(b.i,site.i);
  const a1=siteFrame(site,pose,motion,unit),a2=siteFrame(b,pose,motion,unit);
  const center=bend(site.p.clone(),motion).applyMatrix4(pose);
  const normal=axis.clone().applyQuaternion(a1.q).add(axis.clone().applyQuaternion(a2.q)).normalize();
  assert.ok(normal.dot(site.n.clone().transformDirection(pose))>.77);
  assert.ok(Math.abs(head(a1).distanceTo(head(a2))*unit-27.58)<.05);
  assert.ok(head(a1).sub(center).dot(normal)*unit < -8);
  assert.ok(head(a2).sub(center).dot(normal)*unit < -8)
 }
 for(const id of ids)assert.equal(complexShape(id).rotor.length>0,id==='synthase')
});

test('Only exposed grana faces carry PSI and ATP synthase, cyanobacterial sacs have both orientations',async()=>{
 const {thylakoids}=await import('../site/shared/cells/mesophyll.js');
 const {granumSites,cyanobacterialSites}=await import('../site/shared/cells/energy-sites.js');
 const stacks=thylakoids(false).userData.grana;
 const membranes=granumSites(stacks),cyano=cyanobacterialSites();
 const ids=['ps1','ps2','b6f','photosynthase'];
 for(const set of [membranes,cyano]){
  assert.deepEqual(new Set(set.map(site=>site.id)),new Set(ids));
  assert.ok(set.every(s=>Math.abs(s.n.length()-1)<1e-5))
 }
 assert.ok(membranes.every(s=>s.exposed||s.id==='ps2'||s.id==='b6f'));
 for(const row of stacks){
  for(let i=1;i<row.length;i++)assert.ok(Math.abs((row[i].z-row[i-1].z)*1000-15.7)<1e-5)
 }
 for(const site of cyano)assert.equal(site.n.y<0,site.id==='ps2')
});

test('A chloroplast is selected at its long tips and missed above its short axis, even across a cut',async()=>{
 const {structureProbe}=await import('../site/physics/earth/scope-pick.js');
 const camera=new T.PerspectiveCamera(26,1,.05,30);
 camera.position.z=12;camera.updateMatrixWorld(true);
 const shape=new T.SphereGeometry(1,38,19).scale(2,1.25,.84);
 const stacks=new T.InstancedMesh(shape,new T.MeshBasicMaterial(),1);
 stacks.userData={part:'chloroplast',envelope:shape};
 const saved={...lensRect};
 Object.assign(lensRect,sampleBounds(600,600));
 const probe=structureProbe();
 function at(x,y){
  const pt=new T.Vector3(x,y,0).project(camera);
  return probe.pick(300+300*pt.x,300-300*pt.y)
 }
 try{
  for(const z of [0,Math.PI/2]){
   stacks.setMatrixAt(0,new T.Matrix4().makeRotationZ(z));
   const along=d=>at(d*Math.cos(z),d*Math.sin(z));
   probe.use({tagged:[stacks]},camera,0);
   const p=along(1.81);
   assert.equal(p.part,'chloroplast');
   assert.ok(p.surface===shape.attributes.position&&p.outline);
   assert.ok(Math.abs(p.rotation.z-Math.sin(z/2))<.001);
   assert.equal(at(-1.28*Math.sin(z),1.28*Math.cos(z)),undefined);
   probe.use({tagged:[stacks]},camera,12);
   assert.equal(along(1.61).part,'chloroplast');
   probe.use({tagged:[stacks]},camera,12.9);
   assert.equal(along(0),undefined)
  }
 }finally{Object.assign(lensRect,saved)}
});

test('Organelles preserve the host-specific surface, scale, shape of the section and water exchange at equilibrium',async()=>{
 const {hostProfile,surfaceDepth}=await import('../site/shared/cells/morphology.js');
 const {specimenModel}=await import('../site/shared/cells/mito-studio.js');
 const {conditions}=await import('../site/shared/cells/education.js');
 const {tonoplast,lipolysis}=await import('../site/shared/cells/stores.js');
 const sizes=[];
 for(const id of ['forest','australia']){
  const model=await blenderWorld(id);
  const profile=hostProfile(model,'vacuole');
  const {group}=await specimenModel('vacuole',undefined,profile);
  const target=group.children[0].geometry.attributes.position;
  const source=profile.shape.attributes.position;
  assert.equal(target.count,source.count);
  const scale=profile.sourceUnit/1000;
  for(let i=0;i<source.count;i+=19){
   const outline=new T.Vector3().fromBufferAttribute(target,i).multiplyScalar(scale);
   assert.ok(outline.distanceTo(new T.Vector3().fromBufferAttribute(source,i))<.00001)
  }
  sizes.push(surfaceDepth(new T.Vector3(profile.stretch.x,0,0),target,'vacuole')*scale);
  model.dispose()
 }
 assert.ok(sizes[0]>11&&sizes[1]<1);
 const prev=conditions.gradient;
 try{
  const c=[{p:new T.Vector3(1,0,0),normal:new T.Vector3(1,0,0)}];
  const animate=tonoplast(c);
  const run=t=>{
   const water=[];
   const caption=animate(t,(point,r,tint)=>{if(r>.0001)water.push([point.x,tint])});
   return {water,caption}
  };
  conditions.gradient=0;
  const a=run(.4);
  assert.equal(new Set(a.water.map(p=>p[1])).size,2);
  assert.deepEqual(run(.4),a);assert.notDeepEqual(run(.7),a);
  conditions.gradient=100;
  const inward=run(.81);
  assert.equal(new Set(inward.water.map(p=>p[1])).size,1);
  conditions.gradient=-100;
  const outward=run(1.03);
  assert.notEqual(outward.water[0][1],inward.water[0][1]);
  const frames=[.72,.72,1.39].map(t=>{
   const dots=[];
   lipolysis(t,(p,r,hex)=>{if(r>.0001)dots.push([p.toArray(),hex])});
   assert.ok(dots.length<320);return dots
  });
  assert.deepEqual(frames[0],frames[1]);assert.notDeepEqual(frames[1],frames[2])
 }finally{conditions.gradient=prev}
});

test('Changing the membrane gradient reverses drift continuously while keeping the channel mobile',()=>{
 const t=transportTime.value,exchange=exchangeTime.value;
 try{
  advanceTransport(1,1);
  assert.equal(transportTime.value,t+1);
  assert.equal(exchangeTime.value,exchange);
  advanceTransport(2,0);
  assert.equal(transportTime.value,t+1);
  assert.equal(exchangeTime.value,exchange+2);
  advanceTransport(2,-.5);
  assert.equal(transportTime.value,t);
  assert.equal(exchangeTime.value,exchange+3)
 }finally{transportTime.value=t;exchangeTime.value=exchange}
});

test('Free and attached ribosomes have the same two subunits, size and cursor target',async()=>{
 const {ribosomeCloud,ribosomeHits,largeRadius,smallRadius,offset}=await import('../site/shared/cells/ribosome-cloud.js');
 const diameter=2*offset+largeRadius+smallRadius;
 assert.ok(Math.abs(1000*diameter-29.2)<1e-8);
 const camera=new T.PerspectiveCamera(23,1,.005,60);
 camera.position.z=.86;
 camera.setViewOffset(640,640,82,-108,640,640);
 camera.updateMatrixWorld();
 const rect={width:640,height:640};
 const project=p=>p.project(camera).multiply(new T.Vector3(320,-320,1)).add(new T.Vector3(320,320,0));
 for(const mode of ['BOUND','TRANSLATING','FREE']){
  for(const size of [.28,1,2.1]){
   const group=new T.Group();
   group.scale.set(.73*size,.52*size,1.08*size);
   const u={elapsed:{value:0},slice:{value:false},shell:{value:1},lining:{value:1},section:{value:0},plane:{value:.86}};
   const mesh=ribosomeCloud(group,u,1,mode,true);
   const unit=mesh.material.uniforms.umToScene.value=1/size;
   mesh.setMatrixAt(0,new T.Matrix4());
   group.updateMatrixWorld();
   const center=mode==='BOUND'?-(offset+largeRadius)*unit:0;
   const hit=(x,y)=>{
    const p=project(new T.Vector3(x*unit,y*unit+center,0));
    return ribosomeHits(mesh,camera,rect,p.x,p.y)[0]
   };
   for(const y of [0,offset+.009,-offset-.007])assert.equal(hit(0,y)?.part,'ribosome');
   for(const y of [offset+.010,-offset-.008])assert.equal(hit(0,y),undefined);
   assert.equal(hit(.012,.012),undefined,'transparent edge of the quad');
   u.slice.value=true;
   assert.equal(hit(0,0),undefined,'front removed by the section')
  }
 }
});
