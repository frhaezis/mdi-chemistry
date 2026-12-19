import {mountJournal} from './journal.js';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const add=(n,...children)=>{n.append(...children);return n};
const link=(text,href,cls='button')=>{const a=el('a',cls,text);a.href=href;return a};
const button=(text,fn,cls='button')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b};
const notice=(text='')=>{const n=el('p','muted small service-status',text);n.setAttribute('role','status');return n};
const dateFormat=new Intl.DateTimeFormat('ru-RU',{dateStyle:'medium',timeStyle:'short'});

export const viewing=new URLSearchParams(location.search).get('preview');
export const viewHeaders=viewing?{'X-Preview-Student':viewing}:{};
export function showViewer(profile){
  if(!viewing||!profile)return;
  const banner=add(el('div','pupil-view'),el('strong','',profile.firstName+' '+profile.lastName+' · Только просмотр'),
    link('В кабинет учителя','./#teacher'));
  document.body.prepend(banner);
}
export function deadline(date){return date?'Срок сдачи · '+date.split('-').reverse().join('.'):''}
export async function api(path,body){
  if(viewing&&body!==undefined)throw Error('Режим просмотра. Изменения не сохраняются.');
  const r=await fetch('/api/'+path,body===undefined?{cache:'no-store',headers:viewHeaders}:{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  });
  const result=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(result.error||'Сервис временно недоступен. Попробуйте ещё раз.');
  return result;
}
function inputPair(text,type,autocomplete){
  const input=el('input');input.type=type;input.autocomplete=autocomplete;input.required=true;
  return [add(el('label','service-field'),el('span','',text),input),input];
}
function submitButton(text){const b=el('button','button primary',text);b.type='submit';return b}
function changing(form,btn,status,submit){
  form.addEventListener('submit',async e=>{
    e.preventDefault();btn.disabled=true;status.textContent='';
    try{await submit()}catch(error){status.textContent=error.message}
    finally{btn.disabled=false}
  });
}
export function loginCard(initialRole='student',studentTarget='#homework'){
  const host=el('section','archive-card account-card');
  const status=notice(),form=el('form','service-form'), choice=el('fieldset','login-choices');
  choice.append(el('legend','','Выберите роль'));
  const radios=[];
  for(const [role,title] of [['student','Я ученик'],['teacher','Я учитель']]){
    const radio=el('input');radio.type='radio';radio.name='role';radio.value=role;radio.checked=initialRole===role;
    radios.push(radio);choice.append(add(el('label'),radio,el('span','',title)));
  }
  const [label,password]=inputPair('Индивидуальный пароль','password','current-password');
  password.minLength=6;password.maxLength=64;
  const submit=submitButton('Войти');
  add(form,choice,label,submit,status);
  add(host,el('h2','','Вход в science_sicktion'),el('p','muted','Ученик получает свой пароль у учителя. Почта и отдельная регистрация не нужны.'),form);
  changing(form,submit,status,async()=>{
    const role=radios.find(r=>r.checked).value;
    await api('auth/login',{role,password:password.value});
    location.hash=role==='teacher'?'#teacher':studentTarget;
    location.reload();
  });
  return host;
}
export async function signOut(){
  await api('auth/logout',{});
  location.hash='#table';
  location.reload();
}
export function accountActions(){
  if(viewing)return el('p','muted','Настройки аккаунта недоступны при просмотре.');
  const panel=el('section','archive-card account-card');
  panel.hidden=true;
  const toggle=button('Пароль и почта',async()=>{
    panel.hidden=!panel.hidden;
    toggle.setAttribute('aria-expanded',String(!panel.hidden));
    panel.replaceChildren();
    if(panel.hidden)return;
    const change=el('form','service-form'),save=submitButton('Сменить пароль'),status=notice();
    const [oldLabel,old]=inputPair('Текущий пароль','password','current-password');
    const [nextLabel,next]=inputPair('Новый пароль, 10–64 символа','password','new-password');
    const [againLabel,again]=inputPair('Повторите пароль','password','new-password');
    next.minLength=10;next.maxLength=64;
    change.append(el('h2','','Смена пароля'),oldLabel,nextLabel,againLabel,
      el('p','muted','После смены пароля войдите заново на всех устройствах. Ваши задания и прогресс сохранятся.'),save,status);
    changing(change,save,status,async()=>{
      if(next.value!==again.value)throw Error('Пароли не совпадают.');
      await api('auth/change',{password:old.value,newPassword:next.value});
      change.reset();location.reload();
    });
    const recovery=el('form','service-form'),tip=notice();
    recovery.append(el('h2','','Почта для восстановления'),tip);
    panel.append(change,recovery);old.focus();
    try{
      const info=await api('auth/security',{});
      if(!info.enabled){tip.textContent='Отправка писем ещё не подключена.';return}
      tip.textContent=info.bound?'Почта привязана. Здесь можно подтвердить другой адрес.':'Привяжите почту, чтобы вернуть доступ, если забудете пароль.';
      const [emailLabel,email]=inputPair('Адрес почты','email','email');
      const [currentLabel,current]=inputPair('Пароль для подтверждения','password','current-password');
      const [codeLabel,code]=inputPair('Код из письма','text','one-time-code');
      code.pattern='[0-9]{8}';code.inputMode='numeric';code.maxLength=8;
      const send=submitButton('Получить код'),feedback=notice();
      recovery.append(emailLabel,currentLabel,send,feedback);
      changing(recovery,send,feedback,async()=>{
        if(!code.isConnected){
          await api('auth/bind',{password:current.value,email:email.value});
          current.value='';currentLabel.remove();email.readOnly=true;
          send.before(codeLabel);send.textContent='Подтвердить почту';
          feedback.textContent='Введите восемь цифр из письма в течение 10 минут.';code.focus();
        }else{
          await api('auth/verify',{email:email.value,code:code.value});
          recovery.replaceChildren(el('p','','Почта подтверждена. Теперь по ней можно восстановить доступ.'));
        }
      });
    }catch(error){tip.textContent=error.message}
  });
  toggle.setAttribute('aria-expanded','false');
  return add(el('div'),add(el('div','service-actions'),toggle,button('Выйти из аккаунта',()=>signOut().catch(e=>{alert(e.message)}))),panel);
}
const subjects=[['chemistry','Химия'],['biology','Биология'],['physics','Физика']];
function subjectFields(label,selection){
  const fieldset=add(el('fieldset','login-choices'),el('legend','',label));
  const options=subjects.map(([id,title])=>{
    const box=el('input');box.type='checkbox';box.value=id;box.defaultChecked=selection.includes(id);
    fieldset.append(add(el('label'),box,el('span','',title)));return box;
  });
  return {fieldset,values:()=>options.filter(box=>box.checked).map(box=>box.value)};
}
function summaryAccess(id){
  const area=el('div','service-form'),status=notice(),actions=el('div','service-actions'),output=el('div');
  const panel=add(el('details','student-create'),el('summary','','Доступ к сводке · только чтение'),
    add(area,el('p','muted small','На 7 дней для этого ученика. Владелец ключа увидит имя, предметы, назначенный урок и общий прогресс. Фамилия, почта, пароли и тексты ответов скрыты.'),status,actions,output));
  let revision=0;
  async function update(action){
    const current=++revision;
    output.replaceChildren();actions.replaceChildren();status.textContent='Подождите…';
    try{
      const {until,token}=await api('teacher/summary',{id,action});
      if(current!==revision||!panel.open)return;
      status.textContent=until?'Доступ открыт до '+dateFormat.format(new Date(until*1000)):'Доступ закрыт.';
      if(until)actions.append(button('Отозвать доступ',()=>update('revoke')));
      else actions.append(button('Создать ключ на 7 дней',()=>update('issue')));
      if(token){
        const field=el('input');field.type='password';field.readOnly=true;field.autocomplete='off';
        field.value=token;field.setAttribute('aria-label','Ключ сводки');
        const copy=button('Скопировать ключ',async()=>{
          try{await navigator.clipboard.writeText(field.value);copy.textContent='Скопировано'}
          catch{field.type='text';field.select();copy.textContent='Скопируйте выделенный ключ'}
        });
        output.append(el('p','muted small','Сохраните ключ в секретах среды Codex. Не отправляйте его в чат. После закрытия он больше не показывается.'),field,copy);
      }
    }catch(error){status.textContent=error.message;actions.append(button('Проверить статус',()=>update('status')))}
  }
  panel.ontoggle=()=>{if(panel.open)update('status');else{revision++;output.replaceChildren()}};
  return panel;
}
export function teacherNote(text){
  return add(el('aside','teacher-note'),el('strong','','Комментарий учителя'),el('p','',text));
}
function reviewPanel(profile,job){
  const panel=el('details','review-panel'),body=el('div','review-list');
  const biology=job.key==='living';
  add(panel,el('summary','','Проверить работу'),body);
  let loaded=false;
  async function load(){
    if(!panel.open||loaded)return;
    loaded=true;body.replaceChildren(notice('Загружаем ответы…'));
    try{
      const {questions,comments}=await api('teacher/review?id='+profile.id+'&job='+encodeURIComponent(job.key));
      const filter=el('input');filter.type='checkbox';
      body.replaceChildren(el('p','small muted',biology?'Здесь видны изменения выбора. Автосохранение не означает сдачу работы.':'После неверного ответа сайт показывает подсказку. Прочитал ли её ученик, неизвестно.'),
        add(el('label','job-open'),filter,el('span','','Только с ошибками')));
      const empty=notice('Ошибок пока нет.');
      let errors=0;
      const items=questions.map((q,i)=>{
        const rows=q.rows??[],last=rows.at(-1),written=q.explanation!==undefined;
        const missed=rows.some(r=>!r.correct&&(!biology||r.complete))||(!biology&&q.attempts>1);
        if(missed)errors++;
        const state=written?(q.explanation?'На проверку':'Нет ответа'):!last?'Нет ответа':q.partial?'Не завершено':
          last.correct?(missed?'Исправлено':'Верно'):'Ошибка';
        const item=el('details','review-item'),badge=el('small','',state);
        badge.dataset.status=state;
        const title=add(el('summary'),badge,el('strong','',(i+1)+'. '+q.title));
        const marker=el('small','review-mark','С комментарием');
        marker.hidden=!comments[q.id];title.append(marker);
        add(item,title,el('p','',q.prompt));
        if(written)item.append(el('p','review-response',q.explanation||'Ученик ещё не написал объяснение.'));
        else{
          if(!biology)item.append(el('strong','small','Попыток · '+q.attempts));
          if(q.limited)item.append(el('p','small muted','Сохранена только часть истории.'));
          for(const row of rows){
            const partial=biology&&!row.complete;
            const label=biology?'Выбор':'Попытка '+row.n;
            const line=el('p','review-response',label+' · '+(partial?'Неполный ответ':row.correct?'Верно':'Ошибка')+'\n'+(row.answer||'Выбор снят'));
            line.dataset.result=partial?'partial':row.correct?'right':'wrong';
            item.append(line);
          }
          item.append(el('p','','Правильный ответ — '+q.key),el('p','small muted',q.reason));
          if(missed&&q.hint)item.append(el('p','small','Подсказка ученику — '+q.hint));
        }
        const form=el('form','review-form'),field=el('textarea'),status=notice(),save=submitButton('Сохранить комментарий');
        field.maxLength=1200;field.rows=3;field.value=comments[q.id]??'';
        field.placeholder='Что получилось и что стоит повторить';
        add(form,add(el('label','service-field'),el('span','','Комментарий ученику'),field),save,
          el('small','muted','Чтобы удалить комментарий, очистите поле и сохраните.'),status);
        changing(form,save,status,async()=>{
          const {text}=await api('teacher/review',{id:profile.id,job:job.key,question:q.id,text:field.value,previous:comments[q.id]??''});
          comments[q.id]=text;marker.hidden=!text;
          status.textContent=text?'Комментарий сохранён.':'Комментарий удалён.';
        });
        item.append(form);body.append(item);
        return {item,missed};
      });
      empty.hidden=true;body.append(empty);
      filter.onchange=()=>{
        for(const {item,missed} of items)item.hidden=filter.checked&&!missed;
        empty.hidden=!errors&&filter.checked;
      };
    }catch(error){loaded=false;body.replaceChildren(notice(error.message),button('Повторить',load))}
  }
  panel.ontoggle=load;
  return panel;
}
function assignmentControls(profile,job){
  const card=el('form','job-card'),status=notice(),save=submitButton('Сохранить ДЗ');
  const due=el('input');due.type='date';due.value=job.due;
  const open=el('input');open.type='checkbox';open.checked=job.open;
  const badge=el('strong','job-badge');
  function state(){
    badge.textContent=job.open?'Открыто':'Закрыто';
    badge.dataset.open=String(job.open);
  }
  state();
  const result=job.key==='living'?(job.submittedAt?'Тест · '+job.correct+' из 5 · объяснение отдельно':'Заполнено '+job.done+' из '+job.total):
    'Зачтено '+job.done+' из '+job.total+' · с первой попытки '+job.first;
  const meter=el('progress');meter.max=job.total;meter.value=job.done;meter.setAttribute('aria-label',result);
  add(card,badge,el('h4','',job.title),meter,el('p','small',result),
    el('p','small muted',job.submittedAt?'Сдано · '+dateFormat.format(new Date(job.submittedAt)):'Пока не сдано'),
    add(el('label','job-open'),open,el('span','','Открыть ученику')),
    add(el('label','service-field'),el('span','','Срок сдачи'),due),save,status);
  changing(card,save,status,async()=>{
    const change={id:profile.id,key:job.key,open:open.checked,due:due.value,previous:{open:job.open,due:job.due}};
    await api('teacher/jobs',change);
    job.open=change.open;job.due=change.due;state();
    status.textContent=job.open?'Работа открыта. '+deadline(job.due):'Работа закрыта. Ответы сохранены.';
  });
  return add(el('section','job-wrap'),card,reviewPanel(profile,job));
}
export function journalPanel(id){
  const host=add(el('details','lesson-journal'),el('summary','',id?'Электронный журнал':'Расписание и оценки'));
  mountJournal(host,api,id);
  return host;
}
export function studentAccounts(){
  const form=el('form','service-form'),host=el('section','archive-card account-card');
  const [firstLabel,first]=inputPair('Имя','text','off'),[lastLabel,last]=inputPair('Фамилия','text','off');
  const [passwordLabel,password]=inputPair('Пароль ученика','password','new-password');
  const save=submitButton('Создать аккаунт'),status=notice(), roster=el('ul','students-list');
  const permissions=subjectFields('Предметы',['chemistry']);
  first.maxLength=60;last.maxLength=60;password.minLength=6;password.maxLength=64;
  add(form,add(el('div','student-names'),firstLabel,lastLabel),passwordLabel,permissions.fieldset,
    el('p','muted small','Задайте уникальный пароль от 6 символов и передайте его ученику. После сохранения пароль не показывается.'),save,status);
  const listStatus=notice('Загружаем список…');
  const create=add(el('details','student-create'),el('summary','','Добавить ученика'),form);
  const archiveList=el('ul','students-list'),archiveTitle=el('summary');
  const archivePanel=add(el('details','student-create'),archiveTitle,archiveList);
  archivePanel.hidden=true;
  add(host,el('h2','','Ученики'),listStatus,roster,create,archivePanel);
  function archiveControl(profile,archive){
    const status=notice(),name=profile.firstName+' '+profile.lastName;
    const action=button(archive?'В архив':'Восстановить',async()=>{
      if(!confirm(archive?'Отправить в архив — '+name+'? Вход будет закрыт. Работы и оценки сохранятся.':'Восстановить доступ с прежними предметами — '+name+'?'))return;
      action.disabled=true;
      try{
        await api('teacher/students/archive',{id:profile.id,archive});
        await refresh();
      }catch(e){status.textContent=e.message;action.disabled=false}
    });
    return add(el('div','service-actions'),action,status);
  }
  async function refresh(){
    try{
      const [{students,archived=[]},accessPolicy]=await Promise.all([api('teacher/students'),import('./access.js')]);
      archivePanel.hidden=!archived.length;
      archiveTitle.textContent='Архив учеников · '+archived.length;
      archiveList.replaceChildren(...archived.map(p=>add(el('li'),el('strong','',p.firstName+' '+p.lastName),
        el('p','muted small','В архиве с '+dateFormat.format(new Date(p.archivedAt))),archiveControl(p,false))));
      listStatus.textContent=students.length?'Всего учеников · '+students.length:'Пока нет учеников.';
      roster.replaceChildren(...students.map(profile=>{
        const name=profile.firstName+' '+profile.lastName;
        const edit=subjectFields('Предметы · '+name,profile.subjects);
        const {selectedSections,sectionNames,tableSet}=accessPolicy;
        const panels=el('div','access-sections'),controls={};
        const summary=el('span','student-subjects');
        const showSubjects=()=>{
          const active=subjects.filter(([s])=>profile.subjects.includes(s)&&selectedSections(profile,s).length);
          summary.textContent=profile.lesson==='chemistry-table'?'Химия · Таблица, вещества и ДЗ':
            profile.lesson==='systematics'?'Биология · Первый урок ОГЭ':
            (active.map(([,title])=>title).join(' · ')||'Разделы закрыты')+
            (active.some(([s])=>Object.keys(sectionNames[s]).some(k=>k!=='intro'&&!selectedSections(profile,s).includes(k)))?' · Выборочно':'');
        };
        showSubjects();
        const jobs=el('div','pupil-jobs');
        const preview=link('Глазами ученика','./?preview='+profile.id,'button primary');
        let loadNumber=0;
        async function showJobs(){
          const run=++loadNumber;
          jobs.replaceChildren(notice('Загружаем задания…'));
          try{
            const data=await api('teacher/jobs?id='+profile.id);
            if(loadNumber!==run)return;
            const topic=el('input'),note=notice(),saveTopic=submitButton('Сохранить тему');
            topic.maxLength=160;topic.value=data.topic;topic.placeholder='Что сейчас изучаем';
            const plan=add(el('form','service-form'),
              add(el('label','service-field'),el('span','','Текущая тема · только учителю'),topic),saveTopic,note);
            changing(plan,saveTopic,note,async()=>{
              const result=await api('teacher/jobs',{id:profile.id,action:'topic',topic:topic.value,previous:data.topic});
              data.topic=result.topic;note.textContent='Тема сохранена.';
            });
            jobs.replaceChildren(plan,el('h3','','Домашние задания'),
              el('p','small muted',data.jobs.length?'Срок можно оставить пустым. После этой даты работа остаётся доступной до закрытия.':'Для открытых разделов работ пока нет.'),
              ...data.jobs.map(job=>assignmentControls(profile,job)));
            for(const course of data.progress){
              const label=subjects.find(([s])=>s===course.subject)[1]+' · '+({oge:'ОГЭ',ege:'ЕГЭ',atlas:'Атлас'})[course.exam];
              jobs.append(add(el('details','student-create'),el('summary','',label+' · изучено '+course.studied+' из '+course.total),
                el('p','muted small','Повторено тем · '+course.reviewed),
                el('p','small',course.topics.join(' · ')||'Отмеченных тем пока нет.')));
            }
          }catch(e){if(run===loadNumber)jobs.replaceChildren(notice(e.message),button('Повторить',showJobs))}
        }
        const note=notice(),form=el('form','service-form'),save=submitButton('Сохранить доступ');
        function setKeys(s,keys){
          for(const [key,box] of Object.entries(controls[s].boxes))box.checked=keys.includes(key);
        }
        const keysFor=s=>Object.keys(controls[s].boxes).filter(k=>controls[s].boxes[k].checked);
        function refresh(){
          note.textContent='';
          for(const [s,title] of subjects){
            const {panel,heading}=controls[s],keys=keysFor(s);
            panel.hidden=!edit.values().includes(s);
            heading.textContent=title+' · '+(keys.length?'открыто '+keys.length+' из '+Object.keys(sectionNames[s]).length:'временно закрыто');
          }
        }
        for(const [s,title] of subjects){
          const heading=el('summary'),panel=add(el('details','access-panel'),heading);
          const choices=el('div','access-options'),boxes={};
          controls[s]={panel,heading,boxes};
          const commands=el('div','service-actions');
          function preset(label,keys,only=false){
            commands.append(button(label,()=>{
              if(only)for(const id of edit.values())setKeys(id,[]);
              setKeys(s,keys);refresh();
              if(only)note.textContent='Другие разделы временно закрыты. Подписки сохранятся.';
            },'tool-btn'));
          }
          if(s==='chemistry')preset('Только таблица, вещества и ДЗ по химии',tableSet,true);
          if(s==='biology'){
            preset('Только ДЗ по биологии',['homework']);
            preset('Только первый урок ОГЭ',['intro'],true);
          }
          preset('Открыть все',Object.keys(sectionNames[s]));
          preset('Закрыть все',[]);
          for(const [key,label] of Object.entries(sectionNames[s])){
            const box=el('input');box.type='checkbox';boxes[key]=box;
            box.onchange=()=>{
              if(s==='chemistry'){
                if(key==='table'&&!box.checked)boxes.substances.checked=boxes.game.checked=false;
                if((key==='substances'||key==='game')&&box.checked)boxes.table.checked=true;
              }
              refresh();
            };
            choices.append(add(el('label'),box,el('span','',label)));
          }
          setKeys(s,profile.subjects.includes(s)?selectedSections(profile,s):Object.keys(sectionNames[s]).filter(k=>k!=='intro'));
          panel.append(choices,commands);
          panels.append(panel);
        }
        edit.fieldset.onchange=refresh;
        refresh();
        changing(form,save,note,async()=>{
          const ids=edit.values();
          const sections=Object.fromEntries(ids.map(s=>[s,keysFor(s)]));
          const {profile:updated}=await api('teacher/students/access',{id:profile.id,subjects:ids,sections});
          Object.assign(profile,updated);
          showSubjects();
          showJobs();
          refresh();
          note.textContent='Доступ обновлён.';
        });
        const heading=add(el('summary','student-row'),el('strong','',name),summary);
        const reset=el('form','service-form'),result=notice(),confirm=submitButton('Сохранить новый пароль');
        const [currentLabel,current]=inputPair('Ваш пароль учителя','password','current-password');
        const [newLabel,next]=inputPair('Новый пароль ученика, 10–64 символа','password','new-password');
        const [repeatLabel,repeat]=inputPair('Повторите пароль ученика','password','new-password');
        next.minLength=10;next.maxLength=repeat.maxLength=64;
        reset.append(el('p','muted small',name+' выйдет из аккаунта на всех устройствах. Почта, предметы и прогресс сохранятся. Передайте новый пароль лично.'),currentLabel,newLabel,repeatLabel,confirm,result);
        const section=add(el('details','student-create'),el('summary','','Назначить новый пароль'),reset);
        const review=el('div'),homework=add(el('details','student-create'),el('summary','','Домашняя работа · Критерии живого'),review);
        homework.ontoggle=async()=>{
          if(!homework.open)return;
          review.textContent='Загрузка…';
          try{
            const {work}=await api('teacher/first-lesson?id='+profile.id);
            if(!work?.submittedAt){review.textContent=work?'У ученика есть черновик.':'Работа ещё не отправлена.';return}
            review.replaceChildren(el('strong','',dateFormat.format(new Date(work.submittedAt))+' · Верно '+work.rows.filter(r=>r.correct).length+' из '+work.rows.length));
            for(const r of work.rows)review.append(el('p','',(r.correct?'✓ ':'Ошибка · ')+r.title+' — '+r.choices.join(' ')));
            review.append(el('strong','','Почему бесплодный мул живой?'),el('p','',work.explanation));
          }catch(e){review.textContent=e.message}
        };
        const sharing=summaryAccess(profile.id);
        controls.biology.panel.append(link('Посмотреть первый урок','#biology/intro'),homework);
        const maps=add(el('div','am-person'),...profile.subjects.filter(s=>s!=='physics').map(s=>
          button('Вступительные · '+(s==='biology'?'Биология':'Химия'),async()=>{
            const {showMap}=await import('./admission.js');
            showMap(s,profile);
          })));
        const row=add(el('details'),heading,preview,journalPanel(profile.id),maps,jobs,add(form,edit.fieldset,
          el('p','muted small','Раскройте предмет и отметьте разделы. Без отметок предмет останется в подписке, но будет временно закрыт.'),
          panels,save,note),sharing,section,archiveControl(profile,true));
        section.ontoggle=()=>{if(!section.open){reset.reset();result.textContent=''}};
        row.ontoggle=()=>{if(row.open)showJobs();else{section.open=false;sharing.open=false}};
        changing(reset,confirm,result,async()=>{
          if(next.value!==repeat.value)throw Error('Пароли ученика не совпадают.');
          try{await api('teacher/students/password',{id:profile.id,password:current.value,newPassword:next.value})}
          finally{current.value=''}
          reset.reset();result.textContent='Пароль изменён. '+name+' может войти с новым паролем.';
        });
        return add(el('li'),row);
      }));
    }catch(error){listStatus.textContent='Не удалось загрузить список. '+error.message;}
  }
  refresh();
  changing(form,save,status,async()=>{
    const {profile}=await api('teacher/students',{firstName:first.value,lastName:last.value,password:password.value,subjects:permissions.values()});
    form.reset();status.textContent=`Аккаунт создан: ${profile.firstName} ${profile.lastName}.`;
    await refresh();
  });
  return host;
}
export function submissionCard(a,session,done){
  const box=el('section','archive-card service-box');
  box.append(el('h3','','Сдача учителю'));
  if(!done)return add(box,el('p','muted','Чтобы сдать работу, зачти все задания.'));
  const status=notice('Проверяем статус…');
  box.append(status);
  function receipt(saved){status.textContent=`Работа сдана ${dateFormat.format(new Date(saved.submittedAt))}.`;box.querySelector('button')?.remove()}
  (async()=>{
    try{
      const saved=await api('student/submission?assignment='+encodeURIComponent(a.id));
      if(saved.receipt){receipt(saved);return}
      const profile=session.profile;
      status.textContent=`Работа будет отправлена от имени «${profile.firstName} ${profile.lastName}».`;
      const send=button('Сдать ДЗ',async()=>{
        send.disabled=true;
        try{receipt(await api('student/submission',{assignment:a.id}))}
        catch(e){status.textContent=e.message;send.disabled=false}
      },'button primary');
      box.append(send);
    }catch(e){status.textContent=e.message}
  })();
  return box;
}

