// North-up, geographic NASA GIBS grid. The same ray hits the surface in
// globe.js, the marker projection and the pointer-anchored zoom.
function groundRay(view,x,y){
 const a=(x-(view.x??(view.w??W)/2))/view.r,b=(y-view.y)/view.r,h=1-a*a-b*b;
 if(h<0)return null;
 const q=view.f/view.r,d=Math.hypot(1,q),u=q*q/(d+Math.sqrt(h));
 return {x:a*u/q,y:b*u/q,z:d-u}
}
function groundPoint(view,x,y){
 const n=groundRay(view,x,y);
 if(!n)return null;
 const c=Math.cos(view.lat),s=Math.sin(view.lat);
 return {lon:wrap(view.lon+Math.atan2(n.x,n.z*c+n.y*s)/rad),
         lat:Math.asin(clamp(n.z*s-n.y*c,-1,1))/rad}
}
function worldView(zoom,t){
 const frame=window.earthHolidayFraming;
 const r=radius()*2**zoom*(frame?.scale??1);
 return {w:W,h:H,x:W*(frame?.x??.5),y:H*(frame?.y??(.432+.068*S(0,1.42,zoom))),r,f:r*focalRatio,
         lon:cam.lon,lat:cam.lat*rad,L:S(0,1.72,zoom),t,zoom}
}
function viewScale(view){return view.f/(Math.hypot(1,view.f/view.r)-1)}
function lockPoint(point,view,x,y){
 // Solve the latitude first, then rotate around the polar axis. Longitudes
 // wrap through the date line. At a pole the north-up solution is bounded.
 const n=groundRay(view,x,y);
 if(!n||!point)return;
 cam.lat=clamp((Math.atan2(n.y,n.z)+Math.asin(clamp(Math.sin(point.lat*rad)/Math.hypot(n.z,n.y),-1,1)))/rad,-89.95,89.95);
 const a=cam.lat*rad;
 cam.lon=wrap(point.lon-Math.atan2(n.x,n.z*Math.cos(a)+n.y*Math.sin(a))/rad)
}

