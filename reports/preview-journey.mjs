// Bundle the astronomy chapters for offline recordings only. Use the same
// atlas renderer as the live site, without the online tile or search services.
import {readFile,readdir} from 'node:fs/promises';
const root=new URL('../site/physics/earth/cosmos/',import.meta.url);
const read=(key,encoding='utf8')=>readFile(new URL(key,root),encoding);
async function section(file,start,end){
  const source=await read('../'+file+'.js');
  const from=source.indexOf(start),to=source.indexOf(end,from);
  if(from<0||to<0)throw Error('Missing '+file+' section for '+start);
  return source.slice(from,to);
}
export async function packJourney(){
  const files={},modules={};
  for(const entry of await readdir(root)){
    if(/\.(webp|jpg)$/.test(entry))files[entry]=await read(entry,'base64');
  }
  for(const file of ['day.jpg','night.jpg','terrain.jpg'])files[file]=await read('../images/'+file,'base64');
  for(const file of ['journey.css','../../../discovery.css']){
    files[file]=Buffer.from((await read(file)).replace("url('river.webp') center/cover",'')).toString('base64');
  }
  for(const file of ['../../../engine/three.core.min.js','../../../engine/three.module.min.js','journey.js','routes.js','stories.js','view.js','../../../discovery.js','../../../substance-ui.js','../../../physics-history-c.js','../../../physics-cosmos-stories.js','micro.js','cepheid.js','network.js','universe.js']){
    const js=(await read(file)).replaceAll('"./three.core.min.js"','"engine/three.core.min.js"')
      .replaceAll("from '../../../","from '").replaceAll("from './","from '")
      .replaceAll('new URL(path,import.meta.url).href','localURL(path)')
      .replaceAll('new URL(path,import.meta.url)','localURL(path)')
      .replaceAll("new URL('dawn.webp',import.meta.url)","localURL('dawn.webp')");
    modules[file.replace('../../../','')]='data:text/javascript;base64,'+Buffer.from(js).toString('base64');
  }
  return `<!DOCTYPE html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>От берега к Вселенной</title>
<style>body{margin:0;background:#030911}body>canvas{display:none}</style>
<!-- ${await read('../../../engine/LICENSE.txt')} -->
<script type="importmap">${JSON.stringify({imports:modules})}</script>
<body><canvas id="back"></canvas><section id="host" hidden></section>
<script>
const files=${JSON.stringify(files)},urls={};
function localURL(path){
  if(!files[path])throw Error('Missing local asset '+path);
  return urls[path]??=URL.createObjectURL(new Blob([Uint8Array.from(atob(files[path]),c=>c.charCodeAt(0))],
    {type:path.endsWith('.css')?'text/css':path.endsWith('.jpg')?'image/jpeg':'image/webp'}));
}
${await read('../globe.js')}
${(await read('../atlas.js')).replace('if(!view.zoom||lod<2.64)','if(true)')}
${(await read('../regional.js')).replace('if(view.zoom<1||','if(true||')}
${(await section('scenes','let globe','const layers=')).replace("im.src='images/'+file","im.src=localURL(file)")}
${await section('scenes','function cover(','function approach(')}
${await section('places','const rad=','const picker=')}
${await section('places','function project(','function drawMarkers(')}
${await section('atlas-mode','function drawEarth(','async function openCosmos(')}
${await section('scenes','const earthRadius=',';')};
const probe={x:0,y:0,scale:1,clearing:0},paused=true,screenCanvas=$('#back'),out=screenCanvas.getContext('2d');
let W,H,dpr,now=0,moving=false,repaint=false;
function size(){
 W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio,2);
 screenCanvas.width=W*dpr;screenCanvas.height=H*dpr;out.setTransform(dpr,0,0,dpr,0,0);
}
size();addEventListener('resize',size);
</script>
<script type="module">
import {createCosmos} from 'journey.js';
const host=document.getElementById('host');
const cosmos=await createCosmos(host,{
 origin:()=>({lat:-12,lon:-60}),draw:drawEarth,book(){},search(){},
 leave(){cosmos.start('cosmos/space/4')}
});
await prepare();
host.shadowRoot.getElementById('find-object').hidden=true;
host.hidden=false;cosmos.start('cosmos/space/0');
</script></body></html>`;
}
