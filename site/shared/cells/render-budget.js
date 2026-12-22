// Sample completed frames, not CPU submission time or a browser string.
// Require several fast frames before stepping back up to avoid oscillation
// on a 60 Hz screen. Pausing always resolves to native-quality geometry.
export function frameBudget(){
 let pressure=0,slow=0,spare=0;
 function sample(ms){
  if(ms<1||ms>7000)return;
  if(ms>42){
   spare=0;slow++;
   if(slow>=3){
    pressure=Math.min(3,pressure+(ms>150?2:1));slow=0
   }
  }else{
   slow=0;
   spare=ms<24?spare+1:0;
   if(spare>=32){pressure=Math.max(0,pressure-1);spare=0}
  }
 }
 function settings(moving,live){
  if(!pressure||!moving&&!live)return [1,0];
  if(moving)return [[1,.83,.68,.53][pressure],pressure];
  return [[1,1,.91,.81][pressure],Math.min(pressure,2)]
 }
 return {sample,settings}
}
