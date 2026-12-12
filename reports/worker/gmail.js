// Workers TCP sockets, implicit TLS only. No user-controlled relay, headers or subject.
async function gmailDelivery(env,to,subject,text){
  const from=emailAddress(env.TEACHER_EMAIL);
  const password=env.GMAIL_APP_PASSWORD.replace(/\s/g,'');
  if(!from||!password||!to||to!==emailAddress(to))return false;
  const {connect}=await import('cloudflare:sockets');
  const socket=connect({hostname:'smtp.gmail.com',port:465},{secureTransport:'on'});
  socket.closed.catch(()=>{});
  const reader=socket.readable.getReader(),writer=socket.writable.getWriter();
  const utf8=s=>btoa(String.fromCharCode(...encode.encode(s)));
  const decoder=new TextDecoder();
  let buffer='',timer;
  const expect=async code=>{
    for(let i=0;i<80;i++){
      while(!buffer.includes('\r\n')){
        const {value,done}=await reader.read();
        if(done||buffer.length>16384)throw Error('SMTP truncated');
        buffer+=decoder.decode(value,{stream:true});
      }
      const end=buffer.indexOf('\r\n'),line=buffer.slice(0,end);
      buffer=buffer.slice(end+2);
      if(line.slice(0,3)!==String(code))throw Error('SMTP rejected');
      if(line[3]!=='-')return;
    }
    throw Error('SMTP invalid');
  };
  const command=async (line,code)=>{
    await writer.write(encode.encode(line+'\r\n'));
    await expect(code);
  };
  async function send(){
    await expect(220);
    await command('EHLO [127.0.0.1]',250);
    await command('AUTH PLAIN '+utf8('\0'+from+'\0'+password),235);
    await command('MAIL FROM:<'+from+'>',250);
    await command('RCPT TO:<'+to+'>',250);
    await command('DATA',354);
    await command([
      'From: science_sicktion <'+from+'>','To: <'+to+'>',
      'Date: '+new Date().toUTCString(),
      'Message-ID: <'+crypto.randomUUID()+'@'+from.split('@')[1]+'>',
      'Subject: science_sicktion =?UTF-8?B?'+utf8(subject)+'?=',
      'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64','',...utf8(text).match(/.{1,76}/g),'.'
    ].join('\r\n'),250);
    return true;
  }
  try{
    return await Promise.race([send(),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('SMTP timeout')),12000);
    })]);
  }finally{
    clearTimeout(timer);
    socket.close().catch(()=>{});
  }
}
