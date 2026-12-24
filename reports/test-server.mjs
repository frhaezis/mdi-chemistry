import http from 'node:http';
import {Readable} from 'node:stream';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
const pages=process.argv.includes('--pages');
const pagesR2=process.argv.includes('--pages-r2');
const {default:worker}=await import(pagesR2?'./dist/pages-r2/_worker.js':pages?'./dist/pages/_worker.js':'./dist/server/index.js');
const db=pages?(await import('./cloudflare/sqlite.mjs')).sqliteD1():undefined;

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
if(process.env.TEST_HOMEWORK_DRAFT_JSON){
  const store=pages?(await import('./cloudflare/d1.js')).d1Bucket(db):bucket;
  await store.put('teacher/homework/bond-02',process.env.TEST_HOMEWORK_DRAFT_JSON);
}
const pagesAssets={async fetch(request){
  const path=new URL(request.url).pathname;
  if(!(/^\/newyear2027\/pdf-renderer\/pdf(?:\.worker)?\.min\.mjs$/.test(path)||/^\/shared\/cells\/(?:cell-v2|cell-lod|mito-cell|mito-v2|golgi|er|nucleus|segmented)\.bin$/.test(path)||/^\/physics\/earth\/(?:images|cosmos)\/[a-z0-9-]+\.(?:webp|jpg)$/.test(path)))return new Response(null,{status:404});
  const dir=pagesR2?'pages-r2':'pages';
  try {
    const file=await readFile(new URL('./dist/'+dir+path,import.meta.url));
    return new Response(request.method==='HEAD'?null:file,{headers:{'Content-Type':path.endsWith('.mjs')?'text/javascript; charset=utf-8':path.endsWith('.bin')?'application/octet-stream':path.endsWith('.jpg')?'image/jpeg':'image/webp'}});
  }catch{return new Response(null,{status:404})}
}};
const server=http.createServer(async(req,res)=>{
  try{
    const method=req.method;
    const body=['GET','HEAD'].includes(method)?undefined:Readable.toWeb(req);
    const request=new Request('http://'+req.headers.host+req.url,{method,headers:req.headers,body,duplex:'half'});
    const response=await worker.fetch(request,{ASSETS:pagesAssets,BUCKET:bucket,DB:db,AUTH_SECRET:'test-only-key',TEACHER_PASSWORD:'teacher-test-90\n'});
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  }catch(error){res.writeHead(500).end(String(error))}
});
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
