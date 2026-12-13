import {readFile,writeFile} from 'node:fs/promises';
const source=name=>readFile(new URL('../site/'+name,import.meta.url),'utf8');
const modules={},dir='physics/carousel/v3/';
for(const name of ['substance-ui','discovery','physics-history-c','physics-cosmos-stories',dir+'cepheid',dir+'stories']){
  const code=(await source(name+'.js')).replaceAll("from '../../../","from '").replaceAll("from './","from '");
  modules[name.split('/').pop()+'.js']='data:text/javascript;base64,'+Buffer.from(code).toString('base64');
}
await writeFile(new URL('../../cepheid.html',import.meta.url),`<!DOCTYPE html>
<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Андромеда · science_sicktion</title>
<style>
${(await source(dir+'journey.css')).replace("url('../v2/river.webp') center/cover",'')}
${await source('discovery.css')}
body{padding:1em;max-width:680px;margin:auto}body>button{padding:.75em}
</style>
<script type="importmap">${JSON.stringify({imports:modules})}</script>
<strong>science_sicktion · Физика</strong>
<h1>Расстояние до Андромеды</h1>
<p>Как узнать расстояние до галактики по изменению блеска одной звезды?</p>
<button id="open">Вернуться к наблюдениям</button>
<script type="module">
import {cepheid} from 'cepheid.js';
const open=cepheid();
document.getElementById('open').onclick=open;
open();
</script></html>`);
