import * as T from '../../engine/three.module.min.js';
import {membraneWorld,period,channels} from './demo-life.js';
import {immersion,cut,patchFocus} from './demo-optics.js';

// One zoom axis through the whole cell, the surface texture, the matching
// 3D leaflets, the transverse section, then into the actual cytoplasm.
export const gate=2.65,entry=8.85,deepest=12.4;
const surfaceStop=6;
const patches=new WeakMap();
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
  let active=false,membrane,span=1,angle=0,spin=0,bearing=0,lean=0;
  let shellDistance=0,top,transit;
  // Bake just the distant level of detail once, with the same channels,
  // lipids and glycans used in the close-up. Mipmaps prevent shimmer.
  function bake(){
    const cache=patches.get(renderer);
    if(cache?.id===id){
      membrane=cache.membrane;
      top=cache.top;transit=cache.transit;
      uniforms.leaflet.value=cache.target.texture;
      uniforms.traffic.value=transit.texture;
      uniforms.period.value.copy(period);
      return;
    }
    membrane=cache?.membrane??membraneWorld(true);
    membrane.setHost(id);
    const target=cache?.target??new T.WebGLRenderTarget(1024,1024,{generateMipmaps:true,
      minFilter:T.LinearMipmapLinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});
    top=new T.OrthographicCamera(-period.x/2,period.x/2,period.y/2,-period.y/2,.01,36);
    top.position.z=18;
    cut.value=100;
    for(const obj of membrane.strands)obj.visible=false;
    const previous=renderer.getRenderTarget();
    renderer.setRenderTarget(target);renderer.render(membrane.scene,top);
    renderer.setRenderTarget(previous);
    transit=cache?.transit??new T.WebGLRenderTarget(256,256,{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});
    top.far=14.75;
    top.updateProjectionMatrix();
    patches.set(renderer,{id,membrane,target,top,transit});
    uniforms.traffic.value=transit.texture;
    uniforms.leaflet.value=target.texture;
    uniforms.period.value.copy(period);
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
    camera.setViewOffset(innerWidth,innerHeight,center.x*innerWidth,center.y*innerHeight,innerWidth,innerHeight);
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
    origin.fromArray(channels[T.MathUtils.euclideanModulo(sector,channels.length)]);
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
    active=false;membrane=null;
    pick.set(0,0);
  }
  function pan(dx,dy,z){
    if(z>=entry){
      innerOffset.x-=dx/innerWidth;
      innerOffset.y-=dy/innerHeight;
      clampOffset(z);
      return;
    }
    // Scrub along the cutting line in a side view. Across the two faces
    // both tangent directions remain available.
    const perPixel=span/innerHeight;
    const c=Math.cos(bearing),s=Math.sin(bearing);
    const vertical=dy*Math.cos(angle);
    const bound=Math.min(world.width*230,Math.max(span*1.6,480));
    travel.x=clamp(travel.x-(c*dx+s*vertical)*perPixel,-bound,bound);
    travel.y=clamp(travel.y+(c*vertical-s*dx)*perPixel,-bound,bound);
  }
  function rotate(dx,dy,z){
    if(z>=entry){
      const speed=4/Math.sqrt(innerZoom(z));
      turned.y+=speed*dx/innerWidth;
      turned.x+=speed*dy/innerHeight;
      shellDistance=0;
    }else{
      spin+=dx*5/innerWidth;
      lean=clamp(lean+dy*3/innerHeight,-1.35,1.35);
    }
  }
  const innerZoom=z=>Math.exp(.84*Math.max(0,z-entry));
  function clampOffset(z){
    const limit=innerZoom(z)*.69;
    innerOffset.clampScalar(-limit,limit);
  }
  function magnify(from,to,x,y){
    const factor=innerZoom(to)/innerZoom(from)-1;
    innerOffset.x+=(innerOffset.x+x/innerWidth-.5)*factor;
    innerOffset.y+=(innerOffset.y+y/innerHeight-.5)*factor;
    clampOffset(to);
  }
  function cytoplasm(z){
    const cam=diveCamera;
    cam.aspect=camera.aspect;
    cam.zoom=innerZoom(z);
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
    const distance=shellDistance*(.97-.16*smooth(z,entry,deepest));
    cam.position.set(0,0,distance);
    cam.near=Math.max(.003,distance*.012);
    cam.far=world.radius*3;
    cam.setViewOffset(innerWidth,innerHeight,innerWidth*innerOffset.x,innerHeight*innerOffset.y,innerWidth,innerHeight);
    world.animate(cam,0,renderer.domElement.height);
    // In the mesophyll most plastids lie across the central vacuole.
    const focus=distance*(id==='forest'?1.56:1);
    lens.draw(0,world.inside,cam,focus,2.1);
    ruler(focus,1000,cam.projectionMatrix.elements[5]);
  }
  function draw(z,center,fit){
    camera.aspect=innerWidth/innerHeight;
    camera.far=Math.max(110,fit*2);
    if(!active)acquire(center,fit);
    const descent=smooth(z,7.65,entry);
    if(descent>0){
      immersion.value=0;
      cytoplasm(z);
      if(z>=entry){lens.finish(0);return}
    }
    if(!membrane)bake();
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
    const extent=span*Math.max(1,camera.aspect);
    const blend=Math.max(1-smooth(extent,32,49),smooth(z,5.55,5.95));
    immersion.value=smooth(z,gate,4.38);
    if(blend<1){
      camera.fov=20;camera.zoom=surface*slope*1000/span;
      camera.position.set(0,0,fit);
      camera.quaternion.identity();
      const shift=project(aim,camera.zoom,fit).addScaledVector(offset,1-turn);
      camera.setViewOffset(innerWidth,innerHeight,innerWidth*shift.x,innerHeight*shift.y,innerWidth,innerHeight);
      if(immersion.value<.94)world.prepare(renderer,camera,0,0);
      else world.hideExterior?.();
      cut.value=100;
      renderer.setRenderTarget(transit);
      renderer.setClearAlpha(0);
      renderer.render(membrane.current,top);
      renderer.setClearAlpha(1);
      uniforms.extent.value=extent;
      lens.draw(0,world.scene,camera,surface,(1-immersion.value)*4);
    }
    const baseAngle=.92*face+(Math.PI/2-.92)*sideView+.84*inner;
    angle=mix(clamp(baseAngle+lean,-1.3,3.05),Math.PI*.5,descent);
    if(blend>0){
      const x=wrap(origin.x+travel.x,period.x),y=wrap(origin.y+travel.y,period.y);
      membrane.centerOn(x,y);
      patchFocus.value.set(x,y);
      const focus=2.1-.33*face-1.6*sideView-2.17*inner-descent*12;
      const tilt=Math.abs(Math.cos(angle));
      cut.value=mix(1.3,100,smooth(tilt,.29,.80)**3);
      for(const obj of membrane.strands)obj.visible=true;
      camera.clearViewOffset();
      camera.zoom=1;
      camera.fov=mix(12,42,face);
      const distance=span/(2*Math.tan(camera.fov*Math.PI/360));
      camera.far=distance+23;
      camera.updateProjectionMatrix();

      const c=Math.cos(bearing),s=Math.sin(bearing),r=distance*Math.sin(angle);
      camera.position.set(x+s*r,y-c*r,focus+distance*Math.cos(angle));
      camera.up.set(-s*Math.cos(angle),c*Math.cos(angle),Math.sin(angle));
      camera.lookAt(x,y,focus);
      lens.draw(1,membrane.scene,camera,distance,5);

    }
    if(descent<.52)ruler(span,1,2);
    lens.finish(blend*(1-descent),descent);
  }
  return {draw,pan,release,rotate,magnify,point(x,y){
    pick.set(2*x/innerWidth-1,1-2*y/innerHeight);
  }};
}
