import * as T from '../../engine/three.module.min.js';
import {sequence} from './optics.js';
import {plasmidAxis} from './microstructure.js';
import {timeSlice} from './assembly.js';

// Half length and transverse radius in μm. Vegetative specimens.
// The wall is outside the camera's target, the plasma membrane.
const profiles={
  taiga:{length:1.52,r:.48,wall:.034,coat:0x9be0cd,cytosol:0x234750,dna:0xffae86,seed:1973},
  salinarum:{length:1.21,r:.39,wall:.015,coat:0xf78aa1,cytosol:0x622b4f,dna:0xffbd9a,seed:5234,archaea:true},
  magadi:{length:1.61,r:.44,wall:.015,coat:0xf4a469,cytosol:0x672c43,dna:0xffd798,seed:5344,archaea:true},
  ocean:{length:.76,r:.46,wall:.029,coat:0x78cad8,cytosol:0x134151,dna:0xc2acf9,seed:8153}
};
const {cos,sin,PI,sqrt,abs,min,max}=Math,tau=2*PI;
const v=(...p)=>new T.Vector3(...p);
const east=v(1,0,0),identity=new T.Quaternion(),m=new T.Matrix4(),unit=v(1,1,1);
const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const phong=(color,options)=>new T.MeshPhongMaterial({color,specular:0x474350,shininess:26,...options});
function add(group,geometry,material){
  const mesh=new T.Mesh(geometry,material);
  group.add(mesh);
  return mesh;
}
function batch(group,geometry,count,color=0xffffff){
  const mesh=new T.InstancedMesh(geometry,phong(color),count);
  group.add(mesh);
  mesh.frustumCulled=false;
  return mesh;
}
function place(mesh,i,p,size,rotation=identity){
  const scale=typeof size==='number'?unit.setScalar(size):size;
  mesh.setMatrixAt(i,m.compose(p,rotation,scale));
}
function strand(group,points,r,color,closed=false){
  const path=new T.CatmullRomCurve3(points,closed);
  const count=points.length*(closed?6:2);
  path.arcLengthDivisions=count*2;
  return add(group,new T.TubeGeometry(path,count,r,closed?12:7,closed),phong(color));
}

// The surface chart is parameterized by distance along a meridian. Keep
// wall, tracks, membrane and the anchor points of motile filaments aligned.
function capsule({length,r}){
  const half=length-r,extent=half+PI*r/2;
  function point(s,a,d=0){
    const phi=max(0,abs(s)-half)/r;
    const bulge=1+.016*cos(8*s+3*a)*cos(phi)+.014*sin(13*s-4*a)*cos(phi);
    const radius=(r*bulge+d)*cos(phi);
    return v(Math.sign(s)*(min(half,abs(s))+(r*bulge+d)*sin(phi)),
      radius*cos(a)+.03*sin(2.4*s),radius*sin(a));
  }
  function shell(d){
    const p=[],indices=[],uv=[],rows=128,cols=80;
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const s=(2*i/rows-1)*extent,a=tau*j/cols;
      p.push(...point(s,a,d).toArray());
      uv.push(s*Math.round(tau*r/.25)/(tau*r),j/cols*Math.round(tau*r/.25));
      const k=i*(cols+1)+j;
      if(i<rows&&j<cols)indices.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();
    return g;
  }
  return {point,shell,half,extent};
}

