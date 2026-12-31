import * as T from '../../engine/three.module.min.js';
import {sequence} from './optics.js';
import {eukaryote} from './eukaryote.js';
import {timeSlice} from './assembly.js';

const V=(...p)=>new T.Vector3(...p);
const {sin,cos,PI}=Math,turn=PI*2;
const {smoothstep}=T.MathUtils;
const dimensions=V(15,7.45,7.05),nuclearSite=V(10.73,2.1,.2);

// The needle and the more strongly lobed wheat leaf share a cortical
// layout. Use the same surface for shell normals, plastids and traffic.
// Distances here and in the common renderer are micrometres.
function position(direction,wheat){
  const {x,y,z}=direction;
  const radius=(Math.abs(x)**2.7+Math.abs(y)**2.7+Math.abs(z)**2.7)**(-1/2.7);
  const p=direction.clone().multiplyScalar(radius).multiply(dimensions);
  if(wheat){
    // Transverse lobes increase exposure to the intercellular air space.
    // Taper their amplitude near the poles to keep the nucleus in the cortex.
    const a=1.1*p.x+.32*z,f=.12*(1-x*x);
    p.y*=1+f*cos(a+1.3*y);
    p.z*=1+f*cos(a-.9*z);
  }
  const relief=.024*sin(7*x+1.5*z)*cos(3*y)+.018*cos(13*x-6*y+z)+.013*sin(9*z-2*x);
  p.y+=.36*sin(5*x+z)-.28*x;
  p.z+=.24*sin(5*x-y);
  return p.multiplyScalar(1+relief);
}
function sample(axis,wheat){
  const point=position(axis,wheat);
  const x=V().crossVectors(Math.abs(axis.z)>.94?V(0,1,0):V(0,0,1),axis).normalize();
  const y=V().crossVectors(axis,x);
  const D=t=>position(axis.clone().addScaledVector(t,.0001),wheat).sub(position(axis.clone().addScaledVector(t,-.0001),wheat));
  const normal=D(x).cross(D(y)).normalize();
  return {point,normal};
}

async function shells(surface,pause){
  // Compute the position and tangent frame once for all four surfaces.
  const sphere=new T.SphereGeometry(1,124,80);
  const layers=[sphere,sphere.clone(),sphere.clone(),sphere.clone()];
  const [skin,outer,inner,vacuole]=layers.map(g=>g.attributes.position);
  const offsets=[[skin,0],[outer,.31],[inner,.085]];
  const shrink=V(.82,.64,.62),axis=V(),q=V();
  for(let i=0;i<skin.count;i++){
    if(i%1024===0)await pause();
    const {point:p,normal}=surface(axis.fromBufferAttribute(skin,i));
    for(const [attr,offset] of offsets){
      q.copy(p).addScaledVector(normal,offset);
      attr.setXYZ(i,q.x,q.y,q.z);
    }
    // A cytoplasmic pocket indents the tonoplast around the nucleus.
    p.multiply(shrink);
    const d=p.distanceTo(nuclearSite);
    p.x-=4.35*smoothstep(p.x,2,7)*Math.exp(-.053*d*d);
    vacuole.setXYZ(i,p.x,p.y,p.z);
  }
  for(const g of layers){
    await pause();
    g.computeVertexNormals();
  }
  return layers;
}

