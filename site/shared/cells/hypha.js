import * as T from '../../engine/three.module.min.js';
import {sequence} from './optics.js';
import {eukaryote} from './eukaryote.js';
import {timeSlice} from './assembly.js';

const {sin,cos,hypot,PI,max,min}=Math,tau=2*PI;
const V=(...a)=>new T.Vector3(...a);
const septum=-4.53;
const centerY=x=>.16*sin(x*.55), centerZ=x=>.08*cos(x*.8);
const radius=x=>2.30+.055*sin(1.7*x)+.08*cos(.97*x)-.095*max(0,x-3);
const dome=5.45,apex=radius(dome);
function blend(a,b,w){
  const k=max(w-Math.abs(a-b),0);
  return min(a,b)-k*k/(4*w);
}

// The apical compartment continues to the left past a perforated septum.
// Blend the clamp bridge into the shaft so it has a lumen and a single
// continuous outer surface, including both joins to the main hypha.
function field(x,y,z,u=min(x,dome),cy=centerY(u),cz=centerZ(u),r=radius(u)){
  const d=hypot(x-u,y-cy,z-cz)-r;
  const shaft=-blend(-d,x+7.35,.27);
  const bridge=hypot(hypot(x-septum,max(0,y-1.92))-1.65,z-.3,min(0,y-1.92))-.54;
  return blend(shaft,bridge,.32)+.018*sin(3*x+2*z)*sin(2*y+z)+.009*cos(5.1*y+4.4*z);
}

