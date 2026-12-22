// Parametric teaching models. Unitless dimensions keep tiny structures legible.
import * as T from './engine/three.module.min.js';
const V=T.Vector3, tau=2*Math.PI;
function group(parent,at=[0,0,0]){
  const g=new T.Group();g.position.set(...at);parent.add(g);return g;
}
function mesh(g,geometry,material){
  const m=new T.Mesh(geometry,material);g.add(m);return m;
}
function solid(color,glow=.12){
  const m=new T.MeshPhongMaterial({color,specular:0x60696f,shininess:36,emissive:color,emissiveIntensity:glow,side:T.DoubleSide});
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 localPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n localPoint=position;');
    shader.fragmentShader='varying vec3 localPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 cell=localPoint*145.;
      float grain=fract(52.982*fract(dot(floor(cell),vec3(.06711,.005837,.0211))));
      float fleck=.5+.5*cos(31.*localPoint.x+17.*localPoint.z+sin(64.*localPoint.y)*1.5);
      outgoingLight*=.56+.51*grain+.16*fleck;
      outgoingLight+=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.)*diffuse*.56;
      #include <opaque_fragment>`);
  };
  return m;
}
// Reflective edges, fine mottling and a translucent centre, even in section.
function ball(g,mat,pos,x,y=x,z=x){
  const b=mesh(g,new T.SphereGeometry(1,32,20),mat);
  b.scale.set(x,y,z);b.position.set(...pos);return b;
}
function tube(g,mat,points,r,closed=false){
  const c=new T.CatmullRomCurve3(points.map(p=>new V(...p)),closed);
  return mesh(g,new T.TubeGeometry(c,Math.min(620,points.length*3),r,7,closed),mat);
}
const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1),i));

// The reaction diagram separates the membrane complexes for legibility.
export function membranePatch(photo){
  const root=new T.Group(),parts=new Map();
  const lipid=solid(photo?0x4ca972:0x468f9e),tail=solid(0x23505a);
  const heads=new T.InstancedMesh(new T.SphereGeometry(.094,10,7),lipid,38*8*2);
  const tails=new T.InstancedMesh(new T.CylinderGeometry(.055,.058,.54,6),tail,38*8);
  let i=0;
  for(let x=0;x<38;x++)for(let z=0;z<8;z++){
    const a=(x-18.5)*.178,b=(z-3.5)*.17,h=.08*Math.sin(a*2+b*.4);
    if(Math.abs(b)<.5&&[-1.95,-.57,.65,2.12].some(t=>Math.abs(t-a)<.39))continue;
    tails.setMatrixAt(i,new T.Matrix4().makeTranslation(a,h,b));
    for(let n=0;n<2;n++)heads.setMatrixAt(i*2+n,new T.Matrix4().makeTranslation(a,h+(n?-.32:.32),b));
    i++;
  }
  tails.count=i;heads.count=2*i;root.add(tails,heads);
  for(const [index,x] of [-1.95,-.57,.65,2.12].entries()){
    const g=group(root,[x,0,0]);parts.set('complex'+index,g);
    const mat=solid([0x8977d6,0xc87678,0x4987be,0xffa245][index]);
    for(let j=0;j<9;j++){
      const a=j*tau/9;
      ball(g,mat,[.28*Math.cos(a),.05*Math.cos(a*4),.28*Math.sin(a)],.165,.59+.14*Math.sin(a*3+index),.19);
    }
    if(index===3){
      const rotor=group(g);
      mesh(rotor,new T.CylinderGeometry(.084,.084,1.04,18),mat).position.y=-.83;
      for(let j=0;j<6;j++){
        const a=j*tau/6;
        ball(g,j%2?mat:solid(0xf6d68d),[.25*Math.cos(a),-1.25,.25*Math.sin(a)],.245,.34,.245);
      }
      // Catalytic head is held by the peripheral stalk. Only the central shaft rotates.
      tube(g,mat,[[.38,0,0],[.5,-.4,0],[.51,-1,0],[.37,-1.3,0]],.045);
      tube(rotor,solid(0xffdd94,.41),series(13,t=>[.102*Math.cos(t*4),-.34-.63*t,.102*Math.sin(t*4)]),.034);
      parts.set('rotor',rotor);
    }else{
      for(let j=0;j<5;j++)ball(g,mat,[.28*Math.cos(j*2.7),-.64-.14*Math.sin(j),.25*Math.sin(j*2.7)],.245,.29,.232);
    }
  }
  return {root,parts};
}
