import {isMesophyll} from '../../shared/cells/cell-paths.js';
import {lensRect} from './scope-window.js';
import * as T from '../../engine/three.module.min.js';
import {membraneWorld,period,channels,profileFor,overhead} from './bilayer.js';
import {permeation} from './wheat-permeation.js';
import {wallPatch} from './wall-patch.js';
import {envelopes} from '../../shared/cells/envelopes.js';
import {loadSurfaces} from '../../shared/cells/cell-detail.js';
import {immersion,cut,patchFocus,opaqueFilm} from '../../shared/cells/optics.js';

// One zoom axis through the whole cell, the surface texture, the matching
// 3D leaflets, the transverse section, then into the actual cytoplasm.
export const gate=2.65,entry=8.85,sectionDepth=6.83;
const deepest=12.4;
// In the red cell the next target is a 6 nm tetramer. Keep the surrounding
// cytosol visible for two more stops on the zoom axis. The lens continues
// to narrow around the molecule without moving the eye through it.
export const maxDepth=cell=>cell==='erythrocyte'?deepest+2:deepest;
const surfaceStop=6;
const patches=new WeakMap();
// The map is a view of the actual rest pose, rendered once by
// scripts/build-earth-catalog.py --membranes. It contains no moving ions.
const plates=new Map();
function preparePlate(profile){
  if(plates.has(profile))return plates.get(profile);
  const image=new Image(),plate={image,ready:false};
  const url=new URL('images/leaflet-'+profile+'.webp',import.meta.url);
  const preview=new URLSearchParams(location.search).get('preview');
  if(preview)url.searchParams.set('preview',preview);
  image.decoding='async';image.src=url;
  image.decode().then(()=>plate.ready=true,()=>plates.delete(profile));
  plates.set(profile,plate);
  return plate
}
export function warmSurface(id){
  loadSurfaces();
  if(!envelopes[id])preparePlate(profileFor(id))
}
const {clamp,smoothstep:smooth,lerp:mix}=T.MathUtils;
const v=(...args)=>new T.Vector3(...args);
const wrap=(x,p)=>x-p*Math.round(x/p);
const slope=2*Math.tan(Math.PI/18);
export function surfaceFlight(renderer,world,lens,ruler,id){
  const skin=world.skin,uniforms=skin.material.uniforms;
  const ray=new T.Raycaster(),camera=new T.PerspectiveCamera(20,1,.04,110);
  const original=new T.Quaternion(),aligned=new T.Quaternion();
  const pivot=v(),screen=v(),offset=new T.Vector2(),pick=new T.Vector2();
  const aim=v(),normal=v();
  const travel=new T.Vector2(),origin=new T.Vector2();
  const diveCamera=new T.PerspectiveCamera(),toward=v(0,0,1);
  const orbit=new T.Quaternion(),tilt=new T.Quaternion(),entryPose=new T.Quaternion();
  const innerOffset=new T.Vector2(),turned=new T.Euler(0,0,0,'YXZ');
  const globins=world.inside.userData.globins;
  let attached=null;
  let active=false,membrane,span=1,angle=0,spin=0,bearing=0,lean=0;
  let shellDistance=0,top,transit;
  const profile=profileFor(id),wall=envelopes[id],plate=wall?null:preparePlate(profile);
  const voyage=id==='syria'?document.querySelector('main')?.dataset:null;
  const following=()=>voyage?.voyage==='water'||voyage?.voyage==='co2';
  let pore;
  function mount(){
    let cache=patches.get(renderer);
    if(!cache){
      top=overhead();top.far=14.75;top.updateProjectionMatrix();
      transit=new T.WebGLRenderTarget(256,256,{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});
      cache={membrane:membraneWorld(true),top,transit};
      patches.set(renderer,cache)
    }
    ({membrane,top,transit}=cache);
    if(cache.tracer)cache.tracer.marker.visible=false;
    if(cache.profile!==profile){
      membrane.setHost(profile);
      cache.patch?.dispose();
      cache.patch=wallPatch(id);
      if(cache.patch)membrane.scene.add(cache.patch.group);
      top.position.z=wall?wall.surface+10:18;
      top.far=wall?11:14.75;
      top.updateProjectionMatrix();
      cache.profile=profile;
      cache.surface?.dispose();
      cache.surface=null
    }
    uniforms.period.value.copy(period);
    uniforms.traffic.value=transit.texture;
  }
  function leaflet(){
    const cache=patches.get(renderer);
    if(!cache.surface){
      if(plate&&(plate.ready||plate.image.complete&&plate.image.naturalWidth===1024)){
        const tex=new T.Texture(plate.image);
        tex.wrapS=tex.wrapT=T.RepeatWrapping;
        tex.needsUpdate=true;
        cache.surface=tex
      }else{
        // A missing or still-loading plate cannot interrupt the journey.
        // Fall back to the equivalent orthographic pass, including seams.
        membrane.setHost(profile);
        patchFocus.value.set(0,0);
        cut.value=100;
        for(const obj of membrane.strands)obj.visible=false;
        const target=new T.WebGLRenderTarget(1024,1024,{generateMipmaps:true,
          minFilter:T.LinearMipmapLinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});
        const previous=renderer.getRenderTarget();
        const above=overhead();
        if(wall){
          above.position.z=wall.surface+16;above.far=above.position.z+10;
          above.updateProjectionMatrix();
          cache.patch.restore()
        }
        renderer.setRenderTarget(target);renderer.render(membrane.scene,above);
        renderer.setRenderTarget(previous);
        cache.surface=target
      }
    }
    uniforms.leaflet.value=cache.surface.texture??cache.surface;
  }

  function project(p,zoom,distance){
    screen.copy(p).applyQuaternion(world.cell.quaternion);
    const height=(distance-screen.z)*slope/zoom;
    return new T.Vector2(screen.x/(height*camera.aspect),-screen.y/height);
  }
  function acquire(center,fit){
    const zoom=Math.exp(.77*gate);
    camera.fov=20;camera.zoom=zoom;
    camera.position.set(0,0,fit);
    camera.quaternion.identity();
    camera.setViewOffset(lensRect.width,lensRect.height,center.x*lensRect.width,center.y*lensRect.height,lensRect.width,lensRect.height);
    camera.updateMatrixWorld();
    skin.updateWorldMatrix(true,false);
    function hit(coords){
      ray.setFromCamera(coords,camera);
      return ray.intersectObject(skin,false)[0];
    }
    let h=hit(pick)??hit(new T.Vector2());
    if(!h){
      // A user may have panned into empty space at the edge of the cell.
      center.set(0,0);camera.clearViewOffset();
      h=hit(new T.Vector2());
    }
    pivot.copy(skin.worldToLocal(h.point));
    original.copy(world.cell.quaternion);
    normal.copy(h.normal??h.face.normal).normalize().applyQuaternion(original);
    aligned.setFromUnitVectors(normal,v(0,0,1)).multiply(original);
    const inverse=aligned.clone().invert();
    uniforms.tangent.value.set(1,0,0).applyQuaternion(inverse);
    uniforms.bitangent.value.set(0,1,0).applyQuaternion(inverse);
    // Keep an identifiable channel at the picked point. Its neighbourhood
    // is determined by the position on the shell, never by the animation time.
    const sector=Math.floor(pivot.x*7+pivot.y*13+pivot.z*17);
    // On the wheat sheet, channel 1 has a blue four-domain profile.
    pore=following()?1:T.MathUtils.euclideanModulo(sector,channels.length);
    origin.fromArray(channels[pore]);
    uniforms.site.value.copy(pivot).addScaledVector(uniforms.tangent.value,-.001*origin.x)
      .addScaledVector(uniforms.bitangent.value,-.001*origin.y);
    offset.copy(center).sub(project(pivot,zoom,fit));
    // Look inwards along the radius of the actual selected point.
    entryPose.setFromUnitVectors(pivot.clone().normalize().applyQuaternion(aligned),toward).multiply(aligned);
    spin=bearing=lean=shellDistance=0;
    turned.set(0,0,0);
    innerOffset.set(0,0);
    travel.set(0,0);
    active=true;
  }
  function release(){
    active=false;membrane=null;attached=null;
    pick.set(0,0);
  }
  function pan(dx,dy,z){
    if(z>=entry){
      attached=null;
      innerOffset.x-=dx/lensRect.width;
      innerOffset.y-=dy/lensRect.height;
      clampOffset(z);
      return;
    }
    // Scrub along the cutting line in a side view. Across the two faces
    // both tangent directions remain available.
    const perPixel=span/lensRect.height;
    const c=Math.cos(bearing),s=Math.sin(bearing);
    const vertical=dy*Math.cos(angle);
    const bound=Math.min(world.width*230,Math.max(span*1.6,480));
    travel.x=clamp(travel.x-(c*dx+s*vertical)*perPixel,-bound,bound);
    travel.y=clamp(travel.y+(c*vertical-s*dx)*perPixel,-bound,bound);
  }
  function rotate(dx,dy,z){
    if(z>=entry){
      attached=null;
      const speed=4/Math.sqrt(innerZoom(z));
      turned.y+=speed*dx/lensRect.width;
      turned.x+=speed*dy/lensRect.height;
      shellDistance=0;
    }else{
      spin+=dx*5/lensRect.width;
      lean=clamp(lean+dy*3/lensRect.height,-1.35,1.35);
    }
  }
  const innerZoom=z=>Math.exp(.84*Math.max(0,z-entry));
  function clampOffset(z){
    const limit=innerZoom(z)*.69;
    innerOffset.clampScalar(-limit,limit);
  }
  function magnify(from,to,x,y){
    if(globins){
      const {width:w,height:h}=lensRect;
      if(attached&&(to<attached.start||Math.hypot(x-attached.u*w,y-attached.v*h)>Math.min(w,h)*.15))attached=null;
      if(!attached&&to>from&&from>=10.6){
        const hit=globins.pick(diveCamera,lensRect,x,y);
        if(hit?.radius>=2.4)attached={index:hit.index,u:x/w,v:y/h,start:from}
      }
    }
    const factor=innerZoom(to)/innerZoom(from)-1;
    innerOffset.x+=(innerOffset.x+x/lensRect.width-.5)*factor;
    innerOffset.y+=(innerOffset.y+y/lensRect.height-.5)*factor;
    clampOffset(to);
  }
  function cytoplasm(z,descent){
    const cam=diveCamera;
    cam.aspect=camera.aspect;
    // The pore stays a few nanometres away as the intracellular lens
    // widens. Ease on to the distant plane without scaling the pore.
    cam.zoom=innerZoom(z)*mix(.87,1,smooth(descent,.05,1));
    cam.fov=cam.aspect<.8?109:88;
    orbit.setFromEuler(turned).multiply(entryPose);
    world.cell.quaternion.copy(orbit);
    if(!shellDistance){
      // Stay within the membrane even when orbiting an elongated cell.
      const distance=world.radius*2;
      skin.updateWorldMatrix(true,false);
      ray.ray.origin.set(0,0,distance);
      ray.ray.direction.set(0,0,-1);
      const hit=ray.intersectObject(skin,false)[0];
      shellDistance=hit?.point.z||world.width;
    }
    // In a white adipocyte the drop almost reaches the surface. Keep
    // the eye in the thin cytosolic rim as it approaches the monolayer.
    const distance=shellDistance*(id==='adipocyte'?.993:.97-.16*smooth(z,entry,deepest));
    cam.position.set(0,0,distance);
    cam.near=Math.max(.003,distance*.012);
    cam.far=world.radius*3;
    cam.setViewOffset(lensRect.width,lensRect.height,lensRect.width*innerOffset.x,lensRect.height*innerOffset.y,lensRect.width,lensRect.height);
    world.animate(cam,0,renderer.domElement.height);
    // In the mesophyll most plastids lie across the central vacuole.
    let focus=distance*(isMesophyll(id)?1.56:1);
    if(attached){
      const {width:w,height:h}=lensRect;
      const x=attached.u*w,y=attached.v*h;
      const hit=globins.pick(cam,lensRect,x,y,0,attached.index);
      if(!hit||z<attached.start)attached=null;
      else{
        // Pin the same drifting tetramer during a wheel/pinch gesture.
        // The physical ruler follows its depth, not the middle of the disc.
        innerOffset.x+=(hit.x-x)/w;innerOffset.y+=(hit.y-y)/h;
        clampOffset(z);
        cam.setViewOffset(w,h,innerOffset.x*w,innerOffset.y*h,w,h);
        focus=mix(distance,-hit.site.z,smooth(z,attached.start,Math.min(maxDepth(id),attached.start+1)));
        globins.show(hit,cam,smooth(hit.radius,8,35))
      }
    }
    if(id==='adipocyte'){
      const drop=world.inside.children.find(o=>o.userData.part==='lipid');
      if(drop&&drop.material.opacity>.05){
        drop.updateWorldMatrix(true,false);
        ray.setFromCamera(pick.set(0,0),cam);
        focus=ray.intersectObject(drop,false)[0]?.distance||focus
      }
    }
    lens.draw(0,world.inside,cam,focus,2.1);
    ruler(focus,1000,cam.projectionMatrix.elements[5]);
  }
  function draw(z,center,fit){
    camera.aspect=lensRect.width/lensRect.height;
    camera.far=Math.max(110,fit*2);
    if(!active)acquire(center,fit);
    const descent=smooth(z,7.38,entry);
    if(descent>0){
      immersion.value=0;
      cytoplasm(z,descent);
      if(z>=entry){lens.finish(0);return}
    }
    if(!membrane)mount();
    const turn=smooth(z,gate,4.35);
    const face=smooth(z,5.25,surfaceStop);
    const sideView=smooth(z,surfaceStop,7),inner=smooth(z,7,8);

    world.cell.quaternion.slerpQuaternions(original,aligned,turn);
    // A drag always rotates. On the curved surface it tilts the selected
    // tangent patch, then continues as a true orbit around its channel.
    const manual=smooth(z,gate,gate+.26);
    bearing=spin*manual;
    tilt.setFromEuler(new T.Euler(lean*.86*manual,0,-bearing,'XYZ'));
    world.cell.quaternion.premultiply(tilt);
    world.cell.updateMatrixWorld();
    // Ease back to the original optical framing on the way out.
    const delta=.001*smooth(z,gate,gate+.65);
    aim.copy(pivot).addScaledVector(uniforms.tangent.value,travel.x*delta)
      .addScaledVector(uniforms.bitangent.value,travel.y*delta);
    const surface=fit-aim.clone().applyQuaternion(world.cell.quaternion).z;
    const start=surface*slope*1000/Math.exp(.77*gate);
    const finish=13.6*Math.max(1,.8/camera.aspect);
    const fraction=clamp((z-gate)/(surfaceStop-gate),0,1);
    span=start*Math.pow(finish/start,fraction);
    // Resolve the envelope at a wider field than the protein. Only after
    // the whole section has been visible do we dive into the selected pore.
    const section=smooth(z,5.52,6.45),through=smooth(z,6.84,7.64);
    if(wall){
      // Keep the outside of the wall below the two rows of touch
      // controls. The inset for the notebook already clears the toolbar.
      const phone=innerWidth<=804&&innerHeight>540&&!lensRect.y;
      const topRoom=phone?(wall.layers[0][1]-wall.focus)/Math.max(.17,.5-175/lensRect.height):0;
      const wide=Math.max(topRoom,wall.span*Math.max(1,.57/camera.aspect));
      span=start*Math.pow(wide/start,clamp((z-gate)/(5.64-gate),0,1))*Math.pow(finish/wide,through)
    }
    const extent=span*Math.max(1,camera.aspect);
    const blend=wall?smooth(z,5.24,5.68):Math.max(1-smooth(extent,32,49),smooth(z,5.55,5.95));
    immersion.value=smooth(z,gate,4.38);
    if(blend<1){
      leaflet();
      camera.fov=20;camera.zoom=surface*slope*1000/span;
      camera.position.set(0,0,fit);
      camera.quaternion.identity();
      const shift=project(aim,camera.zoom,fit).addScaledVector(offset,1-turn);
      camera.setViewOffset(lensRect.width,lensRect.height,lensRect.width*shift.x,lensRect.height*shift.y,lensRect.width,lensRect.height);
      if(immersion.value<opaqueFilm)world.prepare(renderer,camera,0,0);
      else world.hideExterior?.();
      cut.value=100;
      renderer.setRenderTarget(transit);
      renderer.setClearAlpha(0);
      renderer.render(membrane.current,top);
      renderer.setClearAlpha(1);
      uniforms.extent.value=extent;
      lens.draw(0,world.scene,camera,surface,(1-immersion.value)*4);
    }
    const baseAngle=wall?1.49*section+.08*smooth(z,6.45,7.06)+.84*inner:
      .92*face+(Math.PI/2-.92)*sideView+.84*inner;
    angle=mix(clamp(baseAngle+lean,-1.3,3.05),Math.PI*.5,descent);
    if(blend>0){
      const x=wrap(origin.x+travel.x,period.x),y=wrap(origin.y+travel.y,period.y);
      const cache=patches.get(renderer),trace=following()&&z>=5.68&&z<7.68;
      membrane.centerOn(x,y,trace?pore:-1);
      patchFocus.value.set(x,y);
      const channel=2.1-.33*face-1.6*sideView-2.17*inner-descent*12;
      const focus=wall?mix(mix(wall.surface*.72,wall.focus,section),channel,through):channel;
      const tilt=Math.abs(Math.cos(angle));
      cut.value=mix(1.3,100,smooth(tilt,.29,.80)**3);
      for(const obj of membrane.strands)obj.visible=true;
      camera.clearViewOffset();
      camera.zoom=1;
      camera.fov=wall?mix(12,32,section)+10*through:mix(12,42,face);
      const distance=span/(2*Math.tan(camera.fov*Math.PI/360));
      camera.far=distance+(wall?54:23);
      camera.updateProjectionMatrix();

      const c=Math.cos(bearing),s=Math.sin(bearing),r=distance*Math.sin(angle);
      camera.position.set(x+s*r,y-c*r,focus+distance*Math.cos(angle));
      camera.up.set(-s*Math.cos(angle),c*Math.cos(angle),Math.sin(angle));
      camera.lookAt(x,y,focus);
      if(trace){
        cache.tracer??=permeation(membrane.scene);
        const height=cache.tracer.show(voyage.voyage,voyage.voyagePhase,origin,camera,bearing,span);
        // Follow the crossing without copying the molecule's thermal jitter.
        // Leave the native section, clipping plane and pore anchored together.
        const k=smooth(z,5.75,6.42)*(1-smooth(z,7.44,7.68))*lensRect.height/span;
        const dx=voyage.voyage==='co2'?4.3:0;
        const dy=voyage.voyagePhase==null?0:.46*(focus-height);
        camera.setViewOffset(lensRect.width,lensRect.height,k*dx,k*dy,lensRect.width,lensRect.height)
      }else if(cache.tracer)cache.tracer.marker.visible=false;
      membrane.cull(camera,world.inside.userData.detail,renderer.domElement.height);
      if(wall)patches.get(renderer).patch.cull(camera,world.inside.userData.detail);
      lens.draw(1,membrane.scene,camera,distance,5);

    }
    // During the crossing two different, simultaneously visible planes
    // have real, different scales. Never interpolate a fictitious ruler.
    ruler(span,1,2,descent);
    lens.finish(blend*(1-descent),descent);
  }
  function layerY(height){
    if(!wall||!active||Math.abs(angle-Math.PI/2)>.7)return;
    const {x,y}=patchFocus.value;
    return (1-v(x,y,height).project(camera).y)*.5
  }
  return {draw,pan,release,rotate,magnify,diveCamera,layerY,point(x,y){
    pick.set(2*x/lensRect.width-1,1-2*y/lensRect.height);
  }};
}
