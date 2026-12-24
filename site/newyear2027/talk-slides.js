import {getDocument,GlobalWorkerOptions} from './pdf-renderer/pdf.min.mjs';

GlobalWorkerOptions.workerSrc=new URL('./pdf-renderer/pdf.worker.min.mjs',import.meta.url).href;
const documents=new Map();

export async function load(deck,file){
 const task=getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useSystemFonts:true,
  disableFontFace:false,stopAtErrors:true});
 const document=await task.promise;
 if(document.numPages<1||document.numPages>200){
  await document.destroy();
  throw new Error('В PDF должно быть от 1 до 200 слайдов.');
 }
 const previous=documents.get(deck);
 documents.set(deck,document);
 if(previous)await previous.destroy();
 return document.numPages;
}

export function count(deck){return documents.get(deck)?.numPages??0;}

export async function render(deck,number,target){
 const document=documents.get(deck);
 if(!document)return;
 const page=await document.getPage(Math.min(document.numPages,number));
 if(!target.isConnected)return;
 const original=page.getViewport({scale:1});
 const bounds=target.getBoundingClientRect();
 const scale=Math.min(bounds.width/original.width,bounds.height/original.height)*Math.min(devicePixelRatio||1,2);
 const viewport=page.getViewport({scale});
 const canvas=target.ownerDocument.createElement('canvas');
 canvas.width=Math.ceil(viewport.width);
 canvas.height=Math.ceil(viewport.height);
 await page.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport}).promise;
 if(target.isConnected)target.replaceChildren(canvas);
}
