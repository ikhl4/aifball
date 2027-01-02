import {refreshSaudi} from '../../../lib/saudi-fixture-refresh';
import {COMPETITIONS} from '../../../lib/competitions';
import {saudiFixtures} from '../../../lib/saudi-leagues';
import {calendar} from '../../../lib/season-calendar';
import {NextResponse} from 'next/server';
import {domestic,normalize,rangesFor,seasonFor,type Schedule} from '../../../lib/league-fixtures';

export const maxDuration=25;
async function json(url:string,headers:Record<string,string>={}){
  const response=await fetch(url,{headers:{Accept:'application/json',...headers},next:{revalidate:300},signal:AbortSignal.timeout(6500)});
  if(!response.ok) throw Error('Schedule unavailable');
  return response.json();
}
export async function GET(req:Request){
  const league=new URL(req.url).searchParams.get('league')||'';
  const saff = Object.hasOwn(COMPETITIONS,league) && COMPETITIONS[league].saffFixtures;
  if(!saff && !Object.prototype.hasOwnProperty.call(domestic,league))return NextResponse.json({error:'Unsupported competition'},{status:400});
  const season=seasonFor(league,new Date());
  const send=(data:Schedule)=>NextResponse.json(data,{headers:{'Cache-Control':'public, s-maxage=120, stale-while-revalidate=60'}});
  const unavailable=()=>NextResponse.json({error:'No schedule available'},{status:503});
  if(saff){
    try { return send(await saudiFixtures(league,season,req.signal)); }
    catch {
      // Only Jawwy has a published offline calendar; never borrow another league's games.
      if (league==='ksa.jawwy.u21') {
        const saved=await calendar(league,season);
        if(saved)return send(saved);
      }
      return unavailable();
    }
  }
  const [fot,api]=domestic[league];
  const reserve=calendar(league,season);
  if(league==='ksa.1'){
    const saved=await reserve;
    if(saved?.snapshot){
      const updated=await refreshSaudi(saved);
      if(updated.refreshedCount)return NextResponse.json(updated,{headers:{'Cache-Control':'public, s-maxage=30'}});
    }
  }
  let fallback:Schedule|undefined;
  if(fot)try{
    const data=await json('https://www.fotmob.com/api/data/leagues?id='+fot);
    const games=normalize(data?.matches?.allMatches,'FotMob',season,league);
    if(games.length){
      fallback={games,source:'FotMob',season,partial:false};
      if(games.every(g=>g.round!==null)&&games.some(g=>g.time>=Date.now()))return send(fallback);
    }
  }catch{}
  const direct=process.env.API_SPORTS_KEY, rapid=process.env.RAPIDAPI_KEY;
  if(api&&(direct||rapid))try{
    const host=direct?'v3.football.api-sports.io':'api-football-v1.p.rapidapi.com';
    const data=await json('https://'+host+'/fixtures?league='+api+'&season='+season,
      direct?{'x-apisports-key':direct}:{'x-rapidapi-key':rapid!,'x-rapidapi-host':host});
    const games=normalize(data?.response,'API-Football',season,league);
    if(games.length){
      const schedule={games,source:'API-Football',season,partial:false};
      if(games.every(g=>g.round!==null)&&games.some(g=>g.time>=Date.now()))return send(schedule);
      if(!fallback||games.length>fallback.games.length)fallback=schedule;
    }
  }catch{}
  const backup=await reserve;
  if(fallback&&(!backup||fallback.games.length>=backup.games.length))return send(fallback);
  if(backup&&!backup.partial)return send(backup);
  const ranges=rangesFor(league,season);
  const boards=await Promise.allSettled(ranges.map(async dates=>{
    const data=await json('https://site.api.espn.com/apis/site/v2/sports/soccer/'+league+'/scoreboard?dates='+dates+'&limit=500');
    if(!Array.isArray(data?.events))throw Error('Missing events');
    return data.events;
  }));
  const games=normalize(boards.flatMap(b=>b.status==='fulfilled'?b.value:[]),'ESPN',season,league);
  const missing=boards.some(b=>b.status==='rejected');
  if(games.length&&(!backup||!missing||games.some(g=>g.time>=Date.now())))
    return send({games,source:'ESPN',season,partial:missing});
  if(backup)return send(backup);
  return unavailable();
}
