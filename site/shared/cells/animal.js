import {ribosomeCloud} from './ribosome-cloud.js';
import * as T from '../../engine/three.module.min.js';
import {processFor} from './processes.js';
import {sequence} from './optics.js';
import {assembleER} from './er.js';
import {assemble} from './assembly.js';
import {atelier,V,path} from './specimen-art.js';
import {centrosomeParts} from './skeleton.js';
import {specimens} from './specimens.js';

// Coordinates are in micrometres. Reserve space around the moving meshes
// before seeding the cytosol. A lower density always selects the same prefix.
function habitat(nucleus,reticulum,mitos,stack,hub){
  const grid=new Uint8Array(128**3),p=V();
  const key=(x,y,z)=>x+128*y+16384*z;
  const index=x=>64+Math.round(x*8);
  const pos=reticulum.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(nucleus.matrix);
    grid[key(index(p.x),index(p.y),index(p.z))]=1;
  }
  // Only test close neighbours when seeding the cytosol. Expand each
  // reservation by the largest placement probe, then test exact distances
  // in those bins. The fallback covers future larger organelles.
  const bins=new Map(),reserved=[],none=[],reach=.5,bin=x=>Math.floor(2*x);
  function reserve(c,r){
    const site={c,r},d=r+reach;
    reserved.push(site);
    for(let x=bin(c.x-d);x<=bin(c.x+d);x++)
      for(let y=bin(c.y-d);y<=bin(c.y+d);y++)
        for(let z=bin(c.z-d);z<=bin(c.z+d);z++){
          const i=key(x,y,z);
          if(!bins.has(i))bins.set(i,[]);
          bins.get(i).push(site);
        }
  }
  reserve(stack.position,1.08);reserve(hub,.5);
  for(const {group:g} of mitos){
    g.updateMatrix();
    for(let i=-4;i<=4;i++)reserve(V(.30*i).applyMatrix4(g.matrix),.49*g.scale.y+.114);
  }
  function free(p,r){
    if((p.x/(5.23-r))**2+(p.y/(3.32-r))**2+(p.z/(3.65-r))**2>1)return false;
    const c=nucleus.position;
    if(((p.x-c.x)/(1.78+r))**2+((p.y-c.y)/(1.49+r))**2+((p.z-c.z)/(1.46+r))**2<1)return false;
    const near=r>reach?reserved:bins.get(key(bin(p.x),bin(p.y),bin(p.z)))??none;
    for(const s of near)if(p.distanceToSquared(s.c)<(s.r+r)**2)return false;
    const k=key(index(p.x),index(p.y),index(p.z)),n=Math.ceil(8*r);
    for(let x=-n;x<=n;x++)for(let y=-n;y<=n;y++)for(let z=-n;z<=n;z++)
      if(grid[k+key(x,y,z)])return false;
    return true;
  }
  const random=sequence(6723);
  function site(r){
    for(let i=0;i<2500;i++){
      p.set(10.4*random()-5.2,6.6*random()-3.3,7.3*random()-3.65);
      if(free(p,r))return p.clone();
    }
    throw Error('No space for organelle');
  }
  return {free,site,reserve};
}

// Small soluble complexes are shaded point sprites. Avoid thousands of
// draw calls or any reallocation of particle buffers while scrubbing.
function particles(group,u,positions,color,radius,opacity,motion){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const mat=new T.ShaderMaterial({
    uniforms:{...u,color:{value:new T.Color(color).convertLinearToSRGB()},radius:{value:radius},
      alpha:{value:opacity},motion:{value:motion}},
    transparent:true,depthWrite:false,
    vertexShader:`
      uniform float elapsed,radius,pixels,motion;
      varying float depth,intensity;
      void main(){
        float id=float(gl_VertexID);
        float k=fract(id*.618);
        vec3 p=position+motion*sin(elapsed*vec3(1.,.73,.54)*(1.+k)+id*vec3(1.33,2.4,4.2));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        depth=gl_Position.w;
        float size=radius*(.68+.54*k)*pixels*projectionMatrix[1][1]/depth;
        gl_PointSize=clamp(size,1.2,72.);
        intensity=(.6+k*.4)*clamp(size,.49,1.);
      }`,
    fragmentShader:`
      uniform float cut,alpha;
      uniform vec3 color;
      varying float depth,intensity;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float r=dot(d,d);
        if(r>1.||depth<cut)discard;
        gl_FragColor=vec4(color*(1.12-.43*r-.27*(d.x+d.y)),alpha*intensity*(1.-smoothstep(.59,1.,r)));
      }`
  });
  const points=new T.Points(geometry,mat);
  points.renderOrder=6;group.add(points);
  return value=>geometry.setDrawRange(0,Math.round(value*positions.length/3));
}

