import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
export function connect(target,options){
  assert.deepEqual(target,{hostname:'smtp.gmail.com',port:465});
  assert.equal(options.secureTransport,'on');
  let stream,to,step=0;
  const reply=s=>stream.enqueue(new TextEncoder().encode(s+'\r\n'));
  const readable=new ReadableStream({start(c){stream=c;reply('220 test')}});
  const writable=new WritableStream({write(bytes){
    const line=new TextDecoder().decode(bytes);
    switch(step++){
      case 0:assert.match(line,/^EHLO /);reply('250-test\r\n250 AUTH PLAIN');break;
      case 1:assert.equal(line,'AUTH PLAIN '+Buffer.from('\0teacher@example.org\0fakepassword').toString('base64')+'\r\n');reply('235 ok');break;
      case 2:assert.equal(line,'MAIL FROM:<teacher@example.org>\r\n');reply('250 ok');break;
      case 3:to=line.match(/^RCPT TO:<(.+)>\r\n/)[1];reply('250 ok');break;
      case 4:assert.equal(line,'DATA\r\n');reply('354 go');break;
      case 5:{
        assert.ok(line.endsWith('\r\n.\r\n'));
        const body=Buffer.from(line.split('\r\n\r\n')[1],'base64').toString();
        writeFileSync(process.env.TEST_MAILBOX,to+' '+body.match(/\d{8}/)[0]);
        reply('250 accepted');break;
      }
    }
  }});
  return {readable,writable,closed:Promise.resolve(),close:async()=>stream.close()};
}
