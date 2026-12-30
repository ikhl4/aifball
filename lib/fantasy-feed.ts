import { arabicName, arabicNews } from './fantasy-ar';
import { clubNameAr, footballNameInArabic } from './football-names-ar';
import type { Game, Board, Player } from './fantasy';

type Row = Record<string,unknown>;
const rows = (x:unknown):Row[] => Array.isArray(x) ? x.filter(v=>v && typeof v==='object') : [];
const num = (x:unknown) => (typeof x==='number'||typeof x==='string' && x.trim()!=='') && Number.isFinite(Number(x)) ? Number(x) : null;
const label = (x:unknown) => typeof x==='string' ? x.trim() : '';
const statuses:Record<string,Player['status']> = {a:'ok',i:'injured',d:'doubtful',s:'suspended',u:'out',n:'out',
  ok:'ok',injured:'injured',suspended:'suspended',doubtful:'doubtful'};
const arabic = (name:string) => clubNameAr(name) || name;

const aliases = new Map(Object.entries({
  'Darwin Nunez':'داروين نونيز','T. Hernandez':'ثيو هيرنانديز','Ronaldo':'رونالدو',
  'Joao Felix':'جواو فيليكس','B.Fernandes':'برونو فرنانديز','Haaland':'هالاند',
  'Mbappé':'مبابي','Lamine Yamal':'لامين يامال','Raphinha':'رافينيا','Arda Güler':'أردا غولر',
  'Bellingham':'بيلينغهام','Fermín':'فيرمين','Unai Simón':'أوناي سيمون','Joan García':'جوان غارسيا',
  'Courtois':'كورتوا','Oblak':'أوبلاك','Isco':'إيسكو','Grimaldo':'غريمالدو','Barnes':'بارنز',
  'Mahzari':'محمد محزري','M. Al Shamat':'محمد أبو الشامات','Carrasco':'كاراسكو','Neves':'نيفيز','Toney':'توني',
}));

function portrait(game:Game, p:Row):string|null {
  if(game==='esp'){
    const url=label(p.image).split('?')[0];
    return /^https:\/\/assets-fantasy\.llt-services\.com\/players\/[\w/-]+\.png$/.test(url)?url:null;
  }
  const code=String(p.code);
  if(!/^[1-9]\d{0,9}$/.test(code)||p.has_temporary_code===true)return null;
  return game==='ksa'?`https://storage.googleapis.com/spl-ism-prd-01-assets/p${code}.png`:
    `https://resources.premierleague.com/premierleague25/photos/players/110x140/${code}.png`;
}

export function board(league:Game, data:Row, now=Date.now()):Board {
  const sp = league==='esp';
  const clubs = new Map(rows(data.teams).map(t=>[String(t.id),arabicName(arabic(label(t.name)))]));
  const events=rows(data.events);
  const current=events.find(e=>e.is_current);
  const next=events.find(e=>e.is_next);
  const source=rows(data.elements);
  const currentES=num(data.weekNumber);
  const latest=sp ? source.reduce((max,p)=>rows(p.weekPoints).reduce((n,w)=>{
    const id=num(w.weekNumber);
    return id && id<=(currentES??38) && num(w.points)!==null ? Math.max(n,id) : n;
  },max),0) : 0;
  const week=sp ? latest||null : num(current?.id);
  const players:Player[]=[];
  for(const p of source) {
    const pos=num(sp?p.positionId:p.element_type);
    const name=label(sp?p.nickname:p.web_name);
    const total=num(sp?p.points:p.total_points);
    const statusCode=label(sp?p.playerStatus:p.status);
    if(!name || !p.id || !pos || ![1,2,3,4].includes(pos) || total===null || statusCode==='out_of_league' || p.removed===true) continue;
    const scores=rows(p.weekPoints);
    const recent=scores.filter(w=>week && Number(w.weekNumber)<=week && Number(w.weekNumber)>week-3 && num(w.points)!==null);
    const status=Object.prototype.hasOwnProperty.call(statuses,statusCode)?statuses[statusCode]:'unknown';
    const chance=num(p.chance_of_playing_next_round);
    const original=label(p.news);
    const news=original.split(/ - (?=[\u0600-\u06ff])/).pop()||'';
    const full=[label(p.first_name),label(p.second_name)].filter(Boolean).join(' ');
    const translated=footballNameInArabic(full)||aliases.get(name)||name;
    players.push({
      id:String(p.id),photo:portrait(league,p),name:arabicName(translated),original:full.toLowerCase().includes(name.toLowerCase()) ? full : [name,full].filter(Boolean).join(' · '),team:clubs.get(String(sp?p.teamId:p.team))||'',pos,status,total,
      round:week===null?null:num(sp?scores.find(w=>Number(w.weekNumber)===week)?.points:p.event_points),
      form:sp ? recent.length ? Math.round(recent.reduce((sum,w)=>sum+Number(w.points),0)*10/Math.min(3,week||3))/10:null : num(p.form),
      news:arabicNews(news),date:label(p.news_added),chance,yellow:num(p.yellow_cards),red:num(p.red_cards),minutes:num(p.minutes),
      eligible:p.can_select!==false && p.can_transact!==false && (sp?recent.length>=Math.min(2,week||2):true),
    });
  }
  if(!players.length) throw Error('No player data');
  const upcoming=Date.parse(label(data.openingWeekDate))>now;
  return {league,players,week,next:sp?(upcoming?currentES:num(data.nextWeek)):num(next?.id),
    deadline:sp?'':label(next?.deadline_time),updated:new Date(now).toISOString()};
}

async function get(url:string) {
  const response=await fetch(url,{signal:AbortSignal.timeout(8500),cache:'no-store'});
  if(!response.ok) throw Error('Fantasy provider unavailable');
  return response.json();
}
export async function loadBoard(league:Game) {
  if(league!=='esp') return board(league,await get(league==='ksa'?'https://fantasy.spl.com.sa/api/bootstrap-static/':'https://fantasy.premierleague.com/api/bootstrap-static/'));
  const base='https://fantasy-api.llt-services.com/api/';
  const [elements,teams,week]=await Promise.all([get(base+'v1/competition/1/players'),get(base+'v3/teams-master'),get(base+'v1/competition/1/week/current')]);
  return board(league,{elements,teams,...week});
}
