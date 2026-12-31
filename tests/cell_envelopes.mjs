// node --test tests/cell_envelopes.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../site/engine/three.module.min.js';
import {cells,parts,hasPart,attachPart,wallOf} from '../site/shared/cells/models.js';
import {envelopes} from '../site/shared/cells/envelopes.js';
import {ribosomePart,ribosomeAt} from '../site/shared/cells/ribosomes.js';
import {blenderWorld} from '../site/shared/cells/cell-world.js';
import {buildSpecimen} from '../site/shared/cells/organelles.js';
import {specimenModel} from '../site/shared/cells/mito-studio.js';
import {membraneWorld,channels} from '../site/physics/earth/bilayer.js';
import {patchFocus,cut} from '../site/shared/cells/optics.js';
import {wallPatch} from '../site/physics/earth/wall-patch.js';
import {routeFor,parseRoute} from '../site/physics/earth/route.js';
import {pathways,relatedTo,specimenFor,region} from '../site/physics/earth/pathways.js';
import {traceOf} from '../site/physics/earth/atom-trace.js';
import {normalizeStudy,switchCell,geneRoute,studyIndex} from '../site/physics/earth/study-index.js';
import {findCatalog,catalogItem,absence} from '../site/physics/earth/catalogue-search.js';

globalThis.location=new URL('../site/physics/earth/scene.html',import.meta.url);
globalThis.fetch=async url=>new Response(await readFile(url));

const expectedWalls={forest:'plantwall',syria:'plantwall',australia:'fungalwall',taiga:'glycanwall',
 ocean:'glycanwall',magadi:'proteinwall',salinarum:'proteinwall'};
const prokaryotes=['taiga','magadi','ocean','salinarum'];
const sectionTypes=[...new Set(Object.values(expectedWalls))];
test('Wall type and lateral navigation match every registered specimen',()=>{
 assert.deepEqual(wallOf,expectedWalls);
 for(const [cell,h] of cells){
  assert.ok(hasPart(h,'membrane'));
  for(const key of sectionTypes)assert.equal(hasPart(h,key),key===expectedWalls[cell],cell);
  const target=switchCell({cell:'forest',part:'plantwall'},cell);
  assert.equal(target.cell,cell);
  assert.equal(target.part,expectedWalls[cell]);
  assert.deepEqual(parseRoute(routeFor(target)),target);
  if(!expectedWalls[cell])assert.equal(wallPatch(cell),null)
 }
});

test('The shell volumes remain on the section plane through rotation and off-centre cuts',async()=>{
 const camera=new T.PerspectiveCamera(20,1.8,.01,200);
 camera.position.set(0,0,50);
 const point=new T.Vector3();
 for(const id of Object.keys(expectedWalls)){
  const world=await blenderWorld(id);
  const {section}=world;
  assert.equal(section.name,'section-'+expectedWalls[id]);
  assert.equal(section.visible,false);
  for(const [x,y,z] of [[0,0,0],[.9,-.6,-.12],[.2,1.45,.21]]){
   world.cell.rotation.set(x,y,.23);
   world.animate(camera,50-z,690);
   const {attributes:{position,across},drawRange:{count}}=section.geometry;
   assert.ok(section.visible&&count>=12&&count%3===0,id);
   let lo=1,hi=0;
   for(let i=0;i<count;i++){
    const f=across.getX(i);
    lo=Math.min(lo,f);hi=Math.max(hi,f);
    assert.ok(f>=0&&f<=1);
    point.fromBufferAttribute(position,i).applyQuaternion(world.cell.quaternion);
    assert.ok(Math.abs(point.z-z)<.00001,id+' '+point.z)
   }
   assert.equal(lo,0,id);assert.equal(hi,1,id)
  }
  world.animate(camera,50-world.radius*3,690);
  assert.equal(section.geometry.drawRange.count,0);
  world.animate(camera,0,690);
  assert.equal(section.visible,false);
  world.dispose()
 }
});

test('The local envelopes are 3D meshes, repeatably generated and released when the host changes',()=>{
 const scene=new T.Scene(),sizes={};
 for(const [id,part] of Object.entries(expectedWalls)){
  const patch=wallPatch(id);
  scene.add(patch.group);
  assert.equal(patch.group.name,part);
  assert.equal(patch.group.children.length,2);
  sizes[id]=patch.group.children.map(o=>o.count);
  for(const mesh of patch.group.children){
   assert.ok(mesh.isInstancedMesh&&mesh.count>100);
   assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
   assert.equal(mesh.instanceColor.count,mesh.count);
   mesh.computeBoundingBox();
   assert.ok(mesh.boundingBox.max.z>=envelopes[id].surface-5,id)
  }
  patch.dispose();
  assert.equal(scene.children.length,0)
 }
 assert.notDeepEqual(sizes.taiga,sizes.ocean);
 assert.notDeepEqual(sizes.forest,sizes.australia);
 assert.deepEqual(sizes.magadi,sizes.salinarum)
});

