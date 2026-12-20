// Geometry and time checks independent of WebGL. Run with node --test tests/cell_motion.mjs.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../site/engine/three.module.min.js';
import {blenderWorld} from '../site/physics/earth/demo-blender.js';
import {membraneWorld} from '../site/physics/earth/demo-life.js';
import {clock} from '../site/physics/earth/demo-optics.js';
import {hosts} from '../site/physics/earth/cell-paths.js';

globalThis.location=new URL('../site/physics/earth/demo.html',import.meta.url);
globalThis.fetch=async url=>new Response(await readFile(url));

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
        assert.equal(uniforms.t,clock);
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
}
globalThis.document={createElement:()=>new Control(),querySelector:()=>new Control()};

for(const {id,name} of hosts)test(name+' · internal motion, pause and population',async()=>{
  const model=await blenderWorld(true,true,id==='pamir'?null:id);
  const parts=new Control(),density=new Control();
  density.value=12;
  model.controls(parts,density,()=>{},()=>{});
  assert.ok(parts.children.length>=3);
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
    assert.deepEqual(frame(.6),before,'time held on pause');
    assert.ok(frame(2).some((v,i)=>v!==before[i]),'contents move with camera fixed');
  }
});
