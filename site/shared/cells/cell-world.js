import {isMesophyll} from './cell-paths.js';
import {visibleSurfaces} from './visible-surfaces.js';
import * as T from '../../engine/three.module.min.js';
import {buildHost,hostControls} from './host-world.js';
import {timeSlice} from './assembly.js';
import {disposeLevels} from './cell-detail.js';
import {immersion,clock,opaqueFilm} from './optics.js';

// See scripts/export-cell.py. Merge surfaces of the same material into one
// draw call. Rebuild the closed rows and keep the two baked light channels.
async function unpack(buffer,host,pause){
  const view=new DataView(buffer);
  if(view.getUint32(0)!==0x53534331)throw Error('Cell bundle version');
  const batches=new Map(),decode=new TextDecoder();
  let off=8;
  for(let i=0;i<view.getUint32(4,true);i++){
    const name=decode.decode(new Uint8Array(buffer,off,12)).split('\0')[0];
    const rows=view.getUint16(off+12,true),cols=view.getUint16(off+14,true);
    const count=view.getUint32(off+16,true);
    off+=20;
    const block={rows,cols,data:new Int16Array(buffer,off,count*4)};
    if(!batches.has(name))batches.set(name,[]);
    batches.get(name).push(block);
    off+=count*8;
  }
  if(buffer.byteLength-off!==64**3)throw Error('Incomplete cell bundle');
  const texture=new T.Data3DTexture(new Uint8Array(buffer,off),64,64,64);
  texture.format=T.RedFormat;texture.wrapS=texture.wrapT=texture.wrapR=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  const groups=[];
  for(const [name,parts] of batches){
    if(host)break;
    await pause();
    const count=parts.reduce((s,p)=>s+p.data.length/4,0);
    const positions=new Float32Array(count*3),values=new Float32Array(count*2);
    const lines=['actin','cable','branch'].includes(name);
    const surface=parts[0].rows>0;
    const indices=[];
    let base=0;
    for(const {data,rows,cols} of parts){
      for(let j=0;j<data.length/4;j++){
        const id=base+j,extra=data[j*4+3];
        for(let c=0;c<3;c++)positions[3*id+c]=data[4*j+c]/2048;
        if(surface){
          values[id*2]=(extra&255)/255;
          values[id*2+1]=(extra>>>8&255)/255;
          if(j<rows*cols){
            const next=(j+1)%cols?id+1:id+1-cols;
            indices.push(id,next,next+cols,id,next+cols,id+cols);
          }
        }else if(lines){
          if(!extra)indices.push(id-1,id);
        }else values[id*2]=extra/16384;
      }
      base+=data.length/4;
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(positions,3));
    geometry.setAttribute('baked',new T.BufferAttribute(values,2));

    if(indices.length)geometry.setIndex(indices);
    if(surface)geometry.computeVertexNormals();
    groups.push({name,geometry,lines,surface});
  }
  return {groups,texture};
}

const vertex=`
  varying vec3 P,N,V,localView;
  varying vec2 lighting;
  attribute vec2 baked;
  uniform vec2 pixel;
  void main(){
    P=position;
    N=normalMatrix*normal;
    V=-(modelViewMatrix*vec4(position,1.)).xyz;
    localView=V*mat3(modelViewMatrix);
    gl_Position=projectionMatrix*vec4(-V,1.);
    lighting=baked;
    #ifdef BEAD
      float diameter=baked.x*projectionMatrix[1][1]/(V.z*pixel.y);
      gl_PointSize=clamp(diameter,1.3,96.);
      lighting.x=clamp(diameter/1.3,.24,1.);
    #endif
  }`;

const common=`
  varying vec3 P,N,V,localView;
  varying vec2 lighting;
  uniform vec2 pixel;
  uniform float stage,cutDepth,focus;
  uniform highp sampler3D field;
  float noiseAt(vec3 p){
    return texture(field,p/64.).r-.5;
  }
  vec3 key=normalize(vec3(-.69,.71,.18));
  vec3 rose=vec3(1.,.75,.65);
`;

