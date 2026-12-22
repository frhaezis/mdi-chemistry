import {Quaternion,Vector3 as Vector} from '../../engine/three.module.min.js';

// Coordinates in the protein are in units of 32 Å. Follow the binding
// site while the ligand dissociates, so that a change in saturation never
// moves the camera to a different heme or drags it along with free O2.
export function hemeLens(sites,group,camera,u,rect){
 const middle=new Vector(),axis=new Vector(),xAxis=new Vector(1,0,0);
 function at(index){
  const {o1,o2,occupied}=sites[index];
  middle.lerpVectors(o1,o2,.5).applyMatrix4(group.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
  const depth=-middle.z;
  const scale=rect.height*camera.projectionMatrix.elements[5]/(2*depth);
  const lens={depth:depth*32,sx:middle.x/depth,sy:middle.y/depth};
  const clipped=u.slice.value&&depth<u.plane.value+u.section.value;
  middle.applyMatrix4(camera.projectionMatrix);
  axis.subVectors(o2,o1).transformDirection(group.matrixWorld).transformDirection(camera.matrixWorldInverse);
  return {x:(1+middle.x)*rect.width*.5,y:(1-middle.y)*rect.height*.5,index,clipped,depth,
    occupied:occupied&&!clipped&&u.lining.value>.01,field:3.2*rect.height/scale,lens,
    rotation:new Quaternion().setFromUnitVectors(xAxis,axis)}
 }
 function closest(x,y){
  if(!(u.lining.value>.01))return;
  const limit=Math.min(rect.width,rect.height);
  let best=Infinity,chosen;
  for(let i=0;i<sites.length;i++){
   const p=at(i);
   if(p.clipped||p.x<0||p.y<0||p.x>rect.width||p.y>rect.height)continue;
   const cost=Math.hypot(p.x-x,p.y-y)/limit+.055*(p.depth-u.plane.value)+(p.occupied?0:.1);
   if(cost<best){best=cost;chosen=p}
  }
  return chosen
 }
 return {at,closest}
}