// Colour and lumen inclusions match the individual studios. At cell scale
// reuse each wall, and render the exposed contents through the same cut.
const types=[
  ['lysosome',0xcc7187,.238,17],['peroxisome',0x6bb9b0,.186,22],
  ['endosome',0xa789c1,.213,11],['multivesicular',0x8795c4,.245,10],
  ['autophagosome',0x739bb9,.285,7],['lipid',0xd89853,.242,13]
];
async function organelles(group,uniforms,space,pause){
  const {range}=atelier(group,uniforms);
  const wallShape=new T.IcosahedronGeometry(1,4),v=V();
  const lists={},motion=[];
  for(const [name,color,size,count] of types){
    const members=lists[name]=[];
    for(let i=0;i<count;i++){
      if(i%4===0)await pause();
      const r=size*range(.68,1.16);
      const c=space.site(r+.052);
      space.reserve(c,r+.04);
      const wall=new T.Group();
      wall.userData.part=name;wall.userData.reach=r;wall.position.copy(c);
      members.push(wall);
      const art=atelier(wall,uniforms,901+i);
      const shape=V(r,r*.93,r*.97);
      // A low-resolution wall can still be sectioned at any angle.
      const geo=wallShape.clone(),p=geo.attributes.position;
      for(let j=0;j<p.count;j++){
        v.fromBufferAttribute(p,j);
        const bump=name==='endosome'?Math.pow(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z)),20)*.4-.25:0;
        v.multiplyScalar(1+bump+.04*Math.sin(v.x*8+i)*Math.cos(6*v.y)).multiply(shape);
        p.setXYZ(j,v.x,v.y,v.z);
      }
      geo.computeVertexNormals();
      art.mesh(geo,color,0,3,name==='lipid'?.96:1);
      if(name==='autophagosome')art.mesh(geo,0xd299ab,0,2).scale.setScalar(.86);
      const large=name==='multivesicular'||name==='autophagosome';
      for(let j=0;j<(large?14:46);j++){
        const pos=art.ball(r*(large?.62:.69));
        art.bead(pos,r*art.range(.042,large?.18:.091),art.pick([color,0xe6b984,0xcd96ae,0x88beb8]));
      }
      art.finish();
      // Keep lumenal reactions with their owner, even if the viewer cuts
      // the moving body at an oblique angle. Same cycles as in the studios.
      const lumen=new T.Group();
      const react=processFor(name,lumen,uniforms);
      if(react){
        lumen.scale.setScalar(.78*r);
        wall.add(lumen);
      }
      motion.push({wall,c,phase:motion.length*2.39,lumen,react});
      group.add(wall);
    }
  }
  // In the initial view, fill the periphery before adding objects that
  // would obscure the nuclear envelope and nucleolus.
  const overlaps=({position:p})=>Number(p.z>1&&Math.hypot(p.x+1.16,p.y-.60)<1.9);
  for(const list of Object.values(lists))list.sort((a,b)=>overlaps(a)-overlaps(b));
  function update(time,cut){
    for(const {wall,c,phase,react,lumen} of motion){
      if(!wall.visible)continue;
      const t=time*(.64+.27*Math.cos(phase))+phase;
      wall.position.set(c.x+.026*Math.sin(1.7*t),c.y+.024*Math.cos(.77*t),c.z+.023*Math.sin(t));
      wall.rotation.set(.14*Math.sin(t),.27*Math.cos(1.26*t),.17*Math.sin(.82*t));
      if(react){
        lumen.visible=cut>0;
        if(lumen.visible)react(time+phase);
      }
    }
  }
  return {lists,update};
}

