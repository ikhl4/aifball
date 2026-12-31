import { pollChatJob, type JobPollResult } from './chat-jobs-client';

// Only the GET reader is disposable. Keep the job id and the outer request
// alive across page freezes, and let Stop or an account change end both.
export async function pollVisibleChatJob(jobId:string, options:Parameters<typeof pollChatJob>[1]):Promise<JobPollResult> {
  return (await readWhileVisible(options.signal, signal=>pollChatJob(jobId,{...options,signal}))) ?? 'aborted';
}

// Run only repeatable reads here. Never dispatch a new chat generation on wake.
export async function readWhileVisible<T>(signal:AbortSignal,read:(attempt:AbortSignal)=>Promise<T>):Promise<T|undefined> {
  let away=false, offline=navigator.onLine===false;
  let reader:AbortController|undefined;
  let wake:(()=>void)|undefined;
  const blocked=()=>away || document.hidden || offline;
  const sync=()=>{
    if(signal.aborted || blocked()) reader?.abort();
    if(signal.aborted || !blocked()) wake?.();
  };
  const hide=()=>{away=true;sync();};
  const show=()=>{away=false;offline=navigator.onLine===false;sync();};
  const lost=()=>{offline=true;sync();};
  const online=()=>{offline=false;sync();};
  signal.addEventListener('abort',sync);
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pagehide',hide);
  window.addEventListener('pageshow',show);
  window.addEventListener('offline',lost);
  window.addEventListener('online',online);
  try {
    while(!signal.aborted){
      if(blocked()){
        await new Promise<void>(resolve=>{wake=resolve;});
        wake=undefined;
        continue;
      }
      reader=new AbortController();
      try {
        const result=await read(reader.signal);
        if(!reader.signal.aborted)return result;
      } catch(error) {
        if(!reader.signal.aborted)throw error;
      }
    }
    return undefined;
  } finally {
    signal.removeEventListener('abort',sync);
    document.removeEventListener('visibilitychange',sync);
    window.removeEventListener('pagehide',hide);
    window.removeEventListener('pageshow',show);
    window.removeEventListener('offline',lost);
    window.removeEventListener('online',online);
  }
}
