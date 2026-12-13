import {readFile,writeFile} from 'node:fs/promises';
const source=name=>readFile(new URL('../site/'+name,import.meta.url),'utf8');
const modules={};
for(const name of ['substance-ui','discovery','explorer-ui','biology-history','biology-sorting']){
  const code=(await source(name+'.js')).replaceAll("from './","from '");
  modules[name+'.js']='data:text/javascript;base64,'+Buffer.from(code).toString('base64');
}
await writeFile(new URL('../../sorting.html',import.meta.url),`<!DOCTYPE html>
<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Сортировка ферментов · science_sicktion</title>
<style>
:root{--accent:#94e4c2;--text:#e3f5ef;--lab-border:#42665e;--lab-dark:#10251c;--panel2:#18332a;--muted:#bad7cb}
body{background:#071813;color:var(--text);font:16px/1.35 system-ui;margin:0 auto;padding:16px;max-width:560px}
button{color:inherit;background:#203d32;border:1px solid #547060;border-radius:10px;font:inherit;padding:.6em;cursor:pointer}
a{color:var(--accent)}
*{box-sizing:border-box}
${await source('explorers.css')}
${await source('discovery.css')}
</style>
<script type="importmap">${JSON.stringify({imports:modules})}</script>
<header><strong>science_sicktion · Биология</strong></header>
<h1>Путь фермента</h1>
<p>Сравни норму, отсутствие метки и потерю кислой среды. Как отличить ошибку доставки от снижения активности фермента?</p>
<button id="open">Открыть опыт</button>
<script type="module">
import {sortingStudy} from 'biology-sorting.js';
const study=sortingStudy(()=>{});
document.getElementById('open').onclick=study.open;
study.open();
</script></html>`);