// All three translucent surfaces share the same soft rim and subpixel
// filtering. Fibres in the wall are fixed in the cell's local frame.
function glaze(color,opacity,fiber=false){
  const material=new T.MeshPhongMaterial({color,opacity,transparent:true,shininess:27,
    specular:0x9ca8a3,depthWrite:false,side:T.DoubleSide});
  material.customProgramCacheKey=()=>fiber?'cellulose':'mesophyll';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 address;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\naddress=position;');
    shader.fragmentShader='varying vec3 address;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        float fresnel=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),1.8);
        vec3 p=address;
        float grain=sin(9.2*p.x+3.*p.y+sin(11.*p.z))*cos(11.25*p.z-5.3*p.y+sin(8.*p.x));
        ${fiber?`
          float line=p.y*55.+p.x*13.+p.z*31.+4.*sin(1.7*p.x+.8*p.y)+grain;
          float crossLine=p.x*23.-p.y*41.+p.z*38.+5.*cos(p.z*1.35+.7*p.x)+.6*grain;
          grain+=2.6*pow(abs(sin(line)),10.)*(1.-smoothstep(.2,2.,fwidth(line)));
          grain+=1.8*pow(abs(sin(crossLine)),14.)*(1.-smoothstep(.2,2.,fwidth(crossLine)));
        `:''}
        outgoingLight=outgoingLight*(.86+.12*grain)+vec3(.39,.55,.42)*fresnel;
        diffuseColor.a*=min(1.3, .12+.035*grain+fresnel);
        #include <opaque_fragment>
      `);
  };
  return material;
}

function layer(parent,geometry,mat,order){
  const mesh=new T.Mesh(geometry,mat);
  mesh.renderOrder=order;
  parent.add(mesh);
  return mesh;
}

// Mesh several grana into a common prototype. The separate discs and
// intergranal lamellae stay visible through the two chloroplast membranes.
export function thylakoids(compact,close=false){
  const rng=sequence(29874);
  const xyz=[],rgb=[],index=[],grana=[];
  function vertex(x,y,z,color){
    xyz.push(x,y,z);rgb.push(color.r,color.g,color.b);
  }
  const sides=compact?9:close?57:19;
  function disc(x,y,z,r,color,half){
    const base=xyz.length/3,shade=color.clone().multiplyScalar(.39);
    const last=close?5:1;
    for(let i=0;i<=last;i++){
      const t=PI*(i/last-.5),inset=close?half*(1-cos(t)):0;
      const level=z+sin(t)*half;
      for(let j=0;j<sides;j++){
        const a=j*turn/sides;
        const width=r*(1+.05*cos(3*a+5*x)+.025*sin(4*a-7*y))-inset;
        vertex(x+cos(a)*width,y+sin(a)*width,level,t<0?shade:color);
      }
    }
    const hub=xyz.length/3;
    vertex(x,y,z-half,shade);
    vertex(x,y,z+half,color.clone().multiplyScalar(1.13));
    for(let j=0;j<sides;j++){
      const a=base+j,b=base+(j+1)%sides;
      for(let i=0;i<last;i++){
        const p=a+i*sides,q=b+i*sides;
        index.push(p,q,q+sides,p,q+sides,p+sides)
      }
      index.push(hub,b,a,hub+1,a+last*sides,b+last*sides);
    }
  }
  function bridge(a,b,z){
    const c=new T.Color(0x699e51);
    const base=xyz.length/3;
    const dx=b.x-a.x,dy=b.y-a.y,thick=.059/Math.hypot(dx,dy);
    for(let i=0;i<=6;i++){
      const f=i/6,ripple=sin(PI*f);
      const x=a.x+f*dx,y=a.y+f*dy,w=thick*(1.4-.7*ripple);
      for(const s of [-1,1])vertex(x-s*dy*w,y+s*dx*w,z+.03*ripple+.014*s*cos(4*f),c);
      const k=base+2*i;
      if(i)index.push(k-2,k,k+1,k-2,k+1,k-1);
    }
  }
  const rows=[];
  for(let row=0;row<3;row++){
    const line=rows[row]=[];
    for(let i=0;i<(row===1?5:4);i++){
      const x=.685*(i-(row===1?2:1.5))+.095*(rng()-.5);
      const y=.645*(row-1)+.09*(rng()-.5);
      // Frozen hydrated grana have a repeat of about 15.7 nm, including
      // the narrow (~3.2 nm) stromal gap. Plant Cell 22, 1299–1309.
      const n=22+Math.floor(rng()*14),r=.22+.063*rng();
      const layers=[];
      grana.push(layers);
      const p=V(x,y,0);
      if(i)bridge(line[i-1],p,.023);
      if(row)bridge(rows[row-1][Math.min(i,3)],p,-.075);
      line.push(p);
      const green=new T.Color().setHSL(.246+.107*rng(),.68,.288+.073*rng(),T.SRGBColorSpace);
      for(let j=0;j<n;j++){
        const shade=green.clone().multiplyScalar(.92+rng()*.55);
        const width=r*(.94+.08*rng());
        const cx=x+.023*sin(j*.15),cy=y+.016*cos(j*.2),z=.0157*(j-(n-1)*.5);
        if(compact){
          if(j===0)disc(x,y,0,r,green,.00785*n-.0016);
        }else{
          disc(cx,cy,z,width,shade,.00625);
          layers.push({x:cx,y:cy,z,r:width})
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.name='grana';
  if(!compact)geo.userData.grana=grana;
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// Fine relief on the thylakoids stays attached to the membrane as it
// moves. The mip chain removes the grain when viewing the complete cell.
function chlorophyll(){
  const rng=sequence(811);
  const field=new T.DataTexture(Uint8Array.from({length:128*128},()=>rng()*255),128,128,T.RedFormat);
  field.wrapS=field.wrapT=T.RepeatWrapping;
  field.magFilter=T.LinearFilter;
  field.minFilter=T.LinearMipmapLinearFilter;
  field.generateMipmaps=true;
  field.needsUpdate=true;
  const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x50703c,shininess:22});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.cellNoise={value:field};
    shader.vertexShader='varying vec3 site;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nsite=position;');
    shader.fragmentShader='uniform sampler2D cellNoise; varying vec3 site;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        vec2 st=site.xy+site.z*vec2(.71,.91);
        float bump=texture2D(cellNoise,st*.23).r+texture2D(cellNoise,st*.79).r-1.;
        float rim=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),1.8);
        outgoingLight=outgoingLight*(.86+.44*bump)+vec3(.11,.29,.12)*rim;
        #include <opaque_fragment>
      `);
  };
  return mat;
}

