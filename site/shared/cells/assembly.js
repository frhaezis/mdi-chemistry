// The approach to a tissue already draws frames and receives input while
// we prepare the first cell. Yield between independent parts of the model,
// never from a render callback. No timers are needed for offline geometry.
export function timeSlice(whenVisible){
  let start=performance.now();
  return async ()=>{
    if(typeof window==='undefined'||performance.now()-start<8)return;
    if(globalThis.scheduler?.yield)await globalThis.scheduler.yield();
    else await new Promise(resolve=>setTimeout(resolve,0));
    if(whenVisible)await whenVisible();
    start=performance.now();
  };
}

export async function assemble(steps,pause=timeSlice()){
  let step=steps.next();
  while(!step.done){
    await pause();
    step=steps.next();
  }
  return step.value;
}

// Keep the same construction order for synchronous geometry consumers.
export function finish(steps){
  let step;
  do step=steps.next();while(!step.done);
  return step.value;
}
