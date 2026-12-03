import {readFile,mkdir,writeFile,readdir,copyFile} from 'node:fs/promises';
import {join,dirname,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=dirname(fileURLToPath(import.meta.url));
const site=join(root,'../site');
const dist=join(root,'dist');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.md':'text/plain; charset=utf-8'};
const assets={};
async function walk(path,prefix=''){
  for(const x of await readdir(path,{withFileTypes:true})){
    if(x.isDirectory())await walk(join(path,x.name),prefix+'/'+x.name);
    else if(types[extname(x.name)])assets[prefix+'/'+x.name]={type:types[extname(x.name)],body:await readFile(join(path,x.name),'utf8')};
  }
}
await walk(site);
assets['/data/service.json']={type:types['.json'],body:JSON.stringify({mode:'hosted'})};
const auth=await readFile(join(root,'worker/auth.js'),'utf8');
const worker=await readFile(join(root,'worker/api.js'),'utf8');
await mkdir(join(dist,'server'),{recursive:true});
await mkdir(join(dist,'.openai'),{recursive:true});
await copyFile(join(root,'../.openai/hosting.json'),join(dist,'.openai/hosting.json'));
await writeFile(join(dist,'server/index.js'),auth+'\n'+worker+'\nconst assets = '+JSON.stringify(assets)+';\nexport default application(assets, JSON.parse(assets["/data/homework.json"].body));\n');
