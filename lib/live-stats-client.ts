import { readWhileVisible } from './visible-chat-job';
import { liveStatsTeams } from './live-stats-intent';

export const LIVE_KEY='aifball-active-live-read';
export type LiveRead={owner:string|null; started:number};
export function canResumeLive(pending:LiveRead,owner:string|undefined){
  return pending.owner===(owner??null) && Number.isFinite(pending.started) &&
    Date.now()>=pending.started && Date.now()-pending.started<30*60_000;
}
export function liveRead(query:string, signal:AbortSignal) {
  const teams=liveStatsTeams(query);
  if(!teams)return Promise.resolve(undefined);
  const params=new URLSearchParams();
  teams.forEach(team=>params.append('team',team));
  return readWhileVisible(signal,async attempt=>{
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
  });
}
