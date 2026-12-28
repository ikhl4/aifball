// Server-only fallback. Rows contain round, local calendar date, local time,
// home and away team indexes, and a recorded final score when available.
// 2026-12-26: openfootball/football.json (public domain), LaLiga matchday 18
// https://www.laliga.com/iframes/external-consumer-broadcast
// https://darbah.com/en/league/saudi-pro-league/{fixtures,results}/
// SPL matchweeks 17–21 and rescheduled kickoffs:
// https://images.spl.com.sa/image/private/fl_attachment/prd/m54jmnwpd2embhoz8bvb.pdf
// https://images.spl.com.sa/image/private/fl_attachment/prd/vlgfrdr1pjmfzlpo3ezi.pdf
// ESPN club IDs by competition and exact snapshot name, not row position.
// The fixtures endpoint may serve the calendar without calling a live score feed.
import badgeIds from './fixture-clubs-2026.json';
import sa from './fixtures-2026/ksa.1.json';
import en from './fixtures-2026/eng.1.json';
import es from './fixtures-2026/esp.1.json';
import it from './fixtures-2026/ita.1.json';
import de from './fixtures-2026/ger.1.json';
import fr from './fixtures-2026/fra.1.json';
import pt from './fixtures-2026/por.1.json';
import nl from './fixtures-2026/ned.1.json';
import br from './fixtures-2026/bra.1.json';
// Published upcoming round only: https://saff.com.sa/Championships/live-399
import u21 from './fixtures-2026/ksa.jawwy.u21.json';
import usa from './fixtures-2026/usa.1.json';
import aus from './fixtures-2026/aus.1.json';
import tur from './fixtures-2026/tur.1.json';
import bel from './fixtures-2026/bel.1.json';
import sco from './fixtures-2026/sco.1.json';
import jpn from './fixtures-2026/jpn.1.json';
import arg from './fixtures-2026/arg.1.json';
import mex from './fixtures-2026/mex.1.json';
// Additional partial editions, checked 2026-12-26. UTC unless specified.
// https://fixturedownload.com/sport/football + https://www.mlssoccer.com/playoffs/2026/
// https://aleagues.com.au/news/a-league-men-preview-what-you-need-to-know-for-matchweek-10/
// https://www.tff.org/Default.aspx?pageId=198 (weeks 17–19)
// https://www.proleague.be/jpl-kalender and Belgian club calendars
// https://spfl.co.uk/league/premiership/fixtures
// https://www.jleague.jp/j1/match/search-list/ (weeks 21–22)
// https://www.ligaprofesional.ar/notas/primera/2026/12/12/rosario-central-river-la-gran-final
// https://www.ligamx.net/ Clausura 2027, weeks 1–2
const additional:Record<string,[typeof sa,string,string]>={
  'usa.1':[usa,'MLS · Fixture Download','UTC'],
  'aus.1':[aus,'A-Leagues · Fixture Download','UTC'],
  'tur.1':[tur,'TFF','Europe/Istanbul'],
  'bel.1':[bel,'Pro League','UTC'],
  'sco.1':[sco,'SPFL','Europe/London'],
  'jpn.1':[jpn,'J.League','Asia/Tokyo'],
  'arg.1':[arg,'AFA · LPF','America/Argentina/Buenos_Aires'],
  'mex.1':[mex,'Liga MX · Clausura','America/Mexico_City'],
};
import type {Schedule,Fixture} from './league-fixtures';
const sets:Record<string,typeof sa>={'ksa.1':sa,'eng.1':en,'esp.1':es,'ita.1':it,'ger.1':de,'fra.1':fr,'por.1':pt,'ned.1':nl,'bra.1':br,'ksa.jawwy.u21':u21};
const feeds:Record<string,string>={'eng.1':'en','esp.1':'es','ger.1':'de','fra.1':'fr','ita.1':'it','por.1':'pt','ned.1':'nl','bra.1':'br'};
export async function calendar(league:string,season:number):Promise<Schedule|undefined>{
  const extra=additional[league];
  const set=sets[league]??extra?.[0];
  if(!set||season!==2026)return;
  const {names,ar,rows}=set;
  const saudi=league==='ksa.1';
  const youth=league==='ksa.jawwy.u21';
  const zone=extra?.[2]||(league==='bra.1'?'America/Sao_Paulo':league==='por.1'?'Europe/Lisbon':saudi||youth?'Asia/Riyadh':league==='eng.1'?'Europe/London':'Europe/Madrid');
  const clock=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',hourCycle:'h23'});
  const updated=new Map<string, {date:string;time?:string;score?:{ft?:number[]}}>();
  if(feeds[league])try{
    const response=await fetch('https://raw.githubusercontent.com/openfootball/football.json/master/'+(league==='bra.1'?'2026':'2026-27')+'/'+feeds[league]+'.1.json',
      {next:{revalidate:3600},signal:AbortSignal.timeout(3500)});
    if(response.ok){
      const list=await response.json();
      for(const x of list.matches) if(/^202[67]-\d\d-\d\d$/.test(x?.date)&&Number.isFinite(Date.parse(x.date)))
        updated.set(x.team1+'|'+x.team2,x);
    }
  }catch{/* Keep the dated calendar when the remote feed is unavailable. */}
  const ids: Record<string,number> = badgeIds[league as keyof typeof badgeIds] ?? {};
  const side=(i:number)=>{
    const id=ids[names[i]];
    const logo=Number.isSafeInteger(id)&&id>0?'https://a.espncdn.com/i/teamlogos/soccer/500/'+id+'.png':'';
    // ESPN lists Al-Jabalain but has no image for this ID.
    const alternate = id===22024 ? 'https://images.fotmob.com/image_resources/logo/teamlogo/1115133.png' : '';
    return {name:names[i],arabic:ar[i],logo:alternate || logo};
  };
  const games:Fixture[]=rows.map(([round,day,kickoff,h,a,ft])=>{
    const home=side(+h), away=side(+a);
    const update=updated.get(home.name+'|'+away.name);
    const hasTime=/^([01]\d|2[0-3]):[0-5]\d$/.test(update?.time||'');
    const date=update && (hasTime||!kickoff)?update.date:String(day);
    const local=hasTime?update!.time!:String(kickoff);
    const offset=Number(clock.format(new Date(date+'T12:00Z')))-12;
    const time=local?Date.parse(date+'T'+local+'Z')-offset*3600000:Date.parse(date+'T20:59:59Z');
    const result=update?.score?.ft;
    const score=result?.length===2&&result.every(n=>Number.isInteger(n)&&n>=0)?result.join('-'):String(ft);
    const final=!!score&&time<Date.now();
    return {id:league+'-'+day+'-'+h+'-'+a,round:+round||null,time,home,away,
      state:final?'final':local?'pre':'tbd',score:final?score.replace('-',' - '):null} as Fixture;
  }).sort((a,b)=>a.time-b.time);
  return {games,season,partial:youth||!!extra,source:extra?extra[1]:youth?'SAFF':saudi?'SPL · Darbah':league==='esp.1'?'OpenFootball · LaLiga':'OpenFootball',snapshot:updated.size===0};
}
