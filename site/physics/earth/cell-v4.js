import {ribosomeCloud} from './ribosome-cloud.js';
import * as T from '../../engine/three.module.min.js';
import {sequence} from './demo-optics.js';
import {buildER} from './er.js';
import {atelier,V,path} from './specimen-art.js';
import {centrosome} from './skeleton.js';
import {specimens} from './specimens.js';

// Coordinates are in micrometres. Reserve space around the moving meshes
// before seeding the cytosol. A lower density always selects the same prefix.
function habitat(nucleus,reticulum,mitos,stack,hub){
  const grid=new Set(),p=V();
  const key=(x,y,z)=>x+128*y+16384*z;
  const index=x=>Math.round(x*8);
  const pos=reticulum.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(nucleus.matrix);
    grid.add(key(index(p.x),index(p.y),index(p.z)));
  }
  const reserved=[[stack.position,1.08],[hub,.5]];
  for(const {group:g} of mitos){
    g.updateMatrix();
    for(let i=-3;i<=3;i++)reserved.push([V(.36*i).applyMatrix4(g.matrix),.49*g.scale.y+.055]);
  }
  function free(p,r){
    if((p.x/(5.23-r))**2+(p.y/(3.32-r))**2+(p.z/(3.65-r))**2>1)return false;
    const c=nucleus.position;
    if(((p.x-c.x)/(1.78+r))**2+((p.y-c.y)/(1.49+r))**2+((p.z-c.z)/(1.46+r))**2<1)return false;
    for(const [center,radius] of reserved)if(p.distanceToSquared(center)<(radius+r)**2)return false;
    const k=key(index(p.x),index(p.y),index(p.z)),n=Math.ceil(8*r);
    for(let x=-n;x<=n;x++)for(let y=-n;y<=n;y++)for(let z=-n;z<=n;z++)
      if(grid.has(k+key(x,y,z)))return false;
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
  return {free,site,reserved};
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
function organelles(group,uniforms,space){
  const {range}=atelier(group,uniforms);
  const lists={};
  for(const [name,color,size,count] of types){
    const members=lists[name]=[];
    for(let i=0;i<count;i++){
      const r=size*range(.68,1.16);
      const c=space.site(r+.052);
      space.reserved.push([c,r+.04]);
      const wall=new T.Group();
      wall.position.copy(c);
      members.push(wall);
      const art=atelier(wall,uniforms,901+i);
      const shape=V(r,r*.93,r*.97);
      // A low-resolution wall can still be sectioned at any angle.
      const geo=new T.IcosahedronGeometry(1,4),p=geo.attributes.position;
      for(let j=0;j<p.count;j++){
        const v=V().fromBufferAttribute(p,j);
        const bump=name==='endosome'?Math.pow(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z)),20)*.4-.25:0;
        v.multiplyScalar(1+bump+.04*Math.sin(v.x*8+i)*Math.cos(6*v.y)).multiply(shape);
        p.setXYZ(j,v.x,v.y,v.z);
      }
      geo.computeVertexNormals();
      art.mesh(geo,color,0,3,name==='lipid'?.96:.84);
      if(name==='autophagosome')art.mesh(geo,0xd299ab,0,2).scale.setScalar(.86);
      const large=name==='multivesicular'||name==='autophagosome';
      for(let j=0;j<(large?14:46);j++){
        const pos=art.ball(r*(large?.62:.69));
        art.bead(pos,r*art.range(.042,large?.18:.091),art.pick([color,0xe6b984,0xcd96ae,0x88beb8]));
      }
      art.finish();
      group.add(wall);
    }
  }
  // In the initial view, fill the periphery before adding objects that
  // would obscure the nuclear envelope and nucleolus.
  const overlaps=({position:p})=>Number(p.z>1&&Math.hypot(p.x+1.16,p.y-.60)<1.9);
  for(const list of Object.values(lists))list.sort((a,b)=>overlaps(a)-overlaps(b));
  return lists;
}