function instances(scene,geo,material,n,order=0){
  const mesh=new T.InstancedMesh(geo,material,n);
  mesh.frustumCulled=false;
  mesh.renderOrder=order;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(mesh);
  return mesh;
}

function cortex(surface,axis,depth){
  const {point,normal}=surface(axis);
  return point.addScaledVector(normal,-depth);
}
function direction(a,b){
  return V(cos(a)*cos(b),sin(a)*cos(b),sin(b));
}
function perimeter(surface,b,depth,wave=0){
  const points=Array.from({length:112},(_,i)=>{
    const a=turn*i/112;
    const angle=b+wave*(sin(4*a+5*b)+.52*cos(7*a-4*b)+.33*sin(11*a+b));
    return cortex(surface,direction(a,angle),depth);
  });
  return new T.CatmullRomCurve3(points,true);
}
function plastids(surface,scene,rng,reserved,parts){
  const sites=[];
  function candidate(a,b){
    const axis=direction(a,b);
    const {point,normal}=surface(axis);
    const center=point.addScaledVector(normal,-1.23);
    if(center.distanceTo(nuclearSite)<5.05)return;
    const tangent=V().crossVectors(V(0,0,1),normal).normalize();
    const cross=V().crossVectors(normal,tangent);
    const frame=new T.Matrix4().makeBasis(tangent,cross,normal);
    const q=new T.Quaternion().setFromRotationMatrix(frame);
    const size=.79+.145*rng();
    // Two spheres describe the exclusion volume for a flattened plastid.
    const probes=[-1,1].map(s=>center.clone().addScaledVector(tangent,.8*s*size));
    for(const p of probes){
      if(reserved.some(([c,r])=>c.distanceTo(p)<r+1.36*size))return;
    }
    for(const p of probes)reserved.push([p,1.36*size]);
    sites.push({center,tangent,cross,q,size,phase:turn*rng(),tilt:.46*rng()-.23+(b===-PI/2?.46:0)});
  }
  // Start with a sparse ring in the same section as the optical micrograph.
  // Additional chloroplasts occupy the two faces at higher population.
  const path=perimeter(surface,0,1.23);
  for(let i=0;i<15;i++){
    const axis=path.getPointAt(i/15);
    candidate(Math.atan2(axis.y/dimensions.y,axis.x/dimensions.x),.12*(rng()-.5));
  }
  candidate(0,-PI/2);
  for(const height of [-.68,.74,-1.2,1.2])for(let i=0;i<18;i++)candidate(turn*i/18,height+.1*rng());
  const n=sites.length,stroma=new T.SphereGeometry(1,38,19).scale(2,1.25,.84);
  const membranes=[
    instances(scene,stroma,glaze(0xbbf372,.78),n,3),
    instances(scene,stroma.clone().scale(.985,.975,.966),glaze(0x8cdf48,.66),n,2),
  ];
  const small=thylakoids(true),full=thylakoids(false);
  const stacks=instances(scene,small,chlorophyll(),n);
  stacks.userData.part='chloroplast';
  stacks.userData.fieldGeometry=small;
  stacks.userData.envelope=stroma;
  for(const membrane of membranes)membrane.userData.plastid=true;
  const grains=instances(scene,new T.SphereGeometry(1,12,8),new T.MeshPhongMaterial({
    color:0xf9df93,specular:0xb6bd85}),n*3);
  // Plastoglobules near thylakoid margins. A small repeated set stays
  // attached to the same stacks throughout chloroplast relocation.
  const globules=instances(scene,new T.IcosahedronGeometry(1,1),
    new T.MeshPhongMaterial({color:0xe6b34b,shininess:47,specular:0xf9df93}),n*16);
  const local=[],seed=sequence(3326);
  for(let i=0;i<16;i++){
    const a=turn*i/16,rad=.58+seed()*.34,r=.026+.028*seed();
    const x=1.75*rad*cos(a),y=1.12*rad*sin(a),z=(.23+.085*seed())*(i%2?1:-1);
    local.push(new T.Matrix4().makeScale(r,r,r).setPosition(x,y,z));
  }
  const tmp=new T.Object3D(),grain=new T.Matrix4();
  const bounds=new T.Sphere(V(),1.96),frustum=new T.Frustum(),projection=new T.Matrix4();
  let amount=n;
  parts.push({label:'Хлоропласты',part:'chloroplast',set(f){
    amount=Math.round(f*n);
  }});
  return t=>{
    const {camera,height}=scene.userData;
    if(camera){
      // A shared draw buffer still allows individual plastids to be culled.
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projection);
      stacks.geometry=height*camera.projectionMatrix.elements[5]>camera.position.length()*205?full:small;
    }
    let count=0;
    for(let i=0;i<amount;i++){
      const {center,tangent,cross,q,size,phase,tilt}=sites[i];
      bounds.center.copy(center).applyQuaternion(scene.quaternion);
      if(camera&&!scene.userData.inField&&!frustum.intersectsSphere(bounds))continue;
      const cycle=t*.66+phase;
      tmp.position.copy(center).addScaledVector(tangent,.24*sin(cycle)).addScaledVector(cross,.093*cos(cycle));
      tmp.quaternion.copy(q);
      tmp.rotateX(.21*sin(.73*cycle)+tilt);
      tmp.rotateZ(tilt+.14*cos(.95*cycle));
      tmp.scale.setScalar(size);
      tmp.updateMatrix();
      for(const mesh of membranes)mesh.setMatrixAt(count,tmp.matrix);
      stacks.setMatrixAt(count,tmp.matrix);
      // Starch inclusions above and below the stacks.
      for(let j=0;j<3;j++){
        const a=j*turn/3+phase;
        grain.makeScale(.22,.14,.094).setPosition(.68*cos(a),.36*sin(a),j===1?-.43:.43);
        grains.setMatrixAt(count*3+j,grain.premultiply(tmp.matrix));
      }
      if(stacks.geometry===full){
        for(let j=0;j<local.length;j++)globules.setMatrixAt(count*local.length+j,grain.multiplyMatrices(tmp.matrix,local[j]));
      }
      count++;
    }
    globules.count=stacks.geometry===full?count*local.length:0;
    globules.instanceMatrix.needsUpdate=globules.count>0;
    stacks.count=count;
    for(const mesh of membranes)mesh.count=count;
    grains.count=count*3;
    for(const mesh of [...membranes,stacks,grains])mesh.instanceMatrix.needsUpdate=true;
  };
}

