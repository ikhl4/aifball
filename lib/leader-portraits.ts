import {gunzipSync} from 'node:zlib';
import {fetchLeaderProvider} from './leader-provider-backoff';

// FotMob's competition and season IDs are distinct. Never request a different
// season just because its catalogue is populated (MLS uses a calendar year).
const editions = new Map(Object.entries({
  'eng.1':36781, 'esp.1':38843, 'ger.1':1000001451, 'fra.1':1000001834,
  'ita.1':36072, 'ksa.1':1000000494, 'usa.1':29580, 'uefa.champions':47760,
  'uefa.europa':47759, 'uefa.europa.conf':47761,
}));
type Entry = {name:string; team:string; photo:string|null; logo:string|null};

function identity(name:unknown, club:unknown) {
  if (typeof name !== 'string' || typeof club !== 'string') return;
  const clean = (s:string) => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const person=clean(name), team=clean(club).replace(/ fc$/,'');
  if (!person.includes(' ') || !team) return;
  return person+'|'+team;
}

// A new leader may not be in the offline ID bridge yet. Match only unique
// full name + club pairs inside the same competition/season. Never consume
// the catalogue's ranks, totals, arbitrary URLs, or provider IDs as ESPN IDs.
export function attachPortraits<T extends Entry>(rows:T[], stats:unknown):T[] {
  if (!Array.isArray(stats)) return rows;
  const candidates=new Map<string,number|null>();
  for(const row of stats) {
    const key=identity(row?.ParticipantName,row?.TeamName);
    // The public catalogue actually spells this field "ParticiantId".
    const id=row?.ParticiantId ?? row?.ParticipantId;
    if (!key || !Number.isSafeInteger(id) || id<=0) continue;
    candidates.set(key, candidates.has(key) && candidates.get(key)!==id ? null : id);
  }
  const keys=rows.map(row=>identity(row.name,row.team));
  return rows.map((row,i)=>{
    const key=keys[i];
    const id=key && keys.indexOf(key)===keys.lastIndexOf(key) && candidates.get(key);
    if(row.photo || !id)return row;
    return {...row,photo:'https://images.fotmob.com/image_resources/playerimages/'+id+'.png'};
  });
}

export async function completePortraits<T extends Entry>(rows:T[],league:string,providerId:number,year:number,kind:'goals'|'assists') {
  const season=editions.get(league);
  if (!season || year!==2026 || !rows.some(row=>row.logo&&!row.photo))return rows;
  const stat=kind==='goals'?'goals':'goal_assist';
  try {
    // At most one optional, cached lookup for the entire table, never one per player.
    const url=new URL('https://data.fotmob.com/stats/'+providerId+'/season/'+season+'/'+stat+'.json');
    const response=await fetchLeaderProvider(url,{next:{revalidate:21600},signal:AbortSignal.timeout(900)});
    if(!response.ok || Number(response.headers.get('content-length'))>512000)return rows;
    const bytes=Buffer.from(await response.arrayBuffer());
    if(bytes.length>512000)return rows;
    const raw=bytes[0]===31&&bytes[1]===139 ? gunzipSync(bytes,{maxOutputLength:2000000}) : bytes;
    const list=JSON.parse(raw.toString('utf8'))?.TopLists?.[0];
    return list?.StatName===stat ? attachPortraits(rows,list.StatList) : rows;
  } catch { return rows; } // Image availability must never block the rankings.
}
