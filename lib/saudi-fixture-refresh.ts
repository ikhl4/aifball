import ids from './fixture-clubs-2026.json';
import { normalize, type Fixture, type Schedule } from './league-fixtures';

const day=86400000;
const code='ksa.1';
const teamIds:Record<string,number>=ids[code];
const pending=new Map<string,Promise<unknown[]>>();
function read(date:string){
  const existing=pending.get(date);
  if(existing)return existing;
  const task=(async()=>{
    const r=await fetch('https://site.api.espn.com/apis/site/v2/sports/soccer/ksa.1/scoreboard?dates='+date+'&limit=150',
      {next:{revalidate:60},signal:AbortSignal.timeout(3500)});
    if(!r.ok)throw Error('Scoreboard unavailable');
    const data=await r.json();
    if(!Array.isArray(data?.events))throw Error('Invalid board');
    return data.events as unknown[];
  })().finally(()=>pending.delete(date));
  pending.set(date,task);
  return task;
}

export function reconcileSaudi(saved:Schedule,events:unknown[],now:number):Schedule{
  const fresh=new Map<string,Fixture|null>();
  for(const row of events){
    try{
      const e=row as any;
      if(e.season?.year!=null && Number(e.season.year)!==saved.season)continue;
      const type=e.status?.type??e.competitions?.[0]?.status?.type;
      if(!type||!['STATUS_SCHEDULED','STATUS_FULL_TIME','STATUS_IN_PROGRESS','STATUS_HALFTIME','STATUS_FIRST_HALF','STATUS_SECOND_HALF','STATUS_POSTPONED','STATUS_CANCELED','STATUS_CANCELLED'].includes(type.name))continue;
      const sides=e.competitions[0].competitors;
      if(sides.length!==2)continue;
      const key=['home','away'].map(role=>sides.find((s:any)=>s.homeAway===role)?.team?.id).join('/');
      const g=normalize([e],'ESPN',saved.season,code)[0];
      if(!g || (g.state==='final' && (type.completed!==true||!g.score||g.time>now)) ||
        (g.state==='live' && (!g.score||g.time>now||now-g.time>4*3600000)) ||
        (g.state==='pre' && g.time<now))continue;
      const prev=fresh.get(key);
      if(prev===null || (prev && (prev.id!==g.id||prev.time!==g.time||prev.score!==g.score||prev.state!==g.state)))fresh.set(key,null);
      else fresh.set(key,g);
    }catch{continue;}
  }
  let count=0;
  const games=saved.games.map(g=>{
    const update=fresh.get(teamIds[g.home.name]+'/'+teamIds[g.away.name]);
    if(!update || (g.state==='final' && update.state!=='final'))return g;
    count++;
    return {...g,time:update.time,state:update.state,score:update.score,refreshed:true};
  });
  if(!count)return saved;
  games.sort((a,b)=>a.time-b.time);
  return {...saved,games,refreshedCount:count,source:'ESPN + SPL'};
}

export async function refreshSaudi(saved:Schedule,now=Date.now()){
  // Saudi league kickoffs fall on the same UTC date as the local match day.
  const today=Math.floor((now+10800000)/day);
  const dates=[-1,0,1,2,3].map(n=>new Date((today+n)*day).toISOString().slice(0,10).replace(/-/g,''));
  const boards=await Promise.allSettled(dates.map(read));
  return reconcileSaudi(saved,boards.flatMap(b=>b.status==='fulfilled'?b.value:[]),now);
}