// Short-range streaming around the circumference. Each packet has its own
// phase along an actin cable, so stopping the clock also freezes transport.
function streaming(surface,scene,rng,parts){
  const tracks=[];
  const particles=instances(scene,new T.SphereGeometry(1,12,8),
    new T.MeshPhongMaterial({color:0xffffff,specular:0xffffff}),176);
  const cables=new T.Group();
  cables.userData.part='actin';cables.userData.anchors=[];
  particles.userData.part='vesicle';
  scene.add(cables);
  const material=new T.MeshPhongMaterial({color:0x9bd5c3,transparent:true,opacity:.43,depthWrite:false});
  for(let i=0;i<10;i++){
    const curve=perimeter(surface,(i-4.5)*.255,.22+.08*rng(),.108);
    tracks.push(curve);
    layer(cables,new T.TubeGeometry(curve,175,.014,4,true),material,1);
  }
  // Two tonoplast-lined strands cross the central vacuole. Their lumen
  // is cytoplasm, continuous with the cortical layer at the endpoints.
  const bridges=[
    [V(-12.7,-1.4,1.5),V(-8.1,-.28,1.25),V(-3.2,-.68,1.82),V(.67,.14,1.4),V(4.7,.32,1.7),V(8.92,1.5,1.12)],
    [V(-8.6,4.79,1.45),V(-6.34,2.77,1.62),V(-5.65,1.01,1.73),V(-3.2,-.68,1.82)]
  ];
  const sheath=glaze(0x6acfc0,.56);
  for(const [j,points] of bridges.entries()){
    const arc=new T.CatmullRomCurve3(points);
    const radius=j?.118:.158;
    layer(cables,new T.TubeGeometry(arc,104,radius,13),sheath,2);
    layer(cables,new T.TubeGeometry(arc,104,.012,6),material,1);
    tracks.unshift(arc);
  }
  const motion=Array.from({length:particles.count},(_,i)=>{
    particles.setColorAt(i,new T.Color(i%3===0?0xf9b772:0xffe491));
    const j=i%tracks.length;
    const rate=(j%2?-1:1)*(.94+rng()*1.34)/tracks[j].getLength();
    const phase=rng(),r=.041+(j<2?.04:.057)*rng();
    return {path:tracks[j],rate,phase,r,open:j<2};
  });
  const point=V(),matrix=new T.Matrix4();
  for(const path of tracks)cables.userData.anchors.push(...path.getPoints(8));
  parts.push({label:'Актин',part:'actin',set:f=>material.opacity=f});
  parts.push({label:'Везикулы',part:'vesicle',set:f=>particles.count=Math.round(f*motion.length)});
  return t=>{
    for(let i=0;i<particles.count;i++){
      const {path,rate,phase,r,open}=motion[i];
      const u=T.MathUtils.euclideanModulo(t*rate+phase,1);
      path.getPointAt(u,point);
      const size=r*(open?Math.min(1,30*u,30*(1-u)):1);
      particles.setMatrixAt(i,matrix.makeScale(size,size,size).setPosition(point));
    }
    particles.instanceMatrix.needsUpdate=true;
  };
}

