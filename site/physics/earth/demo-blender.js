import * as T from '../../engine/three.module.min.js';
import {immersion} from './demo-optics.js';

// See scripts/export-cell.py. Merge surfaces of the same material into one
// draw call. Rebuild the closed rows and keep the two baked light channels.
function unpack(buffer){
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
  varying vec3 P,N,V;
  varying vec2 lighting;
  attribute vec2 baked;
  uniform vec2 pixel;
  void main(){
    P=position;
    N=normalMatrix*normal;
    V=-(modelViewMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*vec4(-V,1.);
    lighting=baked;
    #ifdef BEAD
      float diameter=baked.x*projectionMatrix[1][1]/(V.z*pixel.y);
      gl_PointSize=clamp(diameter,1.3,96.);
      lighting.x=clamp(diameter/1.3,.24,1.);
    #endif
  }`;

const common=`
  varying vec3 P,N,V;
  varying vec2 lighting;
  uniform vec2 pixel;
  uniform float stage;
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
      float sun=clamp(.48+.54*dot(n,key)+.18*grain,0.,1.);
      float contour=pow(1.-abs(dot(n,v)),2.);
      float shine=pow(max(0.,dot(n,normalize(key+v))),18.);
      float contact=.55+.45*lighting.x;
      float sky=.73+.27*lighting.y;
      vec3 rgb=tone*(vec3(.425,.45,.53)+sun*vec3(.58,.51,.51)+grain*.29);
      rgb+=rose*(.098*contour+.13*shine)*(.47+sun);
      rgb*=contact*sky;
      #ifdef RETICULUM
        rgb=mix(rgb,vec3(.39,.28,.40),.26);
      #endif
      #ifdef ENVELOPE
        alpha+=.37*contour;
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
      vec3 haze=vec3(.221,.253,.313)+vec3(.209,.132,.093)*sun;
      float weight=(1.-edge*.92)*(.706-.465*farSide);
      vec3 c=mix(haze,body,weight)+glow;
      c=mix(c,vec3(dot(c,vec3(.23,.57,.20))),.115)+vec3(.017,.027,.039);
      c+=.022*low+.051*grain+vec3(.035,.044,.072)*edge;
      float small=noiseAt(p*330.)+.67*noiseAt(p*779.);
      c=mix(c,vec3(.413,.381,.519)+.22*small+.13*grain+.065*low,smoothstep(.118,.35,stage));
    #endif
    gl_FragColor=vec4(c,1.);
  }`;

const paints={
  nucleus:[0x975970],er:[0xb478ac],golgi:[0xbe835e],matrix:[0x803e25],
  outer:[0xb56237,.45],crista:[0xf3a061],pore:[0x74324a,.67],
  ribosome:[0xe0a9ae,.79],free:[0xc39384,.43],vesicle:[0xd3a390,.48],
  cable:[0x997059,.184],actin:[0x937583,.141],branch:[0xba95a4,.25],sugar:[0xb595a4,.38]
};

export async function blenderWorld(){
  const url=new URL('cell.bin',location.href);
  const preview=new URLSearchParams(location.search).get('preview');
  if(preview)url.searchParams.set('preview',preview);
  const response=await fetch(url);
  if(!response.ok)throw Error('Cell model HTTP '+response.status);
  const {groups,texture}=unpack(await response.arrayBuffer());
  const scene=new T.Scene(),cell=new T.Group(),inside=new T.Scene();
  scene.add(cell);
  inside.background=new T.Color(0x080a11);
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)});
  const pixel={value:new T.Vector2()},clip={value:new T.Vector2()};
  const shared={pixel,clip,stage:immersion,field:{value:texture},
    organelles:{value:target.texture},distances:{value:target.depthTexture}};
  let skin;
  for(const {name,geometry,lines,surface} of groups){
    const fibre=name==='cable'||name==='actin';
    const outside=fibre||name==='sugar'||name==='branch';
    const isFilm=name==='skin'||name==='tissue';
    const [color,alpha=1]=paints[name]||[0];
    const defines={};
    if(name==='tissue')defines.NEIGHBOUR=1;
    if(name==='er')defines.RETICULUM=1;
    if(outside)defines.EXTERNAL=1;
    if(fibre)defines.FIBRE=1;
    if(lines)defines.STRAND=1;
    else if(!surface)defines.BEAD=1;
    if(name==='outer')defines.ENVELOPE=1;
    const mat=new T.ShaderMaterial({defines,
      uniforms:{...shared,tone:{value:new T.Color(color).convertLinearToSRGB()},opacity:{value:alpha}},
      transparent:alpha<1,depthWrite:alpha===1,side:isFilm||name==='outer'?T.FrontSide:T.DoubleSide,
      vertexShader:vertex,fragmentShader:isFilm?film:anatomy
    });
    const object=surface?new T.Mesh(geometry,mat):lines?new T.LineSegments(geometry,mat):new T.Points(geometry,mat);
    object.name=name;
    if(fibre)mat.depthTest=false;
    if(name==='outer')object.renderOrder=1;
    if(name==='skin')skin=object;
    (name==='tissue'?scene:outside||isFilm?cell:inside).add(object);
  }
  return {scene,cell,skin,prepare(renderer,camera){
    inside.quaternion.copy(cell.quaternion);
    const {width:w,height:h}=renderer.domElement;
    target.setSize(w,h);clip.value.set(camera.near,camera.far);
    pixel.value.set(1/w,1/h);
    renderer.setRenderTarget(target);renderer.render(inside,camera);
  }};
}
