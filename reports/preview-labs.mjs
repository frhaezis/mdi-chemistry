import {tableModule} from './preview-table.mjs';
import {packJourney} from './preview-journey.mjs';
// Create a private, file-only demonstration for the owner. Never copy it to Pages.
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url)),site=resolve(here,'../site');
const dest=resolve(process.argv[2]||resolve(here,'../../science_labs.html'));
if(dest.startsWith(site+'/')||dest.startsWith(here+'/'))throw Error('Choose a path outside the site and reports.');
const read=(path,enc='utf8')=>readFile(resolve(site,path),enc);
const imports={};
async function bundle(name){
  if(name in imports)return;
  imports[name]='';
  let code=await read(name);
  if(name==='reports-ui.js')code="export function accountActions(){} export function api(){throw Error('Без доступа к серверу.')}";
  if(name==='exam-checklist.js'||name==='ege.js'){
    code=code.replaceAll("fetch('./data/'","readCourse('./data/'")
      .replace("import('./'+subject+'-investigations.js')","import(subject+'-investigations.js')")
      .replace("const storageKey='science_sicktion:","const storageKey='local-review:");
    code="import {readCourse} from 'local-course';\n"+code;
  }
  if(name==='physics-school.js')code=code.replace("const progressKey='science_sicktion:","const progressKey='local-review:");
  if(name==='biology-intro.js')code=code.replace("'← В кабинет'","'← Биология'").replace("href:'#teacher'","href:'#biology'");
  const deps=[];
  if(name==='shared/cells/model-data.js'||name==='shared/cells/cell-world.js'){
    code="import {cellDataURL} from 'local-cell-data';\n"+code
      .replace("new URL(id+'.bin',import.meta.url)","cellDataURL(id)")
      .replace("new URL('cell-v2.bin',import.meta.url)","cellDataURL('cell-v2')");
  }
  code=code.replace(/(from\s*|import\s*\()(['"])(\.\.?\/[\w./-]+\.js)\2/g,(_,before,q,key)=>{
    const next=resolve(site,dirname(name),key).slice(site.length+1);
    deps.push(next);
    return before+q+next+q;
  });
  for(const key of deps)await bundle(key);
  for(const file of ['art/cell-atlas.webp','art/animal-cell-cutaway.webp']){
    if(code.includes(file))code=code.replaceAll(file,'data:image/webp;base64,'+await read(file,'base64'));
  }
  imports[name]='data:text/javascript;base64,'+Buffer.from(code).toString('base64');
}
const subjects=['chemistry','biology','physics'];
const geometry={};
for(const id of ['cell-v2','cell-lod','mito-v2','mito-cell','er','nucleus','golgi']){
  geometry[id]=await read('shared/cells/'+id+'.bin','base64');
}
imports['local-cell-data']='data:text/javascript;base64,'+Buffer.from(
  'const files='+JSON.stringify(geometry)+'; export const cellDataURL=id=>new URL("data:application/octet-stream;base64,"+files[id])'
).toString('base64');
const records={};
for(const course of ['biology-oge',...subjects.map(s=>s+'-ege')]){
  for(const key of ['lessons','topics','guide',...(course.endsWith('ege')?['workshop']:[])]){
    const path='data/'+course+'-'+key+'.json';
    records['./'+path]=JSON.parse(await read(path));
  }
}
imports['local-course']='data:text/javascript;base64,'+Buffer.from(
  'const records='+JSON.stringify(records)+'; export async function readCourse(path){return {ok:!!records[path],json:async()=>records[path]}}'
).toString('base64');
for(const name of ['biology-intro','models','chemistry-elements','table-modes','ege','biology-oge','physics-school','biology-explorer','chemistry-lab','substances','investigation',...subjects.map(s=>s+'-investigations')])await bundle(name+'.js');
imports['local-table']='data:text/javascript;base64,'+Buffer.from(await tableModule(read)).toString('base64');
const css=await Promise.all([...((await read('index.html')).matchAll(/href="([\w-]+\.css)"/g))].map(m=>read(m[1])));
css.push('.tx .tx-plate{background-image:url(data:image/webp;base64,'+await read('biology-specimens.webp','base64')+')}');
const journey=await packJourney();
const html=`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>science_sicktion · Личное превью</title>
<style>${css.join('\n')}
body{margin:0;padding:0 3vw 8vh}.demo{max-width:1220px;margin:auto}.demo-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:15px auto 22px}.demo-bar strong{margin-right:auto}.demo-bar a{color:var(--text);font-weight:bold;text-decoration:none;padding:9px 13px;border-radius:10px}
.demo-bar a[aria-current]{background:var(--panel2);color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
.demo-bar strong small{display:block;color:var(--muted);font-weight:400}.pa-heading nav,.demo [hidden]{display:none!important}
#biology-explorer{padding:0}.demo-bar button{margin-left:auto}
@media(max-width:700px){.demo-bar{gap:4px}.demo-bar strong{width:100%}.demo-bar a{font-size:.92rem;padding:8px}.demo-bar button{font-size:.85rem;margin-left:0}}
</style>
<script type="importmap">${JSON.stringify({imports})}</script>
<body><div class="demo"><div class="demo-bar"><strong>science_sicktion<small>Личное превью · без синхронизации с сайтом</small></strong>
<a href="#chemistry">Химия</a><a href="#biology">Биология</a><a href="#physics">Физика</a><button class="tool-btn" id="periodic" hidden>Таблица</button><button class="tool-btn" id="journey" hidden>От берега к Вселенной</button><button class="tool-btn" id="oge" hidden>Курс ОГЭ</button><button class="tool-btn" id="exam">Курс ЕГЭ</button><button class="tool-btn" id="research">Исследования</button></div>
<header class="top" id="intro-top" hidden><div class="top-inner">
<strong>science_sicktion</strong>
<nav aria-label="Учебные разделы"><button type="button" class="subject-locked" disabled>Химия</button><a aria-current="page" href="#biology/intro">Биология</a><button type="button" class="subject-locked" disabled>Физика</button></nav>
<small>Превью · без отправки</small></div></header>
<section id="intro-demo" style="padding-top:18px" hidden></section><iframe id="coast" style="border:0;width:100%;height:max(560px,85dvh);border-radius:14px" title="От берега к Вселенной" hidden></iframe>
<template id="route-data">${journey.replaceAll('&','&amp;').replaceAll('<','&lt;')}</template>
<section id="view-table" hidden><div id="table-target"></div></section>
<dialog id="element-dialog" class="element-dialog" aria-labelledby="element-title"></dialog>
<section id="view-chemistry-lab" hidden></section><section id="biology-explorer" class="subject-explorer" hidden></section>
<section id="view-physics-atlas" hidden></section><section id="view-ege" hidden></section><section id="research-panel" hidden></section>
<noscript>Для просмотра открой файл в браузере с включённым JavaScript.</noscript></div>
<script type="module">
import {mountSchoolPhysics} from 'physics-school.js';
import {mountEge} from 'ege.js';
import {mountBiology} from 'biology-explorer.js';
import {mountLab} from 'chemistry-lab.js';
import {mountOge} from 'biology-oge.js';
import {makeTable} from 'local-table';
import {updateReturn} from 'chemistry-return.js';
import {investigate} from 'investigation.js';

const $=s=>document.querySelector(s), subjects=['chemistry','biology','physics'];
const panes=[$('#view-chemistry-lab'),$('#biology-explorer'),$('#view-physics-atlas')];
const panel=$('#research-panel'), button=$('#research'), studies={};
const courses={},coursePanel=$('#view-ege'),examButton=$('#exam');
let physics,biology,chemistry,last='matter-isotherm';
function route(){
  const [subject,kind,id]=location.hash.slice(1).split('/');
  const i=Math.max(0,subjects.indexOf(subject||'physics')),current=subjects[i];
  const intro=i===1&&kind==='intro';
  $('#intro-demo').hidden=!intro;
  $('#intro-top').hidden=!intro;
  $('.demo-bar').hidden=intro;
  const research=kind==='research',oge=i===1&&kind==='oge',exam=kind==='ege'||oge;
  const travel=i===2&&kind==='journey',coast=$('#coast');
  $('#journey').hidden=i!==2;
  $('#journey').textContent=travel?'К опытам':'От берега к Вселенной';
  $('#journey').onclick=()=>location.hash=travel?current:current+'/journey';
  coast.hidden=!travel;
  if(travel&&!coast.hasAttribute('srcdoc'))coast.srcdoc=$('#route-data').content.textContent;
  const table=i===0&&!exam&&!research&&kind!=='lab';
  $('#periodic').hidden=i!==0;
  $('#periodic').textContent=table?'Лаборатория':'Таблица';
  $('#periodic').onclick=()=>location.hash=table?'chemistry/lab':'chemistry';
  $('#view-table').hidden=!table;
  $('#oge').hidden=i!==1;
  $('#oge').textContent=oge?'К опытам':'Курс ОГЭ';
  $('#oge').onclick=()=>location.hash=oge?current:'biology/oge';
  coursePanel.hidden=!exam;
  examButton.textContent=exam&&!oge?(i===0?'К таблице':'К опытам'):'Курс ЕГЭ';
  examButton.onclick=()=>location.hash=exam&&!oge?current:current+'/ege';
  document.body.dataset.subject=current;
  document.querySelectorAll('.demo-bar a').forEach((a,j)=>a.toggleAttribute('aria-current',i===j));
  panes.forEach((p,j)=>p.hidden=intro||j!==i||research||exam||travel||table);
  panel.hidden=!research;
  const back=()=>location.hash=current;
  button.textContent=research?(i===0?'К таблице':'К опытам'):'Исследования';
  button.onclick=research?back:()=>location.hash=current+'/research';
  if(i!==1||research||exam)biology?.pause();
  if(intro){
    biology?.pause();
    import('biology-intro.js').then(m=>m.mountIntro($('#intro-demo'),true));
    return;
  }
  if(kind!=='lab')updateReturn(table?'table':'other');
  if(table){
    const target=$('#table-target');
    if(!target.children.length)target.append(makeTable());
    scrollTo(0,0);return;
  }
  if(travel){scrollTo(0,0);return}
  if(exam){
    const key=oge?'oge':current;
    if(!courses[key]){
      const target=document.createElement('div');
      courses[key]={target,view:oge?mountOge(target):mountEge(target,current,false)};
    }
    const {target,view}=courses[key];
    coursePanel.replaceChildren(target);view.load();
  }else if(research){
    const target=studies[current]??=document.createElement('div');
    panel.replaceChildren(target);
    import(current+'-investigations.js').then(m=>investigate(target,m.default,back,current,false));
  }else if(i===2){
    physics??=mountSchoolPhysics(panes[2],false);
    physics.show(last=id||last);
  }else if(i===1){
    if(!biology){biology=mountBiology(panes[1]);$('[data-bio-tab=cell]').click()}
  }else{
    chemistry??=mountLab(panes[0]);
    updateReturn('chemistry-lab');
    if(kind==='lab'&&id){
      const selector=$('.cl-picker select');
      selector.value=id;selector.dispatchEvent(new Event('change'));
    }
  }
  scrollTo(0,0);
}
addEventListener('hashchange',route);route();
</script></body></html>`;
await writeFile(dest,html);
