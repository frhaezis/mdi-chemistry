// The six local surveys are available while exploring freely as well as
// during a descent. Express the ray in east, south, up coordinates at the
// survey centre, then use the same near-sided projection as the data.
// In particular, a rectangular map is not simply pasted on the screen.
function surveyAxes(view,site){
 const a=site.lat*rad,b=view.lat,dl=(view.lon-site.lon)*rad;
 const s=Math.sin(dl),c=Math.cos(dl),sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b);
 // Column-major for GLSL. At the bookmark the change of basis is identity.
 return [c,-sa*s,-ca*s,s*sb,ca*cb+sa*sb*c,ca*sb*c-sa*cb,
         s*cb,sa*cb*c-ca*sb,ca*cb*c+sa*sb]
}
function surveyCoords(m,n){
 const d=Math.hypot(1,focalRatio);
 const z=m[2]*n.x+m[5]*n.y+m[8]*n.z;
 const ratio=earthRadius*(d-1)/(d-z);
 return [(m[0]*n.x+m[3]*n.y+m[6]*n.z)*ratio,(m[1]*n.x+m[4]*n.y+m[7]*n.z)*ratio]
}

// Keep the free camera independent of scene and organism selection. Fetch
// only intersecting ground levels, never the rest of the itinerary.
const patchesOnGlobe=new Map(),failedPatches=new Map();
function releasePatches(){
 while(patchesOnGlobe.size>5){
  const [key,record]=patchesOnGlobe.entries().next().value;
  patchesOnGlobe.delete(key);
  if(!layers.has(record.region)&&!record.pending)delete images[key]
 }
}
function localSheet(id,region,time){
 let record=patchesOnGlobe.get(id);
 if(!record){
  if(failedPatches.get(id)>time)return;
  record={region,ready:images[id]?-1000:0,pending:!images[id]};
  if(record.pending)loadImage(id).then(()=>{
   record.pending=false;
   if(patchesOnGlobe.get(id)!==record){
    if(!layers.has(region)&&!patchesOnGlobe.has(id))delete images[id];
    return
   }
   record.ready=performance.now();repaint=true
  },()=>{
   if(patchesOnGlobe.get(id)===record)patchesOnGlobe.delete(id);
   failedPatches.set(id,performance.now()+15000)
  })
 }
 patchesOnGlobe.delete(id);patchesOnGlobe.set(id,record);releasePatches();
 if(record.pending)return;
 const fade=reduced?1:S(0,320,time-record.ready);
 if(fade<1)atlasAnimating=true;
 return {image:images[id],fade}
}
function regionalPass(view){
 if(view.zoom<1||p>0&&(!cam.zoom||view.zoom-cam.zoom>.5))return;
 const px=viewScale(view)/(earthRadius*mapFrame()),distance=Math.hypot(1,focalRatio);
 let best=.99,region,axes;
 for(const site of sites){
  const key=site.id,wide=footprints(key)[0];
  if(px*wide<detailStart)continue;
  const m=surveyAxes(view,site);
  if(m[8]<.68)continue;
  const from=Math.hypot(m[6],m[7])*px*earthRadius*(distance-1)/(distance-m[8]);
  if(from<best){best=from;region=key;axes=m}
 }
 if(!axes)return;
 const sizes=footprints(region);
 const weight=1-S(.32,.969,best),time=performance.now();
 const plates=[];
 for(let i=0;i<sizes.length;i++){
  const width=sizes[i],z=width*px;
  if(z<detailStart)break;
  if(sizes[i+1]*px>=coverage+2.6*best)continue;
  const id=surveyImage(i,region);
  const layer=localSheet(id,region,time);
  if(!layer?.image)continue;
  plates.push({id,image:layer.image,width,opacity:weight*S(detailStart,detailEnd,z)*layer.fade})
 }
 if(!plates.length)return;
 return {axes,region,plates:plates.slice(-2)}
}
const regionalShader=`
 uniform mat3 toRegion;
 uniform vec4 areas;
 uniform sampler2D wideMap,fineMap;
 vec3 overlay(vec3 c,sampler2D source,vec2 p,vec2 area){
   vec2 tc=p*area.x*vec2(1.,16./13.)+.5;
   if(area.y<=0.||any(lessThan(tc,vec2(0.)))||any(greaterThan(tc,vec2(1.))))return c;
   vec4 layer=textureLod(source,tc,0.);
   return mix(c,layer.rgb,area.y*layer.a);
 }
 vec3 regionAt(vec3 c,vec3 n,float d){
   if(areas.y==0.)return c;
   vec3 local=toRegion*n;
   vec2 xy=local.xy*((d-1.)/(d-local.z));
   return overlay(overlay(c,wideMap,xy,areas.xy),fineMap,xy,areas.zw);
 }`;
function regionalGPU(gl,loc){
 const mat=loc('toRegion'),params=loc('areas');
 const slots=['wideMap','fineMap'].map((name,i)=>{
  const texture=gl.createTexture(),address=gl.TEXTURE0+8+i;
  gl.uniform1i(loc(name),8+i);
  gl.activeTexture(address);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,gl.LINEAR);
  for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
  return {texture,address}
 });
 return view=>{
  const plan=regionalPass(view);
  if(!plan){gl.uniform4f(params,0,0,0,0);return}
  const [a,b]=plan.plates;
  gl.uniformMatrix3fv(mat,false,plan.axes);
  if(slots[1].id===a.id||b&&slots[0].id===b.id)slots.reverse();
  for(let i=0;i<plan.plates.length;i++){
   const slot=slots[i],{id,image}=plan.plates[i];
   if(slot.id!==id){
    gl.activeTexture(slot.address);gl.bindTexture(gl.TEXTURE_2D,slot.texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    slot.id=id
   }
   gl.uniform1i(loc(i?'fineMap':'wideMap'),slot.address-gl.TEXTURE0)
  }
  gl.uniform4f(params,earthRadius/a.width,a.opacity,b?earthRadius/b.width:0,b?.opacity??0)
 }
}
function regionalCPU(){
 const buffers=new Map();
 return view=>{
  const plan=regionalPass(view);
  if(!plan)return;
  for(const {id,image} of plan.plates){
   if(buffers.has(id))continue;
   const g=surface(image.width,image.height);
   g.drawImage(image,0,0);
   buffers.set(id,g.getImageData(0,0,image.width,image.height).data)
  }
  for(const id of buffers.keys())if(!plan.plates.some(row=>row.id===id))buffers.delete(id);
  return (x,y,z,bytes,index)=>{
   const [u,v]=surveyCoords(plan.axes,{x,y,z});
   for(const {id,image,width,opacity} of plan.plates){
    const i=Math.floor((u/width+.5)*image.width),j=Math.floor(v/width*image.width+image.height*.5);
    if(i<0||j<0||i>=image.width||j>=image.height)continue;
    const data=buffers.get(id),at=4*(j*image.width+i),k=opacity*data[at+3]/255;
    for(let b=0;b<3;b++)bytes[index+b]=mix(bytes[index+b],data[at+b],k)
   }
  }
 }
}
