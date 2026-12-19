const names={chemistry:'Химия',biology:'Биология',physics:'Физика'};
const node=(tag,text,cls)=>{
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(cls)n.className=cls;
  return n;
};
function button(label,fn,cls='button'){
  const b=node('button',label,cls);b.type='button';b.onclick=fn;return b;
}
function link(text,url){
  const a=node('a',text,'button');a.href=url;
  if(!url.startsWith('#')){a.target='_blank';a.rel='noopener noreferrer'}
  return a;
}
const pad=n=>String(n).padStart(2,'0');
const day=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const clock=d=>pad(d.getHours())+':'+pad(d.getMinutes());
const dateLabel=d=>d.toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'long',year:'numeric'});
const timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone;
const jobUrl=j=>j.key==='living'?'#biology/intro/homework':j.subject==='biology'?'#biology/homework':'#homework/'+j.key+'/1';

function calendar(month,entries,selected,change){
  const wrap=node('div',null,'jr-month'),head=node('div',null,'jr-row');
  const shift=n=>change(new Date(month.getFullYear(),month.getMonth()+n,1),'');
  const before=button('‹',()=>shift(-1)),after=button('›',()=>shift(1));
  before.ariaLabel='Предыдущий месяц';after.ariaLabel='Следующий месяц';
  head.append(before,node('strong',month.toLocaleDateString('ru-RU',{year:'numeric',month:'long'})),after);
  const grid=node('div',null,'jr-grid');
  for(const s of ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'])grid.append(node('small',s));
  const d=new Date(month.getFullYear(),month.getMonth(),1);
  for(let i=(d.getDay()+6)%7;i>0;i--)grid.append(node('span'));
  while(d.getMonth()===month.getMonth()){
    const key=day(d),list=entries.filter(e=>day(new Date(e.start))===key);
    const b=button(d.getDate(),()=>change(month,selected===key?'':key),'jr-day');
    b.setAttribute('aria-pressed',String(key===selected));
    b.ariaLabel=dateLabel(d)+' · занятий '+list.length;
    if(key===day(new Date()))b.setAttribute('aria-current','date');
    if(list.length)b.classList.add('jr-has');
    grid.append(b);d.setDate(d.getDate()+1);
  }
  wrap.append(head,grid);return wrap;
}

function stats(entries,jobs){
  const panel=node('details',null,'jr-stats');
  const active=jobs.filter(j=>j.open);
  panel.append(node('summary','Успеваемость · сдано ДЗ '+active.filter(j=>j.submittedAt).length+' из '+active.length+' открытых'));
  for(const [s,name] of Object.entries(names)){
    const grades=entries.filter(e=>e.subject===s&&e.grade);
    const work=jobs.filter(j=>j.subject===s&&j.open);
    const repeat=new Set([...entries.filter(e=>e.subject===s).flatMap(e=>[e.repeat,e.grade&&e.grade<=3?e.topic:'']),...work.flatMap(j=>j.mistakes)].filter(Boolean));
    if(!grades.length&&!work.length&&!repeat.size)continue;
    panel.append(node('h4',name));
    if(grades.length){
      const avg=grades.reduce((sum,e)=>sum+e.grade,0)/grades.length;
      const chart=node('div',null,'jr-chart');
      for(const e of grades.slice(-10)){
        const d=new Date(e.start),col=node('div');
        const bar=node('strong',e.grade);
        bar.style.height=e.grade*17+'px';bar.dataset.low=String(e.grade<=3);
        col.title=dateLabel(d)+' · '+e.topic;col.append(bar,node('small',pad(d.getDate())+'.'+pad(d.getMonth()+1)));chart.append(col);
      }
      panel.append(node('p','Средний балл за всё время · '+avg.toLocaleString('ru-RU',{maximumFractionDigits:2})),chart);
    }
    for(const j of work)panel.append(node('p',j.title+' · '+j.done+' из '+j.total+(j.submittedAt?' · сдано':''),'small'));
    if(repeat.size)panel.append(node('strong','Что повторить'),node('p',[...repeat].join(' · ')));
  }
  return panel;
}

export function mountJournal(host,api,id){
  const path='journal'+(id?'?id='+id:'');
  let month=new Date(),selected='',data,serial=0;
  const status=node('p','','small muted');status.role='status';
  const display=node('div',null,'jr-body'),editor=node('div');
  host.append(status,editor,display);
  async function load(){
    const token=++serial;
    status.textContent='Загружаем журнал…';
    try{
      const result=await api(path);
      if(serial!==token)return;
      data=result;data.entries.sort((a,b)=>a.start.localeCompare(b.start));
      status.textContent='Местное время · '+timeZone;
      editor.replaceChildren();draw();
    }catch(e){status.replaceChildren(e.message+' ',button('Повторить',load))}
  }
  function draw(){
    const {entries,jobs,allowed}=data;
    const tools=node('div',null,'jr-row');
    const change=(m,key)=>{month=m;selected=key;draw()};
    tools.append(button('Сегодня',()=>change(new Date(),day(new Date()))),button('Весь месяц',()=>change(month,'')));
    if(id&&allowed.length)tools.append(button('Добавить занятие',()=>edit(),'button primary'));
    const next=entries.find(e=>Date.parse(e.start)+e.duration*60000>Date.now());
    display.replaceChildren(tools);
    if(next){
      const d=new Date(next.start);
      display.append(button('Ближайшее · '+dateLabel(d)+' в '+clock(d)+' · '+next.topic,()=>change(d,day(d)),'jr-next'));
    }
    display.append(calendar(month,entries,selected,change));
    const key=selected||day(month).slice(0,7);
    const visible=entries.filter(e=>day(new Date(e.start)).startsWith(key));
    if(!visible.length)display.append(node('p',selected?'На этот день занятий нет.':'В этом месяце занятий нет.','muted small'));
    for(const e of visible){
      const box=node('details',null,'jr-lesson'),summary=node('summary');
      const d=new Date(e.start),end=new Date(+d+60000*e.duration);
      const stamp=node('small',dateLabel(d));
      stamp.append(node('span',clock(d)+'–'+clock(end)+(day(end)===day(d)?'':' · следующий день')));
      summary.append(stamp,node('strong',names[e.subject]+' · '+e.topic),
        node('span',(e.mode==='online'?'Онлайн':'Очно')+(e.grade?' · Оценка '+e.grade:'')));
      box.append(summary);box.open=!!selected;
      if(e.call)box.append(link('Подключиться к занятию',e.call));
      if(e.materials)box.append(node('p',e.materials));
      if(e.materialUrl)box.append(link('Открыть материалы',e.materialUrl));
      const job=jobs.find(j=>j.key===e.job);
      if(job){
        box.append(node('h4',job.title),node('p',(job.open?'':'Закрыто · ')+(job.submittedAt?'Сдано':'Не сдано')+' · '+job.done+' из '+job.total+
          (job.due?' · До '+job.due.split('-').reverse().join('.'):'')+
          (job.key==='living'?(job.submittedAt?' · Верно '+job.correct+' из 5':''):' · Сразу верно '+job.first),'small'));
        if(!id)box.append(link('Открыть ДЗ',jobUrl(job)));
      }
      if(e.repeat)box.append(node('h4','Повторить'),node('p',e.repeat));
      if(id){
        if(!allowed.includes(e.subject))box.append(node('small','Предмет закрыт для ученика'));
        if(e.notes)box.append(node('h4','Личные заметки'),node('p',e.notes));
        box.append(button('Изменить занятие',()=>edit(e)));
      }
      display.append(box);
    }
    display.append(stats(entries,jobs));
  }
  function edit(e={}){
    const form=node('form',null,'jr-form'),fields={};
    const msg=node('p','','small');msg.role='status';
    const today=day(new Date()),shown=day(month).slice(0,7);
    const date=e.start?new Date(e.start):new Date((selected||(today.startsWith(shown)?today:shown+'-01'))+'T16:00');
    function field(key,title,type='text',value='',opts=[]){
      const label=node('label',title),input=node(['textarea','select'].includes(type)?type:'input');
      if(input.tagName==='INPUT')input.type=type;
      if(type==='select')for(const [v,t] of opts)input.add(new Option(t,v));
      input.name=key;input.value=value;fields[key]=input;
      label.append(input);form.append(label);return input;
    }
    form.append(node('strong',e.id?'Изменить занятие':'Новое занятие'));
    const options=[...new Set([...data.allowed,e.subject].filter(Boolean))].map(s=>[s,names[s]]);
    const subject=field('subject','Предмет','select',e.subject||options[0][0],options);
    const topic=field('topic','Тема занятия','text',e.topic);topic.maxLength=160;topic.required=true;
    const start=field('start','Начало · '+timeZone,'datetime-local',day(date)+'T'+clock(date));start.required=true;
    const duration=field('duration','Длительность, мин','number',e.duration||60);duration.min=5;duration.max=480;duration.required=true;
    const mode=field('mode','Формат','select',e.mode||'offline',[['offline','Очно'],['online','Онлайн']]);
    const call=field('call','Ссылка на видеозвонок','url',e.call);call.maxLength=600;
    mode.onchange=()=>{call.disabled=call.parentElement.hidden=mode.value==='offline'};mode.onchange();
    field('materials','Материалы и задание ученику','textarea',e.materials).maxLength=1200;
    field('materialUrl','Ссылка на материалы','url',e.materialUrl).maxLength=600;
    const job=field('job','Домашняя работа','select');
    subject.onchange=()=>{
      job.replaceChildren(new Option('Без привязки',''));
      for(const j of data.jobs)if(j.subject===subject.value&&j.open)job.add(new Option(j.title,j.key));
      if(e.job&&subject.value===e.subject){
        if(![...job.options].some(o=>o.value===e.job))job.add(new Option('Сохранить закрытое ДЗ',e.job));
        job.value=e.job;
      }
    };subject.onchange();
    form.append(node('small','Доступны работы, открытые в карточке ученика. Ссылки должны начинаться с https://.'));
    field('grade','Оценка','select',e.grade||'',[['','Без оценки'],...[5,4,3,2,1].map(n=>[n,n])]);
    field('repeat','Что повторить ученику','text',e.repeat).maxLength=240;
    field('notes','Личные заметки · только учителю','textarea',e.notes).maxLength=1200;
    const save=node('button','Сохранить занятие','button primary');
    const close=()=>{editor.replaceChildren();display.hidden=false};
    async function send(action){
      const payload=Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,f.value]));
      if(action==='save'){
        const d=new Date(start.value);
        if(!Number.isFinite(+d)||day(d)+'T'+clock(d)!==start.value){msg.textContent='Уточните дату и время.';return}
        Object.assign(payload,{start:d.toISOString(),duration:Number(duration.value),grade:Number(payload.grade)||null});
      }
      for(const b of form.querySelectorAll('button'))b.disabled=true;
      try{
        await api(path,{...payload,action,id:e.id||'',revision:data.revision});
        if(action==='save'){month=new Date(start.value);selected=day(month)}
        close();display.replaceChildren();await load();
      }catch(err){msg.textContent=err.message}
      finally{for(const b of form.querySelectorAll('button'))b.disabled=false}
    }
    form.onsubmit=event=>{event.preventDefault();send('save')};
    form.append(msg,save,button('Отмена',close));
    if(e.id)form.append(button('Удалить занятие',()=>{if(confirm('Удалить занятие «'+e.topic+'» и заметки к нему? Ответы на ДЗ сохранятся.'))send('delete')}));
    display.hidden=true;editor.replaceChildren(form);topic.focus();
  }
  host.ontoggle=()=>{if(host.open&&!editor.childElementCount)load()};
  if(host.open)load();
}