// An S-layer lattice, peptidoglycan fibres and the cyanobacterial outer
// membrane have different textures even when viewed close to the wall.
function coatMap(id,random){
  const size=256,pixels=new Uint8Array(size*size*4);
  const wrap=t=>t-Math.round(t);
  for(let i=0;i<size*size;i++){
    const u=i%size/size,v=Math.floor(i/size)/size;
    const grain=random(),w=sin(tau*(u*2+v))*.07;
    let a;
    if(profiles[id].archaea){
      const y=14*v,x=12*u+Math.round(y)*.5;
      const r=Math.hypot(wrap(x),.87*wrap(y));
      a=.2+.8*Math.exp(-((r-.32)**2)/.011);
    }else if(id==='taiga'){
      const fibre=wrap(18*u+w+.05*sin(6*tau*v)+grain*.1);
      const knot=wrap(9*v+u+.1*sin(3*tau*u));
      a=.2+.7*Math.exp(-fibre*fibre*14)+.2*Math.exp(-knot*knot*55);
    }else a=.55+.13*sin(tau*(3*v+u))*.5+.32*grain;
    const l=165+64*a+20*grain;
    pixels.set([l,l,l,Math.min(255,255*a)],i*4);
  }
  const map=new T.DataTexture(pixels,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipMapLinearFilter;
  map.needsUpdate=true;
  return map;
}

function filaments(c){
  const {id,exterior,point,half,extent,wall,random,parts,animate}=c;
  const archaeon=c.archaea,n=id==='magadi'?3:archaeon?4:8;
  const motors=batch(exterior,new T.SphereGeometry(1,12,8),n,archaeon?0xfda79e:0xe9c08f);
  motors.material.transparent=true;
  const tails=series(n,i=>{
    // Peritrichous flagella on B. subtilis and polar archaella.
    const a=2.4*i,s=archaeon?-extent+.07+.02*i:half*(1.73*((i*5)%n)/(n-1)-.91);
    const base=point(s,a,wall);
    const dir=v(archaeon?-1:-1.35+.63*sin(7*i),cos(a),sin(a));
    if(archaeon)dir.set(-1,.11+.11*cos(a),.18*sin(a));
    const q=new T.Quaternion().setFromUnitVectors(east,dir.normalize());
    const axis=new T.Group();
    exterior.add(axis);axis.quaternion.copy(q);axis.position.copy(base);
    place(motors,i,base,v(.026,.017,.017),q);
    const len=(archaeon?2.45:3.64)*(.8+.35*random());
    const points=series(93,k=>{
      const x=len*k/92,phase=(archaeon?13:8)*x+i;
      const amp=(archaeon?.086:.123)*(1-Math.exp(-4*x));
      return v(x,amp*cos(phase),amp*sin(phase));
    });
    const tail=strand(axis,points,archaeon?.006:.01,archaeon?0xff94ac:0x79c4bc);
    tail.userData.part=archaeon?'archaellum':'flagellum';
    tail.userData.anchors=[points[1],points[6],points[12],points[24],points[36]];
    tail.material.transparent=true;
    tail.material.emissive.setHex(archaeon?0x320f20:0x0d2928);
    return tail;
  });
  parts.push({label:archaeon?'Археллумы':'Жгутики',part:archaeon?'archaellum':'flagellum',set(f){
    motors.count=Math.round(f*n);
    tails.forEach((tail,i)=>tail.visible=i<motors.count);
  }});
  let time=0,last=0;
  animate.push(t=>{
    time+=(t-last)*c.drive;last=t;
    tails.forEach((tail,i)=>tail.rotation.x=time*(3.7+.15*i)+i)
  })
}

function chromosome(c){
  const {id,inside,dna,parts,length,r,random,animate}=c;
  const ocean=id==='ocean',bacterium=id==='taiga';
  // A continuous chromosome in a vegetative cell. The optional
  // division ring is off in the initial field.
  const span=length*(ocean?.37:bacterium?.7:.59);
  const k=ocean?5:bacterium?14:11;
  const points=series(48*k,i=>{
    const a=tau*i/(48*k),b=a+.18*sin(5*a);
    const x=span*cos(a),wave=sin(k*a+.46*cos(9*a)),loops=cos(k*a+.46*cos(9*a));
    const size=(ocean?.38:.65)*r*(bacterium?.89+.11*min(1,abs(x)*3):1);
    return v(x+size*(.32*sin((k*3+2)*a)+.15*cos(9*b))+.021*random(),
       size*(.46*loops+.19*cos(2*b)+.21*cos(4*k*a)+.14*sin(16*b))+.018*random(),
       size*(.4*wave+.34*sin(a)+.21*sin(4*k*a)+.12*sin(12*b))+.018*random());
  });
  const soft=points.map((p,i)=>p.clone().multiplyScalar(.62)
    .addScaledVector(points[(i+1)%points.length],.19)
    .addScaledVector(points[(i+points.length-1)%points.length],.19));
  const chromosome=strand(inside,soft,.005,dna,true);
  const path=chromosome.geometry.parameters.path;
  // Use one field of local displacements for both the folded chromosome
  // and its polymerases, so the attached transcripts follow every loop.
  const vertices=chromosome.geometry.attributes.position;
  const rest=vertices.array.slice();
  const stride=3*(chromosome.geometry.parameters.radialSegments+1);
  vertices.setUsage(T.DynamicDrawUsage);
  const colors=[];
  for(let i=0;i<vertices.count;i++){
    const a=vertices.getX(i),b=vertices.getZ(i);
    const value=.78+.22*sin(14*a+28*b)+.13*cos(66*a-21*b);
    colors.push(value,value*(.94+.23*sin(12*b)),value*(1+.38*cos(8*a)));
  }
  chromosome.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  chromosome.material.vertexColors=true;
  const delta=v();
  function displacement(x,y,z,t){
    return delta.set(.008*cos(6*y+8*z+t),.014*sin(8*x-6*z+t*1.1),.012*sin(9*x+7*y-.85*t));
  }
  const n=8;
  const polymerase=batch(inside,new T.SphereGeometry(1,14,9),n,0xfad075);
  const transcripts=batch(inside,new T.SphereGeometry(1,8,6),n*20,0xa7efd1);
  animate.push(t=>{
    if(!chromosome.visible)return;
    for(let k=0;k<rest.length;k+=stride){
      const d=displacement(rest[k],rest[k+1],rest[k+2],t);
      for(let j=k;j<k+stride;j+=3)
        vertices.setXYZ(j/3,rest[j]+d.x,rest[j+1]+d.y,rest[j+2]+d.z);
    }
    vertices.needsUpdate=true;
    transcripts.count=0;
    for(let j=0;j<n;j++){
      const phase=(.083*t+j*.37)%1;
      const u=(j+.08+phase*.85)/n;
      const p=path.getPoint(u);
      p.add(displacement(p.x,p.y,p.z,t));
      place(polymerase,j,p,v(.019,.013,.017));
      const chain=p.clone();
      for(let i=0;i<20*phase;i++){
        const a=i*.68+t*.7+j;
        chain.add(v(.004*cos(a),.005*(j%2?1:-1),.003*sin(a)));
        place(transcripts,transcripts.count++,chain,.004);
      }
    }
    polymerase.instanceMatrix.needsUpdate=transcripts.instanceMatrix.needsUpdate=true;
  });
  chromosome.material.transparent=true;chromosome.userData.part='nucleoid';
  parts.push({label:'Нуклеоид',part:'nucleoid',fixed:1,set(f){
    chromosome.visible=polymerase.visible=transcripts.visible=f>0;
    chromosome.material.opacity=f;
  }});
  if(ocean)return;
  const plasmids=series(4,i=>{
    const a=2.33*i+.73;
    const loop=strand(inside,series(54,j=>plasmidAxis(j/54,.14*i)),.0045,0xf9df97,true);
    loop.position.set((i%2?1:-1)*length*(i<2?.54:.27),r*.69*cos(a),r*.69*sin(a));
    loop.userData.part='plasmid';
    loop.userData.reach=.077;
    return loop;
  });
  animate.push(t=>plasmids.forEach((p,i)=>p.rotation.set(i+.35*sin(t+i),.42*sin(.79*t+i),.33*t)));
  parts.push({label:'Плазмиды',part:'plasmid',set(f){plasmids.forEach((p,i)=>p.visible=i<Math.round(f*4))}});
}

// Each free or translating 70S ribosome spans 23 nm across both subunits. Newly translated
// chains grow out of the larger one while the transcript passes between them.
function cytoplasm(c){
  const {id,inside,parts,r,length,half,random,animate}=c;
  const ocean=id==='ocean',archaeon=c.archaea;
  const n=ocean?370:archaeon?830:1150,rows=ocean?6:11;
  const subunits=batch(inside,new T.SphereGeometry(1,10,7),2*(n+4*rows));
  const chains=batch(inside,new T.SphereGeometry(1,8,6),rows*4*12,0xffcb70);
  const scatter=batch(inside,new T.SphereGeometry(1,8,6),n*2);
  const axis=v(),p=v();
  function complex(i,q,u){
    place(subunits,2*i,p.copy(q).addScaledVector(u,.0045),.008);
    place(subunits,2*i+1,p.copy(q).addScaledVector(u,-.0045),.006);
  }
  function sample(){
    const a=tau*random(),radius=(r-.04)*sqrt(random())*(ocean?.53:1);
    const reach=half+sqrt((r-.04)**2-radius*radius);
    return v((random()*2-1)*reach,radius*cos(a),radius*sin(a));
  }
  const free=series(n,()=>({p:sample(),u:v(random()-.5,random()-.5,random()-.5).normalize()}));
  const solute=series(n*2,sample);
  inside.userData.solventPoints=solute.slice(0,128);
  for(let i=0;i<subunits.count;i++)subunits.setColorAt(i,new T.Color(i%2?0x8dd6d5:0xf09987));
  for(let i=0;i<scatter.count;i++){
    const hue=archaeon?(i%2?0xa9d6ff:0xffcea0):(i%2?0x95cab2:0xe8caae);
    scatter.setColorAt(i,new T.Color(hue));
  }
  const tracks=series(rows,i=>{
    const a=2.4*i,b=2*(i+.5)/rows-1;
    const radial=r*(ocean?.42:.72);
    return strand(inside,series(28,j=>{
      const q=j/27;
      return v(half*b+.3*(q-.5),radial*cos(a)+.025*sin(q*8+i),radial*sin(a)+.024*cos(5*q+i));
    }),.0023,0x93e2b6);
  });
  const drift=v(),direction=v();
  let trackCount=0;
  animate.push(t=>{
    for(let i=0;i<subunits.count/2-4*trackCount;i++){
      const s=t*(1+.8*(i%7)/7)+i;
      drift.set(.012*cos(s),.013*sin(s*.8),.013*cos(s*1.1)).add(free[i].p);
      complex(i+4*trackCount,drift,free[i].u);
    }
    for(let i=0;i<scatter.count;i++){
      const s=t*(1.9+i%4)+i;
      drift.set(.018*cos(s),.012*sin(s*.9),.012*cos(.7*s)).add(solute[i]);
      place(scatter,i,drift,archaeon?.0038:.003);
    }
    chains.count=0;
    tracks.forEach((track,i)=>{
      if(!track.visible)return;
      for(let j=0;j<4;j++){
        const k=i*4+j,z=(Math.floor(t*14)/128+i*.32+j/4)%1;
        const q=track.geometry.parameters.path.getPoint(z);
        axis.set(0,cos(i*.9+t*.46),sin(i*.9+t*.46));
        complex(k,q,axis);
        q.addScaledVector(axis,.009);
        for(let l=0;l<z*12;l++){
          const a=t+1.1*l+j;
          q.addScaledVector(axis,.0034).add(direction.set(.0033*sin(a),.0025*cos(a),.0024*sin(a)));
          place(chains,chains.count++,q,.003);
        }
      }
    });
    subunits.instanceMatrix.needsUpdate=scatter.instanceMatrix.needsUpdate=chains.instanceMatrix.needsUpdate=true;
  });
  subunits.userData.part='smallribosome';
  parts.push({label:'Рибосомы 70S и полисомы',part:'smallribosome',set(f){
    trackCount=Math.round(rows*f);
    tracks.forEach((track,i)=>track.visible=i<trackCount);
    subunits.count=2*(4*trackCount+Math.round(n*f));
  }},{label:archaeon?'Ионы K⁺ и Cl⁻':'Цитозоль',set(f){scatter.count=Math.round(2*n*f)}});
}

function bacillus(c){
  const {point,half,inside,parts,animate}=c;
  // Short, treadmilling MreB filaments and a discontinuous FtsZ band.
  const n=19,k=28;
  const fibres=batch(inside,new T.SphereGeometry(1,8,6),n*k,0x67dfab);
  const band=batch(inside,new T.SphereGeometry(1,9,6),12*13,0xf7ca72);
  animate.push(t=>{
    for(let i=0;i<fibres.count;i++){
      const j=Math.floor(i/k),a=i%k*.017+j*2.35+t*.46;
      const s=half*(2*j/(n-1)-1)+.00085*(i%k);
      place(fibres,i,point(s,a,-.012),.005);
    }
    for(let i=0;i<band.count;i++){
      const a=(i+3*Math.floor(i/13))/192*tau+t*.49;
      place(band,i,point(.009*sin(7*a),a,-.014),.01);
    }
    band.instanceMatrix.needsUpdate=fibres.instanceMatrix.needsUpdate=true;
  });
  parts.push({label:'Филаменты MreB',set(f){fibres.count=k*Math.round(n*f)}},
    {label:'Кольцо FtsZ',fixed:0,set(f){band.count=13*Math.round(12*f)}});
}

function archaeon(c){
  const {inside,animate,parts}=c;
  // Gas vesicles are ribbed protein shells with conical ends, never
  // membrane bubbles. Their clear centres remain visible in a section.
  const spindle=series(59,i=>{
    const y=i/29-1;
    return new T.Vector2((.035+.0014*(i%2))*min(1,(1-abs(y))/.35),y*.127);
  });
  const vesicles=batch(inside,new T.LatheGeometry(spindle,18),14,0xb7daf3);
  vesicles.material.side=T.DoubleSide;
  const q=new T.Quaternion(),dir=v();
  animate.push(t=>{
    for(let i=0;i<vesicles.count;i++){
      const a=(i>>1)*tau/7,side=i%2?1:-1;
      const p=v(.93*side-.021*sin(t+a),.187*cos(a)+.012*sin(a+t),.187*sin(a)+.01*cos(t));
      const size=.79+.09*cos(i);
      dir.set(1,.17*sin(.8*t+i),.16*cos(i+.4*t)).normalize();
      q.setFromUnitVectors(v(0,1,0),dir);
      place(vesicles,i,p,size,q);
    }
    vesicles.instanceMatrix.needsUpdate=true;
  });
  parts.push({label:'Газовые везикулы',set(f){vesicles.count=Math.round(f*14)}});
}

function cyanobacterium(c){
  const {inside,parts,random,animate}=c;
  // Peripherally arranged, curved paired sheets. Open seams expose the
  // central cytoplasm, and offset margins keep the lamellae distinguishable.
  const pattern=coatMap('ocean',random);
  pattern.repeat.set(3.2,5);
  const layers=series(3,i=>{
    const layer=new T.Group();
    inside.add(layer);
    function site(x,u,offset=0){
      const a=2.2+i*.25+u*4.4+.18*sin(4*x+i*.85)+.08*sin(8*x+7*u);
      const xr=(.525+.036*i)*x*(1-.18*(2*u-1)**8)+.016*sin(14*u+1.6*i);
      const rim=max(0,abs(xr)-.3);
      const d=.288+.05*i+.011*sin(8*x+7*u)+.007*cos(12*u+11*x)+offset;
      const h=sqrt(max(0,d*d-rim*rim));
      return v(xr,h*cos(a),h*sin(a)+.008*sin(6*x-5*u));
    }
    for(const side of [-1,1]){
      const geo=new T.PlaneGeometry(1,1,62,70),position=geo.attributes.position;
      for(let k=0;k<position.count;k++){
        const p=site(2*position.getX(k),position.getY(k)+.5,.005*side);
        position.setXYZ(k,p.x,p.y,p.z);
      }
      geo.computeVertexNormals();
      add(layer,geo,phong([0x40b8a6,0x33a0a4,0x24728b][i],{
        side:T.DoubleSide,map:pattern,bumpMap:pattern,bumpScale:.0015
      })).userData.part='thylakoid';
    }
    for(const u of [0,1])strand(layer,series(61,k=>site(k/30-1,u)),.007,0x75dec5);
    for(const x of [-1,1])strand(layer,series(61,k=>site(x,k/60)),.007,0x66cabb);
    const antenna=batch(layer,new T.SphereGeometry(1,8,6),480);
    for(let j=0;j<antenna.count;j++){
      const sign=j%2?1:-1;
      const anchor=site(1.95*(random()-.5),random(),sign*.012);
      place(antenna,j,anchor,v(.012,.009,.011));
      antenna.setColorAt(j,new T.Color(j%5?0x8173bd:0xc07fb6));
    }
    return layer;
  });
  // Polyhedral carbon-fixing microcompartments, not chloroplasts.
  const carb=batch(inside,new T.IcosahedronGeometry(1,0),7,0xf2bc68);
  carb.userData.part='carboxysome';
  carb.material.flatShading=true;carb.material.side=T.DoubleSide;
  const enzymes=batch(inside,new T.SphereGeometry(1,8,6),7*60,0xb87557);
  const material=series(60,()=>v(random()-.5,random()-.5,random()-.5).normalize().multiplyScalar(.66*random()**.33));
  const q=new T.Quaternion();
  animate.push(t=>{
    for(let i=0;i<carb.count;i++){
      const a=2.4*i+t*.063;
      const p=v((i%2?-1:1)*.142*((i+1)>>1),.192*cos(a),.19*sin(a));
      const size=.061+.006*sin(4*i);
      q.setFromAxisAngle(east,a);
      place(carb,i,p,size,q);
      for(let j=0;j<60;j++)place(enzymes,i*60+j,material[j].clone().applyQuaternion(q).multiplyScalar(size).add(p),.007);
    }
    carb.instanceMatrix.needsUpdate=enzymes.instanceMatrix.needsUpdate=true;
  });
  parts.push({label:'Тилакоиды',part:'thylakoid',fixed:1,set(f){layers.forEach((layer,i)=>layer.visible=i<Math.round(f*3))}},
    {label:'Карбоксисомы',part:'carboxysome',set(f){carb.count=Math.round(f*7);enzymes.count=60*carb.count}});
}

// At high magnification only a small fraction of particles is visible.
// Compact just those instances into a finer sphere mesh, retaining the same
// colour, position and actual size. Never duplicate the simulation state.
function closeUp(inside){
  const fine=new T.SphereGeometry(1,28,18),frustum=new T.Frustum();
  const tiny=new T.IcosahedronGeometry(1,0);
  const clip=new T.Matrix4(),bounds=new T.Sphere(),tint=new T.Color();
  const targets=[];
  inside.traverse(o=>{
    if(o.isInstancedMesh&&o.geometry.type==='SphereGeometry')targets.push(o);
  });
  const pairs=targets.map(source=>{
    const mesh=new T.InstancedMesh(fine,source.material,source.instanceMatrix.count);
    mesh.frustumCulled=false;mesh.visible=false;
    source.parent.add(mesh);
    return {source,mesh,geometry:source.geometry};
  });
  let active=false;
  return ()=>{
    const camera=inside.userData.camera;
    const detail=camera&&camera.projectionMatrix.elements[5]>camera.position.z*5;
    if(camera&&!detail){
      const {height,cutDepth}=inside.userData;
      const pixels=height*camera.projectionMatrix.elements[5]/(2*Math.max(camera.position.z,.001));
      for(const {source,geometry} of pairs){
        if(!source.count||!source.visible)continue;
        let radius=0;
        const stride=Math.max(1,Math.floor(source.count/20));
        for(let i=0;i<source.count;i+=stride){
          source.getMatrixAt(i,m);
          radius=Math.max(radius,m.getMaxScaleOnAxis())
        }
        source.geometry=!cutDepth&&pixels*radius<3.2?tiny:geometry
      }
    }
    if(!detail&&!active)return;
    active=detail;
    if(detail){
      inside.updateMatrixWorld();
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(clip);
    }
    for(const {source,mesh} of pairs){
      if(!detail||!source.visible){
        source.layers.enable(0);mesh.visible=false;
        continue;
      }
      source.layers.disable(0);mesh.visible=true;
      mesh.count=0;
      for(let i=0;i<source.count;i++){
        source.getMatrixAt(i,m);
        bounds.center.setFromMatrixPosition(m).applyMatrix4(source.matrixWorld);
        bounds.radius=m.getMaxScaleOnAxis();
        if(!frustum.intersectsSphere(bounds))continue;
        if(source.instanceColor){
          source.getColorAt(i,tint);mesh.setColorAt(mesh.count,tint);
        }
        mesh.setMatrixAt(mesh.count++,m);
      }
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
  };
}

export async function microbe(id,inside,exterior,pause=timeSlice()){
  const profile=profiles[id],shape=capsule(profile);
  const {length,r,wall,coat,cytosol,seed}=profile;
  const parts=[],animate=[],random=sequence(seed);
  const context={...profile,...shape,id,inside,exterior,parts,animate,random,drive:1};
  const skin=shape.shell(0);
  await pause();
  const map=coatMap(id,random);
  await pause();
  add(inside,shape.shell(-.003),phong(cytosol,{side:T.BackSide,map,emissive:0x101220})).userData.fieldSurface=true;
  const shell=add(exterior,shape.shell(wall),phong(coat,{map,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide}));
  shell.renderOrder=8;
  await pause();
  if(id!=='ocean')filaments(context);
  await pause();
  chromosome(context);
  await pause();
  cytoplasm(context);
  await pause();
  if(id==='taiga')bacillus(context);
  if(id==='salinarum')archaeon(context);
  if(id==='ocean')cyanobacterium(context);
  animate.push(closeUp(inside));
  function update(t){for(const fn of animate)fn(t)}
  for(const part of parts)part.set(part.fixed??.45);
  update(0);
  return {skin,wallSurface:shell.geometry,radius:length,width:r,parts,update,condition({pmf,activity}){
    context.drive=(context.archaea?activity:pmf)??1
  }};
}
