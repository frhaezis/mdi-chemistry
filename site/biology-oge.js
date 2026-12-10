import {append,node,p,action,link} from './explorer-ui.js';
import {api} from './reports-ui.js';
import {livingExercise} from './biology-oge-living.js';

const storageKey='science_sicktion:biology-oge:2027';
const fields=[['studied','Изучено'],['reviewed','Повторено']];
const normalize=text=>text.trim().toLocaleLowerCase('ru').replaceAll('ё','е');
const progressBar=(label)=>Object.assign(node('progress'),{ariaLabel:label});

export function mountOge(holder,{online=false,topics}={}){
  const search=node('input');search.type='search';search.placeholder='Например, фотосинтез';
  search.setAttribute('aria-label','Найти тему');
  const filter=node('select');filter.setAttribute('aria-label','Фильтр тем');
  for(const [id,title] of [['all','Все темы'],['unreviewed','Ещё не повторено'],['unseen','Ещё не изучено']]){
    filter.add(new Option(title,id));
  }
  const summary=append(node('section','oge-summary'),node('h2','','Чеклист по биологии · ОГЭ 2027'),
    p('Выбирай любую тему. Отметки «Изучено» и «Повторено» независимы.'));
  const meters=append(node('div','oge-meters'),...fields.map(([id,label])=>{
    const bar=progressBar(label),value=node('strong');
    return append(node('div','oge-meter'),append(node('div','oge-meter-heading'),node('span','',label),value),bar);
  }));
  const metersByField=Object.fromEntries(fields.map(([id],i)=>[id,meters.children[i]]));
  summary.append(meters);
  const list=node('div','oge-list'),status=p('');
  status.setAttribute('role','status');
  const filters=append(node('div','oge-filters'),search,filter);
  const exercise=node('section','oge-exercise');exercise.hidden=true;
  const checklist=append(node('div','oge-checklist'),summary,filters,status,list,p(
    'Темы адаптированы из чеклиста Никиты Павлова. '+(online?'Отметки сохраняются в аккаунте.':'Отметки сохраняются в этом браузере.')
  ),link('Открытый банк ФИПИ','https://fipi.ru/oge/otkrytyy-bank-zadaniy-oge'));
  holder.replaceChildren(checklist,exercise);
  let rows=[],marks={},busy=false,ready=false,taskButton,exerciseMounted=false;
  const openExercise=()=>{
    if(!exerciseMounted){livingExercise(exercise,closeExercise);exerciseMounted=true;}
    checklist.hidden=true;exercise.hidden=false;
    exercise.querySelector('h2').focus();
  };
  function closeExercise(){
    exercise.hidden=true;checklist.hidden=false;
    taskButton?.focus();
  }
  function showMarks(){
    for(const [id] of fields){
      const meter=metersByField[id],bar=meter.querySelector('progress');
      const count=rows.filter(row=>marks[row.id]?.[id]).length;
      bar.max=rows.length||1;bar.value=count;
      meter.querySelector('strong').textContent=count+' / '+rows.length;
    }
    let count=0;
    const term=normalize(search.value);
    for(const group of list.querySelectorAll('details'))group.hidden=true;
    for(const {id,title,group,item,boxes} of rows){
      const flag=marks[id]??{};
      for(const [key,box] of boxes)box.checked=!!flag[key];
      item.hidden=!normalize(title).includes(term)||
        (filter.value==='unreviewed'&&flag.reviewed)||(filter.value==='unseen'&&flag.studied);
      if(!item.hidden){
        count++;
        group.hidden=false;
        if(term||filter.value!=='all')group.open=true;
      }
    }
    status.textContent=count?'Тем в списке: '+count:'Подходящих тем нет.';
  }
  async function change(row,key,box){
    if(!ready){box.checked=!!marks[row.id]?.[key];return;}
    row.boxes.forEach(([,control])=>control.disabled=true);
    const value=box.checked;
    let message='';
    try{
      if(online){
        const result=await api('biology/oge-progress',{topic:row.id,mark:key,value});
        marks[row.id]=result.topic;
      }else{
        const next={...marks,[row.id]:{...marks[row.id],[key]:value}};
        localStorage.setItem(storageKey,JSON.stringify(next));marks=next;
      }
    }catch(error){message=error.message||'Не удалось сохранить отметку.';}
    finally{
      row.boxes.forEach(([,control])=>control.disabled=false);
      showMarks();
      if(message)status.textContent=message;
    }
  }
  function renderGroups(data){
    rows=[];
    list.replaceChildren(...data.map(({title,topics},groupIndex)=>{
      const group=append(node('details','oge-group'),node('summary','',title));
      group.open=groupIndex===0;
      const items=node('ul');
      for(const [id,title] of topics){
        const info=append(node('div','oge-topic-title'),node('span','',title));
        if(id==='living-systems'){
          taskButton=action('Открыть упражнение',openExercise);info.append(taskButton);
        }
        const item=append(node('li','oge-topic'),info);
        const row={id,title,group,item,boxes:[]};
        const checks=append(node('div','oge-marks'),...fields.map(([key,label])=>{
          const box=node('input');box.type='checkbox';
          box.setAttribute('aria-label',label+' · '+title);
          row.boxes.push([key,box]);box.onchange=()=>change(row,key,box);
          return append(node('label'),box,node('span','',label));
        }));
        item.append(checks);items.append(item);rows.push(row);
      }
      group.append(items);return group;
    }));
  }
  async function load(){
    if(ready||busy)return;
    busy=true;status.textContent='Загружаем чеклист…';
    try{
      const data=topics??await fetch('./data/biology-oge-topics.json').then(response=>{
        if(!response.ok)throw new Error('Не удалось открыть список тем.');
        return response.json();
      });
      if(online)marks=(await api('biology/oge-progress')).marks;
      else{
        try{marks=JSON.parse(localStorage.getItem(storageKey))??{};}catch{marks={};}
      }
      renderGroups(data);ready=true;showMarks();
    }catch(error){
      status.textContent=error.message;
      list.replaceChildren(action('Попробовать ещё раз',load));
    }finally{busy=false;}
  }
  search.oninput=filter.onchange=()=>{if(ready)showMarks();};
  return {load};
}
