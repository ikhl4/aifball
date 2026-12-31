import { clubNameAr } from './football-names-ar';
import { groundedMatchAnswer } from './grounded-match-answer';

type Side={homeAway?:string;team?:{displayName?:string;id?:string}};
type Event={id:string;date:string;status?:{type?:{state?:string;name?:string;completed?:boolean}};competitions?:{competitors?:Side[]}[]};
const unavailable='تعذّر جلب إحصائيات المباراة المباشرة الآن. حاول التحديث بعد قليل.';
const active=(e:Event,now:number)=>e.status?.type?.state==='in' && e.status.type.completed!==true &&
  !/CANCEL|POSTPON|ABANDON|SUSPEND/i.test(e.status.type.name||'') &&
  Date.parse(e.date)<=now && now-Date.parse(e.date)<6*3600000;
function matches(sides:Side[]|undefined,teams:string[]){
  return sides?.length===2 && teams.length===2 && teams[0]!==teams[1] &&
    teams.every(t=>sides.some(side=>clubNameAr(side.team?.displayName||'')===t));
}
function sameFixture(first:Event, other:Event, sides=other.competitions?.[0]?.competitors){
  const original=first.competitions?.[0]?.competitors;
  if(!original || original.length!==2 || sides?.length!==2 || Date.parse(first.date||'')!==Date.parse(other.date||''))return false;
  const ids=new Set(original.map(s=>s.team?.id));
  if(ids.size!==2 || ids.has(undefined))return false;
  return ['home','away'].every(position=>{
    const a=original.find(s=>s.homeAway===position)?.team;
    const b=sides.find(s=>s.homeAway===position)?.team;
    return !!a?.id && !!b?.id && String(a.id)===String(b.id) &&
      clubNameAr(a.displayName||'')===clubNameAr(b.displayName||'');
  });
}
export async function liveStatsAnswer(teams:string[],signal:AbortSignal,fetcher=fetch,now=Date.now()){
  const day=(time:number)=>new Date(time).toISOString().slice(0,10).replace(/-/g,'');
  const dates=[...new Set([day(now),day(now-6*3600000)])];
  const limit=AbortSignal.any([signal,AbortSignal.timeout(10500)]);
  const get=async(path:string)=>{
    const r=await fetcher('https://site.api.espn.com/apis/site/v2/sports/soccer/all/'+path,{signal:limit,cache:'no-store'});
    if(!r.ok)throw Error('Live stats unavailable');
    return r.json();
  };
  try{
    const boards=await Promise.all(dates.map(date=>get('scoreboard?dates='+date+'&limit=300')));
    const candidates=new Map<string,Event>();
    for(const board of boards){
      if(!Array.isArray(board.events))return unavailable;
      for(const event of board.events as Event[]){
        if(/^\d{1,12}$/.test(event.id)&&active(event,now)&&matches(event.competitions?.[0]?.competitors,teams))candidates.set(event.id,event);
      }
    }
    if(candidates.size!==1)return 'لم أتمكن من تأكيد مباراة جارية الآن بين '+teams.join(' و')+'. حدّث الإحصائيات بعد قليل.';
    const [event]=candidates.values();
    for(const board of boards){
      if(board.events.some((row:Event)=>String(row.id)===event.id && (!active(row,now)||!sameFixture(event,row))))return unavailable;
    }
    const raw=await get('summary?event='+event.id);
    const league=raw.header?.league?.slug;
    const game=raw.header?.competitions?.find((c:Event)=>String(c.id)===event.id);
    if(!game||String(raw.header.id)!==event.id||!active(game,now)||!sameFixture(event,game,game.competitors)||!matches(game.competitors,teams)||
       !/^[a-z][a-z0-9._-]{1,42}$/.test(league)||Date.parse(game.date)!==Date.parse(event.date))return unavailable;
    const tag=`<aifball-match-report match="المباراة" event="${event.id}" league="${league}" />`;
    return await groundedMatchAnswer(tag,'إحصائيات مباشرة',limit,async()=>Response.json(raw));
  }catch{return unavailable}
}