test('The moving plane can leave a patch, rotate across a tile seam and restore the whole geometry',()=>{
 const patch=wallPatch('ocean');
 const camera=new T.PerspectiveCamera(32,16/9,.04,165);
 const initial=patch.group.children.map(o=>[o.count,o.instanceMatrix.array.slice(),o.instanceColor.array.slice()]);
 const prior=cut.value;
 cut.value=1.3;
 for(const [x,y,a] of [[0,0,0],[39.11,-40.3,.77],[-38.93,40.5,-1.23]]){
  patchFocus.value.set(x,y);
  camera.position.set(x+60*Math.sin(a),y-60*Math.cos(a),9.5);
  camera.up.set(0,0,1);
  camera.lookAt(x,y,9.5);camera.updateMatrixWorld();
  patch.cull(camera,2);
  for(const [k,o] of patch.group.children.entries())assert.ok(o.count>0&&o.count<initial[k][0]);
  const count=patch.group.children.map(o=>o.count);
  patch.cull(camera,0);
  assert.deepEqual(patch.group.children.map(o=>o.count),count)
 }
 patch.restore();
 for(const [k,o] of patch.group.children.entries()){
  assert.equal(o.count,initial[k][0]);
  assert.deepEqual(o.instanceMatrix.array,initial[k][1]);
  assert.deepEqual(o.instanceColor.array,initial[k][2])
 }
 cut.value=prior;patchFocus.value.set(0,0);
 patch.dispose()
});

test('Solute transport spans the wall and resets to a single membrane on return to an animal',()=>{
 const film=membraneWorld(true);
 assert.equal(film.current.children.length,channels.length);
 for(const id of ['forest','syria','ocean','magadi','taiga','australia','salinarum','pamir']){
  film.setHost(id);
  const end=(envelopes[id]?.surface??6)+3;
  for(const cloud of film.current.children){
   assert.equal(cloud.material.uniforms.endZ.value,end);
   assert.equal(cloud.material.uniforms.outerPore.value,id==='ocean'?22:0);
   assert.ok(cloud.count<=cloud.instanceMatrix.count);
   assert.ok(cloud.boundingSphere.radius>end);
   if(id==='pamir')assert.equal(cloud.count,5)
  }
 }
});

test('Subunits, free/ER ribosomes, translation and the mature human erythrocyte agree',()=>{
 const counts={};
 for(const [cell,h] of cells){
  const pro=prokaryotes.includes(cell),absent=cell==='erythrocyte';
  const type=ribosomeAt(h),key=ribosomePart(h);
  counts[type?.size??'absent']=(counts[type?.size??'absent']||0)+1;
  assert.equal(hasPart(h,'smallribosome'),pro);
  assert.equal(hasPart(h,'ribosome'),!pro&&!absent);
  assert.equal(pathways.get('translation').rule(h),!absent);
  assert.equal(ribosomeAt(h,'er'),pro||absent?null:type);
  const next=switchCell({cell:'taiga',part:'smallribosome'},cell);
  assert.equal(next.part,key);
  assert.equal(next.cell,cell);
  if(absent){
   assert.equal(type,null);
   assert.deepEqual(switchCell({cell:'taiga',part:'smallribosome',gene:'translation'},cell),{cell});
   assert.deepEqual(switchCell({cell:'forest',part:'ribosome',path:'translation'},cell),{cell});
   continue
  }
  assert.deepEqual([type.size,type.small,type.large],pro?['70S','30S','50S']:['80S','40S','60S']);
  assert.ok(parts[key][0].includes(type.size)&&parts[key][2].includes(type.large)&&parts[key][3].includes(type.small));
  assert.deepEqual(geneRoute(cell,'translation'),{cell,part:key,gene:'translation'});
  assert.deepEqual(region({place:'ribosome'},cell),[parts[key][0],key]);
  assert.deepEqual(parseRoute(routeFor(next)),next)
 }
 assert.deepEqual(counts,{'70S':4,'80S':23,absent:1})
});

