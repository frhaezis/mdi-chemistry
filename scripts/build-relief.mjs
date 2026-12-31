// Run with node scripts/build-relief.mjs [cache directory] [site id]. Requires GDAL,
// ImageMagick and curl. GIBS provides an elevation *index*, so decode each
// original class in metres before resampling or filtering across the slope.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const base=resolve(dirname(fileURLToPath(import.meta.url)),'../site/physics/earth');
const cache=resolve(process.argv[2]??'.cache/earth');
mkdirSync(cache,{recursive:true});
const run=(command,args,input)=>execFileSync(command,args.map(String),{cwd:cache,maxBuffer:36000000,input});
const locations=[...readFileSync(join(base,'places.js'),'utf8').matchAll(/{id:'(\w+)',name:[^\n]*?lat:([-.\d]+),lon:([-.\d]+)/g)];
const earth='https://gibs.earthdata.nasa.gov/';
function get(file,url){
 if(!existsSync(join(cache,file)))run('curl',['--max-time',95,'--retry',2,'-fsSL',url,'-o',file]);
}
get('colors.xml',earth+'colormaps/v1.3/ASTER_GDEM_Color_Index.xml');
const colors=new Map();
for(const [,hex,a,b] of readFileSync(join(cache,'colors.xml'),'utf8').matchAll(/ColorMapEntry rgb="([,\d]+)"[^>]*sourceValue="\[(\d+),(\d+)/g)){
 colors.set(hex.split(',').reduce((n,i)=>n*256+Number(i),0),(Number(a)+Number(b))/2)
}
if(colors.size<220||locations.length<6)throw Error('Missing palette or location list');
const height=12500,width=12500,R=6378137,ratio=2.7/.336;
function smooth(field,w,h,dx,dy){
 const output=Buffer.alloc(field.length);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let sum=0;
  for(let i=-2;i<=2;i++){
   const j=Math.max(0,Math.min(w-1,x+i*dx)),k=Math.max(0,Math.min(h-1,y+i*dy));
   sum+=field.readUInt16BE((k*w+j)*2)*[1,4,6,4,1][i+2];
  }
  output.writeUInt16BE(Math.round(sum/16),(y*w+x)*2);
 }
 return output
}
for(const [,name,latitude,longitude] of locations){
 if(name==='klamath'||process.argv[3]&&name!==process.argv[3])continue; // This branch uses its own USGS projection.
 const lat=+latitude,lon=+longitude,dy=height*.001/6378.137*180/Math.PI;
 const dx=dy/Math.cos(lat*Math.PI/180)*(1.1+25/5800);
 const bbox=[lat-dy*.94,lon-dx,lat+dy*.94,lon+dx].map(v=>v.toFixed(7));
 const uri=earth+'wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ASTER_GDEM_Color_Index&STYLES=&CRS=EPSG:4326&BBOX='+bbox.join(',')+'&WIDTH=1216&HEIGHT=960&FORMAT=image/png';
 const png=name+'-gdem.png';
 get(png,uri);
 const raw=run('magick',[png,'-depth',8,'rgba:-']);
 const values=Buffer.alloc(1216*960*2);
 let missing=0;
 for(let j=0;j<raw.length;j+=4){
  const n=colors.get(raw.readUIntBE(j,3));
  if(!n&&raw[j+3])missing++;
  values.writeUInt16BE(Math.round(n||0),j/2)
 }
 if(missing>raw.length/240)throw Error('Check palette '+name+' '+missing);
 writeFileSync(join(cache,name+'.pgm'),Buffer.concat([Buffer.from('P5\n1216 960\n65535\n'),values]));
 const [south,west,north,east]=bbox;
 const w=384,h=312,dyMap=h/w*height;
 run('gdal_translate',['-q','-of','VRT','-a_srs','EPSG:4326','-a_ullr',west,north,east,south,name+'.pgm',name+'.vrt']);
 const proj='+proj=nsper +h='+((Math.hypot(1,ratio)-1)*R)+' +lat_0='+lat+' +lon_0='+lon+' +R='+R+' +no_defs +type=crs';
 run('gdalwarp',['-q','-overwrite','-t_srs',proj,'-te',-width,-dyMap,width,dyMap,'-ts',w,h,'-r','average','-et','.001',name+'.vrt',name+'.tif']);
 // Smooth the staircase of elevation bins, especially at high altitudes.
 let grid=run('magick',[name+'.tif','-depth',16,'-endian','MSB','gray:-']);
 for(let i=0;i<(name==='pamir'?3:1);i++)grid=smooth(smooth(grid,w,h,0,1),w,h,1,0);
 const texture=Buffer.alloc(w*h*3);
 let low=Infinity,high=0;
 for(let i=0;i<w*h;i++){
  const z=grid.readUInt16BE(i*2);low=Math.min(low,z);high=Math.max(high,z);
  texture.writeUInt16BE(z,i*3)
 }
 if(high===0)throw Error('Empty terrain '+name);
 run('magick',['-size',w+'x'+h,'-depth',8,'rgb:-','-define','webp:lossless=true',join(base,'images','relief-'+name+'.webp')],texture);
 console.log(name,low,grid.readUInt16BE(w*h+w),high)
}
