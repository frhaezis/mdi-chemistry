import * as T from "../../engine/three.module.min.js";
import {createMitochondrion} from './mitochondrion.js';
import {hosts} from './cell-paths.js';

// A second microscope is allocated only while comparing two live specimens.
export function createScope(canvas){
const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,16/9,.06,110000);
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),PI=Math.PI,TAU=2*PI;
const min=Math.min,max=Math.max,clamp=x=>max(0,min(1,x)),mix=(a,b,f)=>a+(b-a)*f;
const smooth=x=>x*x*(3-2*x),S=(a,b,x)=>smooth(clamp((x-a)/(b-a)));
let seed=237516;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const range=(a,b)=>mix(a,b,rand());
function noiseTexture(){
 const n=512,p=new Uint8Array(n*n*4);
 const data=new Float32Array(n*n);for(let i=0;i<n*n;i++)data[i]=rand();
 function fractal(i,j,sz){
  const u=i*sz/n,w=j*sz/n,x=u|0,y=w|0;
  const pick=(a,b)=>data[(a%sz)+((b%sz)*n)];
  return mix(mix(pick(x,y),pick(x+1,y),smooth(u-x)),mix(pick(x,y+1),pick(x+1,y+1),smooth(u-x)),smooth(w-y))
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x;
  let a=0;
  for(let k=0;k<7;k++)a+=(fractal(x,y,8<<k)-.5)*.51**k;
  p[i*4]=clamp(.5+.69*a)*255;p[i*4+1]=fractal(x,y,64)*255;p[i*4+2]=rand()*255;p[i*4+3]=255;
 }
 const tex=new T.DataTexture(p,n,n,T.RGBAFormat);
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;return tex
}
const shared={grain:{value:noiseTexture()},time:{value:0},fogC:{value:v()},fogL:{value:0},nearFade:{value:0},resolution:{value:0}};
const vert=`
 varying vec3 wp,nrm,eye,loc;
 varying vec2 uv0;
 varying float shade;
 uniform float time,nearFade;
 void main(){
  vec3 p=position;
  loc=position;uv0=uv;
  vec3 n=normal;shade=1.;
  #ifdef USE_INSTANCING
   #if TYPE==3 || TYPE==4
   if(nearFade>.0001){
     float f=1.-smoothstep(1.0,2.1,instanceMatrix[3].z*nearFade-44.*(1.-nearFade));
     if(f<.012){gl_Position=vec4(0.,0.,3.,1.);return;}
     p*=f;
   }
   #endif
   mat3 m=mat3(instanceMatrix);
   n=m*(n/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
   p=(instanceMatrix*vec4(p,1.)).xyz;
   shade=.8+.36*fract(sin(dot(instanceMatrix[3].xy,vec2(23.8,11.3)))*453.2);
  #endif
  wp=(modelMatrix*vec4(p,1.)).xyz;
  nrm=normalize(transpose(mat3(viewMatrix))*normalMatrix*n);
  vec4 q=viewMatrix*vec4(wp,1.);eye=-q.xyz;
  gl_Position=projectionMatrix*q;
 }`;
const frag=`
 varying vec3 wp,nrm,eye,loc;
 varying vec2 uv0;
 varying float shade;
 uniform vec3 tint,fogC;
 uniform sampler2D grain;
 uniform float time,fogL,nearFade,strength,resolution;
 const vec3 sun=vec3(-.57,.745,.35);
 vec3 grainAt(vec3 p){
  return .57*texture2D(grain,p.xy+p.z*vec2(.55,.375)).rgb+.43*texture2D(grain,p.yz+p.x*vec2(.174,-.42)).rgb;
 }
 float hash(vec2 p){return fract(sin(dot(p,vec2(18.57,81.97)))*14654.21);}
 void main(){
  vec3 V=normalize(cameraPosition-wp),N=normalize(nrm);
  if(!gl_FrontFacing)N=-N;
  float d=length(eye);

  #if TYPE==3 || TYPE==8
    if(wp.z>4630.&&resolution<1.&&hash(floor(gl_FragCoord.xy))>resolution)discard;
  #endif
  float opacity=strength;
  vec3 base=tint*shade;
  float rimGain=.6,shine=.48,gloss=42.,ao=1.;
  float specExtra=0.;
  float glow=0.;
  #if TYPE==6
    // Envelope of the chloroplast. Irregular light penetration above the grana.
    vec3 n=grainAt(wp/1390.),b=grainAt(wp/211.);
    base*=.61+.47*n.x+.4*n.y+.18*b.x;
    N=normalize(N+.09*(n-.5)+.087*(b-.5));
    rimGain=1.5;shine=.5;gloss=65.;glow=.22;
  #elif TYPE==7
    vec3 b=grainAt(wp/3000.),n=grainAt(wp/580.);
    float k=smoothstep(.16,.88,.48*b.x+.52*n.x);
    base*=.64+.5*b.x+.21*n.x+.16*n.y;
    N=normalize(N+.11*(b-.5)+.045*(n-.5));
    glow=.27;rimGain=1.1;shine=.37;
  #elif TYPE==8 || TYPE==3
    vec3 n=grainAt(wp/220.),b=grainAt(wp/64.);
    base*=.61+.34*n.x+.29*b.x+.21*n.y;
    N=normalize(N+.14*(n-.5));
    glow=.17;rimGain=.62;gloss=44.;
  #elif TYPE==9
    vec3 n=grainAt(wp/570.);
    float folds=sin(uv0.x*127.+n.x*6.);
    base*=.71+.42*n.x+.13*folds;
    N=normalize(N+.14*(n-.5));
    glow=.17;rimGain=.89;shine=.38;
  #endif
  float nv=max(0.,dot(N,V)),nl=dot(N,sun);
  vec3 H=normalize(V+sun);
  float nh=max(0.,dot(N,H));
  float rim=pow(1.-nv,2.1);
  float SSS=pow(clamp(.5+.5*nl,0.,1.),1.8);
  #if TYPE==6
    if(strength<1.)opacity=clamp(strength+1.6*pow(rim,1.15)*(.72+.46*grainAt(wp/531.).x),0.,1.);
    shine*=1.53;gloss=28.;rimGain=1.6;
  #elif TYPE==10
    vec3 n=grainAt(wp/231.),b=grainAt(wp/44.);
    float k=abs(loc.z);
    base*=.59+.42*n.x+.34*b.y+.17*n.y;
    ao=.73+.4*pow(1.-k,2.);
    shine=.3;glow=.22;rimGain=.94;
  #endif
  vec3 diffuse=base*(vec3(.19,.34,.36)+vec3(1.11,1.02,.58)*SSS+glow);
  diffuse+=base*max(0.,dot(N,vec3(.62,-.3,-.67)))*vec3(.18,.33,.32);
  vec3 edge=mix(vec3(.25,.65,.56),vec3(1.,.93,.48),max(.0,nl));
  vec3 shineC=vec3(1.,.97,.83)*(pow(nh,gloss)+.24*pow(nh,gloss*.18))*shine;
  vec3 c=(diffuse+shineC+rim*rimGain*(.19+max(0.,nl)*.54)*edge)*ao;
  c+=vec3(.39,.69,.65)*pow(max(0.,dot(N,normalize(V+vec3(.68,.27,-.67)))),55.)*.4;
  float fog=1.-exp(-d/fogL);
  c=mix(c,fogC,fog);
  gl_FragColor=vec4(c,opacity);
 }`;
