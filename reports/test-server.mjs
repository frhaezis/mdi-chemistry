import http from 'node:http';
import {Readable} from 'node:stream';
import {randomUUID} from 'node:crypto';
import worker from './dist/server/index.js';

const data=new Map();
const matches=(headers,etag)=>!headers||(
  (!headers.has('if-none-match')||headers.get('if-none-match')!=='*'||!etag)&&
  (!headers.has('if-match')||headers.get('if-match')===etag)
);
const bucket={
  async head(key){return data.get(key)?.meta??null},
  async get(key){const item=data.get(key);return item?{...item.meta,json:async()=>JSON.parse(item.content)}:null},
  async put(key,content,options={}){
    if(!matches(options.onlyIf,data.get(key)?.meta.httpEtag))return null;
    const meta={key,httpEtag:JSON.stringify(randomUUID()),customMetadata:options.customMetadata};
    data.set(key,{meta,content});return meta;
  },
  async list({prefix,limit=250,cursor='0'}){
    const rows=[...data.values()].filter(x=>x.meta.key.startsWith(prefix)), offset=Number(cursor);
    return {objects:rows.slice(offset,offset+limit).map(x=>x.meta),truncated:offset+limit<rows.length,cursor:String(offset+limit)};
  }
};
const server=http.createServer(async(req,res)=>{
  try{
    const method=req.method;
    const body=['GET','HEAD'].includes(method)?undefined:Readable.toWeb(req);
    const request=new Request('http://'+req.headers.host+req.url,{method,headers:req.headers,body,duplex:'half'});
    const response=await worker.fetch(request,{BUCKET:bucket,AUTH_SECRET:'test-only-key',TEACHER_PASSWORD:'teacher-test-90'});
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  }catch(error){res.writeHead(500).end(String(error))}
});
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