// Local Blue Marble sheets contain 4 × 2 standard 512 px tiles. Level 4
// covers the world. The mountain belt also has local levels 5–7. Elsewhere
// request only the visible detail, leaving the coarser map intact on failure.
const localSheets=new Set([
 '5-24-6','5-28-4','5-28-6',
 '6-52-10','6-52-12','6-56-10','6-56-12','6-56-14','6-60-12','6-60-14',
 '7-108-22','7-108-24','7-112-22','7-112-24','7-112-26','7-116-22','7-116-24','7-116-26','7-120-26'
]);
function tileSource(z,x,y){
 const sheet=z+'-'+(x-x%4)+'-'+(y-y%2);
 if(z===4||localSheets.has(sheet))return 'images/atlas-'+sheet+'.webp';
 const layer=z<=7?'BlueMarble_ShadedRelief/default/500m':'ASTER_GDEM_Greyscale_Shaded_Relief/default/31.25m';
 return 'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/'+layer+'/'+z+'/'+y+'/'+x+'.jpeg'
}
const tileCount=z=>20<<(z-4);
const tileOffset=(z,x,y)=>(((z-4)*32+(y&31))*32+(x&31))*4;
const pageCount=80,edgeOffset=32*32*7*4;
function createAtlas(upload){
 const table=new Float32Array(edgeOffset*2);
 const pages=new Map(),sheets=new Map(),loading=new Set(),failed=new Map();
 const crop=surface(512);
 let requested=[],stamp='',updated=0;
 function load(url){
  loading.add(url);
  const img=new Image();
  if(url.startsWith('https:')){
   img.crossOrigin='anonymous';img.referrerPolicy='no-referrer'
  }
  img.src=url;
  const timeout=setTimeout(()=>img.removeAttribute("src"),15000);
  img.decode().then(()=>{
   if(sheets.size>=8)sheets.delete(sheets.keys().next().value);
   sheets.set(url,img);
  }).catch(()=>{
   failed.set(url,performance.now()+45000);
   if(failed.size>96)failed.delete(failed.keys().next().value)
  }).finally(()=>{clearTimeout(timeout);loading.delete(url);repaint=true})
 }
 function plan(view,lod){
  const wanted=new Map();
  // Sample the projected viewport, not a longitude box. In a polar view
  // a narrow screen can cover every longitude. Also include coarser parents.
  const level=clamp(Math.floor(lod+.55),4,10);
  const steps=Math.max(16,Math.ceil(W/72)),rows=Math.max(12,Math.ceil(H/72));
  for(let j=-1;j<=rows+1;j++)for(let i=-1;i<=steps+1;i++){
   const x=W*i/steps,y=H*j/rows,point=groundPoint(view,x,y);
   if(!point)continue;
   const distance=Math.hypot(x-W/2,y-view.y)/Math.max(W,H);
   const pole=Math.max(0,Math.floor(-Math.log2(Math.max(.01,Math.cos(point.lat*rad))))-1);
   const top=Math.max(4,level-pole);
   for(let z=top;z>=4;z--){
    const n=tileCount(z),tx=Math.floor((point.lon+180)*n/360)%n;
    const ty=clamp(Math.floor((90-point.lat)*n/360),0,n/2-1);
    const id=z*1e7+ty*2048+tx;
    const score=distance+(z===4?-.45:z===7?-.18:.07*(top-z));
    const prev=wanted.get(id);
    if(prev)prev.score=Math.min(score,prev.score);
    else wanted.set(id,{id,z,x:tx,y:ty,score,url:tileSource(z,tx,ty)})
   }
  }
  requested=Array.from(wanted.values()).sort((a,b)=>a.score-b.score).slice(0,pageCount);
  // Pin all visible pages before selecting eviction candidates.
  for(const {id} of requested){
   const page=pages.get(id);
   if(page){pages.delete(id);pages.set(id,page)}
  }
  updated=performance.now()
 }
 function paint(view){
  const time=performance.now(),lod=Math.log2(viewScale(view)*TAU/640);
  if(!view.zoom||lod<2.64){stamp='';return false}
  const key=[W,H,view.lon,view.lat,view.r].join('/');
  if(stamp!==key&&(!moving||time-updated>55||!stamp)){
   plan(view,lod);stamp=key
  }
  table.fill(0);
  let count=0;
  for(const row of requested){
   const {id,url,z,x,y}=row;
   let page=pages.get(id);
   if(!page){
    const sheet=sheets.get(url);
    if(!sheet){
     if(!loading.has(url)&&loading.size<5&&!(failed.get(url)>time)){
      // During large, fast moves avoid queueing a trail of remote tiles.
      if(url.startsWith('images/')||(!moving&&time-updated>85))load(url);
      else if(!moving&&time-updated<=85)atlasAnimating=true
     }
     continue
    }
    if(count++>=5){atlasAnimating=true;continue}
    let slot=pages.size;
    if(slot>=pageCount){
     const oldest=pages.keys().next().value;
     slot=pages.get(oldest).slot;pages.delete(oldest)
    }
    crop.drawImage(sheet,-(x*512%sheet.width),-(y*512%sheet.height));
    upload(slot,crop);
    page={slot,born:time};pages.set(id,page)
   }
   const at=tileOffset(z,x,y);
   if(table[at+3])continue;
   const fade=reduced?1:S(0,340,time-page.born);
   if(fade<1)atlasAnimating=true;
   table[at]=x;table[at+1]=y;table[at+2]=page.slot;
   table[at+3]=fade*(z===4?S(2.64,3.8,lod):S(z-.55,z+.28,lod))
  }
  // Incomplete neighbours have a soft join. On a fully loaded sheet every
  // edge weight is one, so there is no grid to see even high in the mountains.
  for(const {z,x,y} of requested){
   const i=tileOffset(z,x,y);
   if(!table[i+3])continue;
   const n=tileCount(z);
   function neighbour(a,b){
    const j=tileOffset(z,a,b);
    return table[j]===a&&table[j+1]===b?Math.min(1,table[j+3]/table[i+3]):0
   }
   table[edgeOffset+i]=neighbour((x+n-1)%n,y);
   table[edgeOffset+i+1]=neighbour((x+1)%n,y);
   table[edgeOffset+i+2]=y?neighbour(x,y-1):1;
   table[edgeOffset+i+3]=y<n/2-1?neighbour(x,y+1):1
  }
  return true
 }
 return {table,paint}
}
let atlasAnimating=false;
// Blue Marble paints most of the open ocean a single near-black colour.
// Retain the globe's weather there until the local survey can resolve
// the water. Use the same physical sampling scale on both renderers.
const marineClouds=view=>.83*(1-S(9000,33000,TAU*viewScale(view)));
// A bounded array of pages and a small address table shared by all levels.
// Keep the full atlas off the GPU until the first free zoom.
function gpuAtlas(gl,loc){
 const array=gl.createTexture(),index=gl.createTexture();
 gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D_ARRAY,array);
 gl.uniform1i(loc('tiles'),4);
 gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,index);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,32,32*14);
 gl.uniform1i(loc('pages'),5);
 const enabled=loc('mapped'),weather=loc('marineWeather');
 let allocated=false;
 const atlas=createAtlas((slot,g)=>{
  gl.activeTexture(gl.TEXTURE4);
  if(!allocated){gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,gl.RGBA8,512,512,pageCount);allocated=true}
  gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,slot,512,512,1,gl.RGBA,gl.UNSIGNED_BYTE,g.canvas)
 });
 return view=>{
  const active=atlas.paint(view);
  if(active){
   gl.uniform1f(weather,marineClouds(view));
   gl.activeTexture(gl.TEXTURE5);
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,32,32*14,gl.RGBA,gl.FLOAT,atlas.table)
  }
  gl.uniform1i(enabled,active&&allocated?1:0)
 }
}
const tileShader=`
 uniform highp sampler2DArray tiles;
 uniform highp sampler2D pages;
 uniform bool mapped;
 uniform float marineWeather;
 vec3 detail(vec2 uv,vec3 color){
  vec3 globe=color;
  vec2 grid=vec2(fract(uv.x)*20.,clamp(uv.y,0.,.999999)*10.);
  float relief=0.;
  for(int i=0;i<7;i++){
   ivec2 cell=ivec2(grid);
   ivec2 address=(cell & ivec2(31))+ivec2(0,i*32);
   vec4 page=texelFetch(pages,address,0);
   if(page.a>0. && all(equal(ivec2(page.xy),cell))){
    vec2 p=fract(grid);
    vec4 edges=texelFetch(pages,address+ivec2(0,224),0);
    vec4 fade=mix(edges,vec4(1.),smoothstep(vec4(0.),vec4(.17),vec4(p.x,1.-p.x,p.y,1.-p.y)));
    page.a*=fade.x*fade.y*fade.z*fade.w;
    vec3 rgb=textureLod(tiles,vec3(p,page.z),0.).rgb;
    if(i<4){
     float sea=marineWeather*(1.-smoothstep(6.,20.,255.*max(rgb.r,rgb.g)));
     vec3 tile=rgb*vec3(1.05,1.075,1.10)+vec3(.006,.021,.043);
     color=mix(color,mix(tile,globe,sea),page.a);
    }
    else relief=mix(relief,rgb.r-.53,page.a);
   }
   grid*=2.;
  }
  return color*(1.+relief*.97*smoothstep(.06,.25,color.g));
 }`;
