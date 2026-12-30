const json=(value,status=200)=>Response.json(value,{status,headers:{
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'
}});
const fail=(error,status)=>json({error},status);
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
const keyFor=async id=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id)));
const compact=(s,n)=>typeof s==='string'?s.normalize('NFC').trim().replace(/\s+/gu,' ').slice(0,n+1):'';
const qs=a=>a.parts.flatMap(p=>p.questions);
const has=(x,key)=>Object.prototype.hasOwnProperty.call(x,key);

async function tinyJSON(request){
  if(request.headers.get('content-type')?.split(';')[0]!=='application/json')throw new Error('format');
  if(Number(request.headers.get('content-length'))>16000)throw new Error('format');
  const chunks=[];let size=0;
  if(!request.body)throw new Error('format');
  const reader=request.body.getReader();
  try{
    while(true){
      const {done,value}=await reader.read();if(done)break;
      size+=value.byteLength;
      if(size>16000){await reader.cancel();throw new Error('format')}
      chunks.push(value);
    }
  }finally{reader.releaseLock()}
  const bytes=new Uint8Array(size);
  let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
  const out=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(!out||Array.isArray(out)||typeof out!=='object')throw new Error('format');
  return out;
}
async function record(bucket,key){const x=await bucket.get(key);return x?x.json():null}
const holidayMailKey='holiday/2027/mail/v1';
const holidayControlKey='holiday/2027/control/v1';
const holidayHostDigest='df3dda7dffd80e1e602b302c5dfb2e8a7b1e31d41d5b71b325ddb49bdeb1354b';
async function holidayHost(token){
  return typeof token==='string'&&/^[a-f0-9]{48}$/.test(token)&&await keyFor(token)===holidayHostDigest;
}

const holidayScreenCookie='__Host-newyear-screen';
const holidayScreenDigest='a295308af7876e3deb5fd3b292b6732aa0d717a61eed48784e9bb772311573d1';
async function validHolidayScreen(token){
  return typeof token==='string'&&/^[a-f0-9]{48}$/.test(token)&&await keyFor(token)===holidayScreenDigest;
}
const holidayScreenLife=86400;
const holidayScreenProof=(env,expires)=>signer(env).then(key=>mac(key,'newyear-screen:'+expires));
function holidayScreenSetCookie(value){
  return holidayScreenCookie+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+holidayScreenLife;
}
async function holidayScreen(request,env){
  const pair=request.headers.get('Cookie')?.split(';').map(value=>value.trim())
    .find(value=>value.startsWith(holidayScreenCookie+'='));
  const value=pair?.slice(holidayScreenCookie.length+1);
  if(await validHolidayScreen(value))return true;
  const grant=/^(\d{10})\.([A-Za-z0-9_-]{43})$/.exec(value??'');
  return !!(grant&&env.AUTH_SECRET&&Number(grant[1])>seconds()&&
    equal(grant[2],await holidayScreenProof(env,grant[1])));
}

const earthGuestCookie='__Host-earth-guest';
const earthGuestDigest='db76dcdbf4328139af5853afd7a553c701bafac5b6276f91404d9f5f6f6cfcb2';
const earthScene='/physics/earth/scene.html';
async function validEarthGuest(token){
  return typeof token==='string'&&/^[a-f0-9]{48}$/.test(token)&&equal(await keyFor(token),earthGuestDigest);
}
const earthGuestAsset=path=>/^\/(?:physics\/earth|shared\/cells|engine)\//.test(path)||
  ['/molecular-registry.js','/molecule-conformers.js','/metabolites-data.js','/discovery.css',
    '/discovery.js','/substance-ui.js','/physics-cosmos-stories.js','/physics-history-c.js'].includes(path);

function validFortune(wheel){
  const int=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
  const snapshot=w=>!!w&&typeof w==='object'&&
    [w.fund,w.cap].every(n=>n===null||int(n,1000000)&&n%100===0)&&
    int(w.paid,Number.MAX_SAFE_INTEGER)&&int(w.player,Number.MAX_SAFE_INTEGER)&&w.player>0&&
    int(w.bank,2000)&&int(w.remaining,3)&&typeof w.done==='boolean'&&
    Array.isArray(w.history)&&w.history.length<=12&&w.history.every(entry=>entry&&
      int(entry.player,w.player)&&entry.player>0&&int(entry.amount,2000))&&
    int(w.angle,315)&&w.angle%45===0&&typeof w.message==='string'&&w.message.length<=120&&
    ['', 'gold', 'burn'].includes(w.effect)&&
    (w.spin===null||w.spin&&int(w.spin.start,315)&&int(w.spin.turn,2115)&&w.spin.turn>=1800&&
      int(w.spin.end,Number.MAX_SAFE_INTEGER)&&int(w.spin.index,7));
  return snapshot(wheel)&&(wheel.undo===undefined||snapshot(wheel.undo)&&wheel.undo.undo===undefined);
}

function validSurvival(game){
  const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  const snapshot=g=>!!g&&typeof g==='object'&&int(g.players,2,200)&&
    int(g.stake,0,10000)&&g.stake%100===0&&int(g.bonus,0,100000)&&g.bonus%100===0&&
    int(g.alive,0,g.players)&&int(g.draft,0,g.players)&&int(g.round,0,23)&&
    int(g.seconds,0,180)&&int(g.left,0,g.seconds)&&Number.isSafeInteger(g.until)&&g.until>=0&&
    ['lobby','question','locked','reveal','survivors','end'].includes(g.step);
  return snapshot(game)&&(game.undo===undefined||snapshot(game.undo)&&game.undo.undo===undefined);
}

function validSurvivalQuestions(questions){
  return Array.isArray(questions)&&questions.length>=1&&questions.length<=24&&questions.every(q=>
    Array.isArray(q)&&q.length===5&&[0,1].includes(q[3])&&[0,1,2,4].every(i=>
      typeof q[i]==='string'&&q[i].trim()&&q[i].length<=(i===1||i===2?90:360)));
}

