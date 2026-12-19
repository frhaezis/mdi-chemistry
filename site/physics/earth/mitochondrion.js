// Reusable Three.js model. Its local unit is 1 nm. No DOM, renderer, host-cell
// objects, input handlers or animation loop. The host owns the camera and time.
export function createMitochondrion(T,{grain=null,seed=217,dimers=true}={}){
 const root=new T.Group();root.name='Mitochondrion';
 const V=(...a)=>new T.Vector3(...a),pi=Math.PI,TAU=2*pi;
 const {abs,sin,cos,min,max,sqrt,pow}=Math;
 const mix=(a,b,t)=>a+(b-a)*t;
 function S(a,b,c){const x=max(0,min(1,(c-a)/(b-a)));return x*x*(3-2*x)}
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const ran=(a,b)=>mix(a,b,rnd());
 function noise(){
  const n=512,data=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){data[i*4]=rnd()*256;data[i*4+1]=rnd()*256;data[i*4+2]=rnd()*256;data[i*4+3]=255}
  const tex=new T.DataTexture(data,n,n,T.RGBAFormat);
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;return tex
 }
 const fog=new T.Color(.017,.065,.076);
 const u={grain:{value:grain||noise()},fogL:{value:7700},fogC:{value:fog},level:{value:0},picked:{value:0}};
 const vs=`
  varying vec3 p,n,eye;
  varying float relief,variation;
  #ifndef USE_INSTANCING
   attribute float depthRatio;
  #endif
  void main(){
   vec3 q=position;vec3 N=normal;variation=1.;
   #ifdef USE_INSTANCING
    mat3 m=mat3(instanceMatrix);
    N=m*(N/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
    q=(instanceMatrix*vec4(q,1.)).xyz;
    variation=.77+.36*fract(dot(instanceMatrix[3].xz,vec2(.29315,.1413)));
    relief=1.;
   #else
    relief=depthRatio;
   #endif
   p=q;n=normalize(normalMatrix*N);
   vec4 cam=modelViewMatrix*vec4(q,1.);eye=-cam.xyz;
   gl_Position=projectionMatrix*cam;
  }`;
 const fs=`
  varying vec3 p,n,eye;varying float relief,variation;
  uniform sampler2D grain;
  uniform float fogL,level,picked;
  uniform vec3 fogC;
  vec3 field(vec3 q){
   return .55*texture2D(grain,q.xy+q.z*vec2(.625,-.243)).rgb+.45*texture2D(grain,q.yz+q.x*vec2(.31,-.68)).rgb;
  }
  void main(){
   float d=length(eye);vec3 E=normalize(eye),N=normalize(n);
   float vis=dot(N,E);if(vis<0.)N=-N;
   float f=relief;
   #if SURFACE==1
    if(gl_FrontFacing && f<.138)discard;
   #elif SURFACE==2
    if(f>=.138||!gl_FrontFacing)discard;
   #endif
   vec3 g=field(p/16.);
   #if SURFACE<=2
    vec3 b=field(p/562.),m=field(p/95.);
   #endif
   vec3 L=normalize(vec3(-.44,.78,.39));
   float rim0=pow(1.-clamp(abs(vis),0.,1.),2.);
   float inside=smoothstep(.555,.681,level);
   vec3 color=vec3(0.);float alpha=1.;
   float wide=1.-smoothstep(.2,.48,level);
   #if SURFACE==0 || SURFACE==1 || SURFACE==2
    float graininess=1.-smoothstep(220.,1600.,d);
    vec3 grainN=(b-.5)*.117+(m-.5)*.29+(g-.5)*.21;
    N=normalize(N+grainN*(.63+.59*graininess));
    float spec=pow(max(0.,dot(N,normalize(E+L))),32.);
    float soft=pow(max(0.,dot(N,normalize(E+vec3(.69,.31,.47)))),13.);
    float lit=dot(N,L)*.46+.54;
    float rim=pow(clamp(1.-dot(N,E),.0,1.),2.1);
    float granular=.41*b.x+.3*m.g+.29*g.z;
    float pixels=smoothstep(.61,.85,granular);
    float AO=.51+.49*smoothstep(.0,.91,f);
    float crown=smoothstep(.785,.996,f);
    vec3 amber=vec3(.82,.31,.05),honey=vec3(1.,.823,.401);
    vec3 cobalt=vec3(.085,.29,.315);
    #if SURFACE==0
     color=mix(vec3(.19,.049,.015),vec3(.852,.315,.049),lit);
     color+=vec3(.45,.659,.38)*pow(lit,5.);
     color+=vec3(.41,.364,.194)*(soft+spec*.8)+honey*(.48*rim0+.21*rim);
     color*=.62+.58*granular+.28*pixels;
     color+=vec3(.35,.8,.93)*picked*(rim0+.14);
     color=mix(color,vec3(.135,.354,.386)*(.64+.82*lit)+vec3(.28,.65,.7)*(rim+soft*.6+spec*.62),smoothstep(.32,.483,level));
     alpha=.178+.11*granular+rim0*.93+spec*.39+smoothstep(.256,.47,level)*.67;
     if(!gl_FrontFacing)alpha=.975;
    #else
     vec3 face=mix(vec3(.125,.041,.018),vec3(.73,.24,.055),pow(lit,1.22));
     vec3 internal=mix(vec3(.039,.11,.14),vec3(.67,.221,.042),.12+.78*lit);
     face=mix(face,internal,inside);
     color=mix(face*.71,face*1.11,granular);
     color+=amber*(.155+.26*lit)*crown;
     color+=honey*(rim*.34+rim0*.45+spec*.36+soft*.19+pixels*.32);
     color+=honey*(.11+.28*pow(max(0.,lit),4.))*crown;
     color+=(1.-lit)*(.32+.45*inside)*cobalt*(1.+rim0);
     color*=mix(.67,1.,AO)*(.82+.21*crown);
     color+=vec3(1.,.639,.155)*exp(-25.*(1.-f))*(.27+rim*.38);
     color+=vec3(.39,.75,.86)*inside*pow(max(0.,dot(N,normalize(E+vec3(.76,-.28,.27)))),9.)*.23;
     color*=1.-wide*.29;
     #if SURFACE==1
       // Opaque rear of this same folded surface plus the actual invaginations.
       // Only the near boundary gets the optical transparency pass below.
       if(gl_FrontFacing && f<.138)discard;
     #else
       if(f>=.138||!gl_FrontFacing)discard;
       alpha=clamp(.112+.49*rim0+spec*.26+smoothstep(.01,.138,f)*.8+smoothstep(.29,.5,level)*.835,0.,1.);
       color=mix(color,vec3(.71,.34,.11)*(.55+.6*lit)+honey*(.39*rim+.27*soft+.45*spec+.27*pixels),smoothstep(.36,.514,level));
     #endif
    #endif
    // Lipid-scale optical detail without a separate image or camera cut.
    float close=1.-smoothstep(68.,331.,d);
    vec3 surfaceGrain=field(p/41.);
    color*=.85+.22*surfaceGrain.y+.11*m.z;
    if(close>.004){
     vec2 st=(p.xy+vec2(.11,-.18)*p.z+.28*m.xz+.09*g.yx)/vec2(.86,.74);
     close*=1.-smoothstep(.59,1.52,abs(dFdx(st.x))+abs(dFdy(st.y)));
     vec2 xy=fract(st+vec2(.5*mod(floor(st.y),2.),0.))-.5;
     float kd=clamp(1.-dot(xy,xy)*4.,0.,1.);
     float sh=pow(max(0.,kd),.4)*(.75-.87*xy.x+.7*xy.y);
     color*=1.+close*(.52*sh-.29+.33*(g.y-.5));
     color+=vec3(.97,.89,.67)*pow(kd,6.)*close*.124;
    }
    // A lens effect, never a permanent hole through the envelope.
    #if SURFACE!=1
     alpha=clamp(alpha,0.,1.)*smoothstep(.36,11.,d);
    #endif
   #else
    float lit=dot(N,L)*.46+.54;
    float spec=pow(max(0.,dot(N,normalize(E+L))),18.);
    float rim=pow(clamp(1.-dot(N,E),0.,1.),2.);
    #if SURFACE==3
     color=mix(vec3(.049,.179,.221),vec3(.44,.888,.862),lit);
    #elif SURFACE==4
     color=mix(vec3(.22,.133,.066),vec3(.98,.81,.376),lit);
    #elif SURFACE==5
     color=mix(vec3(.16,.091,.088),vec3(.734,.357,.169),lit);
    #else
     color=mix(vec3(.07,.184,.174),vec3(.64,.848,.664),lit);
    #endif
    color=color*variation*(.82+.38*g.g)+vec3(.71,.904,1.)*(spec*.42+rim*.18);
   #endif
   float haze=1.-exp(-d/fogL);
   color=mix(color,fogC,haze);
   gl_FragColor=vec4(color,alpha);
  }`;
 const mat=kind=>new T.ShaderMaterial({defines:{SURFACE:kind},uniforms:u,vertexShader:vs,fragmentShader:fs,
  side:kind<2?T.DoubleSide:T.FrontSide,transparent:kind===0||kind===2,forceSinglePass:true,
  depthWrite:kind!==0&&kind!==2});
 // The profile is swept once along the whole tubule. In each pleat the
 // membrane doubles back on itself, with a narrow neck and a rounded ridge.
 const folds=[
  [-894,-1,.86,.27],[-805,1,.92,-.13],[-700,-1,1.05,.08],[-616,1,.88,.57],
  [-526,-1,.81,-.44],[-436,1,.76,.03],[-326,-1,.89,-.32],[-240,1,.726,.35],
  [-121,-1,.636,-.4],[-20,1,.69,.23],[76,-1,.918,.59],[181,1,.686,-.09],
  [310,-1,.86,.41],[398,1,.985,-.32],[506,-1,.97,.14],[614,1,.78,.12],
  [714,-1,.86,.05],[806,1,.95,.32],[907,-1,1.03,-.33]
 ].map(([x,s,h,w],i)=>({x,s,h,w,id:i,phi:ran(-2.2,2.2),width:ran(13,19)}));
 const half=1160,spacing=23;
 function centre(x){
   return 86*(x/1100)**2+39*sin(x*.0041)-30
 }
 function shape(x){
  const k=x/half;
  const r=sqrt(max(0,1-k**4));
  return r*(349+15*sin(x*.009-.24)+9*sin(x*.014+.7)+12*cos(x*.0066));
 }
 function surface(x,a,offset=0){
  const r=max(0,shape(x)-offset);
  const rad=r*(1+.035*sin(3*a+.005*x)+.018*sin(6*a-.009*x)+.009*cos(9*a+.019*x));
  return V(x,centre(x)+rad*sin(a),rad*.97*cos(a)+32*sin(x*.003))
 }
 function foldPoint(f,a,t,side,baseOffset){
   const b=sin(a)*f.s,c=cos(a);
   const v=S(.31,.715,b);
   const reach=t*v;
   const neck=f.x+baseOffset;
   const x=neck+v*(side-baseOffset)+reach*(f.w*46+12*sin(5*c+f.phi)+10*sin(4*t+2*c+f.phi));
   const w=surface(x,a,spacing);
   w.y-=f.s*reach*f.h*max(0,shape(x)-spacing)*(.91+.062*sin(6*c+f.phi)+.054*cos(3*c-f.phi))*pow(max(0,b),.62);
   w.z+=reach*6*sin(t*4+f.id+2*c);
   return [w,reach]
 }
 function bodyGeo(inner){
  const rings=[],N=86;
  const add=fn=>rings.push(fn);
  const edge=inner?half-1:half, off=inner?spacing:0;
  let previous=-edge;
  function regular(x){add(a=>[surface(x,a,off),0])}
  regular(-edge);
  function until(to){
   const steps=Math.ceil((to-previous)/11);
   for(let j=1;j<=steps;j++)regular(mix(previous,to,j/steps));
   previous=to
  }
  if(inner)for(const f of folds){
   until(f.x-40);
   const r=f.width;
   const path=[[-31,.004],[-22,.014],[-16,.031],[-12,.051],[-11,.085],[-11,.145],[-r*.87,.26],[-r,.38],[-r,.5],[-r,.62],[-r,.74],[-r,.83],[-r,.89],[-r,.94]];
   const prof=[...path];
   for(let i=1;i<12;i++){
    const a=pi*i/12;
    prof.push([-r*cos(a),.94+.06*sin(a)])
   }
   prof.push(...path.slice().reverse().map(([x,t])=>[-x,t]));
   prof.forEach(([x,t],k)=>add(a=>foldPoint(f,a,t,x,mix(-38,38,k/(prof.length-1)))));
   regular(f.x+40);previous=f.x+40
  }
  until(edge);
  const points=[],indices=[],depths=[];
  rings.forEach((fn,i)=>{
    for(let j=0;j<N;j++){
     const [q,t]=fn(TAU*j/N);points.push(...q.toArray());depths.push(t);
     if(!i)continue;
     const a=(i-1)*N+j,b=(i-1)*N+(j+1)%N;
     indices.push(a,a+N,b,b,a+N,b+N)
    }
  });
  const result=new T.BufferGeometry();
  result.setAttribute('position',new T.Float32BufferAttribute(points,3));
  result.setAttribute('depthRatio',new T.Float32BufferAttribute(depths,1));
  result.setIndex(indices);result.computeVertexNormals();result.computeBoundingSphere();
  return result
 }
 function layer(geom,kind,name,order){
  const o=new T.Mesh(geom,mat(kind));o.name=name;o.renderOrder=order;root.add(o);return o
 }
 const outer=layer(bodyGeo(false),0,'Outer membrane',7);
 const innerGeo=bodyGeo(true);
 const inner=layer(innerGeo,1,'Inner boundary and cristae',0);
 const lightPass=innerGeo.clone(),ids=[],pick=innerGeo.index.array,depth=innerGeo.attributes.depthRatio.array;
 for(let i=0;i<pick.length;i+=3){
   const a=pick[i],b=pick[i+1],c=pick[i+2];
   if(min(depth[a],depth[b],depth[c])<=.14)ids.push(a,b,c)
 }
 lightPass.setIndex(ids);
 layer(lightPass,2,'Inner boundary · optical pass',6);
 const detail=new T.Group();root.add(detail);
 const parts=[[],[],[],[]];
 function bead(type,q,scale){parts[type].push([q,scale])}
 // Matrix-facing rows of dimers at the curved crista ridges, not in the lumen.
 if(dimers)for(const f of folds){
  const count=Math.floor(shape(f.x)*.94/17);
  for(let i=-count;i<=count;i++){
   const a=f.s*pi/2+i*17/(shape(f.x)-spacing);
   const tip=foldPoint(f,a,1,0,0)[0];
   for(const side of [-1,1]){
    const up=V(side*.44,-f.s,0).normalize();
    const foot=tip.clone().add(V(side*5.6,.6*f.s,0));
    const head=foot.clone().addScaledVector(up,10);
    bead(1,foot,2.52);bead(1,foot.clone().addScaledVector(up,3.8),2.52);
    bead(0,head,4.76);
    if(f.x>=-135&&f.x<210){
     for(let j=0;j<6;j++){
      const ax=j*TAU/6;
      bead(j%2?0:3,head.clone().add(V(3.2*cos(ax),.9*sin(ax*3),3.2*sin(ax))),2.55)
     }
    }
   }
  }
  for(let i=0;i<76;i++){
   const s=rnd()>.5?1:-1,t=ran(.17,.921),a=f.s*pi/2+ran(-.81,.81);
   const q=foldPoint(f,a,t,s*f.width,0)[0];
   bead(2,q,ran(2.5,6.1));if(i%2)bead(2,q.clone().add(V(s*3,1,1)),2.78)
  }
 }
 parts.forEach((ls,i)=>{
  if(!ls.length)return;
  const mesh=new T.InstancedMesh(new T.SphereGeometry(1,i===0?8:6,i===0?5:4),mat(3+i),ls.length),M=new T.Matrix4();
  ls.forEach(([p,r],j)=>mesh.setMatrixAt(j,M.makeScale(r,r,r).setPosition(p)));
  mesh.name=['F1 heads','Stalks','Membrane protein detail','F1 detail'][i];
  detail.add(mesh)
 });
 // The small decorations here denote proteins. They are illustrative,
 // not an atom-by-atom reconstruction or a specific metabolic state.
 const inter=new T.Group(),matrix=new T.Group();root.add(inter,matrix);
 const bit=(arr,q,r)=>arr.push([q,r]);
 function granules(arr,kind,parent,quality=6){
   const geo=new T.SphereGeometry(1,quality,Math.floor(quality*.67));
   const obj=new T.InstancedMesh(geo,mat(kind),arr.length),M=new T.Matrix4();
   arr.forEach(([q,r],i)=>obj.setMatrixAt(i,M.makeScale(r,r,r).setPosition(q)));
   parent.add(obj)
 }
 const ad=[],ch=[],matdots=[];
 for(let i=0;i<148;i++){
  const x=ran(-580,0),a=ran(-.32,.32),inner=i%2;
  const p=surface(x,a,inner?spacing:0);
  if(abs(p.y+70)<9&&x<-336)continue;
  const R=inner?ran(1.7,3.8):ran(2.2,3.1);
  for(let j=0;j<13;j++){
   const h=TAU*j/13,r=R*ran(.77,1.08);
   bit(ch,p.clone().add(V(r*cos(h),r*sin(h),ran(-.9,.9))),ran(.72,1.5))
  }
 }
 for(let i=0;i<105;i++){
  const p=surface(ran(-450,-135),ran(-.21,.21),ran(4,17));
  if(abs(p.y+70)<8&&p.x<-340)continue;
  bit(ad,p,ran(.61,1.2));
  for(let j=0;j<7;j++)bit(ad,p.clone().add(V(ran(-.89,.89),ran(-.88,.88),ran(-.88,.88))),ran(.38,.76))
 }
 for(let i=0;i<790;i++){
   const p=V(ran(-540,800),ran(-244,186),ran(-262,276));
   if(abs(p.y+20)<40&&p.z>=14&&p.x<160)continue;
   bit(matdots,p,ran(.7,1.95))
 }
 granules(ad,4,inter,8);granules(ch,5,inter,8);granules(matdots,6,matrix,6);
 // Local pose, not tied to a particular host cell. Columns are depth, X/Y/Z,
 // yaw toward +X, pitch, roll, distance to focal plane and optical attenuation.
 const x0=-389;
 const entryZ=x=>surface(x,0).z,entryY=x=>centre(x);
 const path=[
  [0,-218,241,3580,.226,-.064,-.288,3510,7580],
  [.11,-245,177,2730,.09,-.063,-.216,2560,6200],
  [.21,-246,92,1680,.085,-.073,-.158,1480,4500],
  [.3,-307,24,923,.083,-.085,-.086,667,2870],
  [.385,-385,-46,531,.19,-.06,-.024,250,1330],
  [.446,-433,entryY(-433),entryZ(-433)+61,.724,.015,0,118,680],
  [.491,-413,entryY(-413),entryZ(-413)+11,1.112,.044,-.08,69,383],
  [.539,x0,entryY(x0),entryZ(x0)-11.1,1.50,.01,-.062,61,270],
  [.575,-361,entryY(-361),entryZ(-361)-18.9,1.19,.022,-.026,72,304],
  [.62,-329,entryY(-329),entryZ(-329)-46,.98,.014,-.065,162,526],
  [.692,-224,-65,183,1.12,-.008,-.064,278,581],
  [.765,-151,-24,132,1.25,.04,-.032,236,591],
  [.865,-94,-18,91,1.226,-.055,.052,196,478],
  [1,-44,-25,37,1.152,-.211,.094,153,385]
 ];
 function pose(t){
   t=max(0,min(1,t));
   let i=0;while(i<path.length-2&&t>path[i+1][0])i++;
   const a=path[i],b=path[i+1],h=b[0]-a[0],x=(t-a[0])/h;
   const arr=a.map((m,j)=>{
    const val=k=>path[k][j];
    const d=k=>(val(k+1)-val(k))/(path[k+1][0]-path[k][0]);
    function tangent(k){
     if(k===0)return d(0);
     if(k===path.length-1)return d(k-1);
     const l=d(k-1),r=d(k);return l*r>0?2*l*r/(l+r):0
    }
    return mix(m,b[j],x*x*(3-2*x))+h*x*(1-x)*((1-x)*tangent(i)-x*tangent(i+1));
   });
   const [,x0,y,z,yaw,pitch,roll,focus,haze]=arr;
   return {position:V(x0,y,z),rotation:new T.Quaternion().setFromEuler(new T.Euler(pitch,-yaw,roll,'YXZ')),focus,haze}
 }
 function update({depth,highlight=0,fogColor,fogDistance}){
   u.level.value=depth;u.picked.value=highlight;
   if(fogColor)fog.setRGB(fogColor.r??fogColor.x,fogColor.g??fogColor.y,fogColor.b??fogColor.z);u.fogL.value=fogDistance??pose(depth).haze;
   detail.visible=dimers&&depth>.49;
   inter.visible=depth>.29&&depth<.69;
   matrix.visible=depth>.53;
 }
 function dispose(){
  const geometries=new Set();root.traverse(o=>{if(o.isMesh){geometries.add(o.geometry);o.material.dispose();if(o.isInstancedMesh)o.dispose()}});
  geometries.forEach(o=>o.dispose());if(!grain)u.grain.value.dispose();root.removeFromParent()
 }
 return {root,outer,inner,detail,pose,update,dispose,surface,folds:folds.length}
}