async function cytosol(surface,scene,rng,parts,kit,reserved,pause){
  const nucleus=kit.nucleus();
  nucleus.scale.setScalar(2.42);
  nucleus.position.copy(nuclearSite);
  nucleus.rotation.y=-.63;
  scene.add(nucleus);
  parts.push({label:'Оболочка ядра и ЭПС',part:'nucleus',fixed:1,set:kit.nuclearOpacity});

  function site(r){
    for(let i=0;i<1000;i++){
      const axis=direction(turn*rng(),Math.asin(2*rng()-1));
      const {point:p,normal}=surface(axis);
      p.addScaledVector(normal,-(.4+r+(1.77-2*r)*rng()));
      if(p.distanceTo(nuclearSite)<r+3.38)continue;
      if(reserved.some(([c,s])=>c.distanceToSquared(p)<(s+r)**2))continue;
      return {p,normal};
    }
    throw Error('Mesophyll cortex full');
  }
  const bodies=[];
  function cluster(label,n,size,build){
    const members=[];
    for(let i=0;i<n;i++){
      const s=size*(.81+.24*rng());
      const {p,normal}=site(s);
      reserved.push([p,s]);
      const obj=build();
      const tangent=V().crossVectors(V(.27,.53,.74),normal).normalize();
      const cross=V().crossVectors(normal,tangent);
      const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(tangent,cross,normal));
      q.multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),turn*rng()));
      obj.scale.setScalar(s);
      scene.add(obj);
      bodies.push({p,tangent,q,obj,phase:rng()*turn});
      members.push(obj);
    }
    parts.push({label,part:members[0].userData.part,set:f=>members.forEach((g,i)=>g.visible=i<Math.round(f*n))});
  }
  cluster('Митохондрии',11,.83,()=>kit.mito());
  cluster('Аппараты Гольджи',5,.65,()=>kit.golgi());
  const peroxisomes=instances(scene,new T.IcosahedronGeometry(1,3),
    new T.MeshPhongMaterial({color:0x6fd8b2,specular:0xc2e9dd}),40);
  peroxisomes.userData.part='peroxisome';
  const positions=Array.from({length:40},()=>{
    const r=.16+.126*rng(),{p}=site(r+.08);
    reserved.push([p,r+.08]);
    return {p,r};
  });
  parts.push({label:'Пероксисомы',part:'peroxisome',set:f=>peroxisomes.count=Math.round(f*positions.length)});
  const ribosomes=[];
  for(let i=0;i<16500;i++){
    if(i%1024===0)await pause();
    const {p}=site(.04);
    ribosomes.push(p.x,p.y,p.z);
  }
  kit.free(scene,ribosomes);
  parts.push({label:'Рибосомы 80S',part:'ribosome',set:f=>kit.ribosomes(f)});
  const matrix=new T.Matrix4();
  return t=>{
    for(const {p,tangent,q,obj,phase} of bodies){
      if(!obj.visible)continue;
      obj.position.copy(p).addScaledVector(tangent,.2*sin(t*.99+phase));
      obj.quaternion.copy(q);
      obj.rotateX(.23*sin(t*.5+phase));
      obj.rotateZ(.18*cos(t*.85+phase));
    }
    for(let i=0;i<peroxisomes.count;i++){
      const {p,r}=positions[i];
      peroxisomes.setMatrixAt(i,matrix.makeScale(r,r,r).setPosition(
        p.x+.082*sin(t*.82+i),p.y+.06*cos(t*.96+i),p.z+.07*sin(t+i)));
    }
    peroxisomes.instanceMatrix.needsUpdate=true;
    kit.update(t);
  };
}

export async function mesophyll(id,inside,exterior,pause=timeSlice()){
  const kit=await eukaryote('er',pause);
  const wheat=id==='syria',surface=axis=>sample(axis,wheat);
  const rng=sequence(wheat?5423:3329),reserved=[],parts=[];
  const [skin,outer,inner,vacuole]=await shells(surface,pause);
  layer(exterior,outer,glaze(0xdee990,.57,true),7);
  layer(exterior,inner,glaze(0x9fda93,.36,true),6);
  const tonoplast=glaze(0x68d4ce,.89);
  layer(inside,vacuole,tonoplast,1).userData.part='vacuole';
  await pause();
  const chloroplasts=plastids(surface,inside,rng,reserved,parts);
  parts.push({label:'Тонопласт',part:'vacuole',fixed:.89,set:f=>tonoplast.opacity=f});
  await pause();
  const organelles=await cytosol(surface,inside,rng,parts,kit,reserved,pause);
  await pause();
  const stream=streaming(surface,inside,rng,parts);
  return {skin,wallSurface:outer,radius:15.8,width:7.5,parts,update(t){
    chloroplasts(t);
    organelles(t);
    stream(t);
  }};
}