async function holidayControl(request,env,url){
  const host=await holidayHost(request.headers.get('X-Holiday-Host'));
  const viewer=host?null:await asViewer(request,env);
  const screen=!host&&!viewer&&await holidayScreen(request,env);
  if(!host&&!viewer&&!screen)return fail('Откройте ссылку Новогодней Земли или пульта.',403);
  const current=await env.BUCKET.get(holidayControlKey);
  const old=current?await current.json():{version:0,state:{phase:'earth',warm:0,current:null,reveal:false,used:[],awarded:0}};
  if(request.method==='GET')return json(old);
  if(request.method!=='POST')return fail('Метод недоступен.',405);
  if(request.headers.get('origin')!==url.origin)return fail('Запрос с другого сайта отклонён.',403);
  const raw=await request.text();
  if(raw.length>40000)return fail('Команда слишком длинная.',413);
  let input;
  try{input=JSON.parse(raw)}catch{return fail('Неверная команда.',400)}
  if(input?.version!==old.version)return json(old,409);
  const update=input.update;
  if(!update||typeof update!=='object'||Array.isArray(update))return fail('Неверная команда.',400);
  if(update.survivalOpened!==undefined&&
    (old.state.destination!=='archaeol'||update.survivalOpened!==old.state.ride))
    return fail('Свиток относится к другому маршруту.',409);
  if((screen&&Object.keys(update).some(key=>!['talkPages','survivalOpened'].includes(key)))||
    (!host&&!viewer?.teacher&&Object.keys(update).some(key=>!['flightError','radioDecks','talkPages','survivalOpened'].includes(key))))
    return fail('Команда доступна ведущему.',403);
  const state={...old.state,...update};
  if(!['earth','warm','board'].includes(state.phase)||!Number.isInteger(state.warm)||state.warm<0||state.warm>5||
    (state.phase==='warm'&&state.warm>=5)||!(state.current===null||Number.isInteger(state.current)&&state.current>=5&&state.current<=29)||
    typeof state.reveal!=='boolean'||!Array.isArray(state.used)||state.used.length>25||!state.used.every(i=>Number.isInteger(i)&&i>=5&&i<=29)||
    !Number.isInteger(state.awarded)||state.awarded<0||state.awarded>7500||
    !Object.keys(update).every(k=>['phase','warm','current','reveal','used','awarded','ride','finale','flightError','destination','radioCommand','radioVolume','radioDecks','talkDeck','talkSlide','talkPages','skitIndex','skitRevealed','translationIndex','fortune','survival','survivalOpened','survivalQuestions','reserveFilms'].includes(k))||
    (state.destination!==undefined&&!['orbit','flight','molecule','quiz','cyanobacteria','talks','fungus','skits','ribosome','translate','fortune','archaeol','survival','auction'].includes(state.destination))||
    (state.radioCommand!==undefined&&(!Number.isSafeInteger(state.radioCommand?.id)||!['play','pause','next','select'].includes(state.radioCommand.action)||
      (state.radioCommand.action==='select'&&(![0,1].includes(state.radioCommand.deck)||!Number.isInteger(state.radioCommand.track)||state.radioCommand.track<0||state.radioCommand.track>=100))))||
    (state.radioDecks!==undefined&&(!Array.isArray(state.radioDecks)||state.radioDecks.length!==2||state.radioDecks.some(deck=>
      !deck||typeof deck.loaded!=='boolean'||typeof deck.playing!=='boolean'||!Number.isInteger(deck.active)||deck.active< -1||
      !Array.isArray(deck.tracks)||deck.tracks.length>100||deck.active>=deck.tracks.length||
      deck.tracks.some(track=>typeof track!=='string'||track.length>140))))||
    (state.skitRevealed!==undefined&&typeof state.skitRevealed!=='boolean')||
    (state.reserveFilms!==undefined&&(!Array.isArray(state.reserveFilms)||state.reserveFilms.length!==2||
      state.reserveFilms.some(value=>typeof value!=='boolean')))||
    (state.survival!==undefined&&!validSurvival(state.survival))||
    (state.survivalQuestions!==undefined&&!validSurvivalQuestions(state.survivalQuestions))||
    (state.fortune!==undefined&&!validFortune(state.fortune))||
    (state.translationIndex!==undefined&&(!Number.isInteger(state.translationIndex)||state.translationIndex< -1||state.translationIndex>=6))||
    (state.skitIndex!==undefined&&(!Number.isInteger(state.skitIndex)||state.skitIndex< -1||state.skitIndex>=8))||
    (state.talkSlide!==undefined&&(!Number.isInteger(state.talkSlide)||state.talkSlide<1||state.talkSlide>200))||
    (state.talkPages!==undefined&&(!Array.isArray(state.talkPages)||state.talkPages.length!==5||
      state.talkPages.some(n=>!Number.isInteger(n)||n<0||n>200)))||
    (state.talkDeck!==undefined&&(!Number.isInteger(state.talkDeck)||state.talkDeck< -1||state.talkDeck>=5))||
    (state.radioVolume!==undefined&&(!Number.isInteger(state.radioVolume)||state.radioVolume<0||state.radioVolume>100))||
    ['ride','finale','flightError'].some(k=>state[k]!==undefined&&!Number.isSafeInteger(state[k])))
    return fail('Неверное состояние квиза.',400);
  const next={version:old.version+1,state};
  const onlyIf=new Headers(current?{'if-match':current.httpEtag}:{'if-none-match':'*'});
  return await env.BUCKET.put(holidayControlKey,JSON.stringify(next),{onlyIf})?json(next):fail('Состояние изменилось. Повторите команду.',409);
}


async function holidayMail(request,env,url){
  const method=request.method;
  const finale=url.pathname.endsWith('/finale');
  if(finale){
    const viewer=await asViewer(request,env);
    const host=await holidayHost(request.headers.get('X-Holiday-Host'));
    if(!host&&(method==='GET'?!viewer&&!await holidayScreen(request,env):!viewer?.teacher))return fail('Финал доступен ведущему.',403);
  }else if(method!=='POST')return fail('Метод недоступен.',405);
  if(finale&&method==='GET'){
    const control=await record(env.BUCKET,holidayControlKey);
    if(!control?.state?.finale)return fail('Финал ещё не начался.',409);
    const box=await record(env.BUCKET,holidayMailKey);
    return json({letters:(box?.letters??[]).map(({message,name})=>({message,name}))});
  }
  if(method!=='POST')return fail('Метод недоступен.',405);
  if(request.headers.get('origin')!==url.origin)return fail('Запрос с другого сайта отклонён.',403);
  // Existing consoles send this request before activating the finale on the shared control.
  if(finale)return json({ok:true});
  let letter;
  {
    const raw=await request.text();
    if(raw.length>3500)return fail('Письмо слишком длинное.',413);
    try{
      const data=JSON.parse(raw);
      const message=typeof data?.message==='string'?data.message.trim():'';
      const name=typeof data?.name==='string'?data.name.trim():'';
      if(!message||message.length>500||name.length>60||!/^[a-z0-9-]{36}$/i.test(data?.id??''))
        return fail('Введите пожелание до 500 символов.',400);
      letter={id:data.id,message,name};
    }catch{return fail('Не удалось прочитать письмо.',400)}
  }
  for(let attempt=0;attempt<12;attempt++){
    const current=await env.BUCKET.get(holidayMailKey);
    const box=current?await current.json():{letters:[]};
    if(letter&&box.letters.some(item=>item.id===letter.id))return json({ok:true});
    const control=await record(env.BUCKET,holidayControlKey);
    if(control?.state?.finale)return fail('Почта закрыта. Начался финал.',409);
    if(letter&&box.letters.length>=300)return fail('Почтовый ящик заполнен.',409);
    const next={...box,letters:[...box.letters,letter]};
    const onlyIf=new Headers(current?{'if-match':current.httpEtag}:{'if-none-match':'*'});
    if(await env.BUCKET.put(holidayMailKey,JSON.stringify(next),{onlyIf}))return json({ok:true},201);
  }
  return fail('Повторите отправку через несколько секунд.',503);
}