function rails(group,u,space,hub){
  const a=atelier(group,u,1825);
  const carriers=[];
  for(let i=0;i<74;i++){
    const dir=a.direction();
    const bend=a.direction().multiplyScalar(.026);
    const line=[hub.clone()];
    for(let j=1;j<=90;j++){
      const t=j*.09;
      const p=hub.clone().addScaledVector(dir,t).addScaledVector(bend,t*t);
      if(t>.62&&!space.free(p,.09))break;
      line.push(p);
    }
    if(line.length<15)continue;
    a.tube(line,.012,a.pick([0x6eafbd,0x8db8c8]),1,5);
    const rail=new T.CatmullRomCurve3(line);
    if(line.length>23){
      const bag=a.mesh(new T.IcosahedronGeometry(.073,2),0xffb378,2,2);
      carriers.push({rail,bag,period:rail.getLength()/a.range(.35,.68),phase:a.random()});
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
    carriers.forEach(({rail,bag,period,phase},i)=>{
      bag.visible=i<Math.round(traffic*carriers.length);
      if(!bag.visible)return;
      const t=(time/period+phase)%1;
      rail.getPointAt(i%2?t:1-t,bag.position);
      bag.scale.setScalar(Math.min(1,t*8,(1-t)*8));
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
    space.reserved.push([c,.38]);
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
  for(const curve of paths)for(const p of curve.getPoints(8))space.reserved.push([p,.078]);
  const carriers=paths.flatMap((curve,j)=>Array.from({length:j?6:3},(_,i)=>({
    curve,phase:i/(j?6:3),period:j?6:3,
    bag:a.mesh(new T.IcosahedronGeometry(j?.077:.058,2),j?0xffad6a:0xe9a592,0,3)
  })));
  return (time,traffic)=>{
    for(const {curve,phase,period,bag} of carriers){
      bag.visible=traffic>0&&phase<.26+traffic;
      const t=(time/period+phase)%1;
      curve.getPointAt(t,bag.position);
      bag.scale.setScalar(Math.min(1,t*8,(1-t)*9));
    }
  };
}

export function community(place,data,mitos,stack,golgi){
  const nucleus=new T.Group(),hub=V(1.94,-.4,-.46);
  nucleus.position.set(-1.16,.60,.37);
  // Apply the ellipsoid scale after rotating the ER in the nuclear frame.
  nucleus.matrixAutoUpdate=false;
  nucleus.matrix.makeScale(.9,.75,.73).multiply(new T.Matrix4().makeRotationY(.28)).setPosition(nucleus.position);
  const u=place(nucleus,0);
  u.envelope={value:.72};
  const er=buildER(data,nucleus,u);
  // Keep the dense nucleolus visible through the translucent envelope.
  // Show the finer chromatin domains in section or with the coat lowered.
  const strands=nucleus.children.filter(mesh=>mesh.userData.chromatin);
  const space=habitat(nucleus,er.shell,mitos,stack,hub);
  const center=new T.Group();
  center.position.copy(hub);center.scale.setScalar(.63);
  const centerU=place(center,0);
  centerU.shell.value=1;centerU.lining.value=.83;
  const c=atelier(center,centerU);
  centrosome(c);c.finish();

  const group=new T.Group(),sceneU=place(group,0);
  sceneU.pixels={value:1};sceneU.cut={value:0};
  sceneU.shell.value=sceneU.lining.value=1;
  const network=new T.Group(),netU=place(network,0);
  const secretory=secretion(group,sceneU,space);
  const polysomeGroup=new T.Group();
  group.add(polysomeGroup);
  const translate=polysomes(polysomeGroup,sceneU,space);
  const bodies=organelles(group,sceneU,space);
  const transport=rails(network,netU,space,hub);

  function cloud(count,r){
    const pts=[];
    for(let j=0;j<count;j++){
      const p=space.site(r);
      pts.push(p.x,p.y,p.z);
    }
    return pts;
  }
  const proteins=particles(group,sceneU,cloud(48000,.024),0xb6b9d1,.009,.42,.019);
  const proteasomes=particles(group,sceneU,cloud(2400,.027),0x92d4dd,.021,.74,.018);
  const sites=cloud(9100,.036);
  const free=ribosomeCloud(group,sceneU,sites.length/3,'FREE');
  const matrix=new T.Matrix4();
  for(let i=0;i<free.count;i++){
    matrix.makeRotationFromEuler(new T.Euler(i*87,i*35,i*52));
    free.setMatrixAt(i,matrix.setPosition(sites[i*3],sites[i*3+1],sites[i*3+2]));
  }
  const vesicles=particles(group,sceneU,cloud(520,.066),0xf3b480,.047,1,.04);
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
    ['ribosome','Рибосомы',v=>{ribosomeLevel=v;free.count=Math.round(sites.length/3*v);er.scatter.count=Math.round(totalR*Math.sqrt(v));u.lining.value=1},null,.045],
    ['proteasome','Протеасомы',proteasomes,null,.03],
    ['','Белки цитозоля',proteins,null,.02],
    ...types.map(([key])=>[key,specimens[key][0],v=>bodies[key].forEach((g,i)=>g.visible=i<Math.round(v*bodies[key].length)),null,.096])
  ];
  let initialized=false;
  function controls(parts,density,dirty,open){
    if(initialized)return;
    initialized=true;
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
    document.querySelector('#dilute').onclick=()=>{density.value=12;adjust.forEach(set=>set(true))};
    adjust.forEach(set=>set(true));
  }
  return {controls,update(time,cut,height){
    sceneU.pixels.value=height;sceneU.cut.value=cut;
    for(const mesh of strands)mesh.visible=!!cut||u.envelope.value<.42;
    transport(time,traffic);
    secretory(time,traffic);
    translate(time,ribosomeLevel);
  }};
}
