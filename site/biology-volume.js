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
function film(color,opacity=.14,power=.62){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{tint:{value:new T.Color(color)},opacity:{value:opacity},power:{value:power}},
    vertexShader:`varying vec3 N,P,W;void main(){N=normalMatrix*normal;W=position;vec4 p=modelViewMatrix*vec4(position,1.);P=p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec3 N,P,W;uniform vec3 tint;uniform float opacity,power;
      void main(){
        float rim=pow(1.-abs(dot(normalize(N),normalize(P))),2.3);
        float n=fract(sin(dot(floor(W*250.),vec3(19.313,7.19,3.8)))*419.3);
        float veins=sin(14.*W.x+sin(23.*W.y+4.*W.z))*cos(17.*W.z+12.*W.y);
        gl_FragColor=vec4(tint*(.22+.68*n+rim*.98+veins*.14),min(.97,opacity*(.56+.8*n)+power*rim));
        #include <colorspace_fragment>
      }`
  });
}
function ball(g,mat,pos,x,y=x,z=x){
  const b=mesh(g,new T.SphereGeometry(1,32,20),mat);
  b.scale.set(x,y,z);b.position.set(...pos);return b;
}
function tube(g,mat,points,r,closed=false){
  const c=new T.CatmullRomCurve3(points.map(p=>new V(...p)),closed);
  return mesh(g,new T.TubeGeometry(c,Math.min(620,points.length*3),r,7,closed),mat);
}
const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1),i));
function dots(g,points,color,size,opacity=.8){
  const geo=new T.BufferGeometry().setFromPoints(points.map(p=>new V(...p)));
  const mat=new T.PointsMaterial({color,size,opacity,transparent:true,depthWrite:false});
  mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(length(gl_PointCoord-.5)>.5)discard;')};
  g.add(new T.Points(geo,mat));
}
function change(geometry,fn){
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++)p.setXYZ(i,...fn(p.getX(i),p.getY(i),p.getZ(i)));
  geometry.computeVertexNormals();return geometry;
}
const signedPow=(x,k)=>Math.sign(x)*Math.pow(Math.abs(x),k);
function envelope(g,color,shape,width,random){
  const geom=change(new T.SphereGeometry(1,96,60),shape);
  mesh(g,geom,film(color,.058));
  const ring=series(151,t=>shape(Math.cos(t*tau),Math.sin(t*tau),0)).slice(1);
  tube(g,solid(color,.35),ring,width,true);
  tube(g,solid(color,.15),ring.map(p=>p.map(x=>x*.97)),width*.52,true);
  const scatter=series(5800,()=>{
    const a=random()*tau,h=random()*2-1,k=Math.sqrt(1-h*h);
    return shape(k*Math.cos(a),k*Math.sin(a),h).map(v=>v*(.97+.031*random()));
  });
  dots(g,scatter,color,.021,.55);
}
function mitochondrion(g){
  const skin=solid(0xcf612b,.21),edge=solid(0xffaf52,.54);
  const shape=(x,y,z)=>[x,y*.49+.24*x*x-.095,z*.47];
  // Longitudinal section, two membranes with the inner one folded inward.
  mesh(g,change(new T.SphereGeometry(1,52,30,Math.PI,Math.PI),shape),skin);
  mesh(g,change(new T.SphereGeometry(.92,52,30,Math.PI,Math.PI),shape),solid(0x5c2418));
  const ring=series(96,t=>shape(Math.cos(t*tau),Math.sin(t*tau),0)).slice(1);
  tube(g,edge,ring,.022,true);
  tube(g,solid(0xff8942,.48),ring.map(p=>p.map(v=>v*.91)),.017,true);
  for(let i=-4;i<=4;i++){
    const x=i*.168,y=.434*Math.sqrt(1-x*x/.82)*(i%2?1:-1);
    const fold=series(19,t=>[x-.040*Math.cos(Math.PI*t)+.027*Math.sin(i+3*Math.sin(Math.PI*t)),
      .24*x*x-.095+y*(1-(1.26+.2*Math.cos(i*3))*Math.sin(Math.PI*t)),.012]);
    const sheet=change(new T.PlaneGeometry(1,1,18,6),(u,v)=>{
      const [a,b]=fold[Math.round((u+.5)*18)];return [a,b*(1-.58*(v+.5)),-.34*(v+.5)];
    });
    mesh(g,sheet,skin);tube(g,edge,fold,.016);
  }
  dots(g,series(950,(_,i)=>{
    const a=2.4*i,r=Math.sqrt(i/950)*.86;
    return shape(r*Math.cos(a),r*Math.sin(a),-.31+.3*Math.sin(8*i));
  }),0xffac60,.017,.48);
  mesh(g,change(new T.SphereGeometry(1,42,26,0,Math.PI),shape),film(0xff983a,.055,.48));
}
function chloroplast(g){
  const shape=(x,y,z)=>[x,.56*y,.44*z];
  mesh(g,change(new T.SphereGeometry(1,48,30,Math.PI,Math.PI),shape),solid(0x14523e));
  mesh(g,change(new T.SphereGeometry(1,48,30),shape),film(0x95e667,.1));
  const ring=series(80,t=>shape(Math.cos(t*tau),Math.sin(t*tau),0)).slice(1);
  for(const s of [.94,1])tube(g,solid(0x9fd658,.25),ring.map(p=>p.map(v=>v*s)),.016,true);
  dots(g,series(880,(_,i)=>{
    const a=2.4*i,r=Math.sqrt(i/880)*.9;
    return shape(r*Math.cos(a),r*Math.sin(a),-.26+.3*Math.sin(8*i));
  }),0xbef58f,.016,.42);
  const lime=solid(0x94d931,.2),leaf=solid(0x3e9a23);
  for(let i=-2;i<=2;i++){
    const x=i*.345;
    for(let k=-3;k<=3;k++){
      const b=ball(g,k%2?lime:leaf,[x,k*.063+.074*Math.sin(i*3.6),0],.143,.042,.14);
      b.rotation.x=.22;
    }
    if(i<2)tube(g,lime,[[x,.064,0],[x+.17,.03,.044],[x+.34,-.03,0]],.02);
  }
}
function nucleus(g,random){
  ball(g,film(0xd7b8ff,.28),[0,0,0],1);
  ball(g,film(0x8946c2,.32),[0,0,0],.945);
  ball(g,solid(0xae488d,.16),[-.12,.06,.37],.364);
  ball(g,film(0xffc7cf,.2),[-.12,.06,.37],.39);
  for(let i=0;i<13;i++){
    const a=random()*tau,b=random()*tau;
    tube(g,solid(i%2?0xa476d6:0x684399),series(42,t=>{
      const r=.64+.15*Math.sin(21*t+a);
      return [r*Math.cos(8*t+b),r*Math.sin(8*t+b),.41*Math.cos(14*t+a)];
    }),.019);
  }
  const pores=series(185,(_,i)=>{
    const y=i/92-1,r=Math.sqrt(1-y*y);return [r*Math.sin(i*2.4),y,r*Math.cos(i*2.4)];
  });
  dots(g,pores,0xf0dcff,.074,.83);
}
function stack(g,rough,random){
  const beads=[];
  for(let i=0;i<6;i++){
    const surface=(x,y,z)=>{
      const u=x*(1-.018*i+.04*Math.sin(i*4));
      return [u,i*.144-.32+y*.074+(rough?.44:-.36)*u*u+.042*Math.cos(6*u+i*.6+z*2),z*.49];
    };
    mesh(g,change(new T.SphereGeometry(1,55,22),surface),solid(rough?0x278aad:0xd76574));
    const arc=series(36,t=>surface(Math.cos(Math.PI*t),0,Math.sin(Math.PI*t)));
    tube(g,solid(rough?0x6bc3df:0xff9f86,.23),arc,.026);
    if(rough)for(let k=0;k<52;k++){
      const t=random()*Math.PI;
      beads.push(surface(Math.cos(t),random()-.5,Math.sin(t)+.05));
    }
  }
  if(rough)dots(g,beads,0xfed5a6,.05);
  else for(let i=0;i<13;i++)ball(g,solid(0xff916f),[(i%2?1:-1)*(.93+random()*.23),random()*.92-.58,random()*.5],.04+random()*.052);
}
export function makeCell(type){
  let seed=365;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const root=new T.Group(),parts=new Map();
  const plant=type==='plant',yeast=type==='fungus',prok=['archaeon','bacterium'].includes(type),arch=type==='archaeon';
  const unit=(id,pos,scale,angle,fn)=>{
    const g=group(root,pos);g.userData.id=id;
    g.rotation.z=angle;g.scale.setScalar(scale);fn(g,random);
    if(!parts.has(id))parts.set(id,g);
    return g;
  };
  const shape=(x,y,z)=>{
    const wave=1+.031*Math.sin(6*x+2*z)*Math.cos(5*y+z)+.022*Math.sin(y*9+x*3);
    if(plant)return [3.04*signedPow(x,.48),2.24*signedPow(y,.48),1.85*signedPow(z,.48)];
    if(prok)return arch?[2.45*x*wave,2.25*y*wave,2*z*wave]:[3.08*signedPow(x,.66),1.54*y,1.54*z];
    return yeast?[2.07*x,2.54*y,1.96*z]:[2.89*x*wave,2.62*y*wave,2.54*z*wave];
  };
  const shade={animal:0x64d9d4,plant:0x83ce80,fungus:0xf2bc73,archaeon:0xe798af,bacterium:0x7db9ef}[type];
  const shell=unit('membrane',[0,0,0],1,0,g=>envelope(g,shade,shape,type==='animal'?.021:.045,random));
  if(type!=='animal'){
    const wall=unit('wall',[0,0,0],1.046,0,g=>{
      const ring=series(120,t=>shape(Math.cos(t*tau),Math.sin(t*tau),0)).slice(1);
      tube(g,solid(shade),ring,plant?.068:.035,true);
      mesh(g,change(new T.SphereGeometry(1,64,42),shape),film(shade,.022,.34));
    });
    wall.userData.anchor=[...shape(.707,.707,0)];
  }
  shell.userData.anchor=shape(yeast?-.707:.707,-.707,0);
  const shower=series(2800,()=>{
    const r=Math.pow(random(),1/3)*.95,a=random()*tau,h=random()*2-1,s=Math.sqrt(1-h*h);
    return shape(r*s*Math.cos(a),r*s*Math.sin(a),r*h);
  });
  dots(root,shower,shade,.025,.5);
  dots(root,shower.slice(0,824),0xfae8b3,.014,.85);
  if(!prok&&!plant){
    const fibers=film(0x75bebe,.18,.08);
    for(let i=0;i<28;i++){
      const angle=i*2.4;
      tube(root,fibers,series(8,t=>shape(.86*t*Math.cos(angle+.34*Math.sin(5*t+i)),.86*t*Math.sin(angle+.34*Math.sin(5*t+i)),-.34+.31*Math.cos(2*t+i))),.009);
    }
  }
  unit('ribosome',[0,0,0],1,0,g=>{
    dots(g,shower.slice(0,320),0xffcf9a,.047,.89);
    g.userData.anchor=shower[0];
  });
  if(prok){
    unit('nucleoid',[0,0,0],1,0,g=>{
      tube(g,solid(0xd09bf2,.18),series(260,t=>{
        const a=t*tau,r=.79+.27*Math.sin(10*a);
        return [(arch?1.31:1.88)*r*Math.cos(a)+.21*Math.cos(17*a+.8),r*Math.sin(a)+.24*Math.sin(21*a),.37*Math.sin(11*a)];
      }).slice(1),.033,true);
    });
    unit('plasmid',[1.21,-.78,.74],.36,.62,g=>{
      tube(g,solid(0xffb258),series(34,t=>[Math.cos(t*tau),.6*Math.sin(t*tau),.1*Math.sin(t*4*tau)]).slice(1),.063,true);
    });
    unit(arch?'archaellum':'flagellum',[-(arch?2.36:3),0,0],1,0,g=>{
      g.userData.anchor=[-.78,-.94,.27];
      for(let i=0;i<(arch?3:1);i++)tube(g,solid(shade),series(44,t=>[-1.27*t,.34*Math.sin(8*t+i)-1.5*t+i*.7*t,.32*Math.cos(t*9+i)]),.031);
    });
    return {root,parts};
  }
  const core=plant?[-1.91,.54,.24]:yeast?[-.71,.56,.11]:[-.39,.31,.36];
  unit('nucleus',core,plant?.68:yeast?.78:1.03,0,nucleus);
  unit('er',plant?[-1.94,-.39,.23]:yeast?[-.52,-.65,.24]:[-.65,-1.02,.57],plant?.59:yeast?.72:1.02,-.26,(g,r)=>stack(g,true,r));
  unit('golgi',plant?[2.04,-.41,.4]:yeast?[.81,-.77,.5]:[1.52,-.61,.62],plant?.52:yeast?.61:.79,.98,(g,r)=>stack(g,false,r));
  if(plant||yeast){
    unit('vacuole',plant?[.07,.06,-.08]:[.86,.52,0],1,0,g=>ball(g,film(0x66c9ff,.36),[0,0,0],plant?1.34:.81,plant?1.56:1,1.19));
  }
  if(plant)for(const [x,y,a] of [[1.94,1.18,.59],[-1.57,-1.46,-.38],[1.68,-1.45,.31],[-.32,1.69,.06]]){
    unit('chloroplast',[x,y,.17],.71,a,chloroplast);
  }
  const mito=plant?[[-2.27,1.49,.1,-.38],[.13,-1.82,.33,.23]]:yeast?[[.13,1.83,.21,.23],[-.24,-1.81,.06,-.29]]:[
    [1.32,1.16,.65,.6],[-1.95,-.37,.68,-1.14],[-.34,1.87,.27,-.26],[.54,-1.88,.21,.12],[.42,.09,-1.39,-.86]];
  for(const [x,y,z,a] of mito)unit('mitochondrion',[x,y,z],plant?.49:yeast?.59:.741,a,mitochondrion);
  if(!plant&&!yeast){
    unit('lysosome',[-1.88,1.05,.49],.38,0,g=>{
      ball(g,film(0xf8cb6c,.56),[0,0,0],1);
      dots(g,shower.slice(0,160).map(p=>p.map(v=>v*.3)),0xffb63f,.09);
    });
  }
  for(let i=0;i<62;i++){
    const p=shower[i+100];if(Math.abs(p[2])<.65||plant&&Math.abs(p[0])<1.6)continue;
    if([...parts.values()].some(obj=>['nucleus','mitochondrion','chloroplast','vacuole','golgi'].includes(obj.userData.id)&&Math.hypot(p[0]-obj.position.x,p[1]-obj.position.y)<obj.scale.x*1.04))continue;
    unit('vesicle',p,.057+random()*.13,0,g=>ball(g,film(i%3?0x6fc8ee:0xe9a989,.38),[0,0,0],1));
  }
  return {root,parts};
}

// A small patch of the energy-converting membrane, viewed edge-on.
// Positive y faces the intermembrane space (or thylakoid lumen).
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
