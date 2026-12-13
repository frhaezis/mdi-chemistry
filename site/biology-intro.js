import {journalPanel,teacherNote,api,accountActions,viewing,deadline,showViewer} from './reports-ui.js';
import {cases} from './biology-oge-living.js';
import {observation} from './biology-observations.js';
import {node as n,append as add,button} from './substance-ui.js';
import {taxonomy} from './biology-taxonomy.js';

const taskSet=cases.slice(0,5);
const mule='Мул обычно бесплоден. Почему его всё равно относят к живым организмам? Приведи два признака и объясни роль размножения.';
const path='biology/first-lesson';
const btn=(label,fn)=>button(label,fn,'tx-button');
export function mountIntro(host,preview=false,living){
 const tabs=n('div','tx-tabs'),panel=n('section','tx'),content=n('div','tx-content');
 const tree=n('div'),home=n('div');
 let loaded=false;
 function open(view){
   const work=view===home;
   search.setAttribute('aria-pressed',String(!work));tasks.setAttribute('aria-pressed',String(work));
   content.replaceChildren(view);
   if(work&&!loaded){loaded=true;assignment(home,preview)}
 }
 const search=btn('Систематика',()=>open(tree)),tasks=btn('Домашка · Критерии живого',()=>open(home));
 tabs.append(search);
 if(living?.open!==false){
   tabs.append(tasks);
   if(living?.due)tabs.append(n('span','tx-note',deadline(living.due)));
 }
 if(preview)tabs.append(Object.assign(n('a','','← В кабинет'),{href:'#teacher'}));
 host.replaceChildren(add(panel,tabs,content));
 taxonomy(tree);open(location.hash==='#biology/intro/homework'&&living?.open!==false?home:tree);
 return {reset:(work=false)=>open(work&&living?.open!==false?home:tree)};
}
async function assignment(host,preview){
 host.textContent='Загружаем работу…';
 let saved,comments={};
 try{if(!preview)({work:saved,comments={}}=await api(path))}
 catch(e){host.replaceChildren(n('p','',e.message),btn('Загрузить снова',()=>assignment(host,preview)));return}
 const answers=saved?.answers??taskSet.map(()=>[]),seen=new Set(),draft=n('textarea'),deck=n('div','oge-case'),bar=n('div','tx-steps'),status=n('p','tx-status');
 draft.maxLength=800;draft.rows=5;draft.value=saved?.explanation||'';draft.placeholder='Объясни своими словами…';
 status.setAttribute('role','status');
 const check=!!saved?.submittedAt;
 const title=n('h2','',check?'Работа отправлена':'Критерии живого');
 const intro=n('p','',check?'Верно '+saved.rows.filter(r=>r.correct).length+' из 5. Объяснение проверит преподаватель.':'Сначала посмотри, что изменилось. Ответь на пять вопросов и объясни последний пример своими словами.');
 host.replaceChildren(add(n('div','tx-work'),title,intro,bar,deck,status));
 if(Object.keys(comments).length)intro.append(n('strong','',' Задания с комментарием учителя отмечены ✎.'));
 let index=0,queue=Promise.resolve(),timer,pending=false;
 function save(submit=false){
   clearTimeout(timer);
   if(viewing||check||pending)return;
   if(preview){status.textContent=submit?'Предпросмотр учителя. Ответы не отправляются.':'Предпросмотр учителя';return}
   pending=submit;
   const body={answers:answers.map(a=>[...a]),explanation:draft.value,submit};
   status.textContent=submit?'Отправляем…':'Сохраняем…';
   if(submit)host.querySelectorAll('button,input,textarea').forEach(el=>el.disabled=true);
   queue=queue.then(()=>api(path,body)).then(()=>{
     if(submit)return assignment(host,preview);
     if(!pending)status.textContent='Черновик сохранён';
   }).catch(e=>{
     if(submit){pending=false;draw(index)}
     status.replaceChildren(n('span','',e.message+' '),btn('Повторить',()=>save(submit)));
   });
 }
 draft.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{timer=null;save()},600)};
 draft.onblur=()=>{if(!pending&&timer){clearTimeout(timer);timer=null;save()}};
 function draw(i){
   index=i;
   bar.replaceChildren(...[...taskSet.map(c=>c.title),'Мул'].map((title,j)=>{
     const done=j===5?draft.value.trim():answers[j].length===[].concat(taskSet[j].answer).length;
     const b=btn((comments[j]?'✎ ':'')+(done?'✓ ':'')+(j+1),()=>draw(j));b.title=title;
     b.setAttribute('aria-label',(j+1)+'. '+title);b.setAttribute('aria-pressed',String(j===i));return b;
   }));
   deck.replaceChildren();
   const nav=n('div','tx-row');
   if(i>0)nav.append(btn('← Назад',()=>draw(i-1)));
   if(i===5){
     draft.readOnly=check;
     deck.append(n('h3','','Вопрос с объяснением'),add(n('label','tx-mule'),n('span','',mule),draft));
     if(!check&&!viewing)nav.append(btn('Отправить учителю',()=>{
       const missing=taskSet.findIndex((q,k)=>answers[k].length!==[].concat(q.answer).length);
       if(missing>=0){draw(missing);status.textContent='Закончи этот вопрос перед отправкой.';return}
       if(!draft.value.trim()){draft.focus();status.textContent='Объясни, почему мул живой.';return}
       save(true);
     }));
   }else{
     const q=taskSet[i],group=add(n('fieldset','oge-answers'),n('legend','',q.prompt));
     const notes=add(n('ul','oge-observations'),...q.observation.map(v=>n('li','',v)));
     notes.hidden=!(seen.has(i)||answers[i].length||check);
     group.disabled=notes.hidden||check;
     const art=observation(i,!notes.hidden,q.reveal,()=>{seen.add(i);notes.hidden=false;group.disabled=check});
     const fields=q.options.map((label,j)=>{
       const f=n('input');f.type=q.many?'checkbox':'radio';f.name='answer';f.checked=answers[i].includes(j);
       f.onchange=()=>{
        if(q.many&&fields.filter(v=>v.checked).length>2){
          f.checked=false;status.textContent='Уже выбрано два ответа. Сними одну отметку, чтобы заменить ответ.';return;
        }
        answers[i]=fields.flatMap((v,k)=>v.checked?[k]:[]);save();
        bar.children[i].textContent=(comments[i]?'✎ ':'')+(answers[i].length===[].concat(q.answer).length?'✓ ':'')+(i+1);
       };
       group.append(add(n('label'),f,n('span','',label)));return f;
     });
     deck.append(n('h3','',q.title),art,notes,group);
     if(q.many)deck.append(n('small','','Выбери два ответа.'));
     if(check)deck.append(n('p','tx-note',(saved.rows[i].correct?'Верно. ':'Разберём ошибку. ')+q.reason));
     nav.append(btn('Дальше →',()=>draw(i+1)));
   }
   if(comments[i])deck.append(teacherNote(comments[i]));
   deck.append(nav);
   if(viewing)deck.querySelectorAll('input,textarea,button[type=submit]').forEach(x=>x.disabled=true);
 }
 draw(index);
}
const root=document.querySelector('#first-lesson');
if(root){
 const lesson=n('div'),account=add(n('section','archive-card'),n('h1','','Мой аккаунт'),journalPanel(),accountActions(),Object.assign(n('a','button','Вернуться к уроку'),{href:'#biology'}));
 const session=await api('session');
 showViewer(session.profile);
 const app=mountIntro(lesson,false,session.living);
 const route=()=>{
  if(location.hash==='#account')root.replaceChildren(account);
  else{
   const work=location.hash==='#biology/intro/homework';
   if(!work&&location.hash!=='#biology')history.replaceState(null,'','#biology');
   root.replaceChildren(lesson);app.reset(work);
  }
 };
 addEventListener('hashchange',route);
 addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
 route();
}
