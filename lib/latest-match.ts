import { COMPETITIONS } from './competitions';

type Match = { date: string; league: string; competition: string; home: string; away: string; homeScore: number; awayScore: number; id: string };
const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u064b-\u065f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const aliases: Record<string,string[]> = {
  'الاتحاد':['al ittihad','al-ittihad','الاتحاد'], 'الهلال':['al hilal','al-hilal','الهلال'],
  'برشلونة':['barcelona','barca','barça','برشلونة'], 'ريال مدريد':['real madrid','ريال مدريد'],
  'النصر':['al nassr','al-nassr','النصر'], 'الأهلي':['al ahli','al-ahli','الأهلي'],
  'مانشستر سيتي':['manchester city','مانشستر سيتي'], 'ليفربول':['liverpool','ليفربول'],
  'أرسنال':['arsenal','ارسنال','أرسنال'], 'باريس سان جيرمان':['paris saint germain','psg','باريس سان جيرمان'],
  'بايرن ميونخ':['bayern munich','bayern münchen','بايرن ميونخ']
};
export function scopedLatestQuery(query:string):boolean {
  const q = norm(query);
  return /(?:سيدات|نسائي|رجال تحت|شباب ريال|للشباب|ناشئات|نساء|كاستيا|مواجهات|بين |دوري |كاس |كأس |الموسم الماضي|عام |20[0-9]{2}|[٠-٩]{4}|ناشئين|الشباب تحت|رديف|تحت\s*[0-9٠-٩]|السكندري|المصري|السوداني|طرابلس|ام درمان|الليبي|التونسي|الاردني|الاماراتي|القطري|البحريني|الكويتي|دبي|بنغازي|المنستيري|السوري|الجزايري|الجزائري|الاحمر|العراقي|المغربي|omdurman|alexandria|egypt|sudan|libya|dubai|qatar|ضد|أمام|امام|في دوري|في كاس|في الدوري|في الكاس|مباريات|هداف|اهداف|سجل|بطولة|\b(?:women|youth|reserves|against|vs|u\s?\d{2}|matches|goals)\b)/iu.test(q)
    || /(?:اخر|احدث|last|latest)\s*[0-9٠-٩]/i.test(q);
}
export function requestedTeam(query:string):string|null {
 if(scopedLatestQuery(query))return null;
 const q=norm(query);
 if(!/(?:آخر|اخر|احدث|أحدث|last|latest)/i.test(query)||!/(?:مباراة|مباريات|لقاء|مواجهة|نتيجة|match|game|result)/i.test(query))return null;
 if(/(?:ملخص|تحليل|تشكيل|احصائيات|إحصائيات|فيديو|القادم|القادمة|next|highlights)/i.test(query))return null;
 const found=Object.entries(aliases).filter(([,names])=>names.some(n=>{
   const name=norm(n);
   return (' '+q+' ').includes(' '+name+' ') || (' '+q+' ').includes(' ل'+name+' ') ||
     (name.startsWith('ال') && (' '+q+' ').includes(' ل'+name.slice(1)+' '));
 }));
 if(found.length===1)return found[0][0];
 // Arbitrary team names are not silently guessed from conversational prose.
 return null;
}
const competitionsByTeam=(team:string):string[]=>{
 const sa=['الاتحاد','الهلال','النصر','الأهلي'];
 if(sa.includes(team))return ['ksa.1','afc.champions','ksa.kings.cup','afc.cup'];
 if(team==='برشلونة'||team==='ريال مدريد')return ['esp.1','uefa.champions','esp.copa_del_rey','uefa.europa'];
 if(team==='بايرن ميونخ')return ['ger.1','uefa.champions','ger.dfb_pokal'];
 if(team==='باريس سان جيرمان')return ['fra.1','uefa.champions','fra.coupe_de_france'];
 return ['eng.1','uefa.champions','uefa.europa','uefa.europa.conf','eng.fa','eng.league_cup'];
};
function scoreValue(raw: unknown): number | null {
  const parse = (v: unknown) => {
    const n = typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v) : v;
    return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : null;
  };
  if (!raw || typeof raw !== 'object') return parse(raw);
  const { displayValue, value } = raw as { displayValue?: unknown; value?: unknown };
  if (displayValue != null && value != null && parse(displayValue) !== parse(value)) return null;
  return parse(displayValue ?? value);
}

function sideName(side: any): string {
  // Never override a specific senior/youth distinction with a common short label.
  return [side?.team?.displayName, side?.team?.name, side?.team?.shortDisplayName]
    .find(n => typeof n === 'string' && n.trim())?.trim() || '';
}

