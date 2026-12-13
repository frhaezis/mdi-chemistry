import {svg} from './substance-ui.js';

export function examFigure(subject,id){
 const key=subject==='biology'?([5,6,24].includes(id)?'cell':[9,10].includes(id)?'flower':[13,14].includes(id)?'heart':''):
   subject==='physics'?({1:'velocity',5:'wave',19:'meter'})[id]:'';
 if(!key)return;
 const title={cell:'Клетка в разрезе. Метки 1, 2 и 3.',heart:'Камеры сердца. Правая половина сердца слева на схеме.',flower:'Продольный разрез цветка',velocity:'Скорость в зависимости от времени',wave:'Координата в зависимости от времени',meter:'Шкала вольтметра от 2 до 3 В'}[key];
 const g=svg('svg',{viewBox:'0 0 360 202',role:'img','aria-label':title,class:'eg-figure'});
 const line=(d,stroke='#91cde9',w=2,fill='none')=>g.append(svg('path',{d,stroke,fill,'stroke-width':w,'stroke-linecap':'round','stroke-linejoin':'round'}));
 const circle=(cx,cy,r,fill,stroke='#c3edff')=>g.append(svg('circle',{cx,cy,r,fill,stroke}));
 function label(x,y,t,color='#ecf7ff'){
   const el=svg('text',{x,y,fill:color,'text-anchor':'middle','font-size':15,'font-weight':600});
   el.textContent=t;g.append(el);
 }
 const mark=(x,y,n)=>{circle(x,y,13,'#152236');label(x,y+5,n)};
 if(key==='cell'){
   line('M36 116C12 28 110 9 189 15S329 32 327 100S255 189 162 185S48 166 36 116Z','#72d9c7',4,'#19404b');
   circle(117,95,52,'#494768','#dab9f2');circle(117,95,47,'#413858','#ba96d2');
   circle(130,100,16,'#a579a1');
   line('M186 61C188 20 285 25 297 59C307 96 186 112 186 61Z','#fac18b',3,'#693e36');
   line('M194 61 C194 53 198 47 203 48 C208 49 202 72 211 72 C220 72 212 42 220 42 C230 42 221 76 231 76 C242 76 231 42 241 42 C251 42 242 74 251 74 C261 74 251 44 260 45 C268 46 264 67 272 67 C278 67 275 54 281 53 Q295 62 278 72 Q249 89 211 79 Q195 76 194 61Z','#ffcf98',3);
   for(let i=0;i<5;i++)line('M194 '+(111+i*10)+'q36 22 85 1','#90c7fb',6);
   for(const [x,y] of [[288,130],[183,142],[281,160],[191,164],[303,121]])circle(x,y,4,'#659fcf');
   line('M53 53L91 79M308 24L278 44M311 163L267 147');
   mark(48,49,1);mark(313,21,2);mark(315,165,3);
 }else if(key==='flower'){
   for(const f of [false,true]){
     const x=g.childNodes.length;
     line('M177 169Q64 162 49 59Q106 39 177 169Z','#e7aada',2,'#733e65');
     line('M169 166Q114 111 120 76','#fdce83',4);
     line('M118 83Q99 82 106 54Q117 37 125 55Q139 84 118 83Z','#ffd487',2,'#cd843b');
     if(f)for(const e of [...g.childNodes].slice(x))e.setAttribute('transform','translate(360 0) scale(-1 1)');
   }
   line('M180 193V165','#81c9a1',12);
   line('M173 113V44Q137 39 155 26Q170 20 180 32Q205 14 211 32Q211 43 187 44V113C240 165 186 187 157 164Q138 144 173 113Z','#acf0b3',3,'#27634b');
   for(const [x,y] of [[173,133],[189,141],[173,153]])circle(x,y,5,'#dcdf90');
   line('M137 20L156 30M80 48L108 61M252 157L206 147');
   mark(126,18,1);mark(72,43,2);mark(265,159,3);
 }else if(key==='heart'){
   line('M100 18V58M83 171V72H115M115 113V31H154','#64baff',10);
   line('M301 53H233M302 72H231M214 124V34Q218 9 266 22','#fc999a',10);
   line('M177 46Q94 11 89 71Q85 95 120 93H177Z','#8bd5ff',2,'#214772');
   line('M184 46Q265 24 265 71Q264 94 241 93H184Z','#ffaba6',2,'#712f47');
   line('M176 100H94Q110 171 193 184Z','#8bd5ff',3,'#214772');
   line('M185 102L202 183Q260 172 263 102Z','#f99887',8,'#712f47');
   for(const [x,y,n] of [[139,67,1],[224,67,2],[145,131,3],[219,131,4]])mark(x,y,n);
   label(42,46,'ПРАВО');label(312,108,'ЛЕВО');
 }else if(key==='meter'){
   line('M52 108H308');
   for(let i=0;i<=5;i++)line('M'+(52+i*51.2)+' 108v-22');
   label(52,75,'2');label(308,75,'3');label(180,46,'В');
   line('M180 178L205.6 109','#ffe392',4);circle(180,178,6,'#ffe392');
 }else{
   const v=key==='velocity',y=v?170:105;
   for(let i=0;i<=4;i++){
     const x=52+i*64;
     line('M'+x+' 43V170','#284461',1);label(x,189,i);
   }
   line('M52 31V170M52 '+y+'H325');label(58,21,v?'vₓ, м/с':'x, см');label(336,188,'t, с');
   if(v){
     line('M52 130L180 50H308V170H52Z','none',0,'#1c504e');
     line('M52 130L180 50H308','#9bf0d1',3);label(31,134,'2');label(31,55,'6');
   }else{
     line('M52 45C103 45 129 165 180 165S257 45 308 45','#9bf0d1',3);
     label(31,49,'4');label(29,170,'−4');
   }
 }
 return g;
}
