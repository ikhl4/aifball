import { COMPETITIONS } from './competitions';
import { teamSearchNames } from './football-names-ar';
import type { espnLeaders } from './espn-leaders';
import type { Schedule } from './league-fixtures';
import type { ClubScope } from './football-stats';

type Row={name:string;pos:number;played:number;won:number;draw:number;lost:number;pts:number;gf:number;ga:number;gd:number};
type Table={league:string;season:string;seasonName?:string|null;groupCount:number;rows:Row[]};
type Leaders=Awaited<ReturnType<typeof espnLeaders>>;
const label=(s:string)=>s.replace(/[<>\[\]*_`|\r\n]/g,' ').trim();
const number=(n:number)=>Number.isSafeInteger(n)&&n>=0;
const ratio=(n:number,d:number)=>Number((n/d).toFixed(2));
const key=(s:string)=>s.normalize('NFKD').replace(/[\p{M}ـ]/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();

function matching(club:string) {
  const names=new Set(teamSearchNames(club).map(key));
  return (name:string)=>!!name && names.has(key(name));
}

// Only report derived data when the completed fixtures agree with the table.
// Postponed games, cached calendars and live scores aren't zeroes.
function splitResults(row:Row,scope:ClubScope,schedule?:Schedule) {
  if(!schedule || schedule.season!==scope.year || schedule.snapshot || schedule.partial || !Array.isArray(schedule.games))return '';
  const matches=matching(scope.club);
  const games=schedule.games.filter(g=>g.state==='final' && (matches(g.home.name)||matches(g.away.name))).sort((a,b)=>b.time-a.time);
  if(games.length!==row.played || new Set(games.map(g=>g.id)).size!==games.length)return '';
  let gf=0,ga=0,clean=0,blank=0,won=0,draw=0;
  const home=[0,0,0],away=[0,0,0],recent:string[]=[];
  for(const game of games){
    const local=matches(game.home.name);
    const score=game.score?.match(/^(\d+)\s*[-–]\s*(\d+)$/);
    if(!score || !game.id || !Number.isFinite(game.time) || game.time>Date.now() || local===matches(game.away.name))return '';
    const a=Number(score[local?1:2]),b=Number(score[local?2:1]);
    const result=a>b?0:a===b?1:2;
    (local?home:away)[result]++;
    gf+=a;ga+=b;
    if(!b)clean++;
    if(!a)blank++;
    if(!result)won++;
    if(result===1)draw++;
    if(recent.length<5)recent.push(['فوز','تعادل','خسارة'][result]);
  }
  if(gf!==row.gf||ga!==row.ga||won!==row.won||draw!==row.draw)return '';
  return '|شباك نظيفة|'+clean+'|\n|مباريات بلا تسجيل|'+blank+'|\n\n'+
    '**داخل وخارج الأرض** (فوز، تعادل، خسارة)\n\n'+
    '- على أرضه: '+home.join('، ')+'\n- خارج أرضه: '+away.join('، ')+
    '\n- آخر '+recent.length+' من الأحدث: '+recent.join('، ');
}

type ShortStat='rank'|'points'|'scored'|'conceded';
export function renderClubStats(scope:ClubScope,table:Table,schedule?:Schedule,leaders?:Leaders,short?:ShortStat) {
  const {code,year,club}=scope;
  if(table?.league!==code||table.groupCount!==1||!Array.isArray(table.rows)||table.rows.length<2||
      ![String(year),year+'/'+(year+1),year+'-'+(year+1),year+'/'+String(year+1).slice(2)].includes(String(table.season)))return;
  const labelYear=table.seasonName?.match(/\b((?:19|20)\d{2})(?:[–/-](\d{2}|\d{4}))?\b/);
  if(labelYear && (Number(labelYear[1])!==year ||
      (labelYear[2] && String(year+1).slice(-labelYear[2].length)!==labelYear[2])))return;
  const matches=matching(club);
  const rows=table.rows.filter(r=>matches(r.name));
  if(rows.length!==1)return;
  const r=rows[0];
  if(![r.pos,r.played,r.won,r.draw,r.lost,r.pts,r.gf,r.ga].every(number)||!r.played||!r.pos||
    r.pos>table.rows.length||table.rows.filter(other=>other.pos===r.pos).length!==1||r.won+r.draw+r.lost!==r.played||r.gf-r.ga!==r.gd)return;
  const heading='**'+club+'** · '+COMPETITIONS[code].ar+' · '+year+'–'+(year+1);
  const position='المركز **'+r.pos+'** بـ **'+r.pts+' نقطة** من '+r.played+' مباراة، بمتوسط '+ratio(r.pts,r.played)+' نقطة للمباراة.';
  if(short){
    if(short==='rank')return heading+'\n\n'+position;
    const metric={
      points:'النقاط: **'+r.pts+'**',
      scored:'الأهداف المسجلة: **'+r.gf+'**',
      conceded:'الأهداف المستقبلة: **'+r.ga+'**',
    }[short];
    return heading+'\n\n'+metric+' · المباريات: '+r.played;
  }
  const extras=splitResults(r,scope,schedule);
  const lines=[
    heading,position,
    '|المؤشر|القيمة|\n|---|---|\n|فوز / تعادل / خسارة|'+[r.won,r.draw,r.lost].join(' / ')+'|\n'+
    '|نسبة الفوز|'+ratio(r.won*100,r.played)+'%|\n|سجّل|'+r.gf+'|\n|استقبل|'+r.ga+'|\n'+
    '|فارق الأهداف|'+(r.gd>0?'+':'')+r.gd+'|\n|أهدافه في المباراة|'+ratio(r.gf,r.played)+'|\n'+
    '|ما يستقبله في المباراة|'+ratio(r.ga,r.played)+'|'+(extras?'\n'+extras:'')
  ];
  // These are league lists, not complete club rosters.
  const highlights:string[]=[];
  for(const kind of ['goals','assists'] as const){
    const group=leaders?.[kind]?.filter(p=>matches(p.team)&&p.name&&number(p.value)&&p.value>0)
      .sort((a,b)=>b.value-a.value).slice(0,3);
    if(group?.length)highlights.push('- '+(kind==='goals'?'الأهداف':'التمريرات الحاسمة')+': '+group.map(p=>label(p.name)+' ('+p.value+')').join('، '));
  }
  if(highlights.length)lines.push('**من لاعبيه في قوائم متصدري الدوري**\n\n'+highlights.join('\n'));
  return lines.join('\n\n');
}

// Share in-flight work for different clubs in the same competition, not
// conversations or user requests. Only keep a verified table for 45 seconds.
type Bundle={table?:Table;games?:Schedule;leaders?:Leaders};
const pending=new Map<string,Promise<Bundle>>();
const cache=new Map<string,{until:number;data:Bundle}>();
async function load(scope:ClubScope,tableOnly:boolean) {
  const {code,year}=scope, data:Bundle={};
  const controller=new AbortController();
  const request=(name:string)=>new Request('https://aifball.com/api/'+name+'?league='+encodeURIComponent(code)+'&season='+year,{signal:controller.signal});
  const table=import('../app/api/standings/route').then(m=>m.GET(request('standings')))
    .then(async r=>{if(r.ok)data.table=await r.json();}).catch(()=>{});
  const games=tableOnly?undefined:import('../app/api/league-fixtures/route').then(m=>m.GET(request('league-fixtures')))
    .then(async r=>{if(r.ok)data.games=await r.json();}).catch(()=>{});
  const leaders=tableOnly?undefined:import('./espn-leaders').then(m=>m.espnLeaders(code,year)).then(result=>{data.leaders=result;}).catch(()=>{});
  let deadline:ReturnType<typeof setTimeout>|undefined;
  try{
    await Promise.race([Promise.all([table,games,leaders]),new Promise<void>(done=>{deadline=setTimeout(done,tableOnly?(year<new Date().getUTCFullYear()-1?3500:1250):1800);})]);
    return {...data};
  } finally {
    if(deadline!==undefined)clearTimeout(deadline);
    controller.abort();
  }
}
export async function clubStatsAnswer(scope:ClubScope,signal:AbortSignal,summary:ShortStat|boolean=false){
  const short=summary===true?'rank':summary||undefined;
  const tableOnly=Boolean(short);
  const id=scope.code+':'+scope.year+(tableOnly?':table':'');
  const render=(data:Bundle)=>data.table && renderClubStats(scope,data.table,data.games,data.leaders,short);
  signal.throwIfAborted();
  try {
    const hit=cache.get(id);
    if(hit && hit.until>Date.now()){
      const answer=render(hit.data);
      if(answer)return answer;
    }
    let task=pending.get(id);
    if(!task){
      task=load(scope,tableOnly).finally(()=>pending.delete(id));
      pending.set(id,task);
    }
    const data=await task;
    signal.throwIfAborted();
    const answer=render(data);
    if(answer){
      if(cache.size>=12)cache.clear();
      cache.set(id,{data,until:Date.now()+45000});
    }
    return answer;
  } catch(e) { if(signal.aborted)throw e; }
}

// Short domestic metrics can use a verified split-season table directly.
// A calendar year on its own is ambiguous, especially across leagues.
export function seasonScope(scope:ClubScope,season:string):ClubScope|undefined {
  if (/^(?:هذا الموسم|الموسم الحالي)$/.test(season)) return scope;
  if (/^الموسم (?:الماضي|السابق)$/.test(season)) return {...scope,year:scope.year-1};
  const pair=season.match(/^(?:موسم )?((?:19|20)\d{2})[/-](\d{2}|\d{4})$/);
  if(!pair)return;
  const year=Number(pair[1]);
  if(year>scope.year || String(year+1).slice(-pair[2].length)!==pair[2])return;
  return {...scope,year};
}