type Candidate = { time: number; match: Match | null; id: string };
function extract(event:any,league:string,team:string,start:number,end:number):Candidate|null {
  const comp = event?.competitions?.[0], sides = comp?.competitors;
  if (!Array.isArray(sides) || sides.length !== 2) return null;
  const home = sides.find(x => x?.homeAway === 'home'), away = sides.find(x => x?.homeAway === 'away');
  const h = sideName(home), a = sideName(away);
  const providerNames: Record<string, string[]> = {
    'الاتحاد': ['Al Ittihad Jeddah','Al Ittihad Club'],
    'الهلال': ['Al Hilal Riyadh','Al Hilal Saudi'],
    'الأهلي': ['Al Ahli Saudi','Al Ahli Jeddah'],
    'النصر': ['Al Nassr Riyadh'],
    'باريس سان جيرمان': ['Paris Saint Germain'],
  };
  const wanted = [...(aliases[team] || []), ...(providerNames[team] || [])].map(norm);
  const matches = (name:string) => wanted.includes(norm(name).replace(/^(fc|cf) /,'').replace(/ (fc|cf|sfc)$/,''));
  if (!matches(h) && !matches(a)) return null;
  const statuses = [comp?.status?.type, event?.status?.type].filter(Boolean);
  if (!statuses.some(s => s.completed === true || s.state === 'post')) return null;
  const date = event?.date;
  const time = typeof date === 'string' && /^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(date) ? Date.parse(date) : NaN;
  if (time < start || time > end) return null;
  const id = String(event.id ?? '');
  const invalid = {time:Number.isFinite(time) ? time : end, match:null, id};
  if (!Number.isFinite(time) || !h || !a || matches(h) === matches(a)) return invalid;
  if (statuses.some(s => s.completed === false || (s.state && s.state !== 'post') ||
      /POSTPON|CANCEL|SUSPEND|ABANDON|DELAY|IN_PROGRESS|SCHEDULED|HALFTIME/i.test(s.name || ''))) return invalid;
  const hs = scoreValue(home.score), as = scoreValue(away.score);
  if (hs === null || as === null) return invalid;
  return {time, id, match:{date,league,competition:COMPETITIONS[league]?.ar || league,
    home:h,away:a,homeScore:hs,awayScore:as,id}};
}
export async function latestVerifiedMatch(team:string,signal?:AbortSignal):Promise<{match:Match|null;complete:boolean; rejected?:boolean}> {
 const leagues=competitionsByTeam(team),end=new Date(),start=new Date(end.getTime()-35*86400000);
 const dates=start.toISOString().slice(0,10).replace(/-/g,'')+'-'+end.toISOString().slice(0,10).replace(/-/g,'');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
 const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 try {
  const result=await Promise.allSettled(leagues.map(async league=>{
   const url='https://site.api.espn.com/apis/site/v2/sports/soccer/'+encodeURIComponent(league)+'/scoreboard?dates='+dates+'&limit=500';
   const response=await fetch(url,{signal:controller.signal,cache:'no-store'});
   if(!response.ok)throw Error('HTTP '+response.status);
   const data=await response.json();if(!Array.isArray(data.events))throw Error('INVALID_EVENTS');
   return data.events.map((e:any)=>extract(e,league,team,start.getTime(),end.getTime())).filter((m:Candidate|null):m is Candidate=>m!==null) as Candidate[];
  }));
  const complete=result.every(r=>r.status==='fulfilled');
  const candidates = result.flatMap(r => r.status === 'fulfilled' ? r.value : []).sort((a,b) => b.time-a.time);
  const first = candidates[0];
  if (!first) return {match:null,complete};
  const current = first.match;
  // Never fall through to an older score if the latest final is disputed.
  if (!current || candidates.some(row => {
    if (row.time !== first.time && (!first.id || first.id !== row.id)) return false;
    const other = row.match;
    return !other || row.time !== first.time || norm(other.home) !== norm(current.home) ||
      norm(other.away) !== norm(current.away) || other.homeScore !== current.homeScore ||
      other.awayScore !== current.awayScore;
  })) return {match:null, complete:false, rejected:true};
  return {match:current,complete};
 }catch{return {match:null,complete:false};}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
export function latestMatchText(team:string,m:Match):string {
 const day=new Intl.DateTimeFormat('ar-SA-u-ca-gregory',{timeZone:'Asia/Riyadh',year:'numeric',month:'long',day:'numeric'}).format(new Date(m.date));
 return '**آخر مباراة مكتملة عُثر عليها — '+team+'**\n\n**'+m.home+' '+m.homeScore+' – '+m.awayScore+' '+m.away+'**\n\n**البطولة:** '+m.competition+'\n\n**التاريخ:** '+day+'\n\n**المصدر:** ESPN · نتيجة مكتملة ضمن البطولات التي تم فحصها.';
}
