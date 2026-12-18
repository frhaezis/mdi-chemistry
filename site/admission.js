import {api} from './reports-ui.js';
import {append as add,node as el,button} from './substance-ui.js';
const labels=['Нет отметки','Частично','Разобрали'];
const exams={chemistry:'Химические элементы и их соединения',biology:'Биологические системы'};
const endpoint=(subject,pupil)=>'admission?subject='+subject+(pupil?'&id='+encodeURIComponent(pupil.id):'');
const info=t=>el('p','am-info',t);
const key=i=>el('span','am-key mark-'+i,labels[i]);
export async function showMap(subject,pupil,teacher=true){
  const dialog=el('dialog','admission');
  dialog.setAttribute('aria-label','Вступительные испытания');
  document.body.append(dialog);
  const close=button('×',()=>dialog.close(),'am-close');
  close.setAttribute('aria-label','Закрыть программу');
  const main=el('div','am-scroll');
  const heading=el('div','am-top');
  heading.append(el('div','','Сеченовский университет  /  СПО'),close);
  const error=info('Загрузка…');
  dialog.append(heading,main,error);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.showModal();
  const url=endpoint(subject,pupil);
  try{
    const data=await api(url);
    if(!data.source){error.textContent='Программа сейчас закрыта.';return}
    error.remove();
    const {source,marks,shared,active}=data;
    const context=pupil?pupil.firstName+' '+pupil.lastName:teacher?'Материалы занятий · апрель — декабрь':'Моя программа';
    main.append(info(context),el('h2','',exams[subject]),
      info(subject==='biology'?'Нумерация по программе вступительных для выпускников СПО.':'Четыре раздела программы СПО. Деление на темы и их номера — учебные.'));
    const stats=el('div','am-stats');
    main.append(stats,info('Отметки показывают, какие темы разбирали. Пропуски в архиве возможны.'));
    const groups=[];
    let cursor=0;
    source.forEach(([section,items],g)=>{
      const box=el('details','am-group');
      const count=el('span'),segments=el('div','am-track');
      box.append(add(el('summary'),el('strong','',section),count,segments));
      const rows=items.map(([name,proof,gap],i)=>{
        const id=cursor++;
        const row=el('div','am-row'),note=add(el('div'),el('strong','',(g+1)+'.'+(i+1)+'  '+name));
        const status=pupil?el('select'):el('span');
        if(pupil){
          status.setAttribute('aria-label',name);
          labels.forEach((v,n)=>status.add(new Option(v,n)));
          status.value=marks[id];
          status.onchange=()=>{marks[id]=Number(status.value);update();message.textContent='Изменения не сохранены.'};
        }
        if(proof)note.append(info(proof));
        if(gap)note.append(info('Без отметки в архиве — '+gap));
        row.append(note,status);
        box.append(row);
        return {id,status};
      });
      groups.push({count,segments,rows});main.append(box);
      box.open=g===(subject==='biology'?1:0);
    });
    function update(){
      stats.replaceChildren(...[2,1,0].map(n=>add(el('div'),el('strong','',String(marks.filter(v=>v===n).length)),key(n))));
      for(const {count,segments,rows} of groups){
        segments.replaceChildren();
        const values=rows.map(({id})=>marks[id]);
        count.textContent=values.filter(x=>x===2).length+' из '+values.length+' разобрано';
        for(const {id,status} of rows){
          const n=marks[id];
          if(!pupil)status.textContent=labels[n];
          status.className='am-status mark-'+n;
          const part=el('i','mark-'+n);part.title=labels[n];segments.append(part);
        }
      }
    }
    update();
    main.append(info('Основа — программы «Биологические системы» и «Химические элементы и их соединения» из папки «Вступительные». Упоминание темы в плане занятия само по себе не даёт отметку.'));
    const message=info('');
    message.setAttribute('role','status');
    if(pupil){
      const visible=el('input');visible.type='checkbox';visible.checked=shared;
      const save=button('Сохранить',async()=>{
        save.disabled=true;
        const body={marks:marks.slice(),revision:data.revision,shared:visible.checked};
        try{
          const result=await api(url,body);
          data.revision=result.revision;
          message.textContent=body.shared!==visible.checked||body.marks.some((m,i)=>m!==marks[i])?'Остались несохранённые изменения.':'Сохранено.';
        }catch(e){message.textContent=e.message}
        finally{save.disabled=false}
      },'button primary');
      visible.onchange=()=>message.textContent='Изменения не сохранены.';
      dialog.append(add(el('div','am-save'),add(el('label'),visible,document.createTextNode(' Показывать ученику')),message,save));
      if(!active)message.textContent='Предмет пока закрыт. Карта не меняет доступ.';
      if(!data.revision)main.prepend(info('Начальные отметки взяты из архива за апрель — декабрь. До сохранения они не привязаны к ученику.'));
    }
  }catch(e){error.textContent=e.message}
}
export function attachMaps(session){
  for(const [subject,selector] of [['biology','.bio-courses'],['chemistry','.chemistry-heading']]){
    const host=document.querySelector(selector);
    if(!host)continue;
    const addButton=()=>{
      const b=button('Вступительные',()=>showMap(subject,null,session.teacher),'exam-entry am-link');
      if(subject==='chemistry')(host.querySelector('.chemistry-study-actions')||host).prepend(b);
      else host.prepend(b);
    };
    if(session.teacher)addButton();
    else api(endpoint(subject)).then(data=>{if(data.shared)addButton()}).catch(()=>{});
  }
}