function rails(group,u,space,hub){
  const a=atelier(group,u,1825);
  const carriers=[];
  group.userData.part='microtubule';group.userData.anchors=[];
  for(let i=0;i<74;i++){
    const dir=a.direction();
    const bend=a.direction().multiplyScalar(.026);
    const line=[hub.clone()];
    for(let j=1;j<=90;j++){
      const t=j*.09;
      const p=hub.clone().addScaledVector(dir,t).addScaledVector(bend,t*t);
      if(t>.68&&!space.free(p,.183))break;
      line.push(p);
    }
    if(line.length<15)continue;
    a.tube(line,.012,a.pick([0x6eafbd,0x8db8c8]),1,5);
    const rail=new T.CatmullRomCurve3(line);
    group.userData.anchors.push(rail.getPointAt(.65));
    if(line.length>23){
      const bag=a.mesh(new T.IcosahedronGeometry(.070,2),0xffb378,2,2);
      // The motor binds beside the microtubule. Its cargo rides above
      // the track instead of moving through the lumen of the tube.
      const normal=dir.clone().cross(bend).normalize();
      const stem=a.mesh(new T.CylinderGeometry(.009,.013,.046,6),0x92dbd8,2,2);
      stem.quaternion.setFromUnitVectors(V(0,1,0),normal);
      carriers.push({rail,bag,stem,normal,period:rail.getLength()/a.range(.35,.68),phase:a.random()});
    }
  }
  // Intermediate filaments follow arched paths near the cortex.
  for(let i=0;i<48;i++){
    const axis=a.direction(),side=a.direction().cross(axis).normalize();
    const r=a.range(.84,.92);
    a.tube(path(45,t=>axis.clone().multiplyScalar(Math.cos(t*1.6)).addScaledVector(side,Math.sin(t*1.6))
      .multiply(V(5.5,3.47,3.82)).multiplyScalar(r+.013*Math.sin(t*17+i))),.007,0xb08cac,1,4);
  }
  a.finish();
  for(const item of group.children){
    item.renderOrder=5;
    item.material.depthWrite=false;
    item.material.side=T.FrontSide;
  }
  return (time,traffic)=>{
    const count=Math.round(Math.sqrt(traffic)*carriers.length);
    carriers.forEach(({rail,bag,stem,normal,period,phase},i)=>{
      bag.visible=stem.visible=i<count;
      if(!bag.visible)return;
      const t=(time/period+phase)%1,weight=Math.min(1,t*8,(1-t)*8);
      const step=t*period*9;
      const stride=(Math.floor(step)+T.MathUtils.smoothstep(step%1,.14,.94))/(period*9);
      const f=.17+.83*Math.min(1,stride);
      rail.getPointAt(i%2?f:1.17-f,bag.position);
      stem.position.copy(bag.position).addScaledVector(normal,.01+.022*weight);
      stem.scale.setScalar(weight);
      bag.position.addScaledVector(normal,.01+.109*weight);
      bag.scale.setScalar(weight);
    });
  };
}

// Each translating ribosome moves
// along the same mRNA in steps. Its nascent chain grows towards the stop end.
function polysomes(group,u,space){
  const a=atelier(group,u,296);
  const routes=[];
  for(let i=0;i<12;i++){
    const c=space.site(.38);
    space.reserve(c,.38);
    const q=new T.Quaternion().setFromEuler(new T.Euler(a.range(-.45,.45),a.range(-.6,.6),a.range(-1,1)));
    const curve=t=>V(.34*(t-.5),.026*Math.cos(t*7+i),.014*Math.sin(t*7)).applyQuaternion(q).add(c);
    a.tube(path(48,curve),.0012,0xe7ae71,2);
    routes.push({curve,q});
  }
  a.finish();
  const translating=ribosomeCloud(group,u,routes.length*4,'TRANSLATING');
  const beads=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),a.paint(0xffffff,2,1,0),12*4*8);
  beads.material.side=T.FrontSide;
  beads.setColorAt(0,new T.Color());
  beads.frustumCulled=false;
  group.add(beads);
  const m=new T.Matrix4(),color=new T.Color(),p=V();
  function bead(v,r,hue){
    beads.setColorAt(beads.count,color.setHex(hue).convertLinearToSRGB());
    beads.setMatrixAt(beads.count++,m.makeScale(r,r,r).setPosition(v));
  }
  return (time,level)=>{
    group.visible=level>0;
    translating.count=beads.count=0;
    if(!group.visible)return;
    for(const [i,{curve,q}] of routes.entries()){
      for(let j=0;j<4;j++){
        const step=(time*12+i*31+j*85)%340;
        const t=(Math.floor(step)+T.MathUtils.smoothstep(step%1,.25,.95))/340;
        const origin=curve(t),weight=Math.min(1,12*t,12*(1-t));
        const loc=(x,y)=>p.set(x,y,0).applyQuaternion(q).add(origin);
        translating.setMatrixAt(translating.count++,m.makeRotationFromQuaternion(q).setPosition(origin));
        for(let k=0;k<8*t;k++)bead(loc(.002*Math.sin(k+time),.017+.003*k),.002*weight,0xffc478);
      }
    }
    translating.instanceMatrix.needsUpdate=true;
    beads.instanceMatrix.needsUpdate=beads.instanceColor.needsUpdate=true;
  };
}

