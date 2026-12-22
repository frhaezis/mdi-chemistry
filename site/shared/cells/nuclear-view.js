import {Vector3,Vector4,Matrix4} from '../../engine/three.module.min.js';

// Use the transforms of the actual envelope for a direct choice in the
// directory too. The shape can be elongated, flattened or segmented.
export function nuclearProfile(model){
 let envelope;
 model?.inside.traverse(o=>{if(!envelope&&o.userData.reticulum)envelope=o});
 if(!envelope)return;
 return {stretch:envelope.getWorldScale(new Vector3()),segmented:!!envelope.userData.segmented}
}

// Sample an ellipsoid, or the real surface if the nucleus has several
// lobes. Use the same silhouette on the wide and narrow perspective
// cameras. This is measured on entry only, never on every scroll tick.
export function measureEnvelope(anchor,w,h){
 if(!anchor?.outline)return anchor;
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
 const p=new Vector4(),pos=anchor.surface;
 const n=pos?Math.min(4096,pos.count):896;
 for(let i=0;i<n;i++){
  if(pos){
   const j=Math.floor(i*pos.count/n);
   p.set(pos.getX(j),pos.getY(j),pos.getZ(j),1)
  }else{
   const y=1-2*(i+.5)/n,a=i*2.39996323,r=Math.sqrt(1-y*y);
   p.set(1.943*r*Math.cos(a),1.943*y,1.943*r*Math.sin(a),1)
  }
  p.applyMatrix4(anchor.outline);
  if(p.w<.01)continue;
  const u=w*.5*(1+p.x/p.w),v=h*.5*(1-p.y/p.w);
  left=Math.min(left,u);right=Math.max(right,u);
  top=Math.min(top,v);bottom=Math.max(bottom,v)
 }
 if(!(left<right&&top<bottom))return anchor;
 return {...anchor,cx:(left+right)/2,cy:(top+bottom)/2,diameter:Math.sqrt((right-left)*(bottom-top))}
}

export function nuclearProjection(group,orientation,camera,w,h,span,compact,surface,shift){
 const distance=span/(2*Math.tan(Math.PI/15));
 const origin=new Vector3(0,0,-distance);
 if(shift)origin.add(shift);
 const transform=new Matrix4().compose(origin,orientation,group.scale);
 camera.zoom=compact?.87:1;
 camera.setViewOffset(w,h,0,0,w,h);
 const outline=transform.premultiply(camera.projectionMatrix);
 return measureEnvelope({outline,surface},w,h)
}

// Project the four lobe ellipsoids on the actual cutting axis. Taking
// the circumscribed sphere would waste half the slider in a frontal view.
export function nuclearDepth(direction,profile){
 if(!profile?.lobes)return 1.945*direction.length();
 let distance=0;
 const extent=new Vector3();
 for(const {center,axes} of profile.lobes){
  distance=Math.max(distance,Math.abs(direction.dot(center))+extent.copy(direction).multiply(axes).length())
 }
 return distance+.079*direction.length()/profile.unit
}
