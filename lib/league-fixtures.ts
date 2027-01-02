export const domestic: Record<string, [number|null,number|null]> = {
  'ksa.1':[536,307], 'eng.1':[47,39], 'esp.1':[87,140],
  'ita.1':[55,135], 'ger.1':[54,78], 'fra.1':[53,61],
  'por.1':[61,94], 'ned.1':[57,88], 'tur.1':[71,203], 'bel.1':[40,144],
  'sco.1':[64,179], 'bra.1':[268,71], 'arg.1':[112,128], 'mex.1':[230,262],
  'usa.1':[130,253], 'jpn.1':[223,98], 'aus.1':[null,188], 'ksa.jawwy.u21':[null,null],
};
export function calendarYear(league:string){
  return ['usa.1','bra.1','arg.1'].includes(league);
}
export function seasonFor(league:string,now:Date){
  const date=new Date(now.getTime()+10800000);
  return date.getUTCFullYear()-(!calendarYear(league)&&date.getUTCMonth()<6?1:0);
}
export function rangesFor(league:string,season:number){
  const start=calendarYear(league)?0:6;
  const day=(month:number,d:number)=>new Date(Date.UTC(season,month,d)).toISOString().slice(0,10).replace(/-/g,'');
  return [start,start+4,start+8].map(m=>day(m,1)+'-'+day(m+4,0));
}
export type Side = {name:string; arabic?:string; logo:string};
export type Fixture = {
  refreshed?:boolean; id:string; time:number; round:number|null; phase?:string; home:Side; away:Side;
  state:'final'|'pre'|'live'|'postponed'|'cancelled'|'tbd'; score:string|null;
};
export type Schedule = {games:Fixture[]; source:string; season:number; partial:boolean; snapshot?:boolean; refreshedCount?:number};
export function roundNumber(value:unknown):number|null {
  const match = String(value ?? '').trim().match(/^(?:(?:Regular Season -|Round|Gameweek|Matchday)\s*)?(\d{1,2})$/i);
  return match && +match[1]>0 && +match[1]<=60 ? +match[1] : null;
}
export function nextGame(games:Fixture[], now:number) {
  return games.find(g=>g.state==='live') ||
    games.find(g=> (g.state==='pre'||g.state==='tbd') && g.time>=now) ||
    games.filter(g=>g.time<now&&g.state!=='cancelled'&&g.state!=='postponed').slice(-1)[0] || games[0];
}
function team(t:any, fot=false, espn=false):Side {
  const logo = fot && Number(t?.id)>0 ? 'https://images.fotmob.com/image_resources/logo/teamlogo/'+Number(t.id)+'.png' :
    t?.logo || t?.logos?.find?.((v:any)=>typeof v?.href==='string' && v.href.startsWith('https://'))?.href ||
    (espn && /^[1-9]\d{0,8}$/.test(String(t?.id)) ? 'https://a.espncdn.com/i/teamlogos/soccer/500/'+t.id+'.png' : '');
  return {name:String(t?.displayName||t?.name||'').trim(),logo:typeof logo==='string'&&logo.startsWith('https://')?logo:''};
}
const goals=(a:unknown,b:unknown)=>[a,b].every(x=>typeof x==='number'||typeof x==='string'?/^\d+$/.test(String(x)):false)?a+' - '+b:null;
export function normalize(rows:any[],source:string,season:number,league=""):Fixture[] {
  const month=calendarYear(league)?0:6;
  const games = new Map<string,Fixture>();
  if (!Array.isArray(rows)) return [];
  for (const e of rows) {
    if (!e) continue;
    let home:Side, away:Side, id, date, round, score:string|null, status:string;
    if(source==='FotMob'){
      const s=e.status||{};
      id=e.id; date=s.utcTime; round=roundNumber(e.round)??roundNumber(e.roundName);
      home=team(e.home,true); away=team(e.away,true);
      status=s.cancelled?'CANC':s.postponed?'PST':s.finished?'FT':s.started?'LIVE':s.timeTS===0||s.timeToBeDefined?'TBD':'NS';
      const pair=String(s.scoreStr||'').match(/^(\d+)\s*[-–:]\s*(\d+)$/);
      score=pair?goals(pair[1],pair[2]):goals(e.home?.score,e.away?.score);
    } else if(source==='API-Football'){
      id=e.fixture?.id; date=e.fixture?.date; round=roundNumber(e.league?.round);
      home=team(e.teams?.home);away=team(e.teams?.away);
      score=goals(e.goals?.home,e.goals?.away);status=e.fixture?.status?.short||'TBD';
    } else {
      const c=e.competitions?.[0], sides=c?.competitors;
      if(!Array.isArray(sides)) continue;
      const h=sides.find(x=>x.homeAway==='home'),a=sides.find(x=>x.homeAway==='away');
      home=team(h?.team,false,true);away=team(a?.team,false,true);id=e.id;date=e.date;
      round=roundNumber(e.week?.number)??roundNumber(c.round?.number)??roundNumber(e.round?.number);
      const s=e.status?.type||c.status?.type||{};
      status=/POSTPON|SUSPEND|DELAY/.test(s.name)?'PST':/CANCEL|ABANDON/.test(s.name)?'CANC':s.completed?'FT':s.state==='in'?'LIVE':c.timeValid===false?'TBD':'NS';
      score=goals(h?.score?.displayValue??h?.score,a?.score?.displayValue??a?.score);
    }
    const raw=String(source==='API-Football'?e.league?.round:source==='FotMob'?e.roundName:e.season?.slug || '');
    const stage=raw.match(/(apertura|clausura|championship round|relegation round|play[- ]?offs?|finals?)/i);
    const phase=stage?.[1].toLowerCase();
    if(phase && !round) round=roundNumber(raw.match(/(?: - |\s)(\d{1,2})$/)?.[1]);
    const time=Date.parse(date);
    if(!id||!home.name||!away.name||!Number.isFinite(time)||time<Date.UTC(season,month,1)||time>=Date.UTC(season+1,month,1)) continue;
    const state:Fixture['state']=/^(FT|AET|PEN)$/.test(status)?'final':/^(CANC|ABD|AWD|WO)$/.test(status)?'cancelled':
      /^(PST|SUSP|INT)$/.test(status)?'postponed':status==='NS'?'pre':status==='TBD'?'tbd':'live';
    games.set(String(id),{id:String(id),time,home,away,round,phase,state,score:state==='final'||state==='live'?score:null});
  }
  return [...games.values()].sort((a,b)=>a.time-b.time);
}

