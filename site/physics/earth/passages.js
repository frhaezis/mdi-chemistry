// Fields between the aerial photographs and the first group of cells.
// Each coordinate is the point we move towards in that plate. One stop
// doubles the magnification, including the final advance from the last
// optical section to a group of live cells. The reconstructed plates are
// sized for the default group at 16:10, not calibrated microscope images.
const passages={
 // The wheat walk ends at the flag leaf. It does not open
 // the sequoia microscope or substitute another species for wheat.
 syria:{title:'Флаговый лист',terminal:2.86,stages:[]},
 pamir:{cell:'animal',title:'Животная клетка',terminal:1.55,stages:[
  ['pamir',.568,.455,3.98,'Снежный барс'],
  ['pamir-fur',.468,.427,3.85,'Шерсть',.50,.50],
  ['pamir-coat',.512,.528,3.82,'Подшёрсток',.50,.50],
  ['pamir-roots',.49,.493,3.28,'Кожа под шерстью',.50,.50],
  ['pamir-stratum',.5,.5,0,'Живой слой эпидермиса',.5,.5]]},
 rapa:{cell:'erythrocyte',title:'Эритроцит',terminal:1.92,stages:[
  ['rapa',.796,.549,3.34,'Человек'],
  ['rapa-sleeve',.463,.527,1.10,'Кисть',.463,.527],
  ['rapa-hand',.51,.371,3.42,'Кожа кисти',.479,.493],
  ['skin',.485,.512,3.32,'Поверхность кожи',.50,.50],
  ['skin-relief',.509,.492,3.73,'Эпидермис',.5,.5],
  ['dermis',.509,.492,0,'Капилляр в дерме',.509,.492]]},
 australia:{cell:'australia',title:'Клетка гриба',terminal:1.45,stages:[
  ['australia',.511,.50,4.4,'Светящийся гриб'],
  ['australia-gills',.486,.542,4.24,'Пластинки шляпки',.49,.52],
  ['australia-hymenium',.483,.533,3.79,'Мякоть пластинки',.5,.517],
  ['hyphae',.5,.5,0,'Гифы гриба',.5,.5]]},
 taiga:{cell:'taiga',title:'Сенная палочка',terminal:4.03,stages:[
  ['taiga',.481,.49,4.08,'Лесная подстилка'],
  ['taiga-tuft',.504,.405,3.84,'Побеги мха',.5,.5],
  ['taiga-dew',.446,.353,4.02,'Капля на мхе',.49,.445],
  ['taiga-pool',.495,.579,1.60,'Край листа мха',.50,.57],
  ['taiga-water',.49,.46,0,'Водная плёнка у листа',.50,.758]]},
 magadi:{cell:'magadi',title:'Архея Магади',terminal:4.20,stages:[
  ['magadi',.429,.543,4.05,'Рассол Магади'],
  ['magadi-rim',.451,.519,3.77,'Соляная корка',.46,.51],
  ['magadi-pocket',.488,.489,3.29,'Окно в корке',.49,.48],
  ['magadi-salt',.491,.49,3.89,'Между кристаллами',.49,.49],
  ['magadi-mineral',.471,.464,3.71,'Иглы соли',.495,.454],
  ['magadi-brine',.51,.49,0,'В толще рассола',.5,.5]]},
 ocean:{cell:'ocean',title:'Цианобактерия',terminal:4.1,stages:[
  ['bloom',.488,.477,5.95,'Фитопланктон'],
  ['ocean-streak',.50,.52,4.00,'Цветение воды',.5,.5],
  ['ocean-glint',.491,.482,4.07,'Поверхность воды',.5,.5],
  ['ocean-froth',.491,.492,3.65,'Морская пена',.5,.5],
  ['ocean-droplets',.472,.478,3.72,'Под поверхностью',.5,.5],
  ['ocean-seston',.545,.434,3.62,'Планктон',.5,.5],
  ['plankton',.541,.613,0,'Среди диатомей',.49,.53]]},
 forest:{cell:'forest',title:'Клетка мезофилла',stages:[]}
};
// The fifth column in the field notes is a caption. Keep it out of the
// projection data, where the fifth and sixth fields are anchor coordinates.
for(const route of Object.values(passages)){
 route.frames=route.stages.map(([id,x,y,stops,,u,v])=>[id,x,y,stops,u,v])
}
function placeId(){return side===1?'forest':side===-1?'ocean':target?.id}
function passage(){return passages[placeId()]}
function bridgeStart(){return side===1?needle.tissue:2}
function bridgeProgress(){return clamp((p-bridgeStart())/(routeMax()-bridgeStart()))}
function capillaryRoll(){return .914*S(1.11,.68,W/H)}
// Width in micrometres, optical axis (in pixels) and small angular
// correction measured against the actual 3D preparation at 1568 × 980.
// The registrations are independent of the current number of neighbours.
const preparations={
 'pamir-stratum':[160.21,799.27,505.03,-.00793],
 hyphae:[171.59,793.51,496.51,.00063],
 'needle-cell':[285.16,783.54,496.34,-.00323]
};
function specimenFrame(id){
 const [span,x,y,theta]=preparations[id];
 const roll=theta-(W/H<.82?Math.PI/2:0),c=Math.abs(Math.cos(roll)),s=Math.abs(Math.sin(roll));
 const u=x/1586,v=y/992;
 const width=Math.max((W*c+H*s)/Math.min(u,1-u),(W*s+H*c)*1586/992/Math.min(v,1-v))*.501;
 return {span,u,v,width,roll,cy:.5}
}
function specimenZoom(id,z){
 const frame=specimenFrame(id);
 const w=frame.width*z;
 return {...frame,w,h:w*992/1586}
}
function specimenSpacing(stack,i){
 const {span,width}=specimenFrame(stack[i+1][0]);
 let at=landStops(target.id)-initialFocus();
 for(let j=0;j<i;j++)at+=sceneStops(stack,j);
 return Math.log2(width*surveyWidth()*1e6/(coastWidth()*span))-at
}
function projectSpecimen(im,frame,alpha,x=W/2,y=H/2){
 if(!alpha)return;
 const {u,v,roll,w,h}=frame;
 out.save();out.globalAlpha=alpha;
 out.translate(x,y);out.rotate(-roll);
 out.drawImage(im,-w*u,-h*v,w,h);
 out.restore()
}
function initialFocus(){return side===-1?oceanEntry:.17}
function nearSpan(){
 if(side===1)return needle.fieldStops;
 const {frames,terminal}=passage();
 return frames.reduce((a,s,i,stack)=>a+(s[3]?sceneStops(stack,i):0),terminal-initialFocus())
}
// Decode the microscope asynchronously. Its actual entrance aperture can
// change only the travel *after* the final plate, so a late load cannot
// shift a landmark in the rest of the approach. Long-axis stretching on
// very narrow displays still needs a short rack focus.
function lastSpan(){return side===1?needle.fieldStops:passage().terminal}
function fieldRate(){
 if(!passage()?.cell)return 1;
 const height=journey?.fieldHeight(passage().cell);
 if(!height)return 1;
 const desired=Math.log2(1e6*surveyWidth()*H/coastWidth()/height);
 const nominal=side===1?stops+needle.stopsAt(needle.end):
    (side===-1?oceanStops:landStops(target.id))+nearSpan();
 return Math.max(.43,lastSpan()+desired-nominal)/lastSpan()
}
function advanceToField(){
 const space=nearSpan(),travelled=space*bridgeProgress();
 return travelled+Math.max(0,lastSpan()-space+travelled)*(fieldRate()-1)
}
function focusStart(){
 // Start revealing the same group of cells only when the last photograph
 // fills the frame. The first field of mesophyll already contains cells.
 return side===1?.06:1-Math.min(lastSpan()-.04,1.42/fieldRate())/nearSpan()
}
// Aim into fluid between the organisms. Keeping this coordinate shared
// prevents a jump when the microscope takes over a cropped portrait view.
function tissueFocus(last,k){
 const u=stillFocus(last);
 if(last[0]==='dermis')return [u,.5];
 const t=S(.08,1.38,k);
 return [mix(u,last[1],t),mix(.5,last[2],t)]
}
function siteBackdrop(f){
 const last=passage().frames.at(-1);
 const id=side===1?'needle-cell':last[0],image=images[id];
 const progress=bridgeProgress();
 const rate=fieldRate(),remaining=(1-progress)*nearSpan();
 const k=side===1?0:rate*(passage().terminal-remaining),z=2**k*cover(image);
 const [x,y]=side===1?[]:tissueFocus(last,k);
 const {w,h,u,v,cy,roll}=side===1?needle.registrationAt(progress):preparations[id]?specimenZoom(id,2**k):{
  w:image.width*z,h:image.height*z,u:x,v:y,cy:.5,
  roll:placeId()==='rapa'?capillaryRoll()*S(.16,.76,k):0
 };
 // The compositor samples the same coordinates as the travelling
 // camera. The two renderers have opposite vertical UV conventions.
 const c=Math.cos(roll),s=Math.sin(roll);
 return {image,matrix:[c*W/w,-s*W/h,s*H/w,c*H/h],origin:[u,1-v,.5,1-cy],
   magnification:2**(-remaining*rate),registered:!!preparations[id],fraction:f,roll}
}
function nearTitle(){
 let progress=advanceToField()+initialFocus();
 const {frames,stages}=passage();
 for(const [i,[,,,n,label]] of stages.entries()){
  const step=n?sceneStops(frames,i):0;
  if(!step||progress<step-.66)return label;
  progress-=step
 }
 return 'Мезофилл'
}
function passageView(){
 if(wheatTrail.active())return wheatTrail.descent(wheatTrail.length+nearSpan()*(p-2));
 const s=passage().frames,d=advanceToField()+initialFocus();
 landscape(s,d,0,true);
 const column=suspension.sample(placeId());
 if(column)suspension.paint(column,now)
}
function passageLimit(){
 if(!target||Math.max(p,goal)<=bridgeStart())return Infinity;
 const id=placeId(),route=passage(),key='near-'+id;
 if(!route?.cell)return Infinity;
 requestScene(key);
 const ready=journey?.prepare(route.cell);
 const imagesReady=layers.get(key)==='ready';
 const bound=bridgeStart()+(imagesReady?1-lastSpan()/nearSpan():0)*(routeMax()-bridgeStart());
 if(imagesReady&&ready)return Infinity;
 if(goal>bound&&(p>=bound||reduced)){
  const failure=layers.get(key)==='failed'||journey?.failed;
  const notice=$('#waiting'),retry=notice.querySelector('button');
  notice.hidden=false;
  notice.dataset.state='near';
  notice.querySelector('span').textContent=failure?'Не удалось открыть микроскоп':'Подготавливаем объёмную модель…';
  retry.hidden=!failure;
  retry.onclick=()=>{layers.delete(key);journey.retry()}
 }
 return bound
}
