import {readFile,mkdir,writeFile,readdir,copyFile,rm,stat} from 'node:fs/promises';
import {join,dirname,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {branches as physicsBranches} from '../site/physics-labs.js';
import {cases as livingCases} from '../site/biology-oge-living.js';
import {homeworkSummary} from './homework-summary.mjs';
const root=dirname(fileURLToPath(import.meta.url));
const site=join(root,'../site');
const dist=join(root,'dist');
const types={'.txt':'text/plain; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.md':'text/plain; charset=utf-8'};
const binaryTypes={'.bin':'application/octet-stream','.jpg':'image/jpeg','.webp':'image/webp'};
const pagesR2=process.argv.includes('--pages-r2');
const pagesDir=pagesR2?'pages-r2':process.argv.includes('--pages')?'pages':null;
const assets={};
const offlineFiles=[];
const offlineHash=createHash('sha256');
async function walk(path,prefix=''){
  for(const x of await readdir(path,{withFileTypes:true})){
    if(x.isDirectory())await walk(join(path,x.name),prefix+'/'+x.name);
    else{
      const ext=extname(x.name),key=prefix+'/'+x.name;
      const atlas=/^\/(?:physics\/earth|shared|engine)\//.test(key)||/^\/[^/]+\.(?:js|css)$/.test(key);
      const holiday=/^\/newyear2027\/(?!mail(?:\.|\/))/.test(key);
      if((atlas||holiday||key==='/newyear2027/mail-qr.svg')&&(types[ext]||binaryTypes[ext])&&(ext!=='.html'||['/newyear2027/index.html','/physics/earth/scene.html'].includes(key))){
        const file=join(path,x.name);
        offlineHash.update(key).update(await readFile(file));
        const optional=/^\/physics\/earth\/(?:images|cosmos)\//.test(key)&&
          !/^\/physics\/earth\/images\/(?:day\.jpg|night\.jpg|terrain\.jpg|klamath-|needle-|leaflet-(?:forest|ocean|australia|taiga|magadi)|magadi(?:-|\.)|map-magadi-|relief-magadi\.|taiga(?:-|\.)|map-taiga-|relief-taiga\.|australia(?:-|\.)|hyphae\.|map-australia-|relief-australia\.|bloom\.|ocean-|plankton\.|crowns\.|arms\.|fans\.|spurs\.|hills\.|woods\.|branch\.|atlas-4-)/.test(key);
        offlineFiles.push({path:key==='/newyear2027/index.html'?'/newyear2027/':key,bytes:(await stat(file)).size,optional});
      }
      // Serve the large Earth and space textures as Pages assets, outside the Worker bundle.
      if(pagesDir&&prefix==='/newyear2027/pdf-renderer'&&ext==='.mjs'){
        const target=join(dist,pagesDir,prefix);
        await mkdir(target,{recursive:true});
        await copyFile(join(path,x.name),join(target,x.name));
        continue;
      }
      if(pagesDir && (/^\/shared\/cells\/(?:cell-v2|cell-lod|mito-cell|mito-v2|golgi|er|nucleus|segmented)\.bin$/.test(key) || prefix==='/physics/earth/images' || prefix==='/physics/earth/cosmos') && binaryTypes[ext]){
        const target=join(dist,pagesDir,prefix);
        await mkdir(target,{recursive:true});
        await copyFile(join(path,x.name),join(target,x.name));
        continue;
      }
      if(types[ext])assets[key]={type:types[ext],body:await readFile(join(path,x.name),'utf8')};
      else if(binaryTypes[ext])assets[key]={type:binaryTypes[ext],base64:await readFile(join(path,x.name),'base64')};
    }
  }
}
// The same checkout may have built earlier locations of the cell meshes
// and atlas. Never include retired assets in a subsequent Pages package.
if(pagesDir){
  for(const tree of ['physics','shared/cells'])await rm(join(dist,pagesDir,tree),{recursive:true,force:true});
}
await walk(site);
assets['/newyear2027/offline-manifest.json']={type:types['.json'],body:JSON.stringify({
  version:offlineHash.digest('hex').slice(0,16),files:offlineFiles
})};
const publicDomain=(await readFile(join(root,'pages-domain.txt'),'utf8')).trim();
if(!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(publicDomain))throw Error("Invalid public domain");
const about=assets['/about/index.html'];
about.body=about.body.replaceAll('https://mdi-elements.pages.dev/about/', 'https://'+publicDomain+'/about/');
assets['/data/physics-atlas-topics.json']={type:types['.json'],body:JSON.stringify(
  physicsBranches.map(([title,models])=>({title,topics:models.map(({id,title})=>[id,title])})))};

const preview=homeworkSummary(JSON.parse(assets['/data/homework.json'].body));
assets['/data/homework-summary.json']={type:types['.json'],body:JSON.stringify(preview)};
assets['/data/service.json']={type:types['.json'],body:JSON.stringify({mode:'hosted'})};
const auth=await readFile(join(root,'worker/auth.js'),'utf8');
const worker=assets['/access.js'].body.replace(/^export /gm,'')+'\n'+await readFile(join(root,'worker/api.js'),'utf8')+'\n'+await readFile(join(root,'worker/journal.js'),'utf8')+'\n'+await readFile(join(root,'worker/admission.js'),'utf8');
const firstLesson=JSON.stringify(livingCases.slice(0,5).map(c=>({title:c.title,prompt:c.prompt,reason:c.reason,options:c.options,answer:[].concat(c.answer)})));
const metabolism=JSON.stringify(JSON.parse(await readFile(join(root,'worker/metabolism.json'),'utf8')));
const source='const metabolism='+metabolism+';\nconst firstLesson='+firstLesson+';\n'+(await readFile(join(root,'worker/gmail.js'),'utf8'))+'\n'+auth+'\n'+worker+'\nconst assets = '+JSON.stringify(assets)+';\n';
const app='application(assets, JSON.parse(assets["/data/homework.json"].body))';
if(pagesDir){
  const dir=join(dist,pagesDir);
  const storage=pagesR2?'':await readFile(join(root,'cloudflare/d1.js'),'utf8');
  const bucket=pagesR2?'env.BUCKET':'env.DB?d1Bucket(env.DB):null';
  await mkdir(dir,{recursive:true});
  await writeFile(join(dir,'_worker.js'),source+storage+'\nconst deployed='+app+';\n'+
    `export default {fetch(request,env){return deployed.fetch(request,{ASSETS:env.ASSETS,BUCKET:${bucket},AUTH_SECRET:env.AUTH_SECRET,TEACHER_PASSWORD:env.TEACHER_PASSWORD,TEACHER_EMAIL:env.TEACHER_EMAIL,GMAIL_APP_PASSWORD:env.GMAIL_APP_PASSWORD})}};\n`);
  await writeFile(join(dir,'_routes.json'),JSON.stringify({version:1,include:['/*'],exclude:[]}));
  await copyFile(join(root,'cloudflare/fallback.html'),join(dir,'index.html'));
}else{
  await mkdir(join(dist,'server'),{recursive:true});
  await mkdir(join(dist,'.openai'),{recursive:true});
  await copyFile(join(root,'../.openai/hosting.json'),join(dist,'.openai/hosting.json'));
  await writeFile(join(dist,'server/index.js'),source+'export default '+app+';\n');
}
