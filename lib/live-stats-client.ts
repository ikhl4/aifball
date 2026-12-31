import { readWhileVisible } from './visible-chat-job';
import { liveStatsTeams } from './live-stats-intent';

export const LIVE_KEY='aifball-active-live-read';
export type LiveRead={owner:string|null; started:number; recovered?:boolean};
export function canResumeLive(pending:LiveRead,owner:string|undefined){
  return pending.owner===(owner??null) && Number.isFinite(pending.started) &&
    Date.now()>=pending.started && Date.now()-pending.started<30*60_000;
}
export function liveRead(query:string, signal:AbortSignal) {
  const teams=liveStatsTeams(query);
  if(!teams)return Promise.resolve(undefined);
  const params=new URLSearchParams();
  teams.forEach(team=>params.append('team',team));
  const read=async (attempt:AbortSignal)=>{
    const request=new AbortController();
    const cancel=()=>request.abort();
    attempt.addEventListener('abort',cancel);
    const timeout=setTimeout(cancel,15000);
    try {
      const response=await fetch('/api/live-stats?'+params,{
        cache:'no-store',signal:request.signal,
      });
      if(!response.ok)throw Error('LIVE_FETCH');
      const data=await response.json();
      if(typeof data?.answer!=='string'||!data.answer.trim())throw Error('LIVE_EMPTY');
      return data.answer as string;
    } finally {
      clearTimeout(timeout);
      attempt.removeEventListener('abort',cancel);
    }
  };
  return readWhileVisible(signal,async attempt=>{
    try {
      return await read(attempt);
    } catch (error) {
      if(attempt.aborted)throw error;
      // WebKit can reject fetch before pagehide. Leave the saved request
      // pending through navigation and retry a transient failure only once.
      await new Promise<void>(resolve=>{
        const finish=()=>{
          clearTimeout(timer);
          attempt.removeEventListener('abort',finish);
          resolve();
        };
        const timer=setTimeout(finish,500);
        attempt.addEventListener('abort',finish);
      });
      if(attempt.aborted)throw error;
      return read(attempt);
    }
  });
}