// A short handoff from the ER, then an outward secretory path. Endpoints
// are surface samples in the same frame as the ER, Golgi and plasma membrane.
function secretion(group,u,space){
  const a=atelier(group,u);
  const paths=[
    new T.QuadraticBezierCurve3(V(1.10,.20,1.01),V(1.23,.35,1.36),V(1.61,.11,1.245)),
    new T.QuadraticBezierCurve3(V(2.703,.392,1.64),V(3.41,.7,2.4),V(4.556,.545,2.207))
  ];
  for(const curve of paths)for(const p of curve.getPoints(8))space.reserve(p,.078);
  const carriers=paths.map((curve,j)=>Array.from({length:j?6:3},()=>{
    const r=j?.077:.058;
    const bag=a.mesh(new T.IcosahedronGeometry(r,2),j?0xffad6a:0xe9a592,0,3);
    const cargo=new T.Group(),contents=atelier(cargo,u);
    for(let i=0;i<18;i++)contents.bead(a.ball(.62*r),.14*r,a.pick([0xffdb94,0x93d9cb]));
    contents.finish();
    bag.userData.part='vesicle';bag.userData.reach=r;
    group.add(cargo);
    return {curve,bag,cargo};
  }));
  const axis=V(0,0,1),tangent=V();
  return (time,traffic,cut,hasER)=>{
    for(const [j,lane] of carriers.entries()){
      const count=traffic&&(j||hasER)?Math.ceil(Math.sqrt(traffic)*lane.length):0;
      lane.forEach(({curve,bag,cargo},i)=>{
        bag.visible=i<count;
        cargo.visible=bag.visible&&cut>0;
        if(!bag.visible)return;
        const t=(time/(j?4.7:2.1)+i/count)%1;
        const size=Math.min(1,t*8,(1-t)*11);
        const flatten=.47*T.MathUtils.smoothstep(Math.abs(2*t-1),.68,.92);
        curve.getPointAt(t,bag.position);
        bag.quaternion.setFromUnitVectors(axis,curve.getTangentAt(t,tangent));
        bag.scale.set(size,size,size*(1-flatten));
        if(cargo.visible){
          cargo.position.copy(bag.position);
          cargo.quaternion.copy(bag.quaternion);
          cargo.scale.copy(bag.scale);
        }
      });
    }
  };
}