function validName(input){
  const firstName=compact(input.firstName,60),lastName=compact(input.lastName,60);
  const allow=/^[\p{L}\p{M}][\p{L}\p{M} .’'\-]{0,59}$/u;
  return allow.test(firstName)&&allow.test(lastName)?{firstName,lastName}:null;
}
function resultsFor(assignment,input){
  const questions=qs(assignment);
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==questions.length)return null;
  const results=[];
  for(const q of questions){
    if(!has(input,q.id))return null;
    const a=input[q.id];
    if(!a||Number(a.choice)!==a.choice||a.choice!==q.answer||!Number.isInteger(a.attempts)||a.attempts<1||a.attempts>500)return null;
    if(a.firstChoice!==undefined&&(!Number.isInteger(a.firstChoice)||a.firstChoice<0||a.firstChoice>=q.options.length||
      (a.firstChoice===q.answer)!==(a.attempts===1)))return null;
    results.push({id:q.id,attempts:a.attempts,firstChoice:a.firstChoice??(a.attempts===1?a.choice:null)});
  }
  return results;
}
function summaryFor(assignment,reports){
  return qs(assignment).map((q,i)=>{
    const firstOptions=q.options.map(()=>0);
    let incorrect=0,afterFeedback=0,unknownFirstChoice=0;
    for(const r of reports){
      const a=r.r[i];
      if(!a)continue;
      if(a[0]>1){incorrect++;afterFeedback++}
      if(a[1]===null)unknownFirstChoice++;
      else if(firstOptions[a[1]]!==undefined)firstOptions[a[1]]++;
    }
    return {id:q.id,title:q.title,incorrect,afterFeedback,unknownFirstChoice,firstOptions};
  }).sort((a,b)=>b.incorrect-a.incorrect);
}
async function readReports(bucket,assignment){
  const reports=[];let cursor;
  do{
    const page=await bucket.list({prefix:`submission/v1/${assignment.id}/`,limit:250,cursor,include:['customMetadata']});
    for(const o of page.objects){
      const meta=o.customMetadata?.report;
      if(meta)reports.push(JSON.parse(meta));
    }
    cursor=page.truncated?page.cursor:undefined;
  }while(cursor);
  const learners=reports.map(({firstName,lastName,submittedAt,receipt,r})=>({
    firstName,lastName,submittedAt,receipt,retryCount:r.filter(q=>q[0]>1).length,
    questions:qs(assignment).map((q,i)=>({id:q.id,attempts:r[i][0],firstChoice:r[i][1]}))
  })).sort((a,b)=>b.submittedAt.localeCompare(a.submittedAt));
  return {learners,questions:summaryFor(assignment,reports)};
}
const subjects=['chemistry','biology','physics'];
const intro=user=>user?.lesson==='systematics'&&!user.teacher;
const tableLesson=user=>user?.lesson==='chemistry-table'&&!user.teacher;
// Only dependencies of the table, substance cards and chemistry homework.
const tableAssets=new Set(`
  icon.svg art/brand/chemistry.webp data/service.json data/elements.json data/isotopes.json
  data/homework.json data/homework-summary.json style.css laboratory.css periodic-atlas.css
  substances.css explorers.css discovery.css chemistry-molecules.css chemistry-ions.css
  chemistry-salt.css chemistry-catalog.css
  app.js admission.js journal.js reports-ui.js discovery.js models.js table-modes.js substances.js
  substance-distance.js substance-electrons.js substance-geometry.js substance-ui.js
  carbon-monoxide.js ethene.js sulfuric-orbitals.js chemistry-elements.js chemistry-return.js
  chemistry-catalog.js chemistry-profiles.js chemistry-names.js chemistry-library.js
  chemistry-silica.js chemistry-conduction.js chemistry-salt.js chemistry-solubility.js
  chemistry-ions.js chemistry-ion-links.js chemistry-ions-data.js chemistry-ions-figure.js
  molecule-conformers.js molecular-registry.js metabolites-data.js
  chemistry-molecules.js chemistry-molecules-data.js chemistry-molecules-scene.js chemistry-discoveries.js
`.trim().split(/\s+/).map(file=>'/'+file));
const subjectsOf=user=>user?.teacher?subjects:user?.sections
  ?subjects.filter(s=>user.subjects.includes(s)&&user.sections[s]?.length)
  :tableLesson(user)?['chemistry']:intro(user)?['biology']:user?.subjects??['chemistry'];
function permits(user,s,key){
  if(user.teacher)return true;
  if(!subjectsOf(user).includes(s))return false;
  return !user.sections&&!user.lesson||selectedSections(user,s).includes(key);
}
const examAccess=(user,s)=>permits(user,s,'ege')||s==='biology'&&permits(user,s,'oge');
const sharedMolecules=new Set(['/molecule-conformers.js','/molecular-registry.js','/metabolites-data.js']);
function sectionAsset(user,path){
  const chem=k=>permits(user,'chemistry',k),bio=k=>permits(user,'biology',k),phys=k=>permits(user,'physics',k);
  const exam=path.match(/^\/data\/(chemistry|biology|physics)-(ege|oge|atlas)-/);
  if(exam)return permits(user,exam[1],exam[2]);
  const investigations=path.match(/^\/(biology|physics|chemistry)-investigations\.js$/);
  if(investigations)return examAccess(user,investigations[1]);
  if(sharedMolecules.has(path))return chem('substances')||phys('explore');
  if(path.startsWith('/shared/cells/'))return bio('explore')||phys('explore');
  if(path.startsWith('/physics/earth/'))return phys('explore');
  if(path.endsWith('.css')||path.startsWith('/art/brand/'))return true;
  if(path.startsWith('/data/homework'))return chem('homework');
  if(path==='/lab-games.js')return chem('game')||bio('explore')||phys('explore');
  if(path==='/ege.js')return subjects.some(s=>permits(user,s,'ege'));
  if(/^\/(?:chemistry-(lab|electron-transfer|titration|carbonate|silver))/.test(path))return chem('lab');
  if(/^\/(?:chemistry-(salt|conduction)\.js)$/.test(path))return chem('lab')||chem('substances');
  if(/^\/(?:chemistry-(elements|return)\.js|models\.js|table-modes\.js|data\/(elements|isotopes)\.json)$/.test(path))return chem('table')||chem('homework');
  if(requiredSubject(path)==='chemistry')return path.startsWith('/about/')?false:chem('substances');
  if(/^\/biology-(intro|taxonomy|field-guide|specimens)/.test(path))return bio('intro');
  if(/^\/biology-(oge-living|observations|living-cases)/.test(path))return bio('intro')||bio('oge');
  if(path.startsWith('/biology-oge'))return bio('oge');
  if(requiredSubject(path)==='biology')return bio('explore');
  if(/^\/(?:physics\/|physics-(explorer|scenes|cosmos-stories)|data\/physics-(atlas\.js|game)|art\/lever)/.test(path))return phys('explore');
  if(path==='/physics-history-c.js')return phys('explore')||phys('atlas')||phys('ege');
  if(path==='/physics-history-a.js')return phys('atlas')||phys('ege');
  if(requiredSubject(path)==='physics')return phys('atlas');
  return true;
}
const subjectList=value=>Array.isArray(value)&&value.length>0&&value.every(id=>subjects.includes(id))
  ?subjects.filter(id=>value.includes(id)):null;
