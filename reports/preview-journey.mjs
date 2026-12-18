// Local-only distribution. Preserve the same modules, CSS and assets as the worker.
import {readFile,readdir} from 'node:fs/promises';
const root=new URL('../site/physics/carousel/v3/',import.meta.url);
const read=(key,encoding='utf8')=>readFile(new URL(key,root),encoding);
export async function packJourney(){
  const files={};
  for(const path of ['./','../','../v2/','../v2/cosmos/']){
    for(const entry of await readdir(new URL(path,root))){
      if(!/\.(webp|jpg)$/.test(entry))continue;
      if(path==='../'&&!/^(burst-\d|grain|early)\./.test(entry))continue;
      const name=path==='./'?entry:path+entry;
      files[name]=await read(name,'base64');
    }
  }
  const modules={};
  for(const file of ['../../../engine/three.core.min.js','../../../engine/three.module.min.js','journey.js','routes.js','stories.js','../../../discovery.js','../../../substance-ui.js','../../../physics-history-c.js','../../../physics-cosmos-stories.js','micro.js','cepheid.js','network.js','universe.js']){
    const js=(await read(file)).replaceAll('"./three.core.min.js"','"engine/three.core.min.js"')
      .replaceAll("from '../../../","from '").replaceAll("from './","from '")
      .replace("plate.src='../v2/cosmos/dawn.webp'", "plate.src=asset('../v2/cosmos/dawn.webp')")
      .replace('img.src = path;', 'img.src = asset(path);')
      .replace('.load(file,requestPaint','.load(asset(file),requestPaint')
      .replace("+(name==='Земля'?'earth.jpg':'moon.jpg')+", "+asset(name==='Земля'?'earth.jpg':'moon.jpg')+")
      .replace('+current[n][3]+','+asset(current[n][3])+')
      .replace('+next[3]+','+asset(next[3])+');
    modules[file.replace('../../../','')]='data:text/javascript;base64,'+Buffer.from(js).toString('base64');
  }
  return (await read('index.html')).replace('<link rel="stylesheet" href="../../../discovery.css">','<style>'+await read('../../../discovery.css')+'</style>').replace('<link rel="stylesheet" href="journey.css">',`
<style>${(await read('journey.css')).replace("url('../v2/river.webp') center/cover",'')}</style>
<!-- ${await read('../../../engine/LICENSE.txt')} -->
<script type="importmap">${JSON.stringify({imports:modules})}</script>
<script>
const files=${JSON.stringify(files)},urls={};
function asset(path){
  if(!files[path])throw Error('Missing local asset '+path);
  return urls[path]??=URL.createObjectURL(new Blob([Uint8Array.from(atob(files[path]),c=>c.charCodeAt(0))],
    {type:path.endsWith('.jpg')?'image/jpeg':'image/webp'}));
}
</script>`).replace('type="module" src="journey.js">','type="module">import "journey.js";');
}
