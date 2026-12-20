import * as T from '../../engine/three.module.min.js';
import {buildHost,hostControls} from './host-world.js';
import {immersion,clock} from './demo-optics.js';

// See scripts/export-cell.py. Merge surfaces of the same material into one
// draw call. Rebuild the closed rows and keep the two baked light channels.
function unpack(buffer,v3,v4,host){
  const view=new DataView(buffer);
  if(view.getUint32(0)!==0x53534331)throw Error('Cell bundle version');
  const batches=new Map(),decode=new TextDecoder();
  let off=8;
  for(let i=0;i<view.getUint32(4,true);i++){
    const name=decode.decode(new Uint8Array(buffer,off,12)).split('\0')[0];
    const rows=view.getUint16(off+12,true),cols=view.getUint16(off+14,true);
    const count=view.getUint32(off+16,true);
    off+=20;
    // Only the first 60 vesicles belong to the legacy stack (cell_organelles.py).
    const skip=v3&&name==='vesicle'?60:0;
    const block={rows,cols,data:new Int16Array(buffer,off+skip*8,(count-skip)*4)};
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
    if(v4&&!['skin','tissue','actin','branch','sugar'].includes(name))continue;
    if(v3&&['outer','crista','boundary','golgi'].includes(name))continue;
    const count=parts.reduce((s,p)=>s+p.data.length/4,0);
    const positions=new Float32Array(count*3),values=new Float32Array(count*2);
    // The inflated rims of the cisternae catch grazing light. Recover
    // distance to the rim from the wrapped profile of each sheet.
    const rims=['er','golgi'].includes(name)?new Float32Array(count):null;
    const lines=['actin','cable','branch'].includes(name);
    const surface=parts[0].rows>0;
    const indices=[];
    let base=0;
    for(const {data,rows,cols} of parts){
      for(let j=0;j<data.length/4;j++){
        const id=base+j,extra=data[j*4+3];
        for(let c=0;c<3;c++)positions[3*id+c]=data[4*j+c]/2048;
        if(surface){
          if(rims)rims[id]=Math.abs(Math.sin(2*Math.PI*(j%cols)/cols))**10;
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
    if(rims)geometry.setAttribute('rim',new T.BufferAttribute(rims,1));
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
  #ifdef SHEET
    attribute float rim;
    varying float lip;
  #endif
  uniform vec2 pixel;
  void main(){
    P=position;
    N=normalMatrix*normal;
    V=-(modelViewMatrix*vec4(position,1.)).xyz;
    localView=V*mat3(modelViewMatrix);
    gl_Position=projectionMatrix*vec4(-V,1.);
    lighting=baked;
    #ifdef SHEET
      lip=rim;
    #endif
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
  #ifdef NUCLEUS
    uniform mat3 normalMatrix;
  #endif
  uniform float opacity;
  #ifdef SHEET
    varying float lip;
  #endif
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
      #ifdef VESICLE
        rgb=mix(rgb,tone*1.21,pow(rr,3.)*.86);
        alpha*=.63+.37*rr;
      #endif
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
      #ifdef SHEET
        rgb*=.56+grain*.27;
        rgb+=tone*lip*(.37+.31*sun+grain*.34);
        rgb+=vec3(.99,.88,.86)*(.48*contour+.27*shine)*(.42+.64*sun);
      #endif
      #ifdef DENSE
        rgb*=.53+.60*noiseAt(P*34.);
      #endif
      #ifdef NUCLEUS
        // Soft domains of chromatin at different depths in interphase.
        vec3 ray=normalize(localView);
        vec3 q=P-.18*ray;
        float domains=.66*noiseAt(q*5.)+.6*noiseAt(q*15.)+
                      .49*noiseAt((P-.48*ray)*26.)+grain*.46;
        rgb=mix(vec3(.426,.226,.389),vec3(.913,.599,.577),smoothstep(-.38,.38,domains));
        rgb*=.55+.53*sun+.23*grain;
        // Transmitted light falls off towards the shaded side of the nucleus.
        if(!gl_FrontFacing){
          float lit=dot(normalize(normalMatrix*(P-vec3(-1.15,.72,.42))),key);
          rgb*=.82+.53*lit;
        }
        rgb+=vec3(.36,.26,.33)*contour+.24*shine;
        alpha=clamp(opacity+.29*contour+.25*domains,.3,.81);
      #endif
      #ifdef MITO
        alpha+=.31*contour+.11*grain;
        rgb+=vec3(.28,.22,.21)*contour;
      #endif
      #ifdef FOLD
        rgb*=.86+.49*grain;
        rgb+=vec3(.67,.48,.29)*contour;
      #endif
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
      vec2 uv=gl_FragCoord.xy*pixel+pixel*vec2(low,grain)*1.4;
      float gap=separation(uv);
      float farSide=smoothstep(.35,5.,gap);
      vec3 body=texture2D(organelles,uv).rgb;
      vec2 dir=vec2(1.,0.);
      for(int i=1;i<=8;i++){
        dir=mat2(-.737,.675,-.675,-.737)*dir;
        vec2 q=uv+dir*pixel*sqrt(float(i)/8.)*(1.08+farSide*2.32);
        body+=texture2D(organelles,q).rgb;
      }
      body/=9.;
      body=mix(body,texture2D(organelles,uv).rgb,.72);
      farSide*=.48;
      glow*=vec3(.59,.66,.82);
      float weight=(1.-edge*.79)*(.825-.54*farSide);
      vec3 haze=vec3(.211,.279,.35)+vec3(.24,.23,.234)*sun;
      glow+=vec3(.115,.16,.20)*edge;
      haze+=.075*low+.155*grain;
      vec3 c=mix(haze,body,weight)+glow;
      c=mix(c,vec3(dot(c,vec3(.23,.57,.20))),.115)+vec3(.017,.027,.039);
      c+=.022*low+.051*grain+vec3(.035,.044,.072)*edge;
      float small=noiseAt(p*330.)+.67*noiseAt(p*779.);
      c=mix(c,vec3(.413,.381,.519)+.22*small+.13*grain+.065*low,smoothstep(.118,.35,stage));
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
      c=mix(c,body,focus*.78);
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
  const url=new URL('cell-v2.bin',location.href);
  const preview=new URLSearchParams(location.search).get('preview');
  if(preview)url.searchParams.set('preview',preview);
  const response=await fetch(url);
  if(!response.ok)throw Error('Cell model HTTP '+response.status);
  return response.arrayBuffer();
}

export async function blenderWorld(v3,v4=false,id=null){
  cellData??=loadCell().catch(error=>{cellData=null;throw error});
  const {groups,texture}=unpack(await cellData,v3,v4,id);
  const scene=new T.Scene(),cell=new T.Group(),inside=new T.Scene();
  scene.add(cell);
  inside.background=new T.Color(v4?0x101523:0x080a11);
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)});
  const pixel={value:new T.Vector2()},clip={value:new T.Vector2()};
  const shared={pixel,clip,cutDepth:{value:0},focus:{value:0},stage:immersion,field:{value:texture},
    organelles:{value:target.texture},distances:{value:target.depthTexture}};
  const host=id?await buildHost(id,inside,scene,cell,texture):null;
  if(host)groups.push({name:'skin',geometry:host.geometry,surface:true});
  let skin;
  for(const {name,geometry,lines,surface} of groups){
    const fibre=name==='cable'||name==='actin';
    const outside=fibre||name==='sugar'||name==='branch';
    const isFilm=name==='skin'||name==='tissue';
    const [color,alpha=1]=paints[name]||[0];
    const defines={};
    if(name==='skin'&&v4){
      defines.PATCH=1;
      Object.assign(shared,{leaflet:{value:null},traffic:{value:null},extent:{value:0},site:{value:new T.Vector3()},
        tangent:{value:new T.Vector3()},bitangent:{value:new T.Vector3()},period:{value:new T.Vector2(1,1)}});
    }
    if(name==='nucleus')defines.NUCLEUS=1;
    if(name==='nucleolus')defines.DENSE=1;
    if(name==='boundary'||name==='outer')defines.MITO=1;
    if(name==='crista')defines.FOLD=1;
    if(name==='golgi'||name==='er')defines.SHEET=1;
    if(name==='vesicle')defines.VESICLE=1;
    if(name==='tissue')defines.NEIGHBOUR=1;
    if(outside)defines.EXTERNAL=1;
    if(fibre)defines.FIBRE=1;
    if(lines)defines.STRAND=1;
    else if(!surface)defines.BEAD=1;
    const mat=new T.ShaderMaterial({defines,
      uniforms:{...shared,tone:{value:new T.Color(color).convertLinearToSRGB()},opacity:{value:alpha}},
      transparent:alpha<1,depthWrite:alpha===1,side:isFilm||name==='outer'?T.FrontSide:T.DoubleSide,
      vertexShader:vertex,fragmentShader:isFilm?film:anatomy
    });
    const object=surface?new T.Mesh(geometry,mat):lines?new T.LineSegments(geometry,mat):new T.Points(geometry,mat);
    object.name=name;
    if(['nucleus','outer','boundary'].includes(name)){
      // The opaque back wall occludes deeper structures. Draw the contents
      // before the translucent front, which records depth for the cytosol.
      const back=new T.ShaderMaterial({defines,uniforms:mat.uniforms,side:T.BackSide,
        vertexShader:vertex,fragmentShader:anatomy});
      inside.add(new T.Mesh(geometry,back));
      mat.side=T.FrontSide;mat.depthWrite=true;
      object.renderOrder=name==='outer'?3:2;
    }
    if(fibre)mat.depthTest=false;
    if(v4&&outside){
      mat.uniforms.cutDepth={value:0};
      if(fibre)mat.uniforms.opacity.value=.055;
    }
    if(name==='skin')skin=object;
    (name==='tissue'?scene:outside||isFilm?cell:inside).add(object);
  }
  const organelles=host??(v3?await (await import('./mito-studio.js')).populateCell(inside,texture,v4):null);
  const radius=host?.radius??5.5,width=host?.width??3.55;
  function animate(camera,depth,height){
    inside.quaternion.copy(cell.quaternion);
    organelles?.update(camera,clock.value,depth,height);
  }
  return {scene,cell,skin,inside,radius,width,animate,suspend:()=>target.setSize(1,1),hideExterior:()=>host?.fade(1),controls:host?hostControls(host.parts):organelles?.controls,
    anchor:organelles?.anchor,prepare(renderer,camera,focus,depth){
    shared.focus.value=focus;
    shared.cutDepth.value=depth;
    const {width:w,height:h}=renderer.domElement;
    host?.fade(T.MathUtils.smoothstep(immersion.value,.015,.25));
    animate(camera,depth,h);
    target.setSize(w,h);clip.value.set(camera.near,camera.far);
    pixel.value.set(1/w,1/h);
    renderer.setRenderTarget(target);renderer.render(inside,camera);
  }};
}