function material(kind,c,opts={}){
 const trans=!!opts.blend;
 return new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,defines:{TYPE:kind},
  uniforms:{...shared,tint:{value:v(...c)},strength:{value:1}},side:opts.side??T.FrontSide,
  transparent:trans,depthWrite:!trans,forceSinglePass:true})
}
const group=(root=scene)=>{const g=new T.Group();root.add(g);return g};
const mesh=(root,geo,mat)=>{let o=new T.Mesh(geo,mat);root.add(o);return o};
const sph=(n=32)=>new T.SphereGeometry(1,n,Math.round(n*.67));
const ball=(root,mat,xyz,scale,n=32)=>{
 const obj=mesh(root,sph(n),mat);obj.position.set(...xyz);obj.scale.set(...scale);return obj
};
function batch(root,geom,mat,poses){
 const m=new T.InstancedMesh(geom,mat,poses.length),dummy=new T.Object3D();
 poses.forEach(([x,y,z,s,b=s,c=s,ax=0,ay=0,az=0],i)=>{
  dummy.position.set(x,y,z);dummy.scale.set(s,b,c);dummy.rotation.set(ax,ay,az);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)
 });
 m.instanceMatrix.needsUpdate=true;root.add(m);return m
}
function tube(root,mat,pts,r,n=60,rings=7){
 const path=new T.CatmullRomCurve3(pts);
 return mesh(root,new T.TubeGeometry(path,n,r,rings,false),mat)
}
function change(g,fn){
 const a=g.attributes.position;
 for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i);a.setXYZ(i,...fn(x,y,z))}
 g.computeVertexNormals();return g
}
function lens(root,at,radii,rotation){
 const body=group(root);body.position.set(...at);body.rotation.set(...rotation);
 const [a,b,c]=radii;
 const shell=change(sph(80),(x,y,z)=>{
  const w=1+.016*Math.sin(6*x+3*y)*Math.cos(8*y-3*z)+.011*Math.cos(8*x-6*z);
  return [a*x*w,b*y*w,c*z*w]
 });
 const inner=material(6,[.035,.13,.057],{side:T.BackSide});
 const outer=material(6,[.175,.42,.099],{blend:true});
 outer.uniforms.strength.value=.226;
 const envelope=material(6,[.4,.69,.147],{blend:true});
 envelope.uniforms.strength.value=.085;
 mesh(body,shell,inner);
 mesh(body,shell,outer).renderOrder=4;
 const film=mesh(body,shell,envelope);film.scale.setScalar(1.013);film.renderOrder=5;
 const stacks=[[],[],[]],hues=[[.112,.367,.063],[.179,.47,.045],[.317,.587,.098]];
 const lam=material(8,[.164,.4,.055]);
 for(let j=-2;j<=2;j++){
  let prev;
  for(let i=-5;i<=5;i++){
   const x=(i+.5*(j&1))*219+range(-12,12),y=j*164+range(-12,12);
   const edge=1-((x/a)**2+(y/b)**2);
   if(edge<.28)continue;
   const height=c*Math.sqrt(edge),z=range(-.42,.42)*height;
   const radius=range(72,97),n=Math.floor(range(6,11)),rx=range(-.28,.28),ry=range(-.27,.27);
   for(let k=0;k<n;k++){
    const u=(k-.5*n)*17;
    stacks[(k+Math.floor(rand()*3))%3].push([x+ry*u+range(-6,6),y-rx*u+range(-6,6),z+u,radius,radius*.98,9,rx,ry,.4])
   }
   if(prev){
    const p=v(x,y,z),delta=p.clone().sub(prev),mid=p.clone().lerp(prev,.5);
    const m=ball(body,lam,mid.toArray(),[delta.length()*.54,38,7],12);
    m.quaternion.setFromUnitVectors(v(1,0,0),delta.normalize())
   }
   prev=v(x,y,z)
  }
 }
 stacks.forEach((ls,i)=>batch(body,sph(14),material(10,hues[i]),ls));
 return body
}
const post=new T.Scene(),eye2=new T.OrthographicCamera(-1,1,1,-1,0,1);
let target;
const fx=new T.ShaderMaterial({
 uniforms:{image:{value:null},depth:{value:null},res:{value:new T.Vector2()},lens:{value:new T.Vector3()},light:{value:0},tm:{value:0}},
 depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
 uniform sampler2D image,depth;uniform vec2 res; uniform vec3 lens; uniform float light,tm; varying vec2 q;
 float zAt(vec2 uv){float v=texture2D(depth,uv).r;return lens.x*lens.y/(lens.y-v*(lens.y-lens.x));}
 float rnd(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 void main(){
   float d=zAt(q);
   vec2 px=1./res;
   float blur=min(abs(1.-lens.z/d)*4.1,14.)*res.y/760.;
   float n=rnd(gl_FragCoord.xy),a=6.28*n;
   vec2 v=vec2(cos(a),sin(a));
   vec3 c=texture2D(image,q).rgb;
   vec3 sum=c;float weight=1.;
   if(blur>.5){
     for(int i=1;i<=13;i++){
       vec2 p=q+v*px*(blur*sqrt(float(i)/13.));
       vec3 b=texture2D(image,p).rgb;
       float w=.78+.7*dot(b,b);
       sum+=b*w;weight+=w;
       v=mat2(-.73737,.67549,-.67549,-.73737)*v;
     }
   }
   c=sum/weight;
   vec2 r=(q-.5)*vec2(1.14,.95);
   c*=1.08-.57*dot(r,r);
   c+=vec3(.39,.25,.056)*exp(-3.45*length((q-vec2(.11,1.04))*vec2(1.35,1.)))*light;
   c+=(n-.5)*.021;
   c=(c-.135)*1.13+.135;
   c.g*=.977;
   c.b+=max(c.g-c.r,0.)*.068;
   c+=.006;
   c=mix(c,vec3(1.)-.235*exp(-min(max(c-.765,vec3(0.)),vec3(1.5))/.235),step(vec3(.765),c));
   gl_FragColor=vec4(c,1.);
 }`
});
mesh(post,new T.PlaneGeometry(2,2),fx);
function resize(w,h){
 renderer.setSize(w,h,false);camera.aspect=w/h;
 camera.fov=camera.aspect>1.2?54:64;
 target?.dispose();
 target=new T.WebGLRenderTarget(w,h,{depthBuffer:true});
 target.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);
 fx.uniforms.image.value=target.texture;fx.uniforms.depth.value=target.depthTexture;
 fx.uniforms.res.value.set(w,h)
}


const teal=[.12,.62,.62],jade=[.26,.72,.44],indigo=[.33,.36,.78],orchid=[.73,.34,.66],rust=[.83,.29,.12],gold=[.98,.65,.16],ice=[.53,.81,.94],green=[.44,.69,.15];
const colors=[teal,orchid,gold,indigo,jade,teal];
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i,i/n));
const {sin,cos,abs}=Math;
const mito=createMitochondrion(T,{grain:shared.grain.value});
const chemistry=new Map();
const place=(g,x,y,z)=>{g.position.set(x,y,z);return g};
let world,outer,habitat,core,film,grain,slots,animations,model=-1,memItems;
const moving=(g,fn)=>{animations.push([g,fn]);return g};
function clear(g){
 if(!g)return;
 const mats=new Set(),geos=new Set();
 g.traverse(o=>{if(o.isMesh){mats.add(o.material);geos.add(o.geometry);if(o.isInstancedMesh)o.dispose()}});
 mats.forEach(m=>m.dispose());geos.forEach(geo=>geo.dispose());g.removeFromParent()
}
const beads=(g,c,poses,n=10)=>batch(g,sph(n),material(8,c),poses);
const egg=(g,c,x,y,z,a,b=a,d=a)=>ball(g,material(8,c),[x,y,z],[a,b,d],22);
const line=(g,c,r,n,f)=>tube(g,material(8,c),seq(n+1,i=>v(...f(i/n,i))),r,n*2);
function skin(g,c,scale,strength=.16){
 const a=material(6,c,{blend:true});a.uniforms.strength.value=strength;
 const o=ball(g,a,[0,0,0],scale,56);o.renderOrder=2;return o
}
function coils(g,key){
 const loop=key==='plasmid',wild=key==='dna',fork=key==='fork';
 const strand=(t,j)=>{
  let a=t*TAU,h=t*TAU*(wild?39:loop?17:8)+j*PI;
  const r=wild?14:32;
  if(wild)return [310*sin(3*a)+120*cos(7*a)+r*sin(h),186*cos(5*a)+99*sin(7*a)+r*cos(h),156*sin(4*a)+95*cos(7*a)+r*sin(h)];
  if(loop)return [(355+r*cos(h))*sin(a),(.76*355+r*cos(h))*cos(a),62*cos(a*3)+r*sin(h)];
  return [880*t-440,48*sin(a)+r*cos(h)+(fork?(j?1:-1)*S(.46,1,t)*150:0),r*sin(h)]
 };
 for(let j=0;j<2;j++)line(g,j?gold:teal,wild?6:11,wild?360:164,t=>strand(t,j));
 if(!wild)for(let i=0;i<42;i++){
  const t=i/42;
  if(fork&&t>.49)break;
  line(g,ice,4,3,u=>strand(t,0).map((a,j)=>mix(a,strand(t,1)[j],u)))
 }
 if(key==='rna'){
  protein(g,orchid,115);
  const trail=line(g,gold,9,38,t=>[t*350,t*236+44*sin(t*9),112+sin(11*t)*36]);
  moving(trail,t=>trail.scale.setScalar(.3+.7*(t*.14%1)))
 }
}
function protein(g,c,r){
 beads(g,c,seq(125,()=>{let a=rand()*TAU,h=range(-1,1),k=Math.sqrt(1-h*h)*r*.78;return [k*cos(a),k*sin(a),h*r*.74,r*range(.12,.32)]}),9);
 egg(g,c,0,0,0,r*.79)
}
function rail(g,key){
 const track=seq(49,i=>[i*20-480,-137,0,11]);
 for(let j=0;j<8;j++)beads(g,j%2?teal:ice,track.map(([x,y,z,r])=>[x,y+27*cos(j*PI/4),z+27*sin(j*PI/4),r]));
 if(key==='rail')return;
 const cart=group(g);
 for(let i=0;i<2;i++){
  const foot=group(cart);
  egg(foot,rust,0,0,0,21,14,18);line(foot,gold,7,9,u=>[u*10,u*57,0]);
  moving(foot,t=>foot.position.set(17*cos(8*t+i*PI),-95+16*Math.max(0,sin(t*8+i*PI)),0))
 }
 line(cart,gold,9,10,t=>[8*sin(9*t),t*124-45,0]);
 const bubble=place(group(cart),0,146,0);skin(bubble,jade,[103,103,103],.32);
 const pack=beads(bubble,gold,seq(54,()=>[range(-44,44),range(-44,44),range(-44,44),range(7,14)]));
 moving(cart,t=>{let u=t*.13%1;cart.position.x=790*u-390;pack.position.y=key==='cargo'?S(.8,1,u)*200:0})
}
function structure(g,k){
 if(['dna','plasmid','fork','rna'].includes(k))coils(g,k);
 else if(k==='mito'){g.add(mito.root);mito.root.scale.setScalar(.62)}
 else if(k==='chloro')lens(g,[0,0,0],[650,412,273],[.74,.19,-.25]);
 else if(['granum','thylakoid','rough','golgi','smooth'].includes(k)){
  const leaf=k==='granum'||k==='thylakoid';
  for(let i=-3;i<=3;i++){
   const h=i*(leaf?42:68);
   const o=mesh(g,change(sph(32),(x,y,z)=>[x*(440-i*i*11),h+y*23+(leaf?0:x*x*94)+sin(6*x+i)*11,z*218]),material(8,leaf?green:k==='golgi'?gold:indigo));
   o.rotation.y=.065*i;
   if(k==='rough')beads(g,ice,seq(27,()=>{const x=range(-320,320);return [x,h+23+x*x*.00053,range(-120,120),13]}))
  }
  g.rotation.x=.39;
  if(!leaf)beads(g,teal,seq(19,()=>[range(303,480),range(-223,231),range(-138,171),range(15,35)]))
 }else if(k==='nucleolus'){
  protein(g,orchid,119);
  protein(place(group(g),65,25,90),gold,36);
  const rna=line(g,ice,3,65,t=>[53*cos(t*18),125*t-39,93+24*sin(19*t)]);
  moving(rna,t=>rna.rotation.y=.36*sin(t))
 }else if(['nucleus','vacuole','perox','lysosome'].includes(k)){
  const nuc=k.startsWith('nuc');
  const c=nuc?orchid:k==='vacuole'?teal:rust;
  skin(g,c,[372,344,360],.28);
  if(nuc){const h=group(g);coils(h,'dna');h.scale.setScalar(.64);const pores=seq(82,i=>{const y=i/41-1,a=2.4*i,r=Math.sqrt(1-y*y);return [r*383*cos(a),y*352,r*372*sin(a),14]});
  beads(g,gold,pores);skin(g,indigo,[391,363,379],.08)}
  if(k!=='vacuole')beads(g,nuc?orchid:gold,seq(145,()=>[range(-176,176),range(-182,182),range(-172,172),range(7,36)]))
 }else if(['cargo','motor','rail'].includes(k))rail(g,k);
 else if(k==='ribo'||k==='poly'){
  line(g,teal,9,66,t=>[t*960-480,37*sin(7*t),0]);
  for(let j=0;j<(k==='ribo'?1:4);j++){
   const r=group(g);r.scale.setScalar(k==='ribo'?1:.45);
   protein(place(group(r),0,95,0),gold,130);protein(place(group(r),0,-83,0),orchid,95);
   const tail=line(r,jade,12,40,t=>[44*cos(t*16),150+t*262,43*sin(14*t)]);
   moving(r,t=>{const u=(t*.083+j*.25)%1;r.position.set((u-.5)*760,sin(7*u)*37,0);tail.scale.y=.39+u*.58})
  }
 }else if(k==='ring'||k==='septum'||k==='clamp'){
  const hoop=mesh(g,new T.TorusGeometry(268,k==='ring'?21:164,24,80),material(8,k==='ring'?teal:gold));
  hoop.rotation.y=-.55;
  if(k==='ring')moving(hoop,t=>hoop.scale.setScalar(1-.8*(t*.065%1)));
  if(k==='clamp'){line(g,jade,52,30,t=>[600*t-300,324*sin(t*PI),182]);egg(g,orchid,-171,135,206,82);egg(g,indigo,161,26,194,88)}
 }else if(k==='glucose'){
  const ring=seq(6,i=>[146*cos(i*TAU/6),146*sin(i*TAU/6),31*(-1)**i]);
  line(g,ice,11,6,(t,i)=>ring[i%6]);beads(g,jade,ring.slice(1).map(a=>[...a,39]));
  egg(g,rust,...ring[0],42);egg(g,gold,121,253,47,45);
  line(g,ice,5,3,t=>[73+48*t,127+126*t,-31+78*t])
 }else if(['glycogen','starch','mre'].includes(k)){
  const dots=[];
  function chain(x,y,z,a,n){for(let i=0;i<n;i++){x+=cos(a)*36;y+=sin(a)*36;z+=sin(i)*15;dots.push([x,y,z,20]);if(i%5===3&&n>6)chain(x,y,z,a+(i%2?1:-1),n-5)}}
  chain(-330,0,0,.1,k==='mre'?6:15);beads(g,k==='mre'?teal:gold,dots)
 }else if(k==='gas'){
  for(let i=0;i<5;i++){
   const h=place(group(g),(i-2)*114,0,range(-80,80));h.rotation.z=range(-.34,.34);
   skin(h,ice,[51,218,49],.24);
   for(let j=-9;j<=9;j++){
    const ring=mesh(h,new T.TorusGeometry(50*Math.sqrt(1-(j/10)**2),3.7,5,21),material(8,ice));
    ring.rotation.x=PI/2;ring.position.y=j*21
   }
  }
 }else if(k==='centriole'){
  for(let j=0;j<9;j++)for(let i=0;i<3;i++){const a=j*TAU/9+i*.16;
   egg(g,i===1?teal:ice,161*cos(a),0,161*sin(a),17,302,17)}
  g.rotation.set(.7,.1,-.38)
 }else if(['krebs','calvin','glycolysis'].includes(k)){
  const loop=k!=='glycolysis';
  const at=t=>loop?[sin(TAU*t)*315,cos(TAU*t)*215,70*sin(t*12)]:[800*t-400,42*cos(t*12),0];
  const n=k==='krebs'?8:k==='calvin'?3:5;
  for(let i=0;i<n;i++)protein(place(group(g),...at(i/n)),[teal,indigo,jade][i%3],69);
  const dot=egg(g,gold,0,0,0,28);moving(dot,t=>dot.position.set(...at(t*.12%1)))
 }else if(k==='carbon'){
  mesh(g,new T.IcosahedronGeometry(330,0),material(8,teal,{blend:true})).material.uniforms.strength.value=.43;
  protein(g,gold,220)
 }else if(k==='apex'){
  skin(g,teal,[410,320,244]);beads(g,gold,seq(68,()=>[range(40,290),range(-140,140),range(-120,120),21]))
 }else if(k==='salt'){
  for(const c of [ice,orchid])beads(g,c,seq(126,()=>[range(-352,352),range(-207,207),range(-140,140),range(6,23)]))
 }else if(k==='pump'||k==='chain'||k==='fold'){
  const rotor=group(g);
  for(let j=0;j<12;j++)egg(rotor,j%2?gold:rust,114*cos(j*PI/6),0,114*sin(j*PI/6),32,144,31);
  if(k==='pump'){egg(rotor,teal,0,-169,0,33,138,33);protein(place(group(g),0,-299,0),ice,142)}
  moving(rotor,t=>rotor.rotation.y=t*1.7)
 }else{
  protein(g,k==='enzyme'?orchid:gold,204);
  const substrate=egg(g,jade,0,0,0,37);
  moving(substrate,t=>substrate.position.set(sin(t)*279,215-64*cos(t),121))
 }
}
function membrane(k){
 const arch=k===1, heads=[],tails=[],gap=1.48;
 // A sloping patch exposes both leaflets, with space for the transport proteins.
 const cols=Math.max(36,memItems.length*7);
 for(let i=-cols;i<=cols;i++)for(let j=-21;j<=21;j++){
  const x=i*gap+range(-.16,.16),z=j*gap;
  if(memItems.some(a=>!["lipid","sLayer","wall","outer","cellulose","chitin"].includes(a.id)&&Math.hypot(a.x-x,z)<2.78))continue;
  const y=.44*sin(x*.31)*cos(z*.6);
  for(let sign of [1,-1]){
   heads.push([x,y+sign*2.15,z,.72,.71,.69]);
   tails.push([x-.29,y+sign,z,.23,.94,.24,0,0,.12],[x+.28,y+sign,z,.23,.94,.24,0,0,-.19]);
   if(arch)tails.push([x+.58,y+sign*1.16,z,.28,.3,.28])
  }
 }
 batch(film,sph(7),material(3,arch?orchid:teal),heads);
 batch(film,sph(5),material(3,arch?gold:[.39,.49,.32]),tails);
 for(const a of memItems){
  const g=a.obj;
  if(['wall','sLayer','chitin','cellulose','outer'].includes(a.id)){
   g.position.y=6;
   if(a.id==='sLayer')beads(g,orchid,seq(30,i=>[(i%6-2.5)*1.76,0,((i/6|0)-2)*1.7,.96,.78,.96]));
   else for(let j=0;j<5;j++)line(g,j%2?rust:gold,.34,22,u=>[u*11-5.5,.4*sin(u*12+j),j-2+sin(u*8+j)*.5]);
   continue
  }
  if(a.id==='lipid'){beads(g,jade,seq(6,i=>[i-2.5,2.1,0,.6]));continue}
  const rotor=group(g),flag=['flag','archaellum'].includes(a.id);
  for(let j=0;j<9;j++){
   const h=j*TAU/9;
   line(rotor,[ice,gold,indigo,rust,orchid][a.i%5],.65,33,u=>[1.9*cos(h+u*.6)+.25*sin(34*u),u*7-3.5,1.9*sin(h+u*.6)+.25*cos(34*u)])
  }
  if(flag)line(rotor,ice,.48,93,t=>[sin(16*t)*t*6,39*t,t*cos(16*t)*6]);
  if(a.id==='pump'||flag){egg(g,gold,0,-4,0,.5,3,.5);egg(g,ice,0,-7,0,2.1,1.8,2.1)}
  const ion=egg(g,a.id==='chloride'?ice:gold,0,0,0,.52);
  if(k===0&&a.id==='channel'){
   for(const sign of [-1,1])egg(ion,gold,0,sign*1.6,0,.93)
  }
  moving(g,(t,lit)=>{
   const powered=lit||!['light','sensor','chloride'].includes(a.id);
   ion.visible=powered&&!['sensor','receptor','archaellum'].includes(a.id);
   ion.position.y=(t*.64%1-.5)*16*(['light','chain'].includes(a.id)?1:-1);
   if(flag||a.id==='pump')rotor.rotation.y=t*2.14
  })
 }
}

function environment(i){
 const g=habitat;
 if(i===5){
  // Cylindrical frustules, with pores along the mantle. The small cell is between them.
  for(let j=0;j<13;j++){
   const h=place(group(g),(j%2?1:-1)*range(14000,47000),range(-25100,25100),range(-34000,26000));
   h.rotation.set(range(-1,1),.2,range(-1.1,1.1));
   for(let y=-1;y<2;y++){
    const ring=place(group(h),0,y*7900,0);
    const shell=mesh(ring,new T.CylinderGeometry(3960,3960,7750,48),material(6,ice,{blend:true}));shell.material.uniforms.strength.value=.15;
    beads(ring,ice,seq(275,(n,t)=>[3980*sin(n*TAU/25),(n%11-5)*690,3980*cos(n*TAU/25),103]),6);
    beads(ring,gold,seq(14,()=>[range(-1850,1850),range(-2800,2800),range(-1730,1730),range(300,1200)]))
   }
   moving(h,t=>h.rotation.y=sin(.2*t+j)*.4)
  }
 }else if(i===1){
  for(let j=0;j<58;j++){
   const s=range(4700,14200),o=mesh(g,new T.BoxGeometry(s,s,s),material(6,[.84,.56,.45],{blend:true}));
   o.material.uniforms.strength.value=.48;
   place(o,range(11600,53700)*(j%2?1:-1),range(-36000,36000),range(-46000,32000));
   o.rotation.set(rand(),rand(),rand())
  }
 }else if(i===4||i===3){
  // Peripheral tissue continues past the field of view. Batch the
  // distant neighbours so they cost two draws irrespective of depth.
  const cells=[],contents=[];
  for(let row=-7;row<=7;row++)for(let col=-10;col<=10;col++){
   const x=(col+(row%2)*.5)*9550+range(-640,640),y=row*6740+range(-505,505);
   const z=range(-17700,-5500);
   if(Math.hypot(x*.8,y)<15400)continue;
   cells.push([x,y,z,range(4210,5120),range(3000,3800),3400,0,0,range(-.28,.28)]);
   if(i===4)for(let k=0;k<14;k++){
    const a=TAU*k/14;
    contents.push([x+3150*cos(a),y+2260*sin(a),z+2050,590,819,431,0,0,a])
   }else contents.push([x,y,z+1820,1620,1320,1090])
  }
  const cover=material(6,i===4?jade:orchid,{blend:true});
  cover.uniforms.strength.value=.43;
  batch(g,sph(16),cover,cells);beads(g,i===4?green:indigo,contents,7);
  for(let j=0;j<2;j++)for(let n=0;n<9;n++){
   const a=n*TAU/9+j*.3;
   const o=place(group(g),cos(a)*(10500+j*6500),sin(a)*(7400+j*7500),-3100+range(-2800,2200));
   skin(o,i===4?jade:orchid,[4890,3430,3430],.49);
   beads(o,i===4?green:indigo,seq(i===4?26:1,()=>[range(-2300,2300),range(-1200,1200),62,i===4?510:1590,760,690]))
  }
  if(i===3)for(let j=-9;j<=9;j++){
   line(g,j%2?gold:[.22,.14,.12],range(300,790),24,t=>[j*4500+5400*sin(t*3+j),t*68000-34000,18000+j*1200])
  }
 }else{
  for(let j=0;j<50;j++){
   const x=range(8500,45000)*(j%2?1:-1);
   const y=range(-33000,33000),z=range(-11500,26000);
   if(i===0){
    const grit=mesh(g,change(new T.IcosahedronGeometry(1,2),(a,b,c)=>{
     const r=1+.13*sin(9*a+6*b)*cos(8*c)+.12*sin(5*b-5*c);
     return [a*r,b*r,c*r]
    }),material(7,j%2?[.36,.21,.08]:[.25,.148,.073]));
    place(grit,x,y,z);grit.scale.set(range(1300,6220),range(1700,3940),3600);
    grit.rotation.set(range(-1,1),range(-1,1),range(-1,1))
   }
   else line(g,j%4?[.49,.22,.11]:gold,range(780,2100),32,t=>[x+sin(t*9+j)*3520,y+64000*t-32000,z+sin(t*5)*2500])
  }
  if(i===2)for(let j=-2;j<3;j++)line(g,ice,890,30,t=>[t*65000-32000,j*7500+sin(j+t*8)*5100,-1790+sin(t*6)*600])
 }
}
function build(i){
 chemistry.clear();
 mito.root.removeFromParent();clear(world);
 seed=5698+i;animations=[];world=group();habitat=group(world);outer=group(world);core=group(world);
 film=place(group(world),0,0,5000);model=i;
 const host=hosts[i],c=colors[i],rod=i===0||i===1;
 environment(i);
 const width=rod?6100:i===2?9600:i===4?5100:3880, height=rod?2270:i===2?2830:3400;
 const curve=change(sph(90),(x,y,z)=>{
  const w=1+.016*sin(x*14+y*7)*sin(9*z+4*y)+.024*sin(y*5-7*x);
  const a=i===4?.57:i===2?.32:rod?.61:1;
  return [width*Math.sign(x)*Math.abs(x)**a*w,y*height*w*(rod?1+x*x*.48:1),z*3500*w]
 });
 const shell=material(6,c,{blend:true});shell.uniforms.strength.value=.46;
 const env=mesh(outer,curve,shell);env.position.z=1500;env.renderOrder=4;
 const lining=mesh(outer,curve,material(7,c,{side:T.BackSide}));lining.position.z=1500;
 if(i!==3){
  const coat=mesh(outer,curve,material(6,i===4?green:c,{blend:true}));coat.scale.setScalar(1.05);coat.position.z=1500;coat.material.uniforms.strength.value=.15;coat.renderOrder=5
 }
 if(rod){
  for(let n=0;n<5;n++){
   const flag=place(group(outer),-5420+range(-260,440),range(-1130,1130),1410);
   line(flag,c,35,102,t=>[-7630*t,(-2100+1070*n)*t+sin(21*t+n)*312,420*cos(21*t+n)]);
   moving(flag,t=>flag.rotation.x=.25*sin(2*t+n))
  }
 }
 if(i===4)egg(core,[.06,.31,.33],0,0,-4110,5300,4400,2880);
 if(i===2)egg(core,indigo,-1520,-590,-640,556,450,460);
 // These targets belong to a parent, never free in cytosol.
 const children={nucleolus:['nucleus',18,12,123,1]};
 if(i===4)Object.assign(children,{granum:['chloro',0,12,159,.22],calvin:['chloro',196,35,142,.22],starch:['chloro',-221,-29,135,.19]});
 const keys=host.inside.filter(k=>!children[k]);
 const main=i===4?'chloro':host.pro?'dna':'mito';
 keys.unshift(...keys.splice(keys.indexOf(main),1));
 // The addresses are fixed in the cell. The camera follows the actual moving group.
 slots=new Map();
 const coords=[[0,0,0,1.82],[-1650,390,-303,1.69],[1380,810,-380,.82],[-620,1190,-530,.87],[2080,-430,-810,1.18],[-1590,-872,-450,.81],[770,-833,308,1.14],[-711,-791,486,.67],[-2380,-147,369,.52],[2110,269,342,.65],[411,1410,-260,.56],[1710,-1290,-527,.74],[-2060,1302,175,.6],[240,828,992,.47],[1350,-213,818,.5],[-1218,-156,1140,.46],[114,-1216,-548,.47],[795,465,-660,.43],[-112,-600,660,.53]];
 for(const [j,key] of keys.entries()){
  const [x,y,z,k]=coords[j];
  const obj=place(group(core),x,y,z);
  obj.scale.setScalar(key==='mito'?1:key==='chloro'?1.36:k);
  structure(obj,key);
  slots.set(key,{id:key,obj,r:key==='mito'?710:key==='chloro'?800:345*k});
  moving(obj,t=>{obj.position.y=y+sin(.51*t+j*4)*(key==='ribo'?128:24);obj.rotation.z=.07*sin(t*.26+j)})
 }
 for(const [id,[parent,x,y,z,k]] of Object.entries(children)){
  if(!host.inside.includes(id))continue;
  const owner=slots.get(parent),obj=place(group(owner.obj),x,y,z);
  obj.scale.setScalar(k);structure(obj,id);
  slots.set(id,{id,obj,r:(id==='nucleolus'?123:393)*owner.obj.scale.x*k,parent})
 }
 // The reaction track sits in front of the matrix folds and shows
 // reaction order. Its size, spacing and timing are schematic.
 if(slots.has('mito')){
  for(const [id,d] of [['krebs',5.63],['chain',5.78],['pump',6]]){
   const pose=mito.pose(S(4.93,6,d));
   const g=group(slots.get('mito').obj);
   g.position.copy(v(0,0,-pose.focus*.56).applyQuaternion(pose.rotation).add(pose.position)).multiplyScalar(.62);
   g.quaternion.copy(pose.rotation);
   g.scale.setScalar(pose.focus*.00043);
   if(id==='krebs')structure(g,id);
   else{
    const complexes=id==='chain'?3:1;
    for(let n=0;n<complexes;n++){
     const x=(n-1)*229;
     if(complexes>1)protein(place(group(g),x,20,0),[jade,indigo,teal][n],78);
     const ion=egg(g,gold,0,0,0,15);
     moving(ion,t=>ion.position.set(complexes>1?x+52:90,(t*.61%1-.5)*(complexes>1?-321:279),96))
    }
    if(complexes>1){
     const electron=egg(g,ice,0,0,0,12);
     moving(electron,t=>electron.position.set((t*.61%1-.5)*467,30,99))
    }
   }
   chemistry.set(id,g)
  }
 }
 memItems=host.surface.map((id,j)=>{
  const x=(j-(host.surface.length-1)*.5)*12;
  const obj=place(group(film),x,0,0);
  return {x,obj,id,r:4,i:j}
 });
 membrane(i);
 const drift=beads(core,ice,seq(900,()=>[range(-368,368),range(-239,239),range(4400,4960),range(.23,2.1)]),5);
 moving(drift,t=>drift.position.x=sin(t*.19)*11);
 const specks=[];
 for(let j=0;j<3700;j++){
  const x=range(-4030,4030),y=range(-2950,2950),z=range(-1500,4390);
  if(abs(x)<870&&abs(y)<560&&z>500)continue;
  const r=range(2,18)*(j%16===0?2.16:1);
  specks.push([x,y,z,r,r*.79,r])
 }
 grain=beads(core,[.63,.65,.37],specks,6);
 for(let j=0;j<12;j++){
  const y=range(890,2050)*(j%2?1:-1),z=range(-240,1100);
  line(core,j%3?jade:gold,range(6,16),51,t=>[8400*t-4200,y+367*sin(8*t+j),z+sin(6*t)*220])
 }
 const dust=beads(habitat,ice,seq(3500,()=>[range(-41300,41300),range(-30400,30400),range(-13000,46000),range(9,83)]),5);
 moving(dust,t=>dust.position.y=sin(.21*t)*660);

}
function project(items){
 return items.map(({obj,id,r})=>{
  const q=obj.getWorldPosition(v()),d=q.distanceTo(camera.position);q.project(camera);
  return {x:(1+q.x)*innerWidth/2,y:(1-q.y)*innerHeight/2,id,r:max(18,min(152,r*innerHeight*.94/d)),visible:q.z>0&&q.z<1}
 }).filter(a=>a.visible)
}
let previousSize='';
function draw(i,d,selected,t,light,tilt,process){
 if(i!==model)build(i);
 const size=innerWidth+'x'+innerHeight;
 if(size!==previousSize){
  previousSize=size;
  const k=min(devicePixelRatio,1.6,Math.sqrt(1760000/(innerWidth*innerHeight)));
  resize(Math.round(innerWidth*k),Math.round(innerHeight*k))
 }
 const host=hosts[i],surface=memItems.find(a=>a.id===selected)||
   memItems.find(a=>a.id===(i===1?'light':'channel'));
 const membraneRoute=d>=3&&d<3.86;
 const atMito=selected==='mito'&&d>4,mt=atMito?S(4.93,6,d):0;
 const cell=slots.get(selected)||slots.values().next().value;
 for(const [id,g] of chemistry)g.visible=atMito&&id===process&&abs(d-({krebs:5.63,chain:5.78,pump:6})[id])<.025;
 const hue=shared.fogC.value;
 hue.set(.015,.095,.104).lerp(v(...colors[i]),.083).lerp(v(.018,.054,.084),mt);
 if(i===1&&!light)hue.multiplyScalar(.44);
 shared.time.value=t;
 outer.visible=d<2.77;habitat.visible=d<2.5;
 film.visible=d>2.37&&d<3.74;shared.resolution.value=S(2.37,2.6,d);core.visible=d<2.68||d>3.39;
 // The cytoplasm view expands the organelles and fibres for picking.
 // Fit that field inside the cell when the whole silhouette is visible.
 const exterior=d<2.77;
 core.scale.set(exterior&&i===3?.79:1,exterior&&host.pro?.65:1,exterior?.54:1);
 core.position.z=exterior?1500:0;
 const u=S(2,2.77,d);outer.rotation.z=-.13*(1-u);
 for(const [o,fn] of animations)fn(t,light);
 grain.position.x=sin(t*.19)*104;
 const distance=host.surface.length*12*max(.64,1.09/camera.aspect);
 let focus,fog;
 const q=new T.Quaternion(),pos=v();
 if(d<2){
  focus=13400*Math.pow(6.7,2-d);pos.set(0,0,1500+focus);fog=1.81*focus
 }else if(d<=3){
  focus=distance*Math.pow(9900/distance,1-S(2,3,d));
  pos.z=5000+focus;fog=focus*2.15+S(2.68,2.26,d)*3000
 }else if(d<4){
  // The lens moves from the receptor to the inner leaflet before
  // refocusing through suspended particles onto the cytoplasm.
  const a=S(3,3.43,d),b=S(3.43,3.66,d),c=S(3.60,4,d);
  pos.set(surface.x*a*(1-c),surface.obj.position.y*a*(1-b),
    5000+mix(distance,22,a)-36*b-776*c);
  focus=mix(mix(distance,22,a),4210,S(3.54,4,d));
  fog=focus*2.15+900*S(3.47,3.73,d)*(1-c)
 }else{
  const a=S(4,5,d);
  const owner=slots.get(cell.parent)||cell;
  const inner=S(5,6,d);
  const point=owner.obj.getWorldPosition(v()).lerp(cell.obj.getWorldPosition(v()),inner);
  if(atMito){
   const pose=mito.pose(mt);
   mito.root.updateWorldMatrix(true,false);
   const end=pose.position.applyMatrix4(mito.root.matrixWorld);
   pos.set(0,0,4210).lerp(end,a);
   q.slerp(mito.root.getWorldQuaternion(new T.Quaternion()).multiply(pose.rotation),a);
   focus=mix(4210,pose.focus*.62,a);fog=mix(8850,pose.haze*.62,a)
  }else{
   const close=cell.parent?cell.r*3.18:cell.r*(cell.id==='nucleus'?1.76:1.28);
   focus=mix(4210,mix(owner.r*2.72,close,inner),a);fog=focus*2.25;
   pos.set(point.x*a,point.y*a,point.z*a+focus);
   if(d>4.1){
    owner.obj.visible=cell.obj.visible=true;
    const k=S(4.12,4.84,d);
    for(const node of slots.values())if(node!==owner&&!node.parent){
     const x=node.obj.position.x-point.x,y=node.obj.position.y-point.y;
     node.obj.visible=k<.7||Math.hypot(x,y)>node.r*1.6||node.obj.position.z<point.z;
    }
   }
  }
 }
 if(d<=4.1||atMito)for(const {obj} of slots.values())obj.visible=true;
 const angle=S(2.42,2.97,d)*(1-S(3.47,3.76,d));
 const reveal=membraneRoute?S(3,3.43,d)*(1-S(3.43,3.73,d)):0;
 shared.nearFade.value=reveal;
 film.rotation.x=mix(1.47,angle*(.38-.36*reveal),S(2.6,3,d))+1.2*S(3.43,3.59,d);
 film.scale.setScalar(d<3?mix(Math.max(1,Math.pow(focus/32,.85)),1,S(2.69,3,d)):1);
 // Fade the optical envelope near the focus plane, preserving the cell rim.
 outer.children.forEach(o=>{if(o.material?.uniforms?.strength)o.material.uniforms.strength.value=(o.material.side===T.BackSide?1:.4)*(1-S(2.28,2.71,d))});
 if(host.inside.includes('mito'))mito.update({depth:mt,highlight:0,fogColor:hue,fogDistance:fog/.62});
 shared.fogL.value=fog;
 camera.position.copy(pos);camera.quaternion.copy(q);
 // Orbit the specimen or the object in focus. Inside the mitochondrial
 // membranes, turn at the position on the original camera track instead.
 const patch=S(2.06,2.4,d)*(1-S(3.66,4,d));
 const radius=d<2?focus:mix(focus+3500*(1-S(2,2.4,d)),0,S(.05,.4,mt));
 const yaw=mix(tilt.x,clamp(tilt.x,-.89,.89),patch);
 const pitch=mix(tilt.y,clamp(tilt.y,-.35,.2),patch);
 const pivot=v(0,0,-radius).applyQuaternion(q).add(pos);
 camera.rotateY(yaw);camera.rotateX(pitch);
 camera.position.copy(pivot).add(v(0,0,radius).applyQuaternion(camera.quaternion));
 // Keep neighbouring cells behind the specimen during a full orbit.
 // At the tissue scale the view includes the surrounding volume instead.
 if(habitat.visible){
  habitat.quaternion.identity().slerp(camera.quaternion,S(1.25,1.9,d));
  habitat.position.copy(pivot).sub(pivot.clone().applyQuaternion(habitat.quaternion))
 }
 camera.fov=52+max(0,1.41-camera.aspect)*37;
 camera.near=max(.073,focus*.002);camera.far=max(fog*6,11000);camera.updateProjectionMatrix();
 fx.uniforms.lens.value.set(camera.near,camera.far,focus);
 fx.uniforms.tm.value=t;fx.uniforms.light.value=i===1&&!light?0:.78;
 renderer.setClearColor(new T.Color(hue.x,hue.y,hue.z),1);
 renderer.setRenderTarget(target);renderer.render(scene,camera);
 renderer.setRenderTarget(null);renderer.render(post,eye2);
 const span=2*focus*Math.tan(camera.fov*PI/360);
 // Representative specimens, not a species-wide constant. Only give
 // a scale for the entire silhouette, calibrated patches and cristae.
 const whole=abs(d-2)<.015;
 const nm=whole?span*[.25,.25,1.4,1.6,3,.14][i]:atMito&&d>=5?span/.62:span;
 return {points:project(d>2.84&&d<3.57?memItems:d>=3.94?[...slots.values()].filter(a=>a.obj.visible&&(a.parent?d>=4.8&&a.parent===(cell.parent||selected):d<4.8||a.id!==cell.parent)):[]),measured:whole||d>=2.96&&d<=3.43||atMito&&d>=5&&!process,nm:nm/innerHeight}
}
return {draw}
}
