import {append,node,p,action,link} from './explorer-ui.js';
import {api} from './reports-ui.js';
import {livingExercise} from './biology-oge-living.js';

import {courseLesson,sectionTest} from './biology-oge-course.js';
import {examWorkshop} from './biology-oge-workshop.js';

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
  const summary=append(node('section','oge-summary'),node('h2','','Курс по биологии · ОГЭ 2027'),
    p('Открой урок по любой теме или проверь себя на заданиях из разных разделов.'));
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
    '139 тем адаптированы из чеклиста Никиты Павлова. Раздел о клетке и наследственности дополняет чеклист. Задания авторские. '+(online?'Отметки сохраняются в аккаунте.':'Отметки сохраняются в этом браузере.')
  ),link('Открытый банк ФИПИ','https://fipi.ru/oge/otkrytyy-bank-zadaniy-oge'));
  holder.replaceChildren(checklist,exercise);
  let rows=[],marks={},busy=false,ready=false,taskButton,groups=[],lessons;
  const obtainLessons=async()=>{
    if(!lessons){
      const response=await fetch('./data/biology-oge-lessons.json');
      if(!response.ok)throw new Error('Не удалось загрузить уроки. Попробуй ещё раз.');
      lessons=await response.json();
    }
    return lessons;
  };
  async function launch(button,make){
    button.disabled=true;
    try{
      const data=await obtainLessons();
      taskButton=button;checklist.hidden=true;exercise.hidden=false;
      make(data);
    }catch(error){closeExercise();status.textContent=error.message;}
    finally{button.disabled=false;}
  }
  const mixed=action('Смешанная проверка',()=>launch(mixed,data=>courseLesson(exercise,{
    title:'Проверка по разделам',questions:sectionTest(groups,data),back:closeExercise
  })));
  const workshop=action('Практикум по формату ОГЭ',()=>{
    taskButton=workshop;checklist.hidden=true;exercise.hidden=false;examWorkshop(exercise,closeExercise);
  });
  mixed.disabled=true;
  summary.append(append(node('div','oge-case-footer'),mixed,workshop));
  const openExercise=()=>{
    taskButton=document.activeElement;livingExercise(exercise,closeExercise);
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
  async function saveMark(id,key,value){
    if(online){
      const result=await api('biology/oge-progress',{topic:id,mark:key,value});
      marks[id]=result.topic;
    }else{
      const next={...marks,[id]:{...marks[id],[key]:value}};
      localStorage.setItem(storageKey,JSON.stringify(next));marks=next;
    }
    showMarks();
  }
  async function change(row,key,box){
    if(!ready){box.checked=!!marks[row.id]?.[key];return;}
    row.boxes.forEach(([,control])=>control.disabled=true);
    const value=box.checked;
    let message='';
    try{
      await saveMark(row.id,key,value);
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
        const button=action(title,()=>launch(button,data=>courseLesson(exercise,{
          title,lesson:data[id],questions:data[id].tasks,back:closeExercise,onStudy:()=>saveMark(id,'studied',true)
        })));
        button.classList.add('oge-topic-link');
        const info=append(node('div','oge-topic-title'),button);
        if(id==='living-systems'){
          info.append(action('Открыть упражнение',openExercise));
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
      groups=data;renderGroups(data);ready=true;mixed.disabled=false;showMarks();
    }catch(error){
      status.textContent=error.message;
      list.replaceChildren(action('Попробовать ещё раз',load));
    }finally{busy=false;}
  }
  search.oninput=filter.onchange=()=>{if(ready)showMarks();};
  return {load};
}