function cpuAtlas(){
 const pixels=[];
 let weather=0;
 const atlas=createAtlas((slot,g)=>pixels[slot]=g.getImageData(0,0,512,512).data);
 function shade(u,v,out,index){
  const table=atlas.table;
  let x=(u-Math.floor(u))*20,y=clamp(v,0,.999999)*10,relief=0;
  let r=out[index],g=out[index+1],b=out[index+2];
  for(let z=4;z<=10;z++,x*=2,y*=2){
   const a=x|0,c=y|0,k=tileOffset(z,a,c);
   let alpha=table[k+3];
   if(!alpha||table[k]!==a||table[k+1]!==c)continue;
   const e=edgeOffset+k;
   if(x-a<.17)alpha*=mix(table[e],1,S(0,.17,x-a));
   if(x-a>.83)alpha*=mix(table[e+1],1,S(0,.17,1-x+a));
   if(y-c<.17)alpha*=mix(table[e+2],1,S(0,.17,y-c));
   if(y-c>.83)alpha*=mix(table[e+3],1,S(0,.17,1-y+c));
   const data=pixels[table[k+2]],j=(((y-c)*512|0)*512+((x-a)*512|0))*4;
   if(z<=7){
    const sea=weather*(1-S(6,20,Math.max(data[j],data[j+1])));
    r=mix(r,mix(data[j]*1.05+1.53,out[index],sea),alpha);
    g=mix(g,mix(data[j+1]*1.075+5.35,out[index+1],sea),alpha);
    b=mix(b,mix(data[j+2]*1.1+11,out[index+2],sea),alpha)
   }else relief=mix(relief,data[j]/255-.53,alpha)
  }
  const shade=1+relief*.97*S(.06,.25,g/255);
  out[index]=r*shade;out[index+1]=g*shade;out[index+2]=b*shade
 }
 return {paint(view){weather=marineClouds(view);return atlas.paint(view)},shade}
}