const anatomy=common+`
  uniform vec3 tone;
  uniform float opacity;
  void main(){
    if(V.z<cutDepth)discard;
    vec3 n=normalize(N),v=normalize(V);
    float alpha=opacity;
    #ifdef BEAD
      vec2 xy=gl_PointCoord*2.-1.;
      float rr=dot(xy,xy);
      if(rr>1.)discard;
      n=vec3(xy.x,-xy.y,sqrt(1.-rr));
      vec3 rgb=tone*(.59+.42*dot(n,key))+.18*pow(max(0.,dot(n,normalize(key+v))),10.);
      alpha*=lighting.x*(1.-smoothstep(.72,1.,rr));
    #elif defined(STRAND)
      vec3 rgb=tone*(.86+.38*noiseAt(P*10.));
    #else
      if(!gl_FrontFacing)n=-n;
      float grain=.6*noiseAt(P*36.)+.48*noiseAt(P*94.)+.28*noiseAt(P*225.);
      // Object-space relief is fixed to the membranes as they rotate.
      float height=.64*noiseAt(P*15.)+grain;
      vec3 a=dFdx(-V),b=dFdy(-V);
      vec3 u=cross(b,n),w=cross(n,a);
      float det=dot(a,u);
      vec3 grad=sign(det)*(u*dFdx(height)+w*dFdy(height));
      n=normalize(n-.009*grad/(abs(det)+.026*length(grad)+1.e-10));
      float sun=clamp(.48+.54*dot(n,key)+.18*grain,0.,1.);
      float contour=pow(1.-abs(dot(n,v)),2.);
      float shine=pow(max(0.,dot(n,normalize(key+v))),18.);
      float contact=.55+.45*lighting.x;
      float sky=.73+.27*lighting.y;
      vec3 rgb=tone*(vec3(.425,.45,.53)+sun*vec3(.58,.51,.51)+grain*.29);
      rgb+=rose*(.098*contour+.13*shine)*(.47+sun);
      rgb*=contact*sky;
    #endif
    #ifdef FIBRE
      vec3 radial=normalize(vec3(-V.x,-V.y,cameraPosition.z-V.z));
      alpha*=smoothstep(.15,.83,radial.z);
    #endif
    #ifdef EXTERNAL
      alpha*=1.-smoothstep(.1,.25,stage);
    #endif
    gl_FragColor=vec4(rgb,alpha);
  }`;