// Surface nets. A single shared vertex per intersected cube keeps the
// branch junction smooth. Normals point towards increasing field values.
async function envelope(pause){
  const h=.11,nx=143,ny=67,nz=53,plane=nx*ny;
  const f=new Float32Array(plane*nz),index=new Uint32Array(f.length);
  const points=[],faces=[],normals=[],strides=[1,nx,plane];
  const corner=[0,1,nx,nx+1,plane,plane+1,plane+nx,plane+nx+1];
  for(let i=0;i<nx;i++){
    if(i%4===0)await pause();
    const x=i*h-7.7,u=min(x,dome),cy=centerY(u),cz=centerZ(u),r=radius(u);
    for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)
      f[i+nx*j+plane*k]=field(x,j*h-2.85,k*h-2.85,u,cy,cz,r);
  }
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0,q=k*plane+j*nx;i<nx-1;i++,q++){
    if(!i&&!j)await pause();
    let mask=0;
    for(let b=0;b<8;b++)if(f[q+corner[b]]<0)mask|=1<<b;
    if(mask===0||mask===255)continue;
    let x=0,y=0,z=0,n=0;
    for(let b=0;b<7;b++)for(let axis=1;axis<=4;axis*=2){
      if((b&axis)||!(((mask>>b)^(mask>>(b+axis)))&1))continue;
      const a=f[q+corner[b]],t=a/(a-f[q+corner[b+axis]]);
      n++;
      x+=(b&1)+(axis===1?t:0);
      y+=((b>>1)&1)+(axis===2?t:0);
      z+=((b>>2)&1)+(axis===4?t:0);
    }
    x=h*(i+x/n)-7.7;y=h*(j+y/n)-2.85;z=h*(k+z/n)-2.85;
    const a=index[q]=points.length/3,eps=.01;
    points.push(x,y,z);
    const normal=V(field(x+eps,y,z)-field(x-eps,y,z),field(x,y+eps,z)-field(x,y-eps,z),
      field(x,y,z+eps)-field(x,y,z-eps)).normalize();
    normals.push(normal.x,normal.y,normal.z);
    for(let k=0;k<3;k++){
      if(!((mask^(mask>>(1<<k)))&1))continue;
      const u=strides[(k+1)%3],v=strides[(k+2)%3],b=index[q-u],c=index[q-u-v],d=index[q-v];
      if(mask&1)faces.push(a,b,c,a,c,d);
      else faces.push(a,d,c,a,c,b);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geo.setIndex(faces);
  return geo;
}

export async function hypha(id,inside,exterior,pause=timeSlice()){
  const random=sequence(87381),kit=await eukaryote('er',pause),skin=await envelope(pause);
  await pause();
  const parts=[],cycles=[],stamp=new T.Object3D(),paint=new T.Color();
  const material=(color,opacity=1,extra={})=>new T.MeshStandardMaterial({
    color,roughness:.52,opacity,transparent:opacity<1,depthWrite:opacity===1,...extra
  });
  const put=(group,mesh,p,scale=1)=>{
    mesh.position.copy(p);
    if(typeof scale==='number')mesh.scale.setScalar(scale);else mesh.scale.copy(scale);
    group.add(mesh);
    return mesh;
  };
  const group=(parent,p=V())=>put(parent,new T.Group(),p);
  const sphere=new T.SphereGeometry(1,32,20);
  function balls(parent,n,mat,detail=1){
    const cloud=new T.InstancedMesh(new T.IcosahedronGeometry(1,detail),mat,n);
    cloud.frustumCulled=false;
    parent.add(cloud);
    return (i,p,r,color)=>{
      stamp.position.copy(p);
      stamp.scale.setScalar(r);
      stamp.updateMatrix();
      cloud.setMatrixAt(i,stamp.matrix);
      if(color&&cloud.instanceMatrix.version===0)cloud.setColorAt(i,paint.setHex(color));
      if(i===n-1)cloud.instanceMatrix.needsUpdate=true;
    };
  }
  function cable(parent,curve,steps,r,mat,sides=7){
    const mesh=new T.Mesh(new T.TubeGeometry(curve,steps,r,sides),mat);
    parent.add(mesh);
    return mesh;
  }
  function population(label,objects,base=0){
    parts.push({label,part:objects[0].userData.part,set(f){
      const count=f>0?base+Math.round((objects.length-base)*f):0;
      objects.forEach((g,i)=>g.visible=i<count);
    }});
  }
  function direction(){
    const a=tau*random(),z=2*random()-1,r=Math.sqrt(1-z*z);
    return V(r*cos(a),r*sin(a),z);
  }

  // Chitin/glucan wall, thinner at the growing tip. Microfibrils are
  // short intersecting strands woven through the matrix.
  const wall=skin.clone(),{position,normal}=wall.attributes,p=V(),n=V();
  const colors=[];
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i);n.fromBufferAttribute(normal,i);
    const w=1-.6*T.MathUtils.smoothstep(p.x,5,7.6);
    p.addScaledVector(n,w*(.119+.025*random()));
    position.setXYZ(i,p.x,p.y,p.z);
    const a=.67+.33*random();
    colors.push(a,.88*a,.75*a);
  }
  wall.setAttribute('color',new T.Float32BufferAttribute(colors,3));wall.computeVertexNormals();
  const sheath=new T.Mesh(wall,material(0xffdfa1,.14,{vertexColors:true}));
  exterior.add(sheath);
  const fibres=[];
  for(let i=0;i<1900;i++){
    if(i%512===0)await pause();
    const x=-7.19+random()*14.48,a=tau*random(),speed=random()*.48-.24;
    const length=.28+1.39*random();
    const first=fibres.length;
    for(let j=0;j<=10;j++){
      const u=j/10,b=a+speed*2*u+.009*sin(7*u+i);
      const q=x+u*length*(i%2===0?-1:1);
      const r=Math.sqrt(max(0,radius(min(q,dome))**2-max(0,q-dome)**2));
      if(q< -7.24||r<.37)break;
      const y=centerY(min(q,dome))+r*cos(b),z=centerZ(min(q,dome))+r*sin(b);
      if(field(q,y,z)<-.045)break;
      const s=.097*(1-.64*T.MathUtils.smoothstep(q,5,7.6));
      n.set(max(0,q-dome),r*cos(b),r*sin(b)).normalize();
      p.set(q,y,z).addScaledVector(n,s);
      if(j>1)fibres.push(...fibres.slice(-3));
      fibres.push(p.x,p.y,p.z);
    }
    if(fibres.length-first<6)fibres.length=first;
  }
  // Fibres crossing the clamp wrap around its minor circumference.
  for(let i=0;i<220;i++){
    const a=PI*random(),b=tau*random(),twist=5*random()-2.5;
    for(let j=0;j<14;j++){
      const u=a+.027*j,v=b+twist*j/14;
      const r=1.65+.643*cos(v);
      const x=septum+r*cos(u),y=1.92+r*sin(u),z=.3+.643*sin(v);
      if(field(x,y,z)<.06)break;
      if(j>1)fibres.push(...fibres.slice(-3));
      fibres.push(x,y,z);
    }
    if(fibres.length%6)fibres.length-=3;
  }
  // Randomise segments so lower densities still cover the whole wall.
  for(let i=fibres.length-6;i>0;i-=6){
    const j=6*Math.floor(random()*(i/6+1));
    for(let k=0;k<6;k++)[fibres[i+k],fibres[j+k]]=[fibres[j+k],fibres[i+k]];
  }
  const fiberMesh=new T.BufferGeometry();
  fiberMesh.setAttribute('position',new T.Float32BufferAttribute(fibres,3));
  const chitin=new T.LineSegments(fiberMesh,new T.LineBasicMaterial({
    color:0xffe6bc,transparent:true,opacity:.105,depthWrite:false
  }));
  exterior.add(chitin);
  parts.push({label:'Волокна стенки',fixed:.54,set(f){
    chitin.visible=sheath.visible=f>0;
    fiberMesh.setDrawRange(0,2*Math.round(f*fibres.length/6));
  }});

  // Dolipore with a swollen lip and paired, perforated septal pore caps.
  await pause();
  const sept=group(inside,V(septum,centerY(septum),centerZ(septum)));
  const lip=[[.125,-.09],[.145,-.232],[.25,-.28],[.345,-.173],[.42,-.10],[1.99,-.072],
    [2.225,-.156],[2.225,.156],[1.99,.072],[.42,.10],[.345,.173],[.25,.28],[.145,.232],[.125,.09],[.125,-.09]];
  const plate=new T.LatheGeometry(lip.map(([r,y])=>new T.Vector2(r,y)),96);
  plate.rotateZ(PI/2);
  // A shallow, irregular curve where the septum meets the lateral wall.
  const profile=plate.attributes.position;
  for(let i=0;i<profile.count;i++){
    p.fromBufferAttribute(profile,i);
    profile.setX(i,p.x+(.10*sin(2*p.y+p.z)+.065*sin(3*p.z-p.y))*
      T.MathUtils.smoothstep(hypot(p.y,p.z),.43,2.1));
  }
  plate.computeVertexNormals();
  sept.add(new T.Mesh(plate,material(0xdcae89,.87,{side:T.DoubleSide})));
  sept.children[0].userData.fieldSurface=true;
  const cap=material(0xa286bd,.78,{side:T.DoubleSide});
  for(const sign of [-1,1]){
    const dome=new T.SphereGeometry(.61,36,16,0,tau,0,PI*.48);
    const ids=dome.index.array;
    dome.setIndex(Array.from(ids).filter((_,i)=>Math.floor(i/6)%3!==0||Math.floor(i/216)%3!==1));
    dome.scale(1,.68,1);dome.rotateZ(-sign*PI/2);
    put(sept,new T.Mesh(dome,cap),V(.23*sign));
  }
  // Mitotic clamp partition separates the bridge from the new apical compartment.
  const plug=put(inside,new T.Mesh(sphere,material(0xe4caa2,.68)),V(septum+1.583,2.38,.3),V(.509,.075,.509));
  plug.rotation.z=.281;
  const transit=balls(sept,12,material(0x7af6e7)),pore=V();
  cycles.push(t=>{
    for(let i=0;i<12;i++){
      const u=(t*.41+i*.079)%1;
      transit(i,pore.set((2*u-1)*(i%2?1:-1),.072*sin(5*i+2*u),.064*cos(i+u)),.031*sin(PI*u));
    }
  });

  // One dikaryotic compartment, with an older and more vacuolated segment behind.
  const nuclei=[[-2.36,.41,-.14],[.52,-.17,.085]].map(([x,y,z],i)=>{
    const g=put(inside,kit.nucleus(),V(x,y,z),.91);
    g.rotation.set(.16,.3,i?2.75:-.4);
    cycles.push(t=>{
      g.position.set(x+.047*sin(.59*t+i),y+.046*cos(.47*t+i),z+.033*sin(.43*t+i));
      g.rotation.y=.3+.1*sin(.39*t+i);
    });
    return g;
  });
  parts.push({label:'Оболочки ядер и ЭПС',part:'nucleus',fixed:1,set:kit.nuclearOpacity});
  const mitos=[[-2.95,-1.62,.39,.87,.12],[2.61,1.30,.42,.81,.62],[4.15,-1.04,-.43,.95,-.49],
    [-.24,1.57,.79,.72,-.28],[-5.65,-1.23,-.33,.75,.14],[.22,-1.54,.71,.68,-.08],
    [1.73,.54,-1.18,.68,.78],[-2.61,.38,-1.57,.63,.1],[4.25,.40,1.09,.75,-.3],
    [-5.91,1.19,.47,.68,-.32]].map(([x,y,z,size,a],i)=>{
    const g=put(inside,kit.mito(),V(x,y,z),size);
    g.rotation.set(.5*i,.1*cos(i),a);
    cycles.push(t=>{
      const phase=t*.96+i*2.35;
      g.position.set(x+.157*sin(phase),y+.068*cos(phase),z+.053*sin(phase*.7));
      g.rotation.z=a+.13*sin(.68*phase);
    });
    return g;
  });
  population('Митохондрии',mitos,2);
  const golgi=[[2.53,.14,.53],[-1.28,-1.32,-.36],[3.46,-.65,.85]].map(([x,y,z],i)=>{
    const g=put(inside,kit.golgi(),V(x,y,z),.595);
    g.rotation.set(.72,.31,-1.1-.27*i);
    return g;
  });
  population('Аппарат Гольджи',golgi,1);

  // Older vacuoles are larger. Young vacuoles in the growing compartment
  // have tubular extensions and a mobile population of intraluminal vesicles.
  const vacMat=material(0x4ab4bc,.36,{side:T.DoubleSide}),inclusionMat=material(0x84e8dc,.76);
  const vacuoles=[[-6.06,.02,.08,.92,.79,.69],[3.64,.52,-.30,.72,.54,.48],
    [-6.30,-1.10,.96,.58,.47,.51],[-5.83,.77,-.98,.83,.44,.47],
    [2.26,-.97,-.76,.49,.32,.38]].map(([x,y,z,a,b,c],i)=>{
    const g=group(inside,V(x,y,z));
    put(g,new T.Mesh(sphere,vacMat),V(),V(a,b,c));
    const contents=balls(g,31,inclusionMat);
    for(let j=0;j<31;j++){
      const d=direction().multiplyScalar(.77*Math.cbrt(random()));
      contents(j,d.multiply(V(a,b,c)),.018+.056*random());
    }
    const s=i===1?1:-1;
    cable(g,new T.CatmullRomCurve3([V(s*.71*a,.14,.12),V(s*a,.21,.23),
      V(s*(a+.19),.17,.29),V(s*(a+.28),.25,.25)]),16,.055,vacMat);
    cycles.push(t=>{
      g.position.y=y+.046*sin(.81*t+i);
      const pulse=1+.047*cos(.68*t+i);
      g.scale.set(pulse,1/pulse,1);
    });
    return g;
  });
  for(const v of vacuoles)v.userData.part='vacuole';
  population('Вакуоли',vacuoles,1);

  // Exclude the enclosed volumes of organelles, the dolipore and the
  // vesicle supply centre from the soluble cytoplasm.
  const reserved=[...nuclei,...mitos,...golgi,...vacuoles].map(g=>{
    g.updateMatrix();
    const inverse=g.matrix.clone().invert();
    const sizes=mitos.includes(g)?V(1.19,.47,.48):golgi.includes(g)?V(1.19,.77,.71):
      vacuoles.includes(g)?g.children[0].scale.clone().multiplyScalar(1.12):V(1.11,1.12,1.11);
    return [inverse,sizes];
  });
  function site(size){
    for(let i=0;i<1000;i++){
      const x=random()*14.75-7.35,y=7*random()-2.6,z=5.2*random()-2.6;
      if(field(x,y,z)>-size-.08||Math.abs(x-septum)<.16+size&&y<2.5)continue;
      if(x>5.69&&hypot(y,z)<.71+size)continue;
      const pos=V(x,y,z);
      if(reserved.some(([inverse,r])=>{
        p.copy(pos).applyMatrix4(inverse);
        return (p.x/(r.x+size))**2+(p.y/(r.y+size))**2+(p.z/(r.z+size))**2<1;
      }))continue;
      return pos;
    }
    throw Error('Hyphal cytoplasm is full');
  }
  const free=[];
  for(let i=0;i<5800;i++){
    if(i%1024===0)await pause();
    free.push(...site(.018).toArray());
  }
  kit.free(inside,free);
  parts.push({label:'Рибосомы 80S',part:'ribosome',set:f=>kit.ribosomes(f)});
  const peroxides=group(inside),perox=balls(peroxides,36,material(0xc5df9b,.67),2);
  const enzymes=balls(peroxides,36*23,material(0x7d9d59),0);
  for(let i=0;i<36;i++){
    const r=.084+.098*random(),q=site(r);
    perox(i,q,r);
    for(let j=0;j<23;j++)
      enzymes(i*23+j,direction().multiplyScalar(.86*r*Math.cbrt(random())).add(q),.12*r);
  }
  peroxides.children[0].userData.part='peroxisome';
  parts.push({label:'Пероксисомы',part:'peroxisome',set(f){
    const count=Math.round(36*f);
    peroxides.children[0].count=count;peroxides.children[1].count=count*23;
  }});
  const glycogen=group(inside),bead=balls(glycogen,96*25,material(0xe4bc72),0);
  for(let i=0;i<96;i++){
    const q=site(.081);
    for(let j=0;j<25;j++)bead(25*i+j,direction().multiplyScalar(.064*Math.cbrt(random())).add(q),.018);
  }
  parts.push({label:'Гликоген',set(f){glycogen.children[0].count=25*Math.round(f*96)}});

  // Longitudinal microtubules carry anterograde and retrograde traffic.
  // Vesicles accumulate in the Spitzenkörper, then fan out along short
  // actin cables to fuse with different points of the expanding apex.
  await pause();
  const rails=group(inside),cargo=group(inside),source=V(6.11,centerY(dome),centerZ(dome));
  const track=material(0x60bfc5,.57),actin=material(0xf2ab93,.48);
  const streams=[];
  for(let i=0;i<8;i++){
    const path=[];
    for(let j=0;j<=16;j++){
      const x=-4+10.06*j/16,theta=i*tau/8+.43*sin(x*.77+i)+.22*x;
      const r=(1.68+.13*sin(x*1.35+i))*(1-.89*T.MathUtils.smoothstep(x,4.14,6.12));
      path.push(V(x,centerY(x)+r*cos(theta),centerZ(x)+r*sin(theta)));
    }
    const curve=new T.CatmullRomCurve3(path);
    cable(rails,curve,82,.013,track);
    streams.push(curve);
  }
  rails.userData.part='microtubule';
  rails.userData.anchors=streams.flatMap(curve=>curve.getPoints(9));
  parts.push({label:'Цитоскелет',part:'microtubule',fixed:.72,set(f){
    track.opacity=.74*f;actin.opacity=.63*f;rails.visible=f>0;
  }});
  const vesicle=material(0xffffff,.91,{roughness:.27});
  const transport=balls(cargo,48,vesicle,2);
  cargo.children[0].userData.part='vesicle';
  const cloud=balls(cargo,195,vesicle);
  const release=balls(cargo,28,vesicle,2);
  const gold=0xffac5f,rose=0xff8375,mint=0x8cdfeb;
  const secretions=group(exterior);
  const enzyme=balls(secretions,28*3,material(0xffc475,.93));
  const stock=Array.from({length:195},()=>direction().multiplyScalar(.48*Math.cbrt(random())));
  const outlets=Array.from({length:28},(_,i)=>{
    const a=2.4*i,b=1.36*Math.sqrt((i+.5)/28);
    const dir=V(cos(b),sin(b)*cos(a),sin(b)*sin(a));
    const end=V(dome,centerY(dome),centerZ(dome)).addScaledVector(dir,apex-.014);
    const curve=new T.QuadraticBezierCurve3(source,end.clone().addScaledVector(dir,-.48),end);
    cable(rails,curve,19,.008,actin,5);
    return {curve,dir};
  });
  const matrix=V();
  cycles.push(t=>{
    for(let i=0;i<48;i++){
      const reverse=i%4===0,u=(t*(.13+.024*sin(i))+.618*i)%1;
      const curve=streams[i%8],f=reverse?1-u:u;
      curve.getPointAt(f,matrix);
      matrix.y+=.072*cos(i);matrix.z+=.072*sin(i);
      transport(i,matrix,(reverse?.072:.083)*min(1,12*u,12-12*u),reverse?mint:gold);
    }
    for(let i=0;i<195;i++){
      matrix.copy(source).add(stock[i]);
      matrix.x+=.057*cos(2*t+i);matrix.y+=.063*sin(1.7*t+3.1*i);matrix.z+=.056*cos(1.3*t+i);
      cloud(i,matrix,.047+.014*sin(i*1.71),i%3?rose:gold);
    }
    for(let i=0;i<28;i++){
      const {curve,dir}=outlets[i];
      const u=(t*(.41+.09*cos(i))+.618*i)%1,f=min(1,u/.69);
      curve.getPoint(f,matrix);
      release(i,matrix,.076*min(1,f*7,(1-f)*11),i%3?gold:rose);
      // A fusing vesicle discharges soluble cargo through the porous wall.
      for(let j=0;j<3;j++){
        const d=max(0,(u-.67)/.33);
        matrix.copy(curve.v2).addScaledVector(dir,.056+d*(.26+.098*j));
        matrix.y+=d*.13*sin(j*2.1+i);matrix.z+=d*.13*cos(j*2.1+i);
        enzyme(3*i+j,matrix,.036*min(1,8*d,3-3*d));
      }
    }
  });
  parts.push({label:'Секреторные пузырьки',set(f){
    const [transit,stock,flow]=cargo.children;
    transit.count=Math.round(48*f);stock.count=Math.round(195*f);flow.count=Math.round(28*f);
    secretions.children[0].count=3*flow.count;
  }});
  return {skin,wallSurface:wall,radius:7.61,width:2.37,parts,update(t){
    for(const run of cycles)run(t);
    kit.update(t);
  }};
}
