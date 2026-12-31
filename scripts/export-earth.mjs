// Pack the same Earth document for opening directly from disk. Keep the
// catalogue, networks and 3D source modules shared, including circular
// imports. This export is an artifact, never served as a second entrance.
import {readFileSync,readdirSync,openSync,writeSync,closeSync,statSync} from 'node:fs';
import {posix as path} from 'node:path';
import {createRequire} from 'node:module';
const {init,parse}=createRequire(import.meta.url)('es-module-lexer');
await init;
const source='site',base='physics/earth';
const target=process.argv[2];
if(!target?.endsWith('.html')||[source,'dist','reports'].some(root=>path.resolve(target).startsWith(path.resolve(root)+'/'))){
 throw new Error('Please use a new .html file outside site, dist and reports')
}
const read=(file,encoding='utf8')=>readFileSync(source+'/'+file,encoding);
const assets=new Map(),types={'.jpg':'image/jpeg','.webp':'image/webp','.bin':'application/octet-stream','.css':'text/css','.js':'text/javascript'};
const dir=file=>path.dirname(file)+'/';
function add(file){
 if(!file.startsWith('.')&&!assets.has(file))assets.set(file,read(file,null));
}
for(const folder of [base+'/images',base+'/cosmos','shared/cells']){
 for(const name of readdirSync(source+'/'+folder).sort()){
  if(/^[\w-]+\.(webp|jpg|bin)$/.test(name))add(folder+'/'+name);
 }
}
for(const sheet of ['discovery.css',base+'/atlas-mode.css',base+'/microscope.css',base+'/study.css',base+'/cosmos/journey.css']){
 const css=read(sheet).replace(/url\(\s*['"]?([\w./-]+\.(?:jpg|webp))['"]?\s*\)/g,(_,name)=>{
   const file=path.normalize(dir(sheet)+name);
   const mime=types[path.extname(file)];
   return 'url(data:'+mime+';base64,'+assets.get(file).toString('base64')+')'
 });
 assets.set(sheet,Buffer.from(css))
}
const modules=new Set();
function translate(file){
 let src=read(file);
 // A blob: module has no parent directory. Resolve its module specifiers
 // during the build and its binary assets lazily in the local document.
 const [imports]=parse(src,file);
 for(const {n,s,e,d} of imports.slice().reverse()){
  if(d===-2)continue;
  if(!n?.startsWith('.'))throw new Error('Unknown import in '+file);
  const name=path.normalize(dir(file)+n);
  if(name.startsWith('.'))throw new Error(name);
  modules.add(name);
  const to='earth-pack/'+name;
  src=src.slice(0,s)+(d===-1?to:JSON.stringify(to))+src.slice(e);
 }
 src=src.replace(/new URL\(([^,\n]+),\s*import\.meta\.url\)/g,
   (_,request)=>'new URL(earthResource('+request+','+JSON.stringify(dir(file))+'))');
 if(src.includes('import.meta.url'))throw new Error('Unresolved resource '+file);
 const at=(before,after)=>{
  if(!src.includes(before))throw new Error('Review offline asset at '+file);
  src=src.replace(before,after)
 };
 if(file===base+'/microscope-ui.js'){
  for(const name of ['microscope','study']){
   at('href="'+name+'.css"','href="${earthResource("'+name+'.css")}"');
  }
 }
 if(file===base+'/scenes.js')at("im.src='images/'+file;","im.src=earthResource('images/'+file);");
 if(file===base+'/directory.js')at("im.src='images/'+row.image+'.webp';","im.src=earthResource('images/'+row.image+'.webp');");
 if(file===base+'/solar.js')at("texture.src='cosmos/moon.jpg';","texture.src=earthResource('cosmos/moon.jpg');");
 if(file===base+'/atlas.js'){
  at('loading.add(url);',"if(!url.startsWith('images/'))return; loading.add(url);");
  at('img.src=url;','img.src=earthResource(url);')
 }
 return src
}
let doc=read(base+'/scene.html').replace('<html lang="ru">','<html lang="ru" data-earth-file>')
 // The standalone atlas opens the regular Earth. Projection-only helpers
 // require the live event and must not become dangling file:// requests.
 .replace("<script>if(new URLSearchParams(location.search).has('newyear'))document.documentElement.classList.add('holiday-projection')</script>",'')
 .replace(/<script src="\.\.\/\.\.\/newyear2027\/(?:capitals|earth-route)\.js"><\/script>/g,'')
 .replace(/<link rel="(?:preload|stylesheet)"[^>]*>\n/g,'');
doc=doc.replace(/<script src="([\w-]+\.js)"[^>]*><\/script>/g,(_,name)=>{
 const code=translate(base+'/'+name).replace(/<\/script/gi,'<\\/script');
 return '<script>\n'+code+'\n</script>'
});
for(const file of modules)assets.set(file,Buffer.from(translate(file)));
const loader=`<script>
const earthResource=(()=>{
 const map=new Map;
 return (relative,folder="physics/earth/")=>{
  const id=new URL(relative,"https://earth.invalid/"+folder).pathname.slice(1);
  if(!map.has(id)){
   const data=document.getElementById("asset-"+id);
   if(!data)throw Error("Missing file "+id);
   const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(data.textContent):
     Uint8Array.from(atob(data.textContent),c=>c.charCodeAt(0));
   map.set(id,URL.createObjectURL(new Blob([bytes],{type:data.dataset.mime})));
   data.remove()
  }
  return map.get(id)
 };
})();
{
 const imports={};
 for(const file of ${JSON.stringify([...modules])})imports['earth-pack/'+file]=earthResource(file,'');
 const list=document.createElement('script');
 list.type='importmap';list.textContent=JSON.stringify({imports});
 document.head.append(list);
 const style=document.createElement('link');
 style.rel='stylesheet';style.href=earthResource('atlas-mode.css');
 document.head.append(style)
}
</script>\n`;
const start=doc.indexOf('<script>');
if(start<0||doc.includes('<script src='))throw new Error('Review scene script order');
const fd=openSync(target,'wx');
try{
 writeSync(fd,doc.slice(0,start));
 for(const [pathName,buffer] of assets){
  const type=types[path.extname(pathName)];
  if(!type)throw new Error(pathName);
  writeSync(fd,'<script type="application/octet-stream" id="asset-'+pathName+'" data-mime="'+type+'">'+buffer.toString('base64')+'</script>\n')
 }
 writeSync(fd,loader);
 writeSync(fd,doc.slice(start))
}finally{closeSync(fd)}
console.log(target,statSync(target).size,'bytes,',assets.size,'internal resources,',modules.size,'modules');
