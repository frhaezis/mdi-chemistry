// Included in the worker by build.mjs. Student reads always use the authenticated identity.
function lessonFields(input,allowed,jobs,old){
  const {subject,start,duration,mode,grade,job}=input;
  if(!allowed.includes(subject)&&subject!==old?.subject)return null;
  if(typeof start!=='string'||!/^20\d\d-\d\d-\d\dT\d\d:\d\d:00\.000Z$/.test(start)||
    !Number.isFinite(Date.parse(start))||new Date(start).toISOString()!==start||
    !Number.isInteger(duration)||duration<5||duration>480||!['online','offline'].includes(mode)||
    ![null,1,2,3,4,5].includes(grade))return null;
  if(typeof job!=='string'||job&&!(old?.job===job&&old.subject===subject)&&
    !jobs.some(j=>j.open&&j.key===job&&j.subject===subject))return null;
  const item={subject,start,duration,mode,grade,job};
  for(const [field,max] of Object.entries({topic:160,materials:1200,materialUrl:600,call:600,notes:1200,repeat:240})){
    if(typeof input[field]!=='string'||input[field].length>max)return null;
    item[field]=input[field].trim();
  }
  if(!item.topic)return null;
  if(mode==='offline')item.call='';
  for(const address of [item.materialUrl,item.call]){
    if(!address)continue;
    try{
      const link=new URL(address);
      if(link.protocol!=='https:'||link.username||link.password)return null;
    }catch{return null}
  }
  return item;
}

async function lessonJournal(request,user,bucket,pupilJobs){
  const teacher=user.teacher,method=request.method;
  if(!teacher&&method!=='GET')return fail('Только чтение.',403);
  const target=teacher?new URL(request.url).searchParams.get('id'):user.id;
  if(!hexText.test(target??''))return fail('Выберите ученика.',400);
  const pupil=teacher?await record(bucket,studentPath(target)):user;
  if(!pupil||pupil.alias)return fail('Ученик не найден.',404);
  const allowed=subjectsOf(pupil),key='journal/v1/'+await keyFor(target);
  const previous=await readObject(bucket,key);
  const {entries,revision}=previous?.value??{entries:[],revision:0};
  const jobs=(await pupilJobs(bucket,pupil,target)).filter(j=>teacher||j.open)
    .map(j=>({...j,subject:j.key===biologyJob?'biology':'chemistry'}));
  if(method==='GET'){
    const visible=teacher?entries:entries.filter(e=>allowed.includes(e.subject)).map(e=>{
      const {id,subject,start,duration,topic,materials,materialUrl,mode,grade,call,repeat}=e;
      return {id,subject,start,duration,topic,materials,materialUrl,mode,grade,call,repeat,
        job:jobs.some(j=>j.key===e.job)?e.job:''};
    });
    return json({entries:visible,revision:teacher?revision:undefined,allowed,jobs});
  }
  if(method!=='POST')return fail('Метод недоступен.',405);
  let input;
  try{input=await tinyJSON(request)}catch{return fail('Неверные данные.',400)}
  const conflict=()=>fail('Журнал изменился. Обновите его перед сохранением.',409);
  if(input.revision!==revision)return conflict();
  const index=entries.findIndex(e=>e.id===input.id);
  if(input.id!==''&&index<0)return fail('Занятие не найдено.',404);
  if(input.action==='delete'&&index>=0)entries.splice(index,1);
  else if(input.action==='save'){
    const item=lessonFields(input,allowed,jobs,entries[index]);
    if(!item)return fail('Проверьте поля и доступ к ДЗ. Ссылки должны начинаться с https://',400);
    item.id=input.id||crypto.randomUUID();
    if(index<0)entries.push(item);
    else entries[index]=item;
  }else return fail('Неизвестное действие.',400);
  const body=JSON.stringify({entries,revision:revision+1});
  if(new TextEncoder().encode(body).length>1500000)return fail('Журнал заполнен. Сократите материалы.',413);
  if(!await bucket.put(key,body,{onlyIf:headersFor(previous)}))return conflict();
  return json({saved:true});
}
