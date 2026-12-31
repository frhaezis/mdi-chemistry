// The ground survey and the height field share a 25 km footprint (16:13)
// in the same near-sided projection. At zero pitch each vertex maps to
// precisely the pixel drawn by survey(). Project heights around the point
// we aim at, so even the highest summits do not move the camera target.
// Final bearing, pitch, and displacement in metres east/north from the
// regional bookmark. Aim for forest rather than the adjoining clear-cut,
// for the salt flat rather than the processing ponds, and out to sea from
// Tongariki. The survey stays in its own CRS until the end of the map.
const approachTrack={
 syria:[0,31,0,0],
 pamir:[55,37,1770,4100],taiga:[-9,31,-1910,1533],magadi:[-18,16,-405,-1346],
 australia:[38,39,1683,-1941],rapa:[93,50,70,-170]
};
function groundTrack(key,progress){
 const [heading,pitch,east,north]=approachTrack[key];
 // Traverse most of the distance while the field is still wide.
 // Both speed and heading change continuously at either end.
 const slide=S(0,1-2**-2.85,1-2**(-1.5*progress));
 const turn=S(0,key==='rapa'?2.54:1.75,progress);
 return {east:east*slide,north:north*slide,a:rad*heading*turn,b:rad*pitch*turn,turn}
}
function terrainRenderer(gl,software){
 const program=gl.createProgram();
 function attach(kind,text){
  const shader=gl.createShader(kind);
  gl.shaderSource(shader,'#version 300 es\n'+text);
  gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  gl.attachShader(program,shader);gl.deleteShader(shader)
 }
 attach(gl.VERTEX_SHADER,`
  uniform sampler2D elevations;
  uniform int divisions;
  uniform vec4 axes;
  uniform vec4 projection;
  uniform vec2 centre;
  uniform vec2 aim;
  uniform vec2 landing;
  uniform vec4 finalAxes, footprint;
  out vec2 uv;
  out vec2 gradient;
  out vec3 registered;
  out float range;
  float metres(vec2 pos){
    return dot(textureLod(elevations,pos,0.).rg,vec2(65280.,255.));
  }
  void main(){
    // One restart per row in a single indexed strip. +Y is geographic north.
    int n=divisions+1;
    uv=vec2(gl_VertexID%n,gl_VertexID/n)/float(divisions);
    vec2 extent=vec2(25000.,-20312.5);
    float elevation=metres(uv);
    float h=elevation-metres(vec2(.5)+centre/extent);
    vec2 p=(uv-.5)*extent-centre;
    mat2 bearing=mat2(axes.x,axes.y,-axes.y,axes.x);
    vec2 xy=bearing*p;
    // Sample the slope of the same height field at every vertex, in
    // metres. Face normals of the coarser mobile mesh break snow fields
    // into conspicuous triangular patches as the sun moves across them.
    vec2 stepUV=1./vec2(textureSize(elevations,0));
    vec2 east=vec2(stepUV.x,0.),south=vec2(0.,stepUV.y);
    vec2 change=vec2(metres(uv+east)-metres(uv-east),metres(uv+south)-metres(uv-south));
    gradient=bearing*(change/(2.*stepUV*extent));
    vec2 yz=mat2(axes.z,-axes.w,axes.w,axes.z)*vec2(xy.y,h);
    float w=1.-yz.y*projection.z;
    gl_Position=vec4(vec2(xy.x,yz.x)*projection.xy,-yz.y*.00004,w);
    gl_Position.xy+=aim*w;
    range=1.-w;

    // Project every real terrain point through the camera at the end
    // of the approach. This fixes the finer texture to the slope while
    // the eye is still turning. Divide after interpolation.
    vec2 end=(uv-.5)*extent-landing;
    float height=elevation-metres(vec2(.5)+landing/extent);
    vec2 flatXY=mat2(finalAxes.x,finalAxes.y,-finalAxes.y,finalAxes.x)*end;
    vec2 lift=mat2(finalAxes.z,-finalAxes.w,finalAxes.w,finalAxes.z)*vec2(flatXY.y,height);
    registered=vec3(vec2(flatXY.x,lift.x)*footprint.xy,1.-lift.y*footprint.z);
  }`);
 attach(gl.FRAGMENT_SHADER,`
  precision highp float;
  uniform sampler2D imagery, landscape;
  uniform vec4 projection, footprint;
  in vec2 uv;
  in vec2 gradient;
  in vec3 registered;
  in float range;
  out vec4 pixel;
  void main(){
    vec3 n=normalize(vec3(-gradient,1.));
    vec3 c=texture(imagery,uv).rgb;
    float sun=dot(normalize(vec3(-.69,.55,.49)),n);
    float mist=smoothstep(.04,.31,-range);
    vec3 lit=c*(.83+.41*sun)+vec3(.08,.13,.22)*max(0.,.39-sun);
    lit=mix(lit,vec3(.51,.61,.7),.33*mist);
    vec3 surface=mix(c,lit,projection.w);
    float approach=footprint.w;
    if(approach>.3){
      vec2 tex=.5+registered.xy/max(.01,registered.z);
      // Start with the same light across the whole field. Separate the
      // very broad colour wash from actual ridges and fine photographic
      // detail, so there is no sharp inset floating over the map.
      vec3 coarse=textureLod(landscape,clamp(tex,.12,.88),7.8).rgb;
      vec3 tint=textureLod(landscape,vec2(.5),11.).rgb;
      float light=dot(surface,vec3(.21,.72,.07));
      float dusk=smoothstep(.3,.84,approach);
      surface=mix(surface,tint*(.61+.84*light),.67*dusk);
      vec2 edge=abs(tex-.5);
      float finish=smoothstep(.7,1.,approach);
      float r=max(edge.x,edge.y)+.085*min(edge.x,edge.y)*(1.-finish);
      float reach=smoothstep(.3,.82,approach);
      float fade=1.-smoothstep(mix(.1,.499,finish),.5,r);
      vec3 middle=textureLod(landscape,tex,4.7).rgb;
      vec3 detail=texture(landscape,tex).rgb;
      surface=mix(surface,coarse*(.87+.28*light),.75*reach);
      surface=mix(surface,mix(middle,detail,smoothstep(.47,.96,approach)),reach*fade);
    }
    pixel=vec4(surface,1.);
  }`);
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 const loc=name=>gl.getUniformLocation(program,name);
 const axes=loc('axes'),projection=loc('projection'),divisions=loc('divisions'),centre=loc('centre');
 const aim=loc('aim');
 const finalAxes=loc('finalAxes'),landing=loc('landing'),footprint=loc('footprint');
 const n=software?104:224;
 const vao=gl.createVertexArray();
 gl.bindVertexArray(vao);
 const indices=[];
 for(let y=0;y<n;y++){
  for(let x=0;x<=n;x++)indices.push(y*(n+1)+x,(y+1)*(n+1)+x);
  indices.push(65535)
 }
 const buffer=gl.createBuffer();
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
 gl.bindVertexArray(null);
 function sampler(id,unit,mip=false){
  const image=gl.createTexture(),address=loc(id);
  gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,image);
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
  for(const quality of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,quality,gl.LINEAR);
  return file=>{
   gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,image);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,file);
   if(mip){
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
   }
   gl.uniform1i(address,unit)
  }
 }
 const map=sampler('imagery',6),dem=sampler('elevations',7),detail=sampler('landscape',10,true);
 let region;
 return (key,span,progress,orbit)=>{
  gl.useProgram(program);
  const first=images[landscapes[key][0][0]];
  if(region!==key){
   map(images[mapId(key,regions.length-1)]);
   dem(images['relief-'+key]);
   detail(first);region=key
  }
  const {east,north,a,b,turn}=groundTrack(key,progress);
  const px=span/25000;
  const distance=Math.max(6250,1.5*mapFrame()/px);
  const end=groundTrack(key,landfall[key]),z=2**(progress-landfall[key]);
  const pitch=px/z,ratio=pitch/cover(first);
  const angle=orbit?.angle??b;
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(.17,.24,.31,1);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform1i(divisions,n);
  gl.uniform2f(centre,east,north);
  gl.uniform2f(aim,orbit?2*orbit.dx/W:0,orbit?-2*orbit.dy/H:0);
  gl.uniform2f(landing,end.east,end.north);
  gl.uniform4f(finalAxes,Math.cos(end.a),Math.sin(end.a),Math.cos(end.b),Math.sin(end.b));
  gl.uniform4f(footprint,ratio/first.width,-ratio/first.height,end.turn/Math.max(6250,1.5*mapFrame()/pitch),z);
  gl.uniform4f(axes,Math.cos(a),Math.sin(a),Math.cos(angle),Math.sin(angle));
  gl.uniform4f(projection,2*px/W,2*px/H,turn/distance,turn);
  gl.bindVertexArray(vao);
  gl.drawElements(gl.TRIANGLE_STRIP,indices.length,gl.UNSIGNED_SHORT,0);
  gl.bindVertexArray(null);
  gl.disable(gl.DEPTH_TEST);
 };
}
