import * as T from '../../engine/three.module.min.js';
import {membraneWorld,period,channels} from './demo-life.js';
import {immersion,cut,patchFocus} from './demo-optics.js';

// One zoom axis through the whole cell, the surface texture, the matching
// 3D leaflets, the transverse section and the cytoplasmic face.
export const gate=2.65,surfaceStop=6;
const {clamp,smoothstep:smooth,lerp:mix}=T.MathUtils;
const v=(...args)=>new T.Vector3(...args);
const wrap=(x,p)=>x-p*Math.round(x/p);
const slope=2*Math.tan(Math.PI/18);
export function surfaceFlight(renderer,world,lens,ruler){
  const skin=world.skin,uniforms=skin.material.uniforms;
  const ray=new T.Raycaster(),camera=new T.PerspectiveCamera(20,1,.04,110);
  const original=new T.Quaternion(),aligned=new T.Quaternion();
  const pivot=v(),screen=v(),offset=new T.Vector2(),pick=new T.Vector2();
  const aim=v(),normal=v();
  const travel=new T.Vector2(),origin=new T.Vector2();
  let active=false,membrane,span=1,angle=0,spin=0,bearing=0;
  // Bake just the distant level of detail once, with the same channels,
  // lipids and glycans used in the close-up. Mipmaps prevent shimmer.
  function bake(){
    membrane=membraneWorld(true);
    const target=new T.WebGLRenderTarget(1024,1024,{generateMipmaps:true,
      minFilter:T.LinearMipmapLinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});
    const top=new T.OrthographicCamera(-period.x/2,period.x/2,period.y/2,-period.y/2,.01,36);
    top.position.z=18;
    cut.value=100;
    for(const obj of membrane.strands)obj.visible=false;
    const previous=renderer.getRenderTarget();
    renderer.setRenderTarget(target);renderer.render(membrane.scene,top);
    renderer.setRenderTarget(previous);
    uniforms.leaflet.value=target.texture;
    uniforms.period.value.copy(period);
  }

  function project(p,zoom,distance){
    screen.copy(p).applyQuaternion(world.cell.quaternion);
    const height=(distance-screen.z)*slope/zoom;
    return new T.Vector2(screen.x/(height*camera.aspect),-screen.y/height);
  }
  function acquire(center,fit){
    if(!membrane)bake();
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
    spin=bearing=0;
    travel.set(0,0);
    active=true;
  }
  function release(){
    active=false;
    pick.set(0,0);
  }
  function pan(dx,dy){
    // Scrub along the cutting line in a side view. Across the two faces
    // both tangent directions remain available.
    const perPixel=span/innerHeight;
    const c=Math.cos(bearing),s=Math.sin(bearing);
    const vertical=dy*Math.cos(angle);
    travel.x=clamp(travel.x-(c*dx+s*vertical)*perPixel,-480,480);
    travel.y=clamp(travel.y+(c*vertical-s*dx)*perPixel,-480,480);
  }
  function draw(z,center,fit){
    camera.aspect=innerWidth/innerHeight;
    if(!active)acquire(center,fit);
    const turn=smooth(z,gate,4.35);
    const face=smooth(z,5.25,surfaceStop);
    const sideView=smooth(z,surfaceStop,7),inner=smooth(z,7,8);

    world.cell.quaternion.slerpQuaternions(original,aligned,turn);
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
      lens.draw(0,world.scene,camera,surface,(1-immersion.value)*4);
    }
    angle=.92*face+(Math.PI/2-.92)*sideView+.92*inner;
    if(blend>0){
      const x=wrap(origin.x+travel.x,period.x),y=wrap(origin.y+travel.y,period.y);
      membrane.centerOn(x,y);
      patchFocus.value.set(x,y);
      const focus=2.1-.33*face-1.6*sideView-2.17*inner;
      const tilt=Math.abs(Math.cos(angle));
      cut.value=mix(1.3,100,smooth(tilt,.29,.80)**3);
      for(const obj of membrane.strands)obj.visible=true;
      camera.clearViewOffset();
      camera.zoom=1;
      camera.fov=mix(12,42,face);
      const distance=span/(2*Math.tan(camera.fov*Math.PI/360));
      camera.far=distance+23;
      camera.updateProjectionMatrix();
      bearing=spin*face;
      const c=Math.cos(bearing),s=Math.sin(bearing),r=distance*Math.sin(angle);
      camera.position.set(x+s*r,y-c*r,focus+distance*Math.cos(angle));
      camera.up.set(-s*Math.cos(angle),c*Math.cos(angle),Math.sin(angle));
      camera.lookAt(x,y,focus);
      lens.draw(1,membrane.scene,camera,distance,5);
      camera.far=110;
    }
    ruler(span,1,2);
    lens.finish(blend);
  }
  return {draw,pan,release,rotate(dx){spin+=dx*5/innerWidth},point(x,y){
    pick.set(2*x/innerWidth-1,1-2*y/innerHeight);
  }};
}