// SAFF's upcoming table contains date, local clock, home, score/venue and away.
export function jawwyMatches(html:string,season:number):Fixture[]{
  const clean=(s:string)=>s.replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
  const heading=clean(html.split(/<table\b/i)[0]);
  if(!/Jawwy Elite League U21|دوري جوّ?ي للنخبة تحت 21/i.test(heading) ||
    !heading.includes(season+'-'+(season+1)))return [];
  const round=roundNumber(heading.match(/(?:Round|الجولة)\s*(\d{1,2})/i)?.[1]);
  const table=html.match(/<table\b[^>]*>([\s\S]*?)<\/table>/i)?.[1]||'';
  const rows=[];
  for(const tr of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
    const cells=Array.from(tr[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi),m=>clean(m[1]));
    const date=cells[0]?.match(/(\d\d)-(\d\d)-(\d{4})/);
    const clock=cells[1]?.match(/^(\d{1,2}):([0-5]\d)\s*(AM|PM|ص|م)$/i);
    if(!date||!clock||+clock[1]>12||+clock[1]<1||!/^X/i.test(cells[3]))continue;
    const hour=+clock[1]%12+(/PM|م/i.test(clock[3])?12:0);
    const utcTime=date[3]+'-'+date[2]+'-'+date[1]+'T'+String(hour).padStart(2,'0')+':'+clock[2]+':00+03:00';
    rows.push({id:utcTime+cells[2],round,home:{name:cells[2]},away:{name:cells[4]},status:{utcTime,timeToBeDefined:hour===0&&clock[2]==='00'}});
  }
  return normalize(rows,'FotMob',season);
}
