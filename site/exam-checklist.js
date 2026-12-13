import {guide} from './exam-guide.js';
import {append,node,p,action,link} from './explorer-ui.js';
import {api} from './reports-ui.js';
import {courseLesson,sectionTest} from './exam-lesson.js';

const fields=[['studied','Изучено'],['reviewed','Повторено']];
const normalize=text=>text.trim().toLocaleLowerCase('ru').replaceAll('ё','е');
const progressBar=(label)=>Object.assign(node('progress'),{ariaLabel:label});

export function mountExamChecklist(holder,{online=false,topics,subject,exam,title,example,credit,openWorkshop,special}){
  const prefix=subject+'-'+exam;
  const storageKey='science_sicktion:'+prefix+':2027';
  const endpoint=subject+'/'+exam+'-progress';
  const search=node('input');search.type='search';search.placeholder='Например, '+example;
  search.setAttribute('aria-label','Найти тему');
  const filter=node('select');filter.setAttribute('aria-label','Фильтр тем');
  for(const [id,title] of [['all','Все темы'],['unreviewed','Ещё не повторено'],['unseen','Ещё не изучено']]){
    filter.add(new Option(title,id));
  }
  const summary=append(node('section','oge-summary'),node('h2','',title),
    p('Открой урок по любой теме или проверь себя на заданиях из разных разделов.'));
  const archive={biology:'bi',chemistry:'hi',physics:'fi'}[subject]+'_'+(exam==='oge'?9:11)+'_2027.zip';
  const official='https://doc.fipi.ru/'+exam+'/demoversii-specifikacii-kodifikatory/2027/'+archive;
  const provenance=append(node('details','oge-origin'),node('summary','','Авторские задания и материалы ФИПИ'),
    p(credit),p('Структура экзамена и выбранные линии сверены с комплектом ФИПИ 2027 года. Для полной формулировки критериев смотри демоверсию в архиве.'),
    link('ФИПИ 2027 · '+{biology:'Биология',chemistry:'Химия',physics:'Физика'}[subject]+' · '+(exam==='oge'?'ОГЭ':'ЕГЭ')+' (ZIP)',official),
    document.createElement('br'),link('Демоверсии, спецификации и кодификаторы','https://fipi.ru/'+exam+'/demoversii-specifikacii-kodifikatory'),
    document.createElement('br'),link('Открытый банк ФИПИ','https://fipi.ru/'+exam+'/otkrytyy-bank-zadaniy-'+exam));
  summary.append(provenance);
  const guidance=node('div');
  summary.append(guidance);
  async function loadGuide(){
    try{
      const response=await fetch('./data/'+prefix+'-guide.json');
      if(!response.ok)throw Error();
      const data=await response.json();
      guidance.replaceChildren(guide(data,official,id=>{
        const trigger=list.querySelector('[data-topic-link="'+id+'"]');
        if(!trigger)return;
        guideReturn=document.activeElement;
        trigger.click();
      },subject,await obtainLessons(),exam));
    }catch{guidance.replaceChildren(action('Загрузить требования экзамена заново',loadGuide))}
  }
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
    online?'Отметки сохраняются в аккаунте.':'Отметки сохраняются в этом браузере.'
  ));
  holder.replaceChildren(checklist,exercise);
  let guideReturn,rows=[],marks={},busy=false,ready=false,taskButton,groups=[],lessons;
  const obtainLessons=async()=>{
    if(!lessons){
      const response=await fetch('./data/'+prefix+'-lessons.json');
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
  const workshop=action('Практикум по формату '+(exam==='ege'?'ЕГЭ':'ОГЭ'),async()=>{
    taskButton=workshop;checklist.hidden=true;exercise.hidden=false;try{await openWorkshop(exercise,closeExercise);}
    catch{closeExercise();status.textContent='Не удалось загрузить практикум. Попробуй ещё раз.';}
  });
  const study=action('Олимпиадная лаборатория',async()=>{
    study.disabled=true;
    try{
      const [{investigate},{default:cases}]=await Promise.all([
        import('./investigation.js'),import('./'+subject+'-investigations.js')
      ]);
      taskButton=study;
      await investigate(exercise,cases,closeExercise,subject,online);
      checklist.hidden=true;exercise.hidden=false;
      exercise.querySelector('h2').focus();
    }catch(error){closeExercise();status.textContent='Не удалось открыть лабораторию. Попробуй ещё раз.';}
    finally{study.disabled=false;}
  });
  mixed.disabled=true;
  summary.append(append(node('div','oge-case-footer'),mixed,workshop,...(exam==="ege"?[study]:[])));
  const openExercise=()=>{
    taskButton=document.activeElement;special.render(exercise,closeExercise);
    checklist.hidden=true;exercise.hidden=false;
    exercise.querySelector('h2').focus();
  };
  function closeExercise(){
    exercise.hidden=true;checklist.hidden=false;
    (guideReturn || taskButton)?.focus();guideReturn=null;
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
  function localMarks(){
    try{return JSON.parse(localStorage.getItem(storageKey))??{};}catch{return {};}
  }
  if(!online){
    const refresh=()=>{if(ready){marks=localMarks();showMarks();}};
    window.addEventListener(storageKey,refresh);
    window.addEventListener('storage',e=>{if(e.key===storageKey)refresh();});
  }
  async function saveMark(id,key,value){
    if(online){
      const result=await api(endpoint,{topic:id,mark:key,value});
      marks[id]=result.topic;
    }else{
      const stored=localMarks();
      const next={...stored,[id]:{...stored[id],[key]:value}};
      localStorage.setItem(storageKey,JSON.stringify(next));
      window.dispatchEvent(new Event(storageKey));return;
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
        button.classList.add('oge-topic-link');button.dataset.topicLink=id;
        const info=append(node('div','oge-topic-title'),button);
        if(id===special?.id){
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
      const data=topics??await fetch('./data/'+prefix+'-topics.json').then(response=>{
        if(!response.ok)throw new Error('Не удалось открыть список тем.');
        return response.json();
      });
      if(online)marks=(await api(endpoint)).marks;
      else{
        marks=localMarks();
      }
      groups=data;renderGroups(data);if(!guidance.childElementCount)loadGuide();ready=true;mixed.disabled=false;showMarks();
    }catch(error){
      status.textContent=error.message;
      list.replaceChildren(action('Попробовать ещё раз',load));
    }finally{busy=false;}
  }
  search.oninput=filter.onchange=()=>{if(ready)showMarks();};
  async function lessonFor(id){
    const lesson=(await obtainLessons())[id];
    if(!lesson)throw Error('Тема не найдена.');
    return {lesson,mark:async()=>{
      if(!ready)await load();
      if(!ready)throw Error('Чеклист недоступен. Повтори сохранение.');
      await saveMark(id,'studied',true);
    }};
  }
  return {load,lessonFor};
}
