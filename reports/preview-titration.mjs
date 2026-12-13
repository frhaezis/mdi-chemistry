import {readFile,writeFile} from 'node:fs/promises';
import reactions from '../site/chemistry-lab-reactions.js';
const source=name=>readFile(new URL('../site/'+name,import.meta.url),'utf8');
const modules={};
for(const name of ['substance-ui','discovery','chemistry-lab-scene','chemistry-titration']){
  const code=(await source(name+'.js')).replaceAll("from './","from '");
  modules[name+'.js']='data:text/javascript;base64,'+Buffer.from(code).toString('base64');
}
await writeFile(new URL('../../titration.html',import.meta.url),`<!DOCTYPE html>
<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Титрование · science_sicktion</title>
<style>
body{background:#09111c;color:#ecf6ff;font:17px/1.45 system-ui;margin:0 auto;padding:clamp(8px,2vw,24px);max-width:980px}
h4{font-size:clamp(21px,3vw,30px);margin:0;line-height:1.15}
header{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;color:#9be2ca}
button{color:inherit;background:#203048;border:1px solid #547088;border-radius:10px;font:inherit;cursor:pointer}
button:disabled{opacity:.55}
${await source('chemistry-lab.css')}
${await source('discovery.css')}
</style>
<script type="importmap">${JSON.stringify({imports:modules})}</script>
<header><strong>science_sicktion · Химия</strong></header>
<main class="cl-lab"></main>
<script type="module">
import {historyButton} from 'discovery.js';
import {titration} from 'chemistry-titration.js';
const reaction=${JSON.stringify(reactions.find(r=>r.id==='neutral'))};
document.querySelector('header').append(historyButton(()=>reaction.history));
document.querySelector('main').append(titration(reaction,{}));
</script></html>`);
