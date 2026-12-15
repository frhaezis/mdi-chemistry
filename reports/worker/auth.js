const sessionCookie='__Host-elementarium-session';
const encode=new TextEncoder();
const sessionLife=10*24*60*60;
const seconds=()=>Math.floor(Date.now()/1000);
const b64url=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
const hexText=/^[a-zA-Z0-9_-]{43}$/;
const teacherRole='teacher', studentRole='student';
const passwordOK=p=>typeof p==='string'&&p.length>=6&&p.length<=64&&p.trim()===p&&!/[\p{Cc}]/u.test(p);
const configuredTeacherPassword=env=>typeof env.TEACHER_PASSWORD==='string'?env.TEACHER_PASSWORD.trim():'';
function equal(a,b){
  if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;
  let different=0;for(let i=0;i<a.length;i++)different|=a.charCodeAt(i)^b.charCodeAt(i);
  return different===0;
}
async function signer(env){
  return crypto.subtle.importKey('raw',encode.encode(env.AUTH_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
}
async function mac(key,value){
  return b64url(await crypto.subtle.sign('HMAC',key,encode.encode(value)));
}
const credentialId=(key,role,pass)=>mac(key,'credential:'+role+':'+pass);
const studentPath=id=>'student-account/v1/'+id;
function cookie(value,maxAge){
  return `${sessionCookie}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}
function decorated(res,value,maxAge){
  const headers=new Headers(res.headers);headers.append('Set-Cookie',cookie(value,maxAge));
  return new Response(res.body,{status:res.status,headers});
}
async function currentUser(request,env){
  if(!env.AUTH_SECRET||!env.BUCKET)return null;
  const raw=request.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(sessionCookie+'='))?.slice(sessionCookie.length+1);
  if(!raw||raw.length>200)return null;
  const [role,id,expires,proof,...other]=raw.split('.');
  if(other.length||![teacherRole,studentRole].includes(role)||!hexText.test(id)||!/^\d{10}$/.test(expires)||!hexText.test(proof??'')||Number(expires)<=seconds())return null;
  const key=await signer(env);
  if(!hexText.test(proof))return null;
  const owner=role===teacherRole?await teacherId(key,env):id;
  if(!owner)return null;
  const state=await securityState(env,role,owner);
  if(!equal(proof,await sessionProof(key,role,id,expires,state.value.version)))return null;
  if(role===teacherRole)return equal(id,owner)?{id,teacher:true,security:state}:null;
  const account=await readObject(env.BUCKET,studentPath(id));
  return account&&!account.value.alias&&!account.value.archivedAt?{id,teacher:false,...account.value,security:state}:null;
}
async function readObject(bucket,path){
  const obj=await bucket.get(path);
  return obj?{value:await obj.json(),etag:obj.httpEtag??'"'+obj.etag+'"'}:null;
}
const headersFor=(previous)=>new Headers(previous?{'If-Match':previous.etag}:{'If-None-Match':'*'});
async function bump(bucket,path,max){
  for(let retry=0;retry<5;retry++){
    const prev=await readObject(bucket,path);
    if((prev?.value.count??0)>=max)return false;
    const value=JSON.stringify({count:(prev?.value.count??0)+1});
    if(await bucket.put(path,value,{onlyIf:headersFor(prev)}))return true;
  }
  return false;
}
async function passwordAuth(request,env,path,input,json,fail){
  if(path==='/api/auth/logout')return decorated(json({ok:true}),'',0);
  if(path!=='/api/auth/login')return securityAction(request,env,path,input);
  const {role,password}=input;
  if(![studentRole,teacherRole].includes(role)||!passwordOK(password))return fail('Проверьте выбранную роль и пароль.',401);
  const teacherPassword=configuredTeacherPassword(env);
  if(!env.AUTH_SECRET||!env.BUCKET||(role===teacherRole&&!passwordOK(teacherPassword))){
    console.warn('Authentication configuration unavailable', {
      authSecretConfigured:Boolean(env.AUTH_SECRET), storageConfigured:Boolean(env.BUCKET),
      teacherPasswordValid:passwordOK(teacherPassword)
    });
    return fail('Вход пока недоступен. Сообщите об этом преподавателю.',503);
  }
  const key=await signer(env), bucket=env.BUCKET;
  const ip=await mac(key,'ip:'+(request.headers.get('cf-connecting-ip')||'shared'));
  const slot=Math.floor(seconds()/900);
  const limitKey=`auth/rates/${slot}/${role}/${ip}`, limit=role===teacherRole?16:100;
  const reserved=await bump(bucket,limitKey,limit);
  if(!reserved)return fail('Слишком много попыток. Попробуйте через 15 минут.',429);
  const credential=await credentialId(key,role,password);
  const entry=role===studentRole?await readObject(bucket,studentPath(credential)):null;
  const id=role===teacherRole?await teacherId(key,env):entry?.value.alias||credential;
  const state=await securityState(env,role,id);
  const profile=entry?.value.alias?await record(bucket,studentPath(id)):entry?.value;
  if((role===studentRole&&(!profile||profile.alias||profile.archivedAt))||!equal(credential,state.value.credential))return fail('Проверьте выбранную роль и пароль.',401);
  const expires=String(seconds()+sessionLife);
  const proof=await sessionProof(key,role,id,expires,state.value.version);
  return decorated(json({ok:true}),[role,id,expires,proof].join('.'),sessionLife);
}

// Credentials rotate independently of the stable owner used by journals and reports.
const teacherId=(key,env)=>passwordOK(configuredTeacherPassword(env))?credentialId(key,teacherRole,configuredTeacherPassword(env)):null;
const sessionProof=(key,role,id,expires,version)=>mac(key,'session:'+role+':'+id+':'+expires+(version?':'+version:''));
const emailAddress=value=>{
  const address=typeof value==='string'?value.trim().toLowerCase():'';
  return address.length<=254&&/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(address)?address:'';
};
async function securityState(env,role,id){
  const path='auth/security/v1/'+role+'/'+id;
  const previous=await readObject(env.BUCKET,path);
  const value=previous?.value??{credential:id};
  return {value,save:()=>env.BUCKET.put(path,JSON.stringify(value),{onlyIf:headersFor(previous)})};
}
const mailReady=env=>Boolean(env.GMAIL_APP_PASSWORD&&emailAddress(env.TEACHER_EMAIL));
async function mailCode(env,to,code,reset){
  const purpose=reset?'Смена пароля':'Подтверждение почты';
  const text=purpose+' в science_sicktion. Код на 10 минут: '+code+'. Никому его не сообщайте. Если вы ничего не запрашивали, проигнорируйте письмо.';
  try{return await gmailDelivery(env,to,purpose,text)}
  catch{console.warn('Recovery mail delivery failed');return false}
}
async function securityAction(request,env,path,input){
  const op=path.slice('/api/auth/'.length);
  if(!['security','change','bind','verify','recover','reset'].includes(op))return fail('Не найдено.',404);
  if(!env.BUCKET||!env.AUTH_SECRET)return fail('Сервис недоступен.',503);
  const publicFlow=op==='recover'||op==='reset';
  const user=publicFlow?null:await currentUser(request,env);
  if(!publicFlow&&!user)return fail('Войдите заново.',401);
  const role=publicFlow?input.role:user.teacher?teacherRole:studentRole;
  if(![studentRole,teacherRole].includes(role))return fail('Выберите роль.',400);
  const bucket=env.BUCKET,key=await signer(env);
  const teacher=role===teacherRole;
  const address=emailAddress(input.email);
  const emailKey=mail=>mac(key,'mail:'+role+':'+mail);
  const digest=await emailKey(address);
  const fallback=teacher&&emailAddress(env.TEACHER_EMAIL)?await emailKey(emailAddress(env.TEACHER_EMAIL)):null;
  if(op==='security')return json({bound:Boolean(user.security.value.email||fallback),enabled:mailReady(env)});
  const slot=Math.floor(seconds()/900);
  const ip=await mac(key,'ip:'+(request.headers.get('cf-connecting-ip')||'shared'));
  const limited=()=>fail('Слишком много попыток. Попробуйте через 15 минут.',429);
  if(!await bump(bucket,'auth/security-rate/'+slot+'/'+ip+'/'+op,30))return limited();
  const sending=op==='recover'||op==='bind';
  if(sending&&!mailReady(env))return fail('Отправка писем ещё не подключена.',503);
  if(op!=='change'&&!address)return fail('Проверьте адрес почты.',400);
  const neutral=()=>json({ok:true});
  const invalid=()=>fail('Код неверный или устарел. Проверьте адрес и роль.',400);
  if(sending&&!await bump(bucket,'auth/mail-rate/'+slot+'/'+digest,3))return publicFlow?neutral():limited();
  const index='auth/address/v1/'+digest;
  const entry=!teacher&&op!=='change'?await readObject(bucket,index):null;
  const id=user?.id??(teacher?await teacherId(key,env):entry?.value.owner);
  const state=user?.security??(id&&await securityState(env,role,id));
  if(publicFlow&&(!state||!equal(state.value.email||fallback,digest)))return sending?neutral():invalid();
  if(publicFlow&&!teacher&&(await record(bucket,studentPath(id)))?.archivedAt)return sending?neutral():invalid();
  const data=state.value;
  if(op==='change'||op==='bind'){
    if(!passwordOK(input.password)||!equal(data.credential,await credentialId(key,role,input.password)))return fail('Проверьте текущий пароль.',400);
  }
  const purpose=publicFlow?'recovery':'binding';
  const proof=code=>mac(key,[purpose,role,id,digest,code].join(':'));
  const conflict=()=>fail('Данные изменились. Повторите действие.',409);
  if(sending){
    if(!publicFlow&&entry&&entry.value.owner!==id)return fail('Этот адрес нельзя привязать. Используйте другой.',409);
    const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%100000000).padStart(8,'0');
    data[purpose]={hash:await proof(code),expires:seconds()+600,remaining:5};
    if(!await state.save())return publicFlow?neutral():conflict();
    const sent=await mailCode(env,address,code,publicFlow);
    return sent||publicFlow?neutral():fail('Не удалось отправить письмо. Повторите позже.',503);
  }
  if(op!=='change'){
    const challenge=data[purpose];
    if(!challenge||challenge.expires<=seconds()||challenge.remaining<=0)return invalid();
    if(typeof input.code!=='string'||!/^\d{8}$/.test(input.code)||!equal(challenge.hash,await proof(input.code))){
      challenge.remaining--;await state.save();return invalid();
    }
    if(op==='verify'){
      if(!teacher){
        if(entry&&entry.value.owner!==id)return conflict();
        if(!entry&&!await bucket.put(index,JSON.stringify({owner:id}),{onlyIf:headersFor(null)}))return conflict();
      }
      data.email=digest;delete data.binding;delete data.recovery;
      return await state.save()?neutral():conflict();
    }
  }
  const error=await rotatePassword(bucket,key,role,id,state,input.newPassword);
  if(error)return error;
  return decorated(neutral(),'',0);
}

async function rotatePassword(bucket,key,role,id,state,next){
  const data=state.value,teacher=role===teacherRole;
  if(!passwordOK(next)||next.length<10)return fail('Нужны 10–64 символа без пробелов по краям.',400);
  const credential=await credentialId(key,role,next);
  if(equal(credential,data.credential))return fail('Новый пароль должен отличаться от текущего.',400);
  if(!teacher){
    // Reserve the login atomically. Aliases never carry a profile or grant access by themselves.
    const path=studentPath(credential);
    const saved=await bucket.put(path,JSON.stringify({alias:id}),{onlyIf:headersFor(null)});
    if(!saved)return fail('Выберите другой пароль.',409);
  }
  data.credential=credential;data.version=crypto.randomUUID();
  delete data.binding;delete data.recovery;
  if(!await state.save())return fail('Данные изменились. Повторите действие.',409);
  return null;
}
async function assignStudentPassword(env,teacher,input){
  const key=await signer(env),bucket=env.BUCKET;
  if(!await bump(bucket,'auth/teacher-confirm/'+Math.floor(seconds()/900),16))return fail('Повторите через 15 минут.',429);
  if(!passwordOK(input.password)||!equal(await credentialId(key,teacherRole,input.password),teacher.security.value.credential)){
    return fail('Проверьте пароль учителя.',400);
  }
  if(typeof input.id!=='string'||!hexText.test(input.id))return fail('Выберите ученика.',400);
  const account=await readObject(bucket,studentPath(input.id));
  if(!account||account.value.alias||account.value.archivedAt)return fail('Ученик не найден.',404);
  if(equal(input.newPassword,input.password)||equal(input.newPassword,configuredTeacherPassword(env)))return fail('Выберите другой пароль для ученика.',400);
  const state=await securityState(env,studentRole,input.id);
  const error=await rotatePassword(bucket,key,studentRole,input.id,state,input.newPassword);
  return error||json({ok:true});
}