test('Organellar ribosomes have separate compartments and physical subunits',async()=>{
 for(const [cell,h] of cells){
  const plastid=ribosomeAt(h,'chloroplast'),matrix=ribosomeAt(h,'mito');
  assert.equal(!!plastid,['forest','syria'].includes(cell));
  assert.equal(!!matrix,hasPart(h,'mito'));
  if(plastid)assert.deepEqual([plastid.size,plastid.small,plastid.large],['70S','30S','50S']);
  if(matrix){
   if(['forest','syria','australia'].includes(cell))assert.equal(matrix.size,undefined);
   else assert.deepEqual([matrix.size,matrix.small,matrix.large],['55S','28S','39S'])
  }
 }
 const group=new T.Group();
 buildSpecimen('chloroplast',group,{});
 const mesh=group.children.find(o=>o.userData.ribosomes);
 assert.ok(mesh.count>=100&&mesh.count%2===0);
 const a=new T.Matrix4(),b=new T.Matrix4(),p=new T.Vector3(),q=new T.Vector3();
 for(let i=0;i<mesh.count;i+=2){
  mesh.getMatrixAt(i,a);mesh.getMatrixAt(i+1,b);
  p.setFromMatrixPosition(a);q.setFromMatrixPosition(b);
  const span=p.distanceTo(q)+a.getMaxScaleOnAxis()+b.getMaxScaleOnAxis();
  assert.ok(Math.abs(2000*span-23)<.0001);
  assert.ok(Math.abs(p.z)>.16&&Math.abs(q.z)>.16)
 }
 const mito=await specimenModel('mito-v2');
 const pairs=mito.group.children.find(o=>o.userData.ribosomes);
 const anchors=pairs.geometry.attributes.anchor;
 assert.equal(pairs.count,anchors.count);
 for(let i=0;i<pairs.count;i+=2){
  if(anchors.getW(i)<0)continue; // nucleoid
  for(let k=0;k<4;k++)assert.equal(anchors.array[4*i+k],anchors.array[4*i+4+k])
 }
 assert.equal(pairs.material.uniforms.highlightRibosomes.value,false)
});

test('The catalogue respects the requested species, organelle and sedimentation units',()=>{
 const context={cell:'animal'},items=[];
 for(const [id,v] of Object.entries(parts)){
  const target=attachPart(context.cell,id);
  items.push(catalogItem('parts',id,v[0],cells.get(target.cell).name,target,''))
 }
 studyIndex((...a)=>items.push(catalogItem(...a)),context);
 const find=t=>findCatalog(items,t,'all',context)[0]?.dest;
 for(const [q,cell,part] of [
  ['стенка секвойи','forest','plantwall'],['стенка пшеницы','syria','plantwall'],
  ['70S хлоропласта пшеницы','syria','chloroplast'],['стенка гриба','australia','fungalwall'],
  ['стенка сенной палочки','taiga','glycanwall'],['стенка цианобактерии','ocean','glycanwall'],
  ['стенка Магади','magadi','proteinwall'],['стенка галобактерии','salinarum','proteinwall'],
  ['рибосома','animal','ribosome'],['рибосома археи','magadi','smallribosome'],
  ['70S цианобактерии','ocean','smallribosome'],['Рибосома 80 С','animal','ribosome'],
  ['рибосома 30S','taiga','smallribosome'],['70S хлоропласта','forest','chloroplast'],
  ['55S нейрона','neuron','mito'],['рибосома гриба','australia','ribosome']
 ])assert.deepEqual(find(q),{cell,part},q);
 for(const q of ['стенка барса','рибосома эритроцита','80S Магади']){
  assert.equal(find(q),undefined,q);assert.ok(absence(q).examples.length)
 }
 assert.equal(find('55S секвойи'),undefined);
 for(const [key,cell] of [['archaeol','magadi'],['archaeol','salinarum'],['fungal-luciferin','australia']]){
  assert.equal(specimenFor(key,cell).dest.cell,cell);
  assert.deepEqual(relatedTo(key),[]) // no invented chemical step
 }
});

test('Wheat atom traces retain the same host, plastid and selected substrate after a route round trip',()=>{
 for(const [path,step,trace,key,symbol,product] of [
  ['light',0,0,'water','O','oxygen'],['light',4,40,'phosphate','P','atp'],['calvin',0,27,'co2','C','pg3']
 ]){
  const dest={cell:'syria',part:'chloroplast',path,step,trace};
  assert.deepEqual(normalizeStudy(parseRoute(routeFor(dest))),dest);
  const link=traceOf(dest);
  assert.deepEqual([link.source.key,link.source.symbol,link.product.key],[key,symbol,product])
 }
});

test('A direct species search retains the field journey while cells and pathways have their own destinations',()=>{
 const items=[
  catalogItem('places','syria','Мягкая пшеница','Дейр-эз-Зор · Евфрат',{site:'syria'},'','','флаговый лист пшеницы Triticum aestivum'),
  catalogItem('cells','syria',cells.get('syria').name,cells.get('syria').latin,{cell:'syria'},'')
 ];
 studyIndex((...a)=>items.push(catalogItem(...a)),{cell:'forest'});
 const find=q=>findCatalog(items,q)[0]?.dest;
 for(const q of ['Мягкая пшеница','пшеница','Triticum aestivum','лист пшеницы'])assert.deepEqual(find(q),{site:'syria'},q);
 assert.deepEqual(find('Мезофилл пшеницы'),{cell:'syria'});
 assert.deepEqual(find('Фотосинтез пшеницы 5'),{cell:'syria',part:'chloroplast',path:'light',step:4})
});
