import {isMesophyll} from './cell-paths.js';
import {wallSection} from './wall-section.js';
import {person} from './people.js';
import {timeSlice} from './assembly.js';
import * as T from '../../engine/three.module.min.js';

// The host builders work in micrometres. Native materials and the baked
// organelles share a display-space render target and one view-space section.
function illuminate(scene){
  scene.add(new T.HemisphereLight(0xfffaff,0x939fda,1.55));
  const key=new T.DirectionalLight(0xfff4e9,2.1);
  key.position.set(-4,6,4);
  const edge=new T.DirectionalLight(0xffc6ac,1.55);
  edge.position.set(3,2,-4);
  scene.add(key,edge);
}

export async function buildHost(id,inside,scene,cell,grain,whenVisible){
  const exterior=new T.Group();
  inside.userData.grain=grain;
  const create=person.has(id)?(await import('./human.js')).humanCell:isMesophyll(id)?(await import('./mesophyll.js')).mesophyll:
    id==='australia'?(await import('./hypha.js')).hypha:(await import('./microbes.js')).microbe;
  if(whenVisible)await whenVisible();
  const pause=timeSlice(whenVisible);
  const model=await create(id,inside,exterior,pause);
  await pause();
  cell.add(exterior);
  illuminate(scene);
  illuminate(inside);
  const plane=new T.Plane(new T.Vector3(0,0,-1),1000);
  const materials=new Set(),outer=new Map();
  for(const root of [inside,exterior])root.traverse(o=>{
    if(!o.material)return;
    for(const m of [o.material].flat()){
      if(root===exterior)outer.set(m,{base:m.opacity,last:m.opacity});
      if(materials.has(m)||m.isShaderMaterial)continue;
      materials.add(m);
      m.clippingPlanes=[plane];
      const compile=m.onBeforeCompile;
      const key=m.customProgramCacheKey();
      m.customProgramCacheKey=()=>key+'-display';
      m.onBeforeCompile=function(shader,renderer){
        compile.call(this,shader,renderer);
        shader.fragmentShader=shader.fragmentShader.replace('#include <colorspace_fragment>',
          'gl_FragColor=sRGBTransferOETF(gl_FragColor);');
      };
    }
  });
  const geometry=model.skin;
  const section=model.wallSurface&&wallSection(id,geometry,model.wallSurface);
  if(section)cell.add(section.mesh);
  const n=geometry.getAttribute('position').count;
  const baked=new Float32Array(2*n).fill(1);
  geometry.setAttribute('baked',new T.BufferAttribute(baked,2));
  if(!geometry.hasAttribute('normal'))geometry.computeVertexNormals();
  const {radius,width=radius*.52,parts}=model;
  return {geometry,radius,width,parts,exterior,section:section?.mesh,condition:model.condition,color:person.get(id)?.color,
    update(camera,t,depth,height){
      camera.updateMatrixWorld();
      inside.userData.camera=camera;
      inside.userData.height=height;
      inside.userData.cutDepth=depth;
      plane.constant=depth?camera.position.z-depth:radius*3;
      section?.update(cell.quaternion,plane.constant,!!depth);
      model.update(t);
    },
    fade(f){
      exterior.visible=f<1;
      if(section&&f>0)section.mesh.visible=false;
      for(const [m,state] of outer){
        if(m.opacity!==state.last)state.base=m.opacity;
        state.last=m.opacity=state.base*(1-f);
        // The lens reads depth for both focus and atmospheric attenuation.
        // Thin projections silhouetted against the sky would otherwise be
        // blurred as background. Release depth as they fade on entry.
        if(person.has(id)&&m.isMeshPhongMaterial&&m.transparent)m.depthWrite=m.opacity>.45;
      }
    }};
}

// Keep the per-host sliders, including manual overrides, between visits.
export function hostControls(parts){
  let level=12;
  const defaults=()=>parts.map(p=>Math.round(100*(p.fixed??(.375+.625*level/100))));
  let values=defaults();
  return function mount(container,density,dirty,visit){
    const inputs=parts.map(({label,set,part},i)=>{
      const row=document.createElement('div'),input=document.createElement('input');
      const output=document.createElement('output'),caption=document.createElement(part?'button':'span');
      if(part)caption.onclick=()=>visit(part);
      caption.textContent=label;
      input.type='range';input.max=100;input.min=0;
      input.setAttribute('aria-label',label);
      row.append(caption,output,input);container.append(row);
      input.oninput=()=>{
        values[i]=input.valueAsNumber;
        output.textContent=input.value+'%';
        set(values[i]/100);dirty();
      };
      return input;
    });
    function apply(reset){
      density.value=level;
      const base=defaults();
      inputs.forEach((input,i)=>{
        if(!reset&&parts[i].fixed!=null)return;
        input.value=reset?values[i]:base[i];
        input.oninput();
      });
    }
    density.oninput=()=>{level=density.valueAsNumber;apply(false)};
    container.getRootNode().querySelector('#dilute').onclick=()=>{level=12;values=defaults();apply(true)};
    apply(true);
  };
}
