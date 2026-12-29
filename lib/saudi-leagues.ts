import { COMPETITIONS } from './competitions';
import type { Fixture, Schedule, Side } from './league-fixtures';

// SAFF's public website lists season-specific competitions. Use the listed code
// for requests, not the ID of a similarly named club, cup or archived edition.
const api = 'https://saff.com.sa/api/v1/competitions';
const edition = '2026-2027';
const fail = (reason: string): never => { throw new Error('SAFF_' + reason); };
const integer = (n: unknown, min = 0): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= min;
const label = (s: unknown) => typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '';
function crest(value: unknown) {
  try {
    const url = new URL(label(value));
    if (url.origin === 'https://api.saff.sa' && url.pathname === '/getPhoto' && url.searchParams.has('idClub')) return url.href;
  } catch { /* No badge supplied. */ }
  return null;
}

type Entry = {competition_id:number; code:string; sport_en:string; type_en:string; season?:{year?:string}};
type TableRow = {
  rank:number; team_id:number; team_ar:string; team_en?:string; logo?:string;
  played:number; won:number; drawn:number; lost:number; goals_for:number; goals_against:number;
  goal_difference:number; points:number;
};
type Table = {name_ar:string; name_en:string; rows:TableRow[]};
type FeedSide = {name_ar?:string; name_en?:string; logo?:string};
type Game = {
  source_id:number; played_at:string; round?:number; status:string;
  home?:FeedSide; away?:FeedSide; goal_home?:number; goal_away?:number;
};
type Feed = {standings:Table[]; records:Game[]; total:number};

async function read<T>(path:string, seconds:number, signal?:AbortSignal):Promise<T> {
  const timeout = AbortSignal.timeout(8500);
  const response = await fetch(api + path, {
    headers:{Accept:'application/json'}, redirect:'error', next:{revalidate:seconds},
    signal:signal ? AbortSignal.any([signal,timeout]) : timeout,
  });
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) fail('SOURCE_UNAVAILABLE');
  const body = await response.json();
  if (!body?.success || !body.data) fail('SOURCE_UNAVAILABLE');
  return body.data;
}

async function feedFor(league:string, season:string|null, signal?:AbortSignal) {
  const config = COMPETITIONS[league];
  if (!config?.saffId) throw Error('SAFF_COMPETITION_MISMATCH');
  if (season && !['2026','2026-27',edition,'2026/2027'].includes(season)) fail('UNSUPPORTED_SEASON');
  const index = await read<{records:Entry[]}>('?page=1&limit=100&season='+edition,21600,signal);
  if (!Array.isArray(index.records)) fail('SOURCE_UNAVAILABLE');
  const entries = index.records.filter(entry => entry?.competition_id === config.saffId);
  const item = entries[0];
  if (entries.length !== 1 || item.season?.year !== edition || item.type_en !== 'League' ||
      item.sport_en !== 'Grass' || typeof item.code !== 'string' || !item.code || item.code.length > 200)
    fail('COMPETITION_MISMATCH');
  // The website encodes the catalogue value again as one URL path component.
  // All standings groups are independent of pagination of the games array.
  return read<Feed>('/'+encodeURIComponent(item.code)+'/matches?page=1&limit=500&scope=all',300,signal);
}

export function saudiTable(league:string, tables:Table[]) {
  const config = COMPETITIONS[league];
  if (!config?.saffId || !Array.isArray(tables) || !tables.length) fail('INCOMPLETE_TABLE');
  const teams = new Set<number>(), titles = new Set<string>();
  const groups = tables.map((group, index) => {
    if (!Array.isArray(group?.rows) || !group.rows.length) fail('INCOMPLETE_TABLE');
    const name = label(group.name_ar);
    if (!name || titles.has(name)) fail('AMBIGUOUS_TABLE');
    titles.add(name);
    const rows = group.rows.map((r, i) => {
      if (!r || r.rank !== i+1 || !integer(r.team_id,1) || teams.has(r.team_id) || !label(r.team_ar) ||
          ![r.played,r.won,r.drawn,r.lost,r.goals_for,r.goals_against].every(n => integer(n)) ||
          !Number.isSafeInteger(r.points) || r.won+r.drawn+r.lost !== r.played ||
          r.goals_for-r.goals_against !== r.goal_difference) fail('INVALID_ROW');
      teams.add(r.team_id);
      // Official points include sanctions. Don't re-sort equal points or recalculate them.
      return {id:'saff:'+r.team_id, pos:r.rank, name:label(r.team_ar), nameEn:label(r.team_en) || null,
        logo:crest(r.logo), played:r.played, won:r.won, draw:r.drawn, lost:r.lost,
        gf:r.goals_for, ga:r.goals_against, gd:r.goal_difference, pts:r.points};
    });
    return {id:'saff-'+config.saffId+'-'+(index+1),name,nameEn:label(group.name_en),rows};
  });
  // Do not silently present a partial feed as a complete first-team table.
  const expected:Record<number,[number,number]> = {362:[1,18],363:[2,32],370:[4,40],375:[18,61],399:[1,24]};
  const size = expected[config.saffId!];
  if (size && (groups.length !== size[0] || teams.size !== size[1])) fail('INCOMPLETE_TABLE');
  return {source:'SAFF' as const,sourceUrl:config.officialUrl,league,leagueName:config.ar,season:edition,
    seasonName:edition,groups,rows:groups.length===1?groups[0].rows:[],groupCount:groups.length,updatedAt:new Date().toISOString()};
}

export async function saudiStandings(league:string,season:string|null,signal?:AbortSignal) {
  return saudiTable(league,(await feedFor(league,season,signal)).standings);
}

function side(raw?:FeedSide):Side|null {
  const arabic=label(raw?.name_ar), name=label(raw?.name_en)||arabic;
  if (!name) return null;
  return {name,arabic:arabic||undefined,logo:crest(raw?.logo)||''};
}

export function saudiSchedule(feed:Feed, season:number):Schedule {
  if (!Array.isArray(feed?.records) || !feed.records.length) throw Error('SAFF_NO_MATCHES');
  const games:Fixture[]=[];
  const seen=new Set<number>();
  // SAFF publishes venue-local Saudi time, with no timezone offset.
  for (const event of feed.records) {
    const home=side(event?.home), away=side(event?.away);
    const stamp=label(event?.played_at);
    if (!home || !away || !integer(event.source_id,1) || seen.has(event.source_id) ||
        !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(stamp)) continue;
    const time=Date.parse(stamp+'+03:00');
    if (!Number.isFinite(time) || time<Date.UTC(season,6,1)-10800000 || time>=Date.UTC(season+1,6,1)-10800000) continue;
    const final=event.status==='previous' && integer(event.goal_home) && integer(event.goal_away);
    const state=final?'final':event.status==='upcoming'&&!stamp.endsWith('T00:00:00')?'pre':'tbd';
    seen.add(event.source_id);
    games.push({id:'saff:'+event.source_id,time,round:integer(event.round,1)?event.round:null,home,away,state,
      score:final?event.goal_home+' - '+event.goal_away:null});
  }
  if (!games.length) throw Error('SAFF_NO_MATCHES');
  return {source:'SAFF',season,games:games.sort((a,b)=>a.time-b.time),partial:games.length!==feed.total};
}

export async function saudiFixtures(league:string, season:number, signal?:AbortSignal) {
  return saudiSchedule(await feedFor(league,String(season),signal),season);
}
