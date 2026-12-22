import {DataTexture,RepeatWrapping,LinearFilter,LinearMipmapLinearFilter,Vector3} from '../../engine/three.module.min.js';
import {sequence} from './optics.js';

// A 32 nm patch, repeated without discontinuities. The head groups
// occupy about 0.65 nm² apiece. Mip levels average normal and contrast,
// so the exposed membrane still looks smooth at organelle scale.
let tile;
function surface(){
 if(tile)return tile;
 const size=512,rows=42,cols=38,rand=sequence(8573);
 const pixels=new Uint8Array(size*size*4),height=new Float32Array(size*size);
 for(let i=0;i<height.length;i++)pixels[i*4]=pixels[i*4+1]=128;
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const u=(i+.5*(j%2)+.32*(rand()-.5))*size/cols;
  const v=(j+.37*(rand()-.5))*size/rows;
  const r=6.9+1.1*(rand()-.5),h=.77+.23*rand();
  for(let y=Math.ceil(v-r);y<v+r;y++)for(let x=Math.ceil(u-r);x<u+r;x++){
   const a=(x-u)/r,b=(y-v)/r,c=1-a*a-b*b;
   if(c<=0)continue;
   const k=(x&(size-1))+size*(y&(size-1)),z=h*Math.sqrt(c);
   if(z<=height[k])continue;
   pixels[4*k]=Math.round(128+126*a);
   pixels[4*k+1]=Math.round(128+126*b);
   pixels[4*k+2]=Math.round(255*z);
   height[k]=z
  }
 }
 return tile=pixels
}

export function leaflet(group){
 const heads=new DataTexture(surface(),512,512);
 heads.generateMipmaps=true;
 heads.minFilter=LinearMipmapLinearFilter;heads.magFilter=LinearFilter;
 heads.wrapS=heads.wrapT=RepeatWrapping;
 heads.needsUpdate=true;
 const lipidPitch={value:new Vector3()},exposure={value:0};
 for(const o of group.children)if(o.userData.leaflet){
  Object.assign(o.material.uniforms,{heads:{value:heads},lipidPitch,exposure});
  o.material.defines.LEAFLET=1
 }
 return {
  draw(field,unit){
   lipidPitch.value.copy(group.scale).multiplyScalar(unit/32);
   exposure.value=Math.min(1,Math.max(0,(340-field)/210))
  },
  dispose(){heads.dispose()}
 }
}

// Project in specimen space. A moving or rotated crista carries its
// lipid texture with it, even when a different face points at the eye.
export const leaflets=`
 #ifdef LEAFLET
 uniform sampler2D heads;
 uniform vec3 lipidPitch;
 uniform float exposure;
 vec3 leafletTone(vec3 c,vec3 p,vec3 viewP,vec3 n,vec3 eye){
  if(exposure<=0.)return c;
  vec3 q=p*lipidPitch;
  vec3 tx=dFdx(q),ty=dFdy(q);
  vec3 w=abs(cross(tx,ty));
  w/=max(max(w.x,max(w.y,w.z)),1.e-12);
  w=w*w*w*w;
  w/=max(w.x+w.y+w.z,1.e-6);
  vec3 a=texture(heads,q.yz+q.xx*.013).xyz;
  vec3 b=texture(heads,q.zx+q.yy*.013).xyz;
  vec3 d=texture(heads,q.xy+q.zz*.013).xyz;
  vec3 slope=w.x*vec3(0.,a.xy-.5)+w.y*vec3(b.y-.5,0.,b.x-.5)+w.z*vec3(d.xy-.5,0.);
  float height=dot(w,vec3(a.z,b.z,d.z));
  vec3 dx=dFdx(viewP),dy=dFdy(viewP);
  vec3 u=cross(dy,n),v=cross(n,dx);
  vec3 grad=sign(dot(dx,u))*(dot(tx,slope)*u+dot(ty,slope)*v);
  vec3 m=normalize(n+1.55*grad*sqrt(dot(dx,dx)/max(dot(tx,tx),1.e-16))/max(abs(dot(dx,u)),1.e-14));
  vec3 light=normalize(vec3(-.57,.72,.44));
  float lit=dot(m-n,light);
  float gloss=pow(max(0.,dot(m,normalize(eye+light))),28.);
  vec3 color=c*(.55+.72*height+.62*lit)+vec3(.21,.225,.245)*gloss;
  return mix(c,color,exposure*smoothstep(.08,.33,dot(eye,n)));
 }
 #endif`;
