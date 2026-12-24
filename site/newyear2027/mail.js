'use strict';
const form=document.getElementById('mailForm');
const statusLine=document.getElementById('mailStatus');
const submit=form.querySelector('button');
let id=crypto.randomUUID();
form.addEventListener('input',()=>{id=crypto.randomUUID();});
form.addEventListener('submit',async event=>{
 event.preventDefault();
 const message=form.elements.message.value.trim();
 const name=form.elements.signature.value.trim();
 if(!message){statusLine.textContent='Напишите пожелание.';return;}
 submit.disabled=true;
 statusLine.textContent='Отправляем письмо…';
 try{
  const response=await fetch('../api/newyear2027/mail',{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,message,name})
  });
  const result=await response.json();
  if(!response.ok)throw new Error(result.error||'Письмо не отправилось.');
  form.hidden=true;
  document.getElementById('mailHint').hidden=true;
  statusLine.textContent='Письмо отправлено!';
 }catch(error){statusLine.textContent=error.message==='Failed to fetch'?'Нет связи. Попробуйте отправить письмо ещё раз.':error.message;}
 finally{submit.disabled=false;}
});
