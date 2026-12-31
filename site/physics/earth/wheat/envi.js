import {nearest,calibrate} from './spectrum.js';

// A cube stays in the browser. Restrict size before materializing any
// buffers. Spectral references may be one row or full matching frames.
export function enviHeader(source){
 if(!/^\s*ENVI\b/i.test(source))throw Error('Нужен заголовок ENVI в файле .hdr.');
 const map={};
 for(const match of source.replace(/^\s*;.*$/gm,'').matchAll(/^\s*([\w ]+?)\s*=\s*(\{[^}]*\}|[^\r\n]*)/gm)){
  map[match[1].trim().toLowerCase()]=match[2].replace(/[{}]/g,'').trim()
 }
 const n=key=>Number(map[key]);
 const width=n('samples'),height=n('lines'),bands=n('bands'),offset=Number(map['header offset']??0);
 const interleave=map.interleave?.toLowerCase(),type=n('data type'),order=Number(map['byte order']??0);
 const descriptor=({1:['getUint8',1],2:['getInt16',2],3:['getInt32',4],4:['getFloat32',4],5:['getFloat64',8],12:['getUint16',2],13:['getUint32',4]})[type];
 if(![width,height,bands].every(x=>Number.isSafeInteger(x)&&x>0&&x<=100000)||!Number.isSafeInteger(offset)||offset<0||
  !['bsq','bil','bip'].includes(interleave)||![0,1].includes(order)||!descriptor)throw Error('Проверьте размер, тип отсчётов, порядок байтов и BSQ, BIL или BIP.');
 const list=k=>(map[k]??'').split(/[,\s]+/).filter(Boolean).map(Number);
 const unit=map['wavelength units']?.toLowerCase();
 const k=unit?.startsWith('microm')||['um','µm','μm'].includes(unit)?1000:1;
 const waves=list('wavelength').map(w=>w*k),widths=list('fwhm').map(w=>w*k),bad=list('bbl');
 if(waves.length!==bands||waves.some((v,i)=>!Number.isFinite(v)||i&&waves[i-1]>=v))
  throw Error('Укажите возрастающий список wavelength в нм или мкм по числу каналов.');
 const used=waves.map((w,i)=>({w,i,width:widths[i]})).filter(({w,i})=>w>=400&&w<=1000&&bad[i]!==0);
 if(!used.length)throw Error('В заголовке нет пригодных каналов от 400 до 1000 нм.');
 return {width,height,bands,offset,interleave,order,descriptor,used,scale:n('reflectance scale factor')||1,ignore:n('data ignore value')}
}
function raster(meta,buffer,reference=false){
 const {width:w,height:h,bands:n,offset,interleave,descriptor:[method,bytes],order,ignore}=meta;
 const rows=(buffer.byteLength-offset)/(w*n*bytes);
 if(rows<h&&!reference||rows!==1&&rows!==h)throw Error('Объём растра не согласуется с заголовком. Эталон должен иметь ту же форму или одну строку.');
 const view=new DataView(buffer);
 return (x,y,k)=>{
  if(rows===1)y=0;
  const i=interleave==='bip'?(y*w+x)*n+k:interleave==='bil'?(y*n+k)*w+x:(k*rows+y)*w+x;
  const v=view[method](offset+bytes*i,order===0);
  return v===ignore?NaN:v
 }
}
export function cube(meta,buffer,dark,white,reflectance=1){
 const raw=raster(meta,buffer),lo=dark&&raster(meta,dark,true),hi=white&&raster(meta,white,true);
 if(!!lo!==!!hi)throw Error('Для пересчёта сигнала нужны оба эталона.');
 const waves=meta.used.map(b=>b.w);
 function channel(w){
  const k=nearest(waves,w),item=meta.used[k];
  return Math.abs(waves[k]-w)<=Math.max(1,Math.min(5,(item.width??5)/2))?item:null
 }
 function read(x,y,w){
  if(x<0||y<0||x>=meta.width||y>=meta.height)return NaN;
  const item=channel(w);
  if(!item)return NaN;
  const k=item.i,v=raw(x,y,k);
  if(lo)return calibrate(v,lo(x,y,k),hi(x,y,k),reflectance);
  const r=v/meta.scale;
  return r>=0&&r<=1.5?r:NaN
 }
 return {...meta,waves,channel,read,calibrated:!!lo}
}
export async function loadCube(hdr,file,dark,white,ref=1,scale){
 if(!hdr||!file)throw Error('Выберите .hdr и растр куба.');
 if(hdr.size>2e6||[file,dark,white].reduce((n,f)=>n+(f?.size||0),0)>256*1024*1024)
  throw Error('Для браузера выделите участок до 256 МиБ с учётом эталонов.');
 const meta=enviHeader(await hdr.text());
 if(scale!=null&&scale>0)meta.scale=scale;
 return cube(meta,await file.arrayBuffer(),await dark?.arrayBuffer(),await white?.arrayBuffer(),ref)
}
