// Project NOAA-20 VIIRS observations to the same camera as the small
// Tongariki survey. Blue Marble contains almost no data over this ocean.
// Syria uses the same camera and Landsat across all six footprints.
// node scripts/build-pacific.mjs [cache directory] [rapa|syria]   (GDAL, curl, ImageMagick)
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../site/physics/earth');
const cache=resolve(process.argv[2]??'.cache/earth');
mkdirSync(cache,{recursive:true});
const run=(command,args,input)=>execFileSync(command,args.map(String),{cwd:cache,maxBuffer:64000000,input,
 env:{...process.env,MAGICK_THREAD_LIMIT:'1'}});
const site=process.argv[3]??'rapa',pacific=site==='rapa';
if(!pacific&&site!=='syria')throw Error('Use rapa or syria');
const [,lat,lon]=readFileSync(join(root,'places.js'),'utf8').split("id:'"+site+"'")[1].match(/lat:([-.\d]+),lon:([-.\d]+)/).map(Number);
const R=6378137,deg=180/Math.PI,alt=R*(Math.hypot(1,2.7/.336)-1);
const w=1696,h=w*13/16,raw=['-size',w+'x'+h,'-depth',8];
const projection='+proj=nsper +h='+alt+' +lat_0='+lat+' +lon_0='+lon+' +R='+R+' +no_defs +type=crs';
function survey(km,cols,coast=false){
 const product=coast?'Landsat_WELD':'VIIRS_NOAA20',date=coast?'2000-12-01':'2024-01-04';
 const source=product+'_CorrectedReflectance_TrueColor'+(coast?'_Global_Annual':'');
 const half=km*500,b=half/R*deg,dx=b/Math.cos(lat/deg)*(1.1+km/5800),dy=b*.94;
 const [s,a,n,z]=[lat-dy,lon-dx,lat+dy,lon+dx].map(v=>v.toFixed(7));
 const file=[site,lat,lon,product,date,km,cols].join('-');
 const url='https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS='+source+'&STYLES=&CRS=EPSG:4326&BBOX='+
  [s,a,n,z].join(',')+'&WIDTH='+cols+'&HEIGHT='+Math.round(cols*.84)+'&FORMAT=image/jpeg&TIME='+date;
 if(!existsSync(join(cache,file+'.jpg')))run('curl',['-fsSL','--max-time',95,'--retry',2,url,'-o',file+'.jpg']);
 run('gdal_translate',['-q','-of','VRT','-a_srs','EPSG:4326','-a_ullr',a,n,z,s,file+'.jpg',file+'.vrt']);
 run('gdalwarp',['-q','-overwrite','-t_srs',projection,'-te',-half,-half*h/w,half,half*h/w,'-ts',w,h,
  '-r',km>=352?'lanczos':'cubic','-et','.001',file+'.vrt',file+'.tif']);
 return run('magick',['-quiet',file+'.tif','-depth',8,'rgb:-'])
}
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
// Nest the higher resolution footprint at every step. In the overlap,
// use the measured colour of the coastal water instead of the uniform
// Blue Marble sea. Follow the edge of the Landsat strip to avoid no-data.
let prior=pacific?run('magick',[join(root,'images/map-rapa-5.webp'),'-depth',8,'rgba:-']):null,last=25;
const sheets=pacific?
 [[60,512,4],[144,848,3],[352,1712,2],[832,2150,1],[1920,2380,0],[4050,3072,'pacific']]:
 [[25,1100,5],[60,1920,4],[144,2048,3],[352,2048,2],[832,2150,1],[1920,2400,0]];
for(const [km,cols,id] of sheets){
 const data=survey(km,cols,!pacific),coast=pacific&&km<=144?survey(km,2048,true):null;
 const nx=2*Math.round(w*last/km/2),ny=2*Math.round(h*last/km/2);
 const next=prior&&run('magick',[...raw,'rgba:-','-alpha','off','-resize',nx+'x'+ny+'!','rgb:-'],prior);
 const tile=Buffer.alloc(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x-w/2,v=y-h/2,offset=y*w+x;
  const px=(u+.5)*2/nx,py=(v+.5)*2/ny;
  const k=next&&smooth((1-Math.max(Math.abs(px),Math.abs(py)))/.27);
  const east=(u+.5)*km/w,south=(v+.5)*km/w;
  const overlap=coast?smooth((65-Math.hypot(east*1.12,south)) / 47)*
   smooth((46+south-.16*east)/23):0;
  const at=(v+ny/2)*nx+u+nx/2;
  for(let i=0;i<3;i++){
   const j=offset*3+i;
   const c=overlap?Math.min(255,data[j]*(1-overlap)+(coast[j]*[1.02,1.05,.95][i]+[1,3,7][i])*overlap):data[j];
   tile[offset*4+i]=k?Math.round(c+(next[at*3+i]-c)*k):c
  }
  const edge=Math.max(Math.abs(u+.5)*2/w,Math.abs(v+.5)*2/h);
  tile[offset*4+3]=Math.round(255*smooth((1-edge)/.115))
 }
 run('magick',[...raw,'rgba:-','-quality',km<500?88:82,join(root,'images/map-'+site+'-'+id+'.webp')],tile);
 prior=tile;last=km
}
