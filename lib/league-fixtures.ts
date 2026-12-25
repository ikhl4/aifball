export const domestic: Record<string, [number,number]> = {
  'ksa.1':[536,307], 'eng.1':[47,39], 'esp.1':[87,140],
  'ita.1':[55,135], 'ger.1':[54,78], 'fra.1':[53,61],
};
export type Side = {name:string; arabic?:string; logo:string};
export type Fixture = {
  id:string; time:number; round:number|null; home:Side; away:Side;
  state:'final'|'pre'|'live'|'postponed'|'cancelled'|'tbd'; score:string|null;
};
export type Schedule = {games:Fixture[]; source:string; season:number; partial:boolean; snapshot?:boolean};
export function roundNumber(value:unknown):number|null {
  const match = String(value ?? '').trim().match(/^(?:(?:Regular Season -|Round|Gameweek|Matchday)\s*)?(\d{1,2})$/i);
  return match && +match[1]>0 && +match[1]<=60 ? +match[1] : null;
}
export function nextGame(games:Fixture[], now:number) {
  return games.find(g=>g.state==='live') ||
    games.find(g=> (g.state==='pre'||g.state==='tbd') && g.time>=now) ||
    games.filter(g=>g.state==='final').slice(-1)[0] || games[0];
}
function team(t:any, fot=false):Side {
  const logo = fot && Number(t?.id)>0 ? 'https://images.fotmob.com/image_resources/logo/teamlogo/'+Number(t.id)+'.png' : t?.logo;
  return {name:String(t?.displayName||t?.name||'').trim(),logo:typeof logo==='string'&&logo.startsWith('https://')?logo:''};
}
const goals=(a:unknown,b:unknown)=>[a,b].every(x=>typeof x==='number'||typeof x==='string'?/^\d+$/.test(String(x)):false)?a+' - '+b:null;
export function normalize(rows:any[],source:string,season:number):Fixture[] {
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
      home=team(h?.team);away=team(a?.team);id=e.id;date=e.date;
      round=roundNumber(e.week?.number)??roundNumber(c.round?.number)??roundNumber(e.round?.number);
      const s=e.status?.type||c.status?.type||{};
      status=/POSTPON|SUSPEND|DELAY/.test(s.name)?'PST':/CANCEL|ABANDON/.test(s.name)?'CANC':s.completed?'FT':s.state==='in'?'LIVE':c.timeValid===false?'TBD':'NS';
      score=goals(h?.score?.displayValue??h?.score,a?.score?.displayValue??a?.score);
    }
    const time=Date.parse(date);
    if(!id||!home.name||!away.name||!Number.isFinite(time)||time<Date.UTC(season,6,1)||time>=Date.UTC(season+1,6,1)) continue;
    const state:Fixture['state']=/^(FT|AET|PEN)$/.test(status)?'final':/^(CANC|ABD|AWD|WO)$/.test(status)?'cancelled':
      /^(PST|SUSP|INT)$/.test(status)?'postponed':status==='NS'?'pre':status==='TBD'?'tbd':'live';
    games.set(String(id),{id:String(id),time,home,away,round,state,score:state==='final'||state==='live'?score:null});
  }
  return [...games.values()].sort((a,b)=>a.time-b.time);
}