export async function community(place,data,mitos,stack,golgi,pause){
  const nucleus=new T.Group(),hub=V(1.94,-.4,-.46);
  nucleus.userData.part='nucleus';nucleus.position.set(-1.16,.60,.37);
  // Apply the ellipsoid scale after rotating the ER in the nuclear frame.
  nucleus.matrixAutoUpdate=false;
  nucleus.matrix.makeScale(.9,.75,.73).multiply(new T.Matrix4().makeRotationY(.28)).setPosition(nucleus.position);
  const u=place(nucleus,0);
  u.envelope={value:.72};
  const er=await assembleER(data,nucleus,u,false,pause);
  await pause();
  const poreTraffic=new T.Group();
  nucleus.add(poreTraffic);
  const exportRNA=processFor('er',poreTraffic,u,er.axes);
  // Keep the dense nucleolus visible through the translucent envelope.
  // Show the finer chromatin domains in section or with the coat lowered.
  const strands=nucleus.children.filter(mesh=>mesh.userData.chromatin);
  const space=habitat(nucleus,er.shell,mitos,stack,hub);
  await pause();
  const center=new T.Group();center.userData.part='centrosome';
  center.position.copy(hub);center.scale.setScalar(.63);
  const centerU=place(center,0);
  centerU.shell.value=1;centerU.lining.value=.83;
  const c=atelier(center,centerU);
  await assemble(centrosomeParts(c),pause);
  c.finish();
  await pause();

  const group=new T.Group(),sceneU=place(group,0);
  sceneU.pixels={value:1};sceneU.cut={value:0};
  sceneU.shell.value=sceneU.lining.value=1;
  const network=new T.Group(),netU=place(network,0);
  const secretory=secretion(group,sceneU,space);
  const polysomeGroup=new T.Group();
  group.add(polysomeGroup);
  const translate=polysomes(polysomeGroup,sceneU,space);
  const {lists:bodies,update:reactions}=await organelles(group,sceneU,space,pause);
  await pause();
  const transport=rails(network,netU,space,hub);

  async function cloud(count,r){
    const pts=new Float32Array(count*3);
    for(let j=0;j<count;j++){
      if(j%4096===0)await pause();
      space.site(r).toArray(pts,3*j);
    }
    return pts;
  }
  const proteins=particles(group,sceneU,await cloud(48000,.024),0xb6b9d1,.009,.42,.019);
  const proteasomes=particles(group,sceneU,await cloud(2400,.027),0x92d4dd,.021,.74,.018);
  const sites=await cloud(9100,.036);
  const free=ribosomeCloud(group,sceneU,sites.length/3,'FREE');
  const matrix=new T.Matrix4();
  for(let i=0;i<free.count;i++){
    matrix.makeRotationFromEuler(new T.Euler(i*87,i*35,i*52));
    free.setMatrixAt(i,matrix.setPosition(sites[i*3],sites[i*3+1],sites[i*3+2]));
  }
  const vesicles=particles(group,sceneU,await cloud(520,.066),0xf3b480,.047,1,.04);
  free.userData.part='ribosome';
  const totalR=er.scatter.count;
  let traffic,ribosomeLevel;
  const settings=[
    ['nucleus','Ядерная оболочка',v=>u.envelope.value=v,76],
    ['er','ЭПС',v=>u.shell.value=v,89],
    ['golgi','Аппарат Гольджи',v=>golgi.shell.value=golgi.lining.value=v,100],
    ['centrosome','Центросома',v=>centerU.shell.value=centerU.lining.value=v,100],
    ['mito-v2','Митохондрии',v=>mitos.forEach(({group},i)=>group.visible=i<Math.round(v*mitos.length)),null,.36],
    ['cytoskeleton','Цитоскелет',v=>netU.shell.value=v,null,.12],
    ['vesicle','Везикулы',v=>{vesicles(v);netU.lining.value=v?1:0;traffic=v},null,.025],
    ['ribosome','Рибосомы 80S',v=>{ribosomeLevel=v;free.count=Math.round(sites.length/3*v);er.scatter.count=Math.round(totalR*Math.sqrt(v));u.lining.value=1},null,.045],
    ['proteasome','Протеасомы',proteasomes,null,.03],
    ['','Белки цитозоля',proteins,null,.02],
    ...types.map(([key])=>[key,specimens[key][0],v=>bodies[key].forEach((g,i)=>g.visible=i<Math.round(v*bodies[key].length)),null,.096])
  ];
  function controls(parts,density,dirty,open){
    const adjust=settings.map(([id,label,apply,fixed,min=0])=>{
      const row=document.createElement('div'),input=document.createElement('input');
      const output=document.createElement('output'),caption=document.createElement(id?'button':'span');
      caption.textContent=label;
      if(id)caption.onclick=()=>open(id);
      input.type='range';input.min=0;input.max=100;input.setAttribute('aria-label',label);
      row.append(caption,output,input);parts.append(row);
      const maximum=id==='mito-v2'?mitos.length:bodies[id]?.length;
      input.oninput=()=>{
        output.textContent=maximum?Math.round(maximum*input.valueAsNumber/100)+' шт.':input.value+'%';
        input.setAttribute('aria-valuetext',output.textContent);
        apply(input.valueAsNumber/100);dirty();
      };
      return reset=>{
        if(!reset&&fixed!=null)return;
        input.value=fixed??Math.round(100*(min+(1-min)*(density.valueAsNumber/100)**1.55));
        input.oninput();
      };
    });
    density.oninput=()=>adjust.forEach(set=>set(false));
    parts.getRootNode().querySelector('#dilute').onclick=()=>{density.value=12;adjust.forEach(set=>set(true))};
    adjust.forEach(set=>set(true));
  }
  return {controls,update(time,cut,height){
    sceneU.pixels.value=height;sceneU.cut.value=cut;
    for(const mesh of strands)mesh.visible=!!cut||u.envelope.value<.42;
    poreTraffic.visible=u.envelope.value>0;
    if(poreTraffic.visible)exportRNA(time);
    reactions(time,cut);
    transport(time,netU.shell.value?traffic:0);
    secretory(time,golgi.shell.value?traffic:0,cut,u.shell.value>0);
    translate(time,ribosomeLevel);
  }};
}
