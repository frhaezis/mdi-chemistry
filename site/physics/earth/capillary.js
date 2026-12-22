import * as T from '../../engine/three.module.min.js';
import {sequence} from '../../shared/cells/optics.js';

// Longitudinal optical cut in a wide (9 µm) capillary. In this field
// the camera follows the red cells. The close-up is the same disc as
// in the field, so there is no second population painted on the tissue.
const angle=aspect=>.396+.914*(1-T.MathUtils.smoothstep(aspect,.68,1.11));
const axis=x=>.51*Math.sin(.182*x)+.29*Math.sin(.34*x);
const offset=i=>i===0?0:Math.ceil(i*.5)*(i%2?-1:1);
export function bloodPosition(i,n,aspect){
 const t=angle(aspect),x=(offset(i)+(n%2?0:.5))*8.49,y=axis(x);
 return [x*Math.cos(t)-y*Math.sin(t),x*Math.sin(t)+y*Math.cos(t),.27*Math.sin(x)]
}

function wall(){
 const vertices=[],faces=[],coordinates=[];
 const columns=242,steps=52,rows=steps+9;
 for(let c=0;c<=columns;c++){
  const x=(c/columns-.5)*122;
  for(let j=0;j<rows;j++){
   const arc=Math.min(1,Math.max(0,(j-4)/steps)),edge=Math.max(0,4-j,j-4-steps);
   const theta=Math.PI*arc-.061*Math.cos(4*x/35+arc);
   const r=4.51+.068*Math.sin(1.71*x+2*arc)+.037*Math.sin(.47*x+13*theta)
     +.59*(1-Math.cos(edge*.79))/2;
   const z=-r*Math.sin(theta)+.25*Math.sin(edge*.79);
   vertices.push(x,axis(x)+r*Math.cos(theta),z);
   coordinates.push(x,theta*4.5,edge);
   if(c>0&&j>0){
    const b=c*rows+j;
    faces.push(b-1,b,b-rows,b-rows,b-rows-1,b-1)
   }
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geometry.setAttribute('wall',new T.Float32BufferAttribute(coordinates,3));
 geometry.setIndex(faces);geometry.computeVertexNormals();
 return geometry
}

export function capillary(world){
 const group=new T.Group();
 world.scene.add(group);
 const opacity={value:1},time={value:0};
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:true,side:T.DoubleSide,forceSinglePass:true,
  uniforms:{opacity,time,grain:{value:world.inside.userData.grain}},
  vertexShader:`
   attribute vec3 wall;
   varying vec3 local,N;
   void main(){
    local=wall;N=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 local,N;
   uniform highp sampler3D grain;
   uniform float opacity,time;
   void main(){
    float x=local.x-.72*time;
    vec3 p=vec3(x,local.y,local.z*.19);
    float fine=texture(grain,p*vec3(.073,.25,.12)).r-.5;
    float coarse=texture(grain,p*vec3(.009,.021,.015)).r-.5;
    vec2 uv=vec2(x/24.,p.y*.127+.034*sin(x*.47+p.y));
    uv.x+=.046*sin(x*.53+p.y*.46)+.34*floor(uv.y);
    uv+=.068*coarse+.028*fine;
    vec2 q=fract(uv)-.5;
    float folds=exp(-92.*abs(q.y-.49))+exp(-90.*abs(q.x+.49));
    float nucleus=length(q*vec2(4.05,4.87));
    vec3 c=mix(vec3(.29,.103,.155),vec3(.61,.265,.255),.56+.21*sin(x*.42)+coarse*.4);
    c=mix(c,vec3(.26,.16,.264),.74*(1.-smoothstep(.65,1.08,nucleus)));
    c+=.16*coarse+.145*fine+.119*folds;
    float light=abs(dot(normalize(N),normalize(vec3(-.2,.7,.68))));
    c*=.64+.47*light;
    c+=vec3(.22,.112,.14)*pow(light,14.);
    c+=vec3(.49,.263,.173)*smoothstep(.02,1.85,p.z/.19);
    gl_FragColor=vec4(c,opacity*(.75+.21*smoothstep(0.,2.,local.z)));
   }`
 });
 const vessel=new T.Mesh(wall(),material);
 vessel.renderOrder=-2;group.add(vessel);
 // Dim tracers suspended in the plasma make the direction of drift
 // visible. They are illustrative, unlabelled particles, not platelets.
 const random=sequence(12913),data=[];
 for(let i=0;i<590;i++){
  const phase=random()*Math.PI*2,r=4.26*Math.sqrt(random());
  data.push((random()-.5)*74,r*Math.sin(phase),r*Math.cos(phase))
 }
 const specks=new T.BufferGeometry();
 specks.setAttribute('position',new T.Float32BufferAttribute(data,3));
 const plasma=new T.Points(specks,new T.ShaderMaterial({
  uniforms:{time,opacity},transparent:true,depthWrite:false,
  vertexShader:`
   uniform float time;
   varying float size;
   void main(){
    vec3 p=position;
    p.x=mod(p.x+37.+(.5-.083*length(p.yz))*time,74.)-37.;
    p.y+=.51*sin(.182*p.x)+.29*sin(.34*p.x);
    size=fract(position.x*52.4);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    gl_PointSize=1.44+size*2.7;
   }`,
  fragmentShader:`
   uniform float opacity;
   varying float size;
   void main(){
    gl_FragColor=vec4(1.,.844,.63,opacity*(.39+.32*size)*(1.-smoothstep(.0,.51,length(gl_PointCoord-.5))));
   }`
 }));
 plasma.renderOrder=3;group.add(plasma);
 return (depth,aspect,t)=>{
  opacity.value=1-T.MathUtils.smoothstep(depth,-1.47,-.58);
  time.value=t;
  group.rotation.z=angle(aspect);group.visible=opacity.value>0
 }
}
