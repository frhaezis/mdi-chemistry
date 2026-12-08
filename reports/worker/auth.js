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
  if(!equal(proof,await mac(key,'session:'+role+':'+id+':'+expires)))return null;
  if(role===teacherRole){
    const password=configuredTeacherPassword(env);
    if(!passwordOK(password)||!equal(id,await credentialId(key,teacherRole,password)))return null;
    return {id,teacher:true};
  }
  const account=await readObject(env.BUCKET,studentPath(id));
  return account?{id,teacher:false,...account.value}:null;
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
  if(path!=='/api/auth/login')return fail('Не найдено.',404);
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
  const id=await credentialId(key,role,password);
  const ok=role===teacherRole?equal(id,await credentialId(key,teacherRole,teacherPassword)):!!(await bucket.head(studentPath(id)));
  if(!ok)return fail('Проверьте выбранную роль и пароль.',401);
  const expires=String(seconds()+sessionLife);
  const proof=await mac(key,'session:'+role+':'+id+':'+expires);
  return decorated(json({ok:true}),[role,id,expires,proof].join('.'),sessionLife);
}