const film=common+`
  uniform sampler2D organelles,distances;
  #ifdef SPECIALIST
    uniform vec3 dye;
  #endif
  uniform vec2 clip;
  #ifdef PATCH
    uniform sampler2D leaflet,traffic;
    uniform float extent;
    uniform vec3 site,tangent,bitangent;
    uniform vec2 period;
  #endif
  float separation(vec2 uv){
    float z=texture2D(distances,uv).r;
    return max(0.,clip.x*clip.y/(clip.y-z*(clip.y-clip.x))-V.z);
  }
  void main(){
    vec3 v=normalize(V),n=normalize(N);
    vec3 p=P+noiseAt(P*2.7)*.105;
    float low=noiseAt(p*5.)+.52*noiseAt(p*13.);
    float grain=noiseAt(p*34.)+.81*noiseAt(p*81.)+.58*noiseAt(p*186.);
    float edge=pow(1.-clamp(dot(n,v),0.,1.),1.8);
    float sun=clamp(dot(key,n)+.05*low+.047*grain,0.,1.);
    vec3 glow=vec3(1.,.828,.748)*pow(sun,3.9)*(.56+.217*edge+.091*grain);
    #ifdef NEIGHBOUR
      vec3 c=vec3(.206,.153,.213)+vec3(.203,.149,.158)*sun;
      c+=glow*.084+.03*low+.032*grain+.038*edge;
      float skylight=exp(-.094*dot(P.xy-vec2(-7.,5.35),P.xy-vec2(-7.,5.35)));
      c+=vec3(.68,.56,.47)*skylight;
    #else
      vec3 body=vec3(0.),c=vec3(0.);
      if(stage<${opaqueFilm}){
        vec2 uv=gl_FragCoord.xy*pixel+pixel*vec2(low,grain)*1.4;
        float gap=separation(uv);
        float farSide=smoothstep(.35,5.,gap);
        vec3 middle=texture2D(organelles,uv).rgb;
        body=middle;
        vec2 dir=vec2(1.,0.);
        for(int i=1;i<=8;i++){
          dir=mat2(-.737,.675,-.675,-.737)*dir;
          vec2 q=uv+dir*pixel*sqrt(float(i)/8.)*(1.08+farSide*2.32);
          body+=texture2D(organelles,q).rgb;
        }
        body/=9.;
        body=mix(body,middle,.72);
        // Account for the thicker cytoplasm and two cellulose layers.
        #ifdef MESOPHYLL
          body*=vec3(1.13,1.18,1.09);
          farSide*=.21;
        #else
          farSide*=.48;
        #endif
        glow*=vec3(.59,.66,.82);
        float weight=(1.-edge*.79)*(.825-.54*farSide);
        vec3 haze=vec3(.211,.279,.35)+vec3(.24,.23,.234)*sun;
        glow+=vec3(.115,.16,.20)*edge;
        haze+=.075*low+.155*grain;
        c=mix(haze,body,weight)+glow;
        c=mix(c,vec3(dot(c,vec3(.23,.57,.20))),.115)+vec3(.017,.027,.039);
        c+=.022*low+.051*grain+vec3(.035,.044,.072)*edge;
        #ifdef SPECIALIST
          c=mix(c,dye*(.37+.53*sun+.1*grain)+glow,.19);
          #ifdef RED_CELL
           float concave=smoothstep(.15,.80,length(P.xy)*.26);
           c=mix(c,dye*(.42+.47*sun+.078*grain)*(.62+.43*concave)+glow*.37,.91);
           float dimple=exp(-5.*pow(length(P.xy)*.26,2.));
           c*=1.-.26*dimple;
           c+=edge*vec3(.18,.044,.045);
           c+=vec3(.25,.136,.105)*pow(max(0.,dot(n,normalize(vec3(-.5,.57,.65)))),10.);
           c+=.07*vec3(1.,.51,.35)*smoothstep(.62,.85,concave);
          #endif
        #endif
      }
      if(stage>.118){
        float small=noiseAt(p*330.)+.67*noiseAt(p*779.);
        c=mix(c,vec3(.413,.381,.519)+.22*small+.13*grain+.065*low,smoothstep(.118,${opaqueFilm},stage));
      }
      #ifdef PATCH
        if(stage>0.){
          // Project the very same molecular geometry onto the picked skin.
          vec3 local=(P-site)*1000.;
          vec2 coords=vec2(dot(local,tangent),dot(local,bitangent));
          // Low frequency distortions break up the repeating distant
          // texture. Remove them before matching the live 3D leaflets.
          float warp=smoothstep(52.,210.,extent);
          vec2 slow=vec2(noiseAt(P*10.4),noiseAt(P.yzx*9.1));
          coords+=warp*(slow*27.+vec2(noiseAt(P*57.),noiseAt(P.zxy*63.))*4.);
          coords+=warp*9.*sin(mat2(.013,-.024,.022,.008)*coords);
          // Reflect neighbouring patches independently. With the centre
          // patch unchanged, all pores line up with the live geometry.
          vec2 uv0=coords/period+.5;
          vec2 dx=dFdx(uv0),dy=dFdy(uv0);
          vec2 tile=floor(uv0);
          vec2 bits=fract(sin(mat2(31.7,51.4,19.1,76.8)*tile)*1937.18);
          vec2 farUV=mix(fract(uv0),1.-fract(uv0),step(vec2(.5),bits));
          float distant=smoothstep(54.,116.,extent);
          vec4 base=textureGrad(leaflet,uv0,dx,dy);
          vec4 flow=textureGrad(traffic,uv0,dx,dy);
          if(distant>0.){
            base=mix(base,textureGrad(leaflet,farUV,dx,dy),distant);
            flow=mix(flow,textureGrad(traffic,farUV,dx,dy),distant);
          }
          vec3 layer=mix(base.rgb,flow.rgb,flow.a);
          c=mix(c,layer*(.92+.19*low+.08*grain),smoothstep(.05,.94,stage));
        }
      #endif
      // Show the illuminated cytosol between clipped organelles. The
      // previous black fill lost the contour on a dark background.
      vec3 section=body+vec3(.11,.162,.204)*(.88+.21*low+.13*grain)
        *(1.-smoothstep(.045,.40,max(body.r,max(body.g,body.b))));
      section+=vec3(.14,.155,.19)*pow(edge,.79);
      c=mix(c,section,focus*.86);
    #endif
    gl_FragColor=vec4(c,1.);
  }`;

const paints={
  free:[0xc39384,.43],actin:[0x937583,.141],branch:[0xba95a4,.25],sugar:[0xb595a4,.38],
  nucleus:[0xe991a1,.39],nucleolus:[0x67304b],granule:[0x9b5768,.94],
  er:[0xbb92c5],smooth:[0x837ea0],golgi:[0xf19368],vesicle:[0xe3aa87,.74],
  crista:[0xd3865e],outer:[0x8c4c33,.16],boundary:[0x72371e,.18],
  ribosome:[0xf7c7ad,.99],cable:[0xc19371,.255],pore:[0xeea7a4,.57],
};

let cellData;
async function loadCell(){
  const url=new URL('cell-v2.bin',import.meta.url);
  const preview=new URLSearchParams(location.search).get('preview');
  if(preview)url.searchParams.set('preview',preview);
  const response=await fetch(url);
  if(!response.ok)throw Error('Cell model HTTP '+response.status);
  return response.arrayBuffer();
}