const requiredSubject=path=>{
  if(/^\/(?:physics[/-]|data\/physics-|art\/(?:lever\.svg|brand\/physics\.webp))/.test(path))return 'physics';
  if(/^\/(?:biology-|data\/biology-|art\/(?:animal-cell-cutaway\.webp|cell-atlas\.webp|cell\.svg|brand\/biology\.webp))/.test(path))return 'biology';
  if(path.startsWith('/chemistry-')||path.startsWith('/data/chemistry-ege-'))return 'chemistry';
  if(/^\/(?:data\/(?:elements|isotopes|homework(?:-summary)?)\.json|data\/LICENSE-periodic\.md|(?:models|table-modes|substances|carbon-monoxide|ethene|sulfuric-orbitals|substance-(?:distance|electrons|geometry))\.js|art\/brand\/chemistry\.webp|about\/)/.test(path))return 'chemistry';
  return null;
};
function assetResponse(asset,method){
  const body=method==='HEAD'?null:asset.base64?Uint8Array.from(atob(asset.base64),c=>c.charCodeAt(0)):asset.body;
  return new Response(body,{headers:{'Content-Type':asset.type,'Cache-Control':'private, no-store',
    'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'same-origin'}});
}
// A grant belongs to one pupil. Its bearer has no session or account privileges.
const summaryKey=async(env,id)=>'summary/v1/'+await mac(await signer(env),'summary:'+id);
async function readSummary(request,env,courses){
  if(request.method!=='GET')return fail('Только чтение.',405);
  const match=/^Bearer ([A-Za-z0-9_-]{43})\.([A-Za-z0-9_-]{43})$/.exec(request.headers.get('authorization')||'');
  const denied=()=>fail('Доступ к сводке закрыт.',401);
  if(!match||!env.BUCKET||!env.AUTH_SECRET)return denied();
  const grant=await record(env.BUCKET,'summary/v1/'+match[1]);
  if(!grant||!(grant.until>seconds())||!equal(grant.hash,await keyFor(match[2]))||
    'summary/v1/'+match[1]!==await summaryKey(env,grant.student))return denied();
  const pupil=await record(env.BUCKET,studentPath(grant.student));
  if(!pupil||pupil.alias||pupil.archivedAt)return denied();
  const subjects=subjectsOf(pupil),id=await keyFor(grant.student);
  const progress={};
  if(permits(pupil,'biology','intro')&&(intro(pupil)||pupil.sections)){
    const work=await record(env.BUCKET,'living-lesson/v1/'+id);
    progress.living=work?.submittedAt?{status:'submitted',correct:work.rows.filter(r=>r.correct).length,total:work.rows.length}
      :{status:work?'draft':'not_started'};
  }
  {
    for(const course of courses.values()){
      if(!permits(pupil,course.subject,course.exam))continue;
      const marks=await record(env.BUCKET,course.prefix+id);
      const totals={total:course.ids.size,studied:0,reviewed:0};
      for(const topic of course.ids){
        if(marks?.[topic]?.studied)totals.studied++;
        if(marks?.[topic]?.reviewed)totals.reviewed++;
      }
      progress[course.prefix.split('/')[0]]=totals;
    }
  }
  return json({firstName:pupil.firstName,subjects,lesson:tableLesson(pupil)?'chemistry-table':intro(pupil)?'systematics':null,progress});
}
const feedbackKey=(job,owner)=>`teacher/feedback/v1/${job}/${owner}`;
function choiceHistory(answer){
  if(!answer)return [];
  if(answer.history)return answer.history;
  const rows=[];
  if(answer.attempts>1&&Number.isInteger(answer.firstChoice))rows.push([1,answer.firstChoice]);
  rows.push([answer.attempts,answer.choice]);
  return rows;
}
const biologyJob='living';
const secondJob='bond-02';
const jobSubject=key=>key===biologyJob||key===metabolism.id?'biology':'chemistry';
const jobSettings=(p,key)=>p.jobs?.[key]??{open:key!==secondJob&&key!==metabolism.id,due:''};
const canReadHomework=(user,key)=>user.teacher||(
  permits(user,jobSubject(key),'homework')&&jobSettings(user,key).open
);

// Keep the answer key on the server. An open subject alone does not release this assignment.
function biologyHomework(user){
  if(!user||!canReadHomework(user,metabolism.id))return;
  if(user.teacher)return metabolism;
  const {id,number,title,subject,duration,description,unchecked,parts}=metabolism;
  return {id,number,title,subject,duration,description,unchecked,due:jobSettings(user,id).due,
    parts:parts.map(p=>({...p,questions:p.questions.map(({id,title,prompt,options})=>({id,title,prompt,options}))}))};
}
function checkedAnswer(assignment,q,answer){
  if(assignment.id!==metabolism.id)return answer;
  return {...answer,feedback:answer.correct?q.explain:q.hint,evidence:answer.correct?q.evidence:undefined};
}
async function asViewer(request,env){
  const owner=await currentUser(request,env);
  const target=request.headers.get('X-Preview-Student')??new URL(request.url).searchParams.get('preview');
  if(target===null)return owner;
  if(!owner?.teacher||!hexText.test(target)||request.method!=='GET')return null;
  const pupil=await record(env.BUCKET,studentPath(target));
  return pupil&&!pupil.alias&&!pupil.archivedAt?{...pupil,id:target,teacher:false}:null;
}
async function setArchived(env,id,archive){
  const bucket=env.BUCKET,key=studentPath(id);
  const old=await readObject(bucket,key);
  if(!old||old.value.alias)return false;
  const profile=old.value;
  if(Boolean(profile.archivedAt)===archive)return true;
  // Rotate on restore too, so no session created before the archive can revive.
  const security=await securityState(env,studentRole,id);
  security.value.version=crypto.randomUUID();
  delete security.value.binding;
  delete security.value.recovery;
  if(!await security.save())return false;
  const grant=await summaryKey(env,id);
  if(!await bucket.put(grant,JSON.stringify({until:null}),{onlyIf:headersFor(await readObject(bucket,grant))}))return false;
  if(archive)profile.archivedAt=new Date().toISOString();
  else delete profile.archivedAt;
  const body=JSON.stringify(profile);
  return Boolean(await bucket.put(key,body,{onlyIf:headersFor(old),customMetadata:{profile:body}}));
}

export function application(assets,catalog){
  const assignments=new Map(catalog.assignments.map(a=>[a.id,a]));
  async function resolveJob(bucket,user,key){
    if(!canReadHomework(user,key))return null;
    const a=key===metabolism.id?metabolism:key===secondJob?await record(bucket,'teacher/homework/bond-02'):assignments.get(key);
    return a&&{...a,due:jobSettings(user,key).due};
  }
  async function pupilJobs(bucket,pupil,studentId){
    const who=await keyFor(studentId),jobs=[];
    for(const key of [...assignments.keys(),secondJob,metabolism.id]){
      const subject=jobSubject(key);
      if(!permits(pupil,subject,'homework'))continue;
      const a=await resolveJob(bucket,{teacher:true},key);
      if(!a)continue;
      const answers=await record(bucket,`draft/v1/${key}/${who}`)??{};
      const sent=await record(bucket,`submission/v1/${key}/${who}`);
      const questions=qs(a);
      jobs.push({key,title:(subject==='biology'?'Биология':'Химия')+' · №'+a.number+' · '+a.title,...jobSettings(pupil,key),
        mistakes:questions.filter(q=>Number.isInteger(answers[q.id]?.firstChoice)&&answers[q.id].firstChoice!==q.answer).map(q=>q.title),
        total:questions.length,done:questions.filter(q=>answers[q.id]?.correct).length,
        first:questions.filter(q=>answers[q.id]?.firstChoice===q.answer).length,submittedAt:sent?.submittedAt});
    }
    if(permits(pupil,'biology','intro')&&(pupil.sections||intro(pupil))){
      const w=await record(bucket,'living-lesson/v1/'+who);
      jobs.push({key:biologyJob,title:'Биология · Критерии живого',...jobSettings(pupil,biologyJob),
        total:firstLesson.length+1,done:(w?.answers.filter((a,i)=>a.length===firstLesson[i].answer.length).length??0)+Number(!!w?.explanation),
        mistakes:w?.rows?.filter(r=>!r.correct).map(r=>r.title)??[],
        correct:w?.rows?.filter(r=>r.correct).length,submittedAt:w?.submittedAt});
    }
    return jobs;
  }
  const courses=new Map();
  for(const [exam,subject] of [['oge','biology'],['atlas','physics'],...subjects.map(subject=>['ege',subject])]){
    const groups=JSON.parse(assets['/data/'+subject+'-'+exam+'-topics.json']?.body??'[]');
    courses.set('/api/'+subject+'/'+exam+'-progress',{subject,exam,prefix:exam+'-'+subject+'/v1/',
      titles:new Map(groups.flatMap(group=>group.topics)),
      ids:new Set(groups.flatMap(group=>group.topics.map(([id])=>id)))});
  }
  const screenAssets=new Set(JSON.parse(assets['/newyear2027/offline-manifest.json'].body).files.map(file=>file.path));
  screenAssets.add('/newyear2027/index.html');
  screenAssets.add('/newyear2027/offline-manifest.json');
  screenAssets.add('/holiday-offline.js');
  return {async fetch(request,env){
    const url=new URL(request.url),path=url.pathname,method=request.method;
    try{
      if((request.headers.has('X-Preview-Student')||url.searchParams.has('preview'))&&method!=='GET')return fail('Просмотр без изменений.',403);
      if(path==='/api/newyear2027/control')return await holidayControl(request,env,url);
      if(method==='GET'||method==='HEAD'){
        if(path==='/earth/'){
          const token=url.searchParams.get('view');
          if(method==='GET'&&await validEarthGuest(token))
            return new Response(null,{status:303,headers:{Location:earthScene,
              'Set-Cookie':earthGuestCookie+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=86400',
              'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
          return fail('Откройте гостевую ссылку на Землю.',401);
        }
        const holidayIndex=['/newyear2027/','/newyear2027/index.html'].includes(path);
        if(method==='GET'&&holidayIndex&&!url.searchParams.has('host')){
          const token=url.searchParams.get('view');
          if(await validHolidayScreen(token)){
            return new Response(null,{status:303,headers:{Location:'/newyear2027/',
              'Set-Cookie':holidayScreenSetCookie(token),
              'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
          }
        }
        if(holidayIndex&&url.searchParams.has('host')&&await holidayHost(url.searchParams.get('access'))){
          const response=assetResponse(assets['/newyear2027/index.html'],method);
          if(method==='GET'&&env.AUTH_SECRET&&!await holidayScreen(request,env)){
            const expires=String(seconds()+holidayScreenLife);
            response.headers.append('Set-Cookie',holidayScreenSetCookie(expires+'.'+await holidayScreenProof(env,expires)));
          }
          return response;
        }
        if(['/newyear2027/quiz.css','/newyear2027/quiz.js','/newyear2027/questions.js'].includes(path))
          return assetResponse(assets[path],method);
      }
      if(path==='/api/newyear2027/mail'||path==='/api/newyear2027/mail/finale')
        return await holidayMail(request,env,url);
      if((method==='GET'||method==='HEAD')&&['/newyear2027/mail.html','/newyear2027/mail.js','/newyear2027/mail.css'].includes(path))
        return assetResponse(assets[path],method);
      if(path==='/api/summary')return await readSummary(request,env,courses);
      if(!path.startsWith('/api/')){
        if(method!=='GET'&&method!=='HEAD')return fail('Метод недоступен.',405);
        const user=await asViewer(request,env);
        const home=path==='/'||path==='/index.html';
        if(!user&&home&&url.searchParams.has('preview'))return Response.redirect(new URL('/#teacher',url),302);
        const holidayScreenOnly=!user&&screenAssets.has(path)&&!url.searchParams.has('host')&&await holidayScreen(request,env);
        const earthToken=request.headers.get('Cookie')?.split(';').map(pair=>pair.trim())
          .find(pair=>pair.startsWith(earthGuestCookie+'='))?.slice(earthGuestCookie.length+1);
        const earthGuestOnly=!user&&earthGuestAsset(path)&&await validEarthGuest(earthToken);
        if(earthGuestOnly&&path===earthScene){
          const asset=assets[earthScene];
          const body=asset.body.replace('<html lang="ru">','<html lang="ru" data-earth-file>')
            .replace(/^<script src="\.\.\/\.\.\/newyear2027\/(?:capitals|earth-route)\.js"><\/script>\r?\n/gm,'');
          return assetResponse({...asset,body},method);
        }
        if(!user&&!holidayScreenOnly&&!earthGuestOnly)return home?assetResponse(assets['/gate.html'],method):fail('Сначала войдите.',401);
        if(!holidayScreenOnly&&!earthGuestOnly){
          const allowed=subjectsOf(user);
          if(path.startsWith('/shared/cells/')&&!permits(user,'biology','explore')&&!permits(user,'physics','explore'))return fail('Этот раздел пока закрыт.',403);
          if(sharedMolecules.has(path)&&!allowed.some(s=>s==='chemistry'||s==='physics'))return fail('Этот раздел пока закрыт.',403);
          if(user.sections&&!home&&!sectionAsset(user,path))return fail('Этот раздел пока закрыт.',403);
          if(tableLesson(user)&&!home&&!tableAssets.has(path))return fail('Этот материал пока закрыт.',403);
          if(/^\/physics\/carousel\/(?:v[23]\/)?(?:index\.html)?$/.test(path)){
            if(!permits(user,'physics','explore'))return fail('Этот раздел пока закрыт.',403);
            const link=new URL('/',url);
            if(url.searchParams.has('preview'))link.searchParams.set('preview',url.searchParams.get('preview'));
            link.hash=path.includes('/v3/')?'physics/earth/cosmos/space/0':'physics/earth/cosmos/universe/0';
            return Response.redirect(link,302);
          }
          if(path==='/about'&&allowed.includes('chemistry'))return Response.redirect(new URL('/about/',url),308);
          const assetPath=home?'/index.html':path==='/about/'?'/about/index.html':path==='/newyear2027/'?'/newyear2027/index.html':path;
          const subject=requiredSubject(path==='/about'?'/about/':assetPath);
          if(subject&&!allowed.includes(subject))return fail('Доступ к предмету не открыт.',403);
          if(intro(user)&&!home&&!/^\/(?:icon\.svg|biology-specimens\.webp|art\/brand\/biology\.webp|(?:style|laboratory|explorers|discovery|biology-intro)\.css|(?:journal|reports-ui|discovery|substance-ui|explorer-ui|biology-(?:intro|taxonomy|oge-living|observations|living-cases|field-guide))\.js)$/.test(path))return fail('Этот материал пока закрыт.',403);
          if(home){
            if(intro(user))return assetResponse(assets['/biology-intro.html'],method);
            const asset=assets[assetPath];
            const labels={chemistry:"Химия",biology:"Биология",physics:"Физика"};
            let template=tableLesson(user)
              ?asset.body.replace(/<!--extended-->([\s\S]*?)<!--\/extended-->/g,'').replace('<body>','<body data-table-lesson>')
              :asset.body;
            if(user.sections){
              template=template.replace(/<!--section:(\w+):(\w+)-->([\s\S]*?)<!--\/section-->/g,
                (_,subject,section,html)=>permits(user,subject,section)?html:'')
                .replace('<a class="footer-about" href="about/">О программе</a>','');
              if(!permits(user,'chemistry','lab'))template=template.replace('<body>','<body data-table-lesson>');
            }
            const body=template.replace(/<!--subject:(chemistry|biology|physics)(:nav)?-->([\s\S]*?)<!--\/subject-->/g,
              (_,id,nav,markup)=>{
                if(allowed.includes(id))return markup;
                return nav?`<button type="button" class="subject-locked" disabled title="Доступ к предмету пока закрыт">${labels[id]}</button>`:'';
              });
            return assetResponse({...asset,body},method);
          }
          if(!user.teacher&&['/data/homework.json','/data/homework-summary.json'].includes(path)){
            const items=(await Promise.all([secondJob,...assignments.keys()].map(k=>resolveJob(env.BUCKET,user,k)))).filter(Boolean);
            const a=items[0];
            if(path.endsWith('-summary.json'))return json(a?{number:a.number,title:a.title,shortTitle:a.shortTitle,duration:a.duration}:null);
            return json({current:a?.id??null,assignments:items});
          }
        }
        const screenPath=path==='/newyear2027/'?'/newyear2027/index.html':path==='/about/'?'/about/index.html':path;
        const asset=assets[screenPath];
        if(asset)return assetResponse(asset,method);
        if(env.ASSETS && (/^\/newyear2027\/pdf-renderer\/pdf(?:\.worker)?\.min\.mjs$/.test(path)||/^\/shared\/cells\/(?:cell-v2|cell-lod|mito-cell|mito-v2|golgi|er|nucleus|segmented)\.bin$/.test(path)||/^\/physics\/earth\/(?:images|cosmos)\/[a-z0-9-]+\.(?:webp|jpg)$/.test(path))){
          const response=await env.ASSETS.fetch(request);
          const headers=new Headers(response.headers);
          headers.set('Cache-Control','private, no-store');
          headers.set('Cross-Origin-Resource-Policy','same-origin');
          return new Response(response.body,{status:response.status,headers});
        }
        return fail('Не найдено.',404);
      }
      if(method==='POST'&&request.headers.get('origin')!==url.origin)return fail('Запрос с другого сайта отклонён.',403);
      if(method==='POST'&&path.startsWith('/api/auth/')){
        let input;try{input=await tinyJSON(request)}catch{return fail('Неверные данные.',400)}
        return await passwordAuth(request,env,path,input,json,fail);
      }
      const user=await asViewer(request,env),teacher=user?.teacher??false;
      if(path==='/api/session'&&method==='GET')return json({signedIn:!!user,teacher,biologyHomework:biologyHomework(user),living:user&&!teacher?jobSettings(user,biologyJob):undefined,profile:user&&!teacher?{firstName:user.firstName,lastName:user.lastName}:null,subjects:user?subjectsOf(user):[],sections:user?.sections??(tableLesson(user)?{chemistry:tableSet}:undefined)});
      if(!user)return fail('Сначала войдите с индивидуальным паролем.',401);
      if(path.startsWith('/api/teacher/')&&!teacher)return fail('Этот раздел доступен только учителю.',403);
      if(path==='/api/admission')return await admissionMap(request,user,env.BUCKET);
      if(path==='/api/journal')return await lessonJournal(request,user,env.BUCKET,pupilJobs);
      if(tableLesson(user)&&!['/api/student/draft','/api/student/submission'].includes(path))return fail('Этот материал пока закрыт.',403);
      const bucket=env.BUCKET;
      if(!bucket)return fail('Хранилище ещё не подключено.',503);
      const id=await keyFor(user.id);
      if(path==='/api/teacher/review'){
        let input;
        if(method==='POST'){
          try{input=await tinyJSON(request)}catch{return fail('Неверные данные.',400)}
        }else if(method!=='GET')return fail('Только чтение и сохранение.',405);
        const target=input?.id??url.searchParams.get('id'),job=input?.job??url.searchParams.get('job');
        if(!hexText.test(target??''))return fail('Ученик не найден.',400);
        const pupil=await record(bucket,studentPath(target));
        if(!pupil||pupil.alias||pupil.archivedAt)return fail('Ученик не найден.',404);
        const biology=job===biologyJob;
        const assignment=biology?null:await resolveJob(bucket,user,job);
        if(biology?!permits(pupil,'biology','intro'):!assignment||!permits(pupil,jobSubject(job),'homework'))
          return fail('Работа недоступна.',404);
        const owner=await keyFor(target),key=feedbackKey(job,owner);
        const questions=biology?firstLesson.map((q,i)=>({...q,id:String(i)})).concat({
          id:'5',title:'Мул',prompt:'Почему бесплодного мула относят к живым организмам?'
        }):qs(assignment);
        const notes=await readObject(bucket,key),comments=notes?.value??{};
        if(input){
          if(!questions.some(q=>q.id===input.question)||typeof input.text!=='string'||input.text.length>1200)
            return fail('Проверьте задание и длину комментария.',400);
          if((comments[input.question]??'')!==input.previous)return fail('Комментарий уже изменён. Обновите карточку.',409);
          const text=input.text.trim();
          if(text)comments[input.question]=text;
          else delete comments[input.question];
          if(!await bucket.put(key,JSON.stringify(comments),{onlyIf:headersFor(notes)}))return fail('Работа изменилась. Повторите сохранение.',409);
          return json({text});
        }
        const work=await record(bucket,biology?'living-lesson/v1/'+owner:`draft/v1/${job}/${owner}`);
        return json({comments,questions:questions.map((q,i)=>{
          const item={id:q.id,title:q.title,prompt:q.prompt};
          if(!q.options)return {...item,explanation:work?.explanation??''};
          const correct=[].concat(q.answer);
          const row=(n,values)=>({n,complete:values.length===correct.length,answer:values.map(v=>q.options[v]).join(' · '),
            correct:values.length===correct.length&&correct.every(v=>values.includes(v))});
          if(biology){
            const selected=work?.answers[i]??[],changes=work?.changes?.[i]??[];
            const entries=changes.length?changes:selected.length?[selected]:[];
            return {...item,key:correct.map(v=>q.options[v]).join(' · '),reason:q.reason,
              rows:entries.map((values,j)=>row(j+1,values)),partial:selected.length<correct.length,
              limited:!!work?.truncated?.[i]||(!changes.length&&selected.length>0)};
          }
          const a=work?.[q.id],history=choiceHistory(a);
          return {...item,key:q.options[q.answer],reason:q.explain,hint:q.hint,attempts:a?.attempts??0,
            limited:history.length<(a?.attempts??0),rows:history.map(([n,v])=>row(n,[v]))};
        })});
      }
      if(path==='/api/teacher/jobs'){
        let input;
        if(method==='POST'){
          try{input=await tinyJSON(request)}catch{return fail('Неверные данные.',400)}
        }
        const target=input?.id??url.searchParams.get('id');
        if(!hexText.test(target??''))return fail('Ученик не найден.',400);
        const key=studentPath(target),prior=await readObject(bucket,key);
        if(!prior||prior.value.alias||prior.value.archivedAt)return fail('Ученик не найден.',404);
        const topicKey='teacher/topics/'+target;
        if(input?.action==='topic'){
          const topic=compact(input.topic,160);
          if(typeof input.topic!=='string'||topic.length>160)return fail('До 160 символов.',400);
          const old=await readObject(bucket,topicKey);
          if((old?.value.topic??'')!==input.previous||
            !await bucket.put(topicKey,JSON.stringify({topic}),{onlyIf:headersFor(old)}))
            return fail('Тема изменилась. Откройте карточку заново.',409);
          return json({topic});
        }
        const profile=prior.value,jobs=await pupilJobs(bucket,profile,target);
        if(method==='GET'){
          const progress=[],who=await keyFor(target);
          for(const c of courses.values()){
            if(!permits(profile,c.subject,c.exam))continue;
            const marks=await record(bucket,c.prefix+who)??{};
            const marked=Object.keys(marks).filter(k=>c.titles.has(k));
            progress.push({subject:c.subject,exam:c.exam,total:c.ids.size,
              studied:marked.filter(k=>marks[k].studied).length,reviewed:marked.filter(k=>marks[k].reviewed).length,
              topics:marked.map(k=>c.titles.get(k))});
          }
          return json({jobs,progress,topic:(await record(bucket,topicKey))?.topic??''});
        }
        if(!input||!jobs.some(j=>j.key===input.key)||typeof input.open!=='boolean'||typeof input.due!=='string'||
          (input.due&&(!/^\d{4}-\d{2}-\d{2}$/.test(input.due)||!Number.isFinite(Date.parse(input.due))||new Date(input.due).toISOString().slice(0,10)!==input.due)))
          return fail('Проверьте доступ к разделу и срок.',400);
        const previous=jobSettings(profile,input.key);
        if(previous.open!==input.previous?.open||previous.due!==input.previous?.due)return fail('Настройки изменились. Откройте карточку заново.',409);
        profile.jobs={...profile.jobs,[input.key]:{open:input.open,due:input.due}};
        if(!await bucket.put(key,JSON.stringify(profile),{onlyIf:headersFor(prior),customMetadata:{profile:JSON.stringify(profile)}}))
          return fail('Карточка изменилась. Откройте её заново.',409);
        return json({saved:true});
      }
      if(path==='/api/teacher/homework-draft'&&method==='GET'){
        return json({draft:await record(bucket,'teacher/homework/bond-02')});
      }
      if(path==='/api/teacher/summary'){
        if(method!=='POST')return fail('Метод недоступен.',405);
        let input;try{input=await tinyJSON(request)}catch{return fail('Неверные данные.',400)}
        if(!hexText.test(input.id??''))return fail('Ученик не найден.',404);
        const pupil=await record(bucket,studentPath(input.id));
        if(!pupil||pupil.alias||pupil.archivedAt)return fail('Ученик не найден.',404);
        const key=await summaryKey(env,input.id);
        const old=await readObject(bucket,key);
        if(input.action==='status')return json({until:old?.value.until>seconds()?old.value.until:null});
        if(!['issue','revoke'].includes(input.action))return fail('Неизвестное действие.',400);
        const issue=input.action==='issue';
        const secret=issue?b64url(crypto.getRandomValues(new Uint8Array(32))):null;
        const until=issue?seconds()+7*86400:null;
        const value=issue?{student:input.id,until,hash:await keyFor(secret)}:{until:null};
        if(!await bucket.put(key,JSON.stringify(value),{onlyIf:headersFor(old)}))return fail('Обновите список учеников.',409);
        return json({until,token:issue?key.split('/').pop()+'.'+secret:null});
      }
      const lessonPath='/api/biology/first-lesson';
      if(intro(user)&&path!==lessonPath)return fail('Этот материал пока закрыт.',403);
      if(path===lessonPath||path==='/api/teacher/first-lesson'){
        if(!permits(user,'biology','intro')||teacher!==(path==='/api/teacher/first-lesson'))return fail('Нет доступа.',403);
        if(!teacher&&!jobSettings(user,biologyJob).open)return fail('Работа закрыта.',403);
        const learner=teacher?url.searchParams.get('id'):user.id;
        if(!hexText.test(learner??''))return fail('Ученик не найден.',400);
        const key='living-lesson/v1/'+await keyFor(learner);
        if(method==='GET')return json({work:await record(bucket,key),comments:await record(bucket,feedbackKey(biologyJob,await keyFor(learner)))??{}});
        if(method!=='POST'||teacher)return fail('Метод недоступен.',405);
        let input;try{input=await tinyJSON(request)}catch{return fail('Неверные данные.',400)}
        const {answers,submit}=input,explanation=compact(input.explanation,800);
        if(typeof submit!=='boolean'||explanation.length>800||!Array.isArray(answers)||answers.length!==firstLesson.length)return fail('Проверь ответы.',400);
        const rows=[];
        for(const [i,q] of firstLesson.entries()){
          const a=answers[i];
          if(!Array.isArray(a)||new Set(a).size!==a.length||a.length>q.answer.length||
            a.some(v=>!Number.isInteger(v)||v<0||v>=q.options.length)||(submit&&a.length!==q.answer.length))return fail('Проверь ответ в задании '+(i+1),400);
          rows.push({title:q.title,choices:a.map(v=>q.options[v]),correct:a.length===q.answer.length&&q.answer.every(v=>a.includes(v))});
        }
        if(submit&&!explanation)return fail('Объясни ответ про мула.',400);
        const previous=await readObject(bucket,key);
        if(previous?.value.submittedAt)return fail('Работа уже отправлена.',409);
        // Preserve distinct saved selections, not keystrokes or repeated autosaves.
        const truncated=previous?.value.truncated??{};
        const changes=answers.map((values,i)=>{
          const old=previous?.value.answers[i]??[];
          const history=previous?.value.changes?.[i]??(old.length?[old]:[]);
          if(!previous?.value.changes&&old.length)truncated[i]=true;
          if(old.join()!==values.join())history.push(values);
          if(history.length>100){history.splice(1,1);truncated[i]=true}
          return history;
        });
        const work={answers,explanation,changes,truncated,...(submit?{submittedAt:new Date().toISOString(),rows}:{})};
        if(!await bucket.put(key,JSON.stringify(work),{onlyIf:headersFor(previous)}))return fail('Работа изменилась. Обнови страницу.',409);
        return json({work});
      }
      const journal=path.match(/^\/api\/(biology|chemistry|physics)\/investigations$/);
      if(journal){
        const subject=journal[1];
        if(!examAccess(user,subject))return fail('Доступ к предмету не открыт.',403);
        const key='investigations/v1/'+subject+'/'+id;
        if(method==='GET')return json(await record(bucket,key)??{index:0,pages:{}});
        if(method!=='POST')return fail('Метод недоступен.',405);
        let input;try{input=await tinyJSON(request)}catch{return fail('Неверные данные.',400)}
        const {index,revision,x,k,fit,points,prediction,essay,answers}=input;
        const series=n=>n===0||n===1;
        const short=(s,n)=>typeof s==='string'&&s.length<=n;
        if(![0,1,2].includes(index)||!Number.isSafeInteger(revision)||revision<0||
          !Number.isFinite(x)||!series(k)||typeof fit!=='boolean'||!short(prediction,600)||!short(essay,1600)||
          !Array.isArray(answers)||answers.length>6||!answers.every(v=>short(v,48))||
          !Array.isArray(points)||points.length>202||!points.every(p=>Array.isArray(p)&&p.length===2&&series(p[0])&&Number.isFinite(p[1]))){
          return fail('Некорректная запись журнала.',400);
        }
        for(let retry=0;retry<5;retry++){
          const existing=await readObject(bucket,key);
          const pages=existing?.value.pages??{};
          if((pages[index]?.revision??0)!==revision)return fail('Этот опыт изменён на другом устройстве. Скопируй свои ответы и обнови страницу.',409);
          pages[index]={revision:revision+1,x,k,fit,points,prediction,essay,answers};
          if(await bucket.put(key,JSON.stringify({pages,index}),{onlyIf:headersFor(existing)}))return json({revision:revision+1});
        }
        return fail('Повтори сохранение.',409);
      }
      const course=courses.get(path);
      if(course){
        if(!permits(user,course.subject,course.exam))return fail('Доступ к предмету не открыт.',403);
        const key=course.prefix+id;
        if(method==='GET')return json({marks:await record(bucket,key)??{}});
        if(method!=='POST')return fail('Метод недоступен.',405);
        let input;try{input=await tinyJSON(request)}catch{return fail('Неверные данные.',400)}
        const {topic,mark,value}=input;
        if(!course.ids.has(topic)||!['studied','reviewed'].includes(mark)||typeof value!=='boolean'){
          return fail('Некорректная отметка.',400);
        }
        for(let retry=0;retry<5;retry++){
          const existing=await readObject(bucket,key);
          const marks=existing?.value??{};
          const next={...marks[topic],[mark]:value};
          if(next.studied||next.reviewed)marks[topic]=next;
          else delete marks[topic];
          if(await bucket.put(key,JSON.stringify(marks),{onlyIf:headersFor(existing)}))return json({topic:next});
        }
        return fail('Не удалось сохранить отметку. Попробуйте ещё раз.',503);
      }
      if(path.startsWith('/api/student/')){
        if(teacher)return fail('Войдите как ученик.',403);
        if(!permits(user,'chemistry','homework')&&!permits(user,'biology','homework'))return fail('Доступ к ДЗ не открыт.',403);
      }
      if(path==='/api/teacher/students/archive'&&method==='POST'){
        let input;try{input=await tinyJSON(request)}catch{return fail('Неверные данные.',400)}
        if(!hexText.test(input.id??'')||typeof input.archive!=='boolean')return fail('Выберите ученика.',400);
        return await setArchived(env,input.id,input.archive)?json({ok:true}):fail('Карточка изменилась. Обновите список.',409);
      }
      if(path==='/api/teacher/students/password'&&method==='POST'){
        let input;try{input=await tinyJSON(request)}catch{return fail('Неверные данные.',400)}
        if(!input||typeof input!=='object')return fail('Неверные данные.',400);
        return assignStudentPassword(env,user,input);
      }
      if(path==='/api/teacher/students/access'&&method==='POST'){
        let input;try{input=await tinyJSON(request)}catch{return fail('Неверные данные.',400)}
        if(input.lesson!=null&&!['systematics','chemistry-table'].includes(input.lesson))return fail('Неизвестный режим.',400);
        const lesson=input.lesson??null;
        const allowed=lesson==='systematics'?['biology']:subjectList(input.subjects);
        if(lesson==='chemistry-table'&&!allowed?.includes('chemistry'))return fail('Сначала отметьте химию.',400);
        if(!allowed||!hexText.test(input.id??''))return fail('Выберите хотя бы один предмет.',400);
        const key=studentPath(input.id);
        for(let retry=0;retry<5;retry++){
          const existing=await readObject(bucket,key);
          if(!existing||existing.value.alias||existing.value.archivedAt)return fail('Ученик не найден.',404);
          const profile={...existing.value,subjects:allowed,lesson};
          if(input.sections!==undefined){
            const sections=normalizeSections(input.sections,allowed);
            if(!sections||lesson)return fail('Проверьте выбранные разделы.',400);
            profile.sections=sections;
            const active=subjectsOf(profile);
            if(active.length===1&&active[0]==='biology'&&sections.biology.length===1&&sections.biology.includes('intro'))profile.lesson='systematics';
            if(active.length===1&&active[0]==='chemistry'&&sections.chemistry.join()===tableSet.join())profile.lesson='chemistry-table';
          }else if(existing.value.sections)return fail('Обновите страницу для настройки разделов.',409);
          if(await bucket.put(key,JSON.stringify(profile),{onlyIf:headersFor(existing),customMetadata:{profile:JSON.stringify(profile)}})){
            return json({profile});
          }
        }
        return fail('Не удалось сохранить доступ. Попробуйте ещё раз.',503);
      }
      if(path==='/api/teacher/students'){
        if(method==='POST'){
          let input;try{input=await tinyJSON(request)}catch{return fail('Неверные данные.',400)}
          const profile=validName(input);
          if(!profile)return fail('Введите имя и фамилию, до 60 букв в каждом поле.',400);
          profile.subjects=subjectList(input.subjects);
          if(!profile.subjects)return fail('Выберите хотя бы один предмет.',400);
          if(!passwordOK(input.password))return fail('Придумайте пароль от 6 до 64 символов без пробелов по краям.',400);
          if(!env.AUTH_SECRET||!env.TEACHER_PASSWORD)return fail('Вход ещё не настроен.',503);
          if(equal(input.password,configuredTeacherPassword(env))||equal(await credentialId(await signer(env),teacherRole,input.password),user.security.value.credential))return fail('Задайте ученику другой пароль.',409);
          const newId=await credentialId(await signer(env),studentRole,input.password);
          const created=await bucket.put(studentPath(newId),JSON.stringify(profile),{
            onlyIf:headersFor(null),customMetadata:{profile:JSON.stringify(profile)}
          });
          return created?json({profile},201):fail('Этот пароль уже используется. Придумайте другой.',409);
        }
        if(method==='GET'){
          const students=[];let cursor;
          do{
            const page=await bucket.list({prefix:'student-account/v1/',limit:250,cursor,include:['customMetadata']});
            for(const item of page.objects)if(item.customMetadata?.profile){
              const profile=JSON.parse(item.customMetadata.profile);
              students.push({...profile,id:item.key.slice('student-account/v1/'.length),subjects:profile.subjects??subjectsOf(profile)});
            }
            cursor=page.truncated?page.cursor:undefined;
          }while(cursor);
          students.sort((a,b)=>(a.lastName+' '+a.firstName).localeCompare(b.lastName+' '+b.firstName,'ru'));
          const archived=students.filter(s=>s.archivedAt);
          return json({students:students.filter(s=>!s.archivedAt),archived});
        }
      }
      if(path==='/api/student/draft'){
        let input=null;
        if(method==='POST'){
          try{input=await tinyJSON(request)}catch{return fail('Неверные данные.',400)}
        }
        const assignment=await resolveJob(bucket,user,input?.assignment??url.searchParams.get('assignment'));
        if(!assignment)return fail('Работа не найдена.',404);
        const key=`draft/v1/${assignment.id}/${id}`;
        if(method==='GET'){
          const answers=await record(bucket,key)??{},comments=await record(bucket,feedbackKey(assignment.id,id))??{};
          if(assignment.id!==metabolism.id)return json({answers,comments});
          for(const q of qs(assignment)){
            if(answers[q.id])answers[q.id]=checkedAnswer(assignment,q,answers[q.id]);
          }
          return json({answers,comments,memo:resultsFor(assignment,answers)?assignment.memo:undefined});
        }
        if(method==='POST'){
          const q=qs(assignment).find(q=>q.id===input.question),a=input.answer;
          if(!q||!a||!Number.isInteger(a.choice)||a.choice<0||a.choice>=q.options.length||
             !Number.isInteger(a.attempts)||a.attempts<1||a.attempts>500||
             !Number.isInteger(a.firstChoice)||a.firstChoice<0||a.firstChoice>=q.options.length||
             ((a.firstChoice===q.answer)!==(a.attempts===1&&a.choice===q.answer))||
             (a.attempts===1&&a.firstChoice!==a.choice))return fail('Некорректный ответ.',400);
          const next={choice:a.choice,attempts:a.attempts,firstChoice:a.firstChoice,correct:a.choice===q.answer};
          for(let retry=0;retry<5;retry++){
            const prior=await readObject(bucket,key);
            const answers=prior?.value??{},old=answers[q.id];
            if(old?.correct||old&&old.attempts>=next.attempts)return json({answer:checkedAnswer(assignment,q,old)});
            if(next.attempts!==(old?.attempts??0)+1||old?.firstChoice!=null&&next.firstChoice!==old.firstChoice)
              return fail('Обнови страницу, чтобы продолжить с последней попытки.',409);
            next.history=[...choiceHistory(old),[next.attempts,next.choice]];
            answers[q.id]=next;
            if(await bucket.put(key,JSON.stringify(answers),{onlyIf:headersFor(prior)}))return json({answer:checkedAnswer(assignment,q,next)});
          }
          return fail('Не удалось сохранить ответ. Попробуйте ещё раз.',503);
        }
      }
      if(path==='/api/student/submission'){
        if(method==='GET'){
          const a=await resolveJob(bucket,user,url.searchParams.get('assignment'));
          if(!a)return fail('Работа не найдена.',404);
          const saved=await record(bucket,`submission/v1/${a.id}/${id}`);
          return json({receipt:saved?.receipt??null,submittedAt:saved?.submittedAt??null});
        }
        if(method==='POST'){
          let input;try{input=await tinyJSON(request)}catch{return fail('Неверные данные.',400)}
          const a=await resolveJob(bucket,user,input.assignment);
          if(!a)return fail('Работа не найдена.',404);
          const key=`submission/v1/${a.id}/${id}`;
          const saved=await record(bucket,key);
          if(saved)return json({receipt:saved.receipt,submittedAt:saved.submittedAt});
          const profile={firstName:user.firstName,lastName:user.lastName};
          const answers=await record(bucket,`draft/v1/${a.id}/${id}`);
          const results=resultsFor(a,answers);
          if(!results)return fail('Сначала зачтите все задания. Если работа обновилась, откройте её заново.',422);
          const receipt=crypto.randomUUID(), submittedAt=new Date().toISOString();
          const submitted={receipt,submittedAt,...profile};
          const meta=JSON.stringify({...submitted,r:results.map(q=>[q.attempts,q.firstChoice])});
          const created=await bucket.put(key,JSON.stringify(submitted),{onlyIf:new Headers({'If-None-Match':'*'}),customMetadata:{report:meta}});
          if(!created){
            const winner=await record(bucket,key);
            return winner?json({receipt:winner.receipt,submittedAt:winner.submittedAt}):fail('Не удалось сохранить работу. Попробуйте ещё раз.',503);
          }
          return json({receipt,submittedAt},201);
        }
      }
      if(path==='/api/teacher/reports'&&method==='GET'){
        const a=await resolveJob(bucket,user,url.searchParams.get('assignment')||catalog.current);
        if(!a)return fail('Работа не найдена.',404);
        return json(await readReports(bucket,a));
      }
      return fail('Не найдено.',404);
    }catch{
      return fail('Сервис временно недоступен. Попробуйте ещё раз.',503);
    }
  }};
}