export function teacherReports(catalog,current){
  const box=el('section','archive-card service-box');
  const select=el('select');select.id='report-assignment';
  const label=el('label','service-field');
  add(label,el('span','','Домашняя работа'),select);
  const outlet=el('div'), status=notice();
  for(const a of catalog){const o=el('option','',(a.subject==='biology'?'Биология · ':'Химия · ')+`ДЗ ${a.number} · ${a.title}`);o.value=a.id;select.append(o)}
  select.value=current.id;
  const refresh=button('Обновить',load);
  add(box,el('h2','','Отчёты учеников'),
    el('p','muted','Посмотрите сначала вопросы с наибольшим числом ошибок. Верный ответ после подсказки показывает, что ученик справился со второй или последующей попытки, но не доказывает, что помогла именно подсказка.'),
    add(el('div','service-actions'),label,refresh),status,outlet);
  let generation=0;
  async function load(){
    const version=++generation,a=catalog.find(x=>x.id===select.value);
    status.textContent='Загружаем отчёты…';outlet.replaceChildren();
    try{
      const data=await api('teacher/reports?assignment='+encodeURIComponent(a.id));
      if(version!==generation)return;
      status.textContent=`Сдали: ${data.learners.length}.`;
      if(!data.learners.length){outlet.append(el('p','muted','В этой работе пока нет сданных ответов.'));return}
      const questions=new Map(a.parts.flatMap(p=>p.questions.map(q=>[q.id,q])));
      const qList=el('ol','report-topic-list');
      for(const row of data.questions){
        const q=questions.get(row.id);
        const item=add(el('li'),el('strong','',row.title),
          el('p','muted small',`Ошиблись с первой попытки: ${row.incorrect} из ${data.learners.length} · решили после подсказки: ${row.afterFeedback}`));
        const wrong=row.firstOptions.map((count,i)=>({count,i})).filter(x=>x.i!==q.answer&&x.count>0).sort((a,b)=>b.count-a.count);
        if(wrong.length)item.append(el('p','small',`Частая ошибка: «${q.options[wrong[0].i]}» (${wrong[0].count}).`));
        qList.append(item);
      }
      add(outlet,el('h3','','Что разобрать на занятии'),qList,el('h3','','Кто сдал'));
      for(const learner of data.learners){
        const details=el('details','archive-item teacher-topics');
        details.append(el('summary','',`${learner.firstName} ${learner.lastName} · ${dateFormat.format(new Date(learner.submittedAt))} · повторили: ${learner.retryCount}`));
        const lines=el('ul');
        for(const row of learner.questions){
          const q=questions.get(row.id);
          const attempts=row.attempts===1?'верно с первой попытки':`верно после подсказки · попыток: ${row.attempts}`;
          const first=row.attempts>1&&row.firstChoice!==null?` Первый ответ: «${q.options[row.firstChoice]}».`:'';
          lines.append(el('li','',''+q.title+' — '+attempts+'.'+first));
        }
        details.append(lines);outlet.append(details);
      }
    }catch(error){if(version===generation)status.textContent=error.message}
  }
  select.addEventListener('change',load);load();
  return box;
}