export async function blenderWorld(id=null,whenVisible){
  cellData??=loadCell().catch(error=>{cellData=null;throw error});
  const buffer=await cellData;
  if(whenVisible)await whenVisible();
  const {groups,texture}=await unpack(buffer,id,timeSlice(whenVisible));
  const scene=new T.Scene(),cell=new T.Group(),inside=new T.Scene();
  scene.add(cell);
  inside.background=new T.Color(0x101523);
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)});
  const pixel={value:new T.Vector2()},clip={value:new T.Vector2()};
  const shared={pixel,clip,cutDepth:{value:0},focus:{value:0},stage:immersion,field:{value:texture},
    organelles:{value:target.texture},distances:{value:target.depthTexture}};
  const host=id?await buildHost(id,inside,scene,cell,texture,whenVisible):null;
  if(id==='erythrocyte')inside.background=new T.Color(0x53212a);
  if(host)groups.push({name:'skin',geometry:host.geometry,surface:true});
  let skin;
  for(const {name,geometry,lines,surface} of groups){
    const fibre=name==='cable'||name==='actin';
    const outside=fibre||name==='sugar'||name==='branch';
    const isFilm=name==='skin'||name==='tissue';
    const [color,alpha=1]=paints[name]||[0];
    const defines={};
    if(name==='skin'){
      defines.PATCH=1;
      if(isMesophyll(id))defines.MESOPHYLL=1;
      Object.assign(shared,{leaflet:{value:null},traffic:{value:null},extent:{value:0},site:{value:new T.Vector3()},
        tangent:{value:new T.Vector3()},bitangent:{value:new T.Vector3()},period:{value:new T.Vector2(1,1)}});
    }
    if(name==='tissue')defines.NEIGHBOUR=1;
    if(outside)defines.EXTERNAL=1;
    if(fibre)defines.FIBRE=1;
    if(lines)defines.STRAND=1;
    else if(!surface)defines.BEAD=1;
    if(name==='skin'&&host?.color){
      defines.SPECIALIST=1;
      if(id==='erythrocyte')defines.RED_CELL=1;
      shared.dye={value:new T.Color(host.color).convertLinearToSRGB()};
    }
    const mat=new T.ShaderMaterial({defines,
      uniforms:{...shared,tone:{value:new T.Color(color).convertLinearToSRGB()},opacity:{value:alpha}},
      transparent:alpha<1,depthWrite:alpha===1,side:isFilm?T.FrontSide:T.DoubleSide,
      vertexShader:vertex,fragmentShader:isFilm?film:anatomy
    });
    const object=surface?new T.Mesh(geometry,mat):lines?new T.LineSegments(geometry,mat):new T.Points(geometry,mat);
    object.name=name;
    if(fibre)mat.depthTest=false;
    if(outside){
      mat.uniforms.cutDepth={value:0};
      if(fibre)mat.uniforms.opacity.value=.055;
    }
    if(name==='skin')skin=object;
    (name==='tissue'?scene:outside||isFilm?cell:inside).add(object);
  }
  const organelles=host??await (await import('./mito-studio.js')).populateCell(inside,texture,whenVisible);
  const radius=host?.radius??5.5,width=host?.width??3.55;
  function animate(camera,depth,height){
    inside.quaternion.copy(cell.quaternion);
    // Error in the interior is attenuated by the membrane's actual
    // opacity. Do not spend a microscope's budget on that fading pass.
    inside.userData.contrast=1-T.MathUtils.smoothstep(immersion.value,.118,opaqueFilm);
    organelles?.update(camera,clock.value,depth,height);
    world.field?.sync();
  }
  const releaseInside=visibleSurfaces(inside),releaseSkin=visibleSurfaces(scene);
  const world={scene,cell,skin,inside,radius,width,exterior:host?.exterior,section:host?.section,condition:host?.condition,animate,suspend:()=>target.setSize(1,1),
    dispose(){
      releaseInside();releaseSkin();
      inside.userData.globins?.dispose();
      target.dispose();texture.dispose();
      const done=new Set();
      for(const root of [inside,scene])root.traverse(o=>{
        if(o.geometry)disposeLevels(o,done);
        if(o.isInstancedMesh)o.dispose();
        if(o.material)for(const m of [o.material].flat())if(!done.has(m)){m.dispose();done.add(m)}
      });
    },hideExterior(){host?.fade(1);shared.focus.value=shared.cutDepth.value=0},controls:host?hostControls(host.parts):organelles?.controls,
    anchor:organelles?.anchor,prepare(renderer,camera,focus,depth,w=renderer.domElement.width,h=renderer.domElement.height){
    shared.focus.value=focus;
    shared.cutDepth.value=depth;

    host?.fade(T.MathUtils.smoothstep(immersion.value,.015,.25));
    animate(camera,depth,h);
    target.setSize(w,h);clip.value.set(camera.near,camera.far);
    pixel.value.set(1/w,1/h);
    renderer.setRenderTarget(target);renderer.render(inside,camera);
  }};
  return world;
}
