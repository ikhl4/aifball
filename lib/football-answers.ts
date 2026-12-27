import { COMPETITIONS, officialPlayerStats } from './competitions';
import { calendarYear, domestic, seasonFor, type Fixture, type Schedule, type Side } from './league-fixtures';
import { footballNameInArabic } from './football-names-ar';

const normalize = (s:string) => s.normalize('NFKC').toLowerCase()
  .replace(/[٠-٩]/g, d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .replace(/[\u064b-\u065fـ]/g,'').replace(/[إأآ]/g,'ا').replace(/ة/g,'ه')
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const leagues = Object.keys(domestic).flatMap(code=>{
  const c=COMPETITIONS[code];
  return [c.ar,c.en,...c.aliases,...(code==='ksa.1'?['دوري روشن']:[])].map(name=>({code,name:normalize(name)}));
}).sort((a,b)=>b.name.length-a.name.length);
type Intent={code:string; kind:'day'|'round'|'next'|'goals'|'assists'|'leader'; number?:number; team?:string};
export function footballIntent(query:string):Intent|undefined{
  if(query.length>180)return;
  const q=' '+normalize(query).replace(/(^| )لدوري /g,'$1دوري ').replace(/(^| )للدوري /g,'$1الدوري ')+' ';
  const match=leagues.find(l=>q.includes(' '+l.name+' '));
  if(!match)return;
  const {code,name}=match;
  const rest=q.replace(' '+name+' ',' ').trim().replace(/^(?:ابي|ابغي|ابغى|اعطني|عطني|اعرض|وش|ايش|ما هي|اريد) /,'')
    .replace(/ (?:هذا الموسم|الموسم الحالي|حاليا|الان)$/,'').replace(/ (?:في|من|ل)$/,'');
  if(/^(?:من |مين )?(?:هو )?(?:هداف|الهداف|هدافين|ترتيب الهدافين|ترتيب هدافي|ترتيب هدافين|قائمه الهدافين|الهدافين|top scorers?)$/.test(rest))return {code,kind:'goals'};
  if(/^(?:من |مين )?(?:هو )?(?:اكثر من صنع اهداف|افضل صانع اهداف|ترتيب صناع اللعب|صناع اللعب|صناع الاهداف|top assists)$/.test(rest))return {code,kind:'assists'};
  if(/^(?:من |مين )?(?:هو )?(?:متصدر|المتصدر|يتصدر|في الصداره|leader)$/.test(rest))return {code,kind:'leader'};
  const day=rest.match(/^(?:(?:جدول|مواعيد|نتائج) )?مباريات (امس|اليوم|غدا|بكره|بكرا|بعد بكره|قبل امس)$/);
  if(day)return {code,kind:'day',number:day[1]==='اليوم'?0:day[1]==='امس'?-1:day[1]==='قبل امس'?-2:day[1]==='بعد بكره'?2:1};
  const round=rest.match(/^(?:(?:جدول|مواعيد|نتائج) )?(?:مباريات )?(?:الجوله|جوله|matchday|round) (?:رقم )?(القادمه|الجايه|المقبله|[1-9]\d?)$/);
  if(round)return {code,kind:'round',number:Number(round[1])||undefined};
  if(/^(?:مباريات (?:الجوله )?(?:القادمه|الجايه|المقبله)|next round|next fixtures)$/.test(rest))return {code,kind:'round'};
  const team=rest.match(/^(?:(?:متى|موعد) )?مباراه (.+?) (?:القادمه|الجايه|المقبله)$/)?.[1] ||
    rest.match(/^متى (?:يلعب|مباراه) (.+)$/)?.[1];
  if(team&&!/(?:^| )(?:في|ضد|عام|موسم|تحت|سيدات|دوري|كاس|و|٢٠|20\d\d)(?: |$)/.test(team))return {code,kind:'next',team};
}

const dayKey=(ms:number)=>new Date(ms+10800000).toISOString().slice(0,10);
const safe=(s:string)=>s.replace(/[<>\[\]*_`|\r\n]/g,' ').trim();
const teamName=(s:Side)=>safe(s.arabic||footballNameInArabic(s.name)||s.name);
const title=(code:string,year:number)=>COMPETITIONS[code].ar+' · '+year+(calendarYear(code)?'':'/'+String(year+1).slice(-2));
export function scheduleAnswer(intent:Intent,data:Schedule,now:number):string|undefined{
  const {code,kind,number,team}=intent;
  if(!data.games.length||data.season!==seasonFor(code,new Date(now)))return;
  const available=data.games.filter(g=>['pre','tbd'].includes(g.state)&&g.time>=now).sort((a,b)=>a.time-b.time);
  let games:Fixture[]=[], heading='';
  if(kind==='day'){
    const date=dayKey(now+(number??0)*86400000);
    games=data.games.filter(g=>dayKey(g.time)===date);
    heading='مباريات '+date;
  }else if(kind==='next'&&team){
    const names=new Set(data.games.flatMap(g=>[g.home,g.away]).filter(s=>[teamName(s),s.name].some(n=>normalize(n)===team)).map(s=>s.name));
    if(names.size!==1)return;
    games=available.filter(g=>names.has(g.home.name)||names.has(g.away.name)).slice(0,1);
    heading='أقرب مباراة مجدولة في الدوري حسب البيانات المتاحة';
  }else if(kind==='round'){
    const n=number??available[0]?.round;
    if(!n)return;
    games=data.games.filter(g=>g.round===n);
    if(new Set(games.map(g=>g.phase)).size>1)return;
    heading='الجولة '+n;
  }
  if(!games.length||games.length>35)return;
  // Saved calendars can establish scheduled dates, never live scores or fresh results.
  if(data.snapshot && games.some(g=>g.state==='live'))return;
  if(data.snapshot && games.some(g=>g.time<now && g.state!=='final' && g.state!=='cancelled' && g.state!=='postponed'))return;
  const rows=games.map(g=>{
    const h=teamName(g.home),a=teamName(g.away);
    const date=new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn',{timeZone:'Asia/Riyadh',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(g.time);
    const clock=new Date(g.time+10800000).toISOString().slice(11,16);
    const score=g.score?.match(/^(\d+)\s*[-–]\s*(\d+)(?:\s*\((\d+)\s*[-–]\s*(\d+) PEN\))?$/);
    if(g.state==='final'&&score?.[3]&&score[1]===score[2]&&score[3]!==score[4])
      return '- '+date+' · '+h+' ('+score[1]+') – '+a+' ('+score[2]+') · ركلات الترجيح '+h+' ('+score[3]+') – '+a+' ('+score[4]+')';
    if((g.state==='final'||g.state==='live')&&score)
      return '- '+date+' · '+h+' ('+score[1]+') – '+a+' ('+score[2]+') · '+(g.state==='live'?'مباشر':'انتهت');
    const state=g.state==='cancelled'?'ملغاة':g.state==='postponed'?'مؤجلة':g.state==='tbd'?'الوقت غير محدد':
      g.state==='pre'&&g.time>=now?clock:'النتيجة غير مؤكدة';
    return '- '+date+' · '+h+' × '+a+' · '+state;
  });
  return (data.snapshot?'حسب الجدول المحفوظ، دون تأكيد مباشر للتغييرات\n\n':'')+'**'+heading+' | '+title(code,data.season)+'**\n\n'+rows.join('\n')+
    '\n\nبتوقيت الرياض · المصدر '+safe(data.source)+
    (data.snapshot?' · نسخة محفوظة في 26 ديسمبر 2026، وقد تتغير المواعيد.':'')+
    (data.partial?'\n\nالتغطية جزئية وقد توجد مباريات أخرى.':'');
}

export function rankingAnswer(intent:Intent,data:any,year:number):string|undefined{
  const {code,kind}=intent;
  if(data?.league!==code||!['FotMob','ESPN','API-Football','SAFF'].includes(data.source))return;
  const suffix='\n\n'+title(code,year)+' · المصدر '+data.source;
  if(kind==='leader'){
    if(![String(year),year+'/'+(year+1),year+'-'+(year+1),year+'/'+String(year+1).slice(2)].includes(String(data.season))||
       data.groupCount!==1||!Array.isArray(data.rows)||data.rows.length<2)return;
    const leaders=data.rows.filter((r:any)=>r.pos===1);
    const first=leaders[0];
    if(leaders.length!==1||!first.name||!Number.isInteger(first.pts)||!Number.isInteger(first.played)||first.played<1||
       data.rows.some((r:any)=>!Number.isInteger(r.pts)||r.pts>first.pts))return;
    return '**'+teamName(first)+'** يتصدر برصيد '+first.pts+' نقطة من '+first.played+' مباراة.'+suffix;
  }
  if(data.kind!==kind||data.season!==year||!Array.isArray(data.players)||!data.players.length)return;
  const players=data.players;
  if(players.some((p:any)=>!p.name||!Number.isSafeInteger(p.value)||p.value<0)||new Set(players.map((p:any)=>p.id)).size!==players.length)return;
  players.sort((a:any,b:any)=>b.value-a.value);
  if(!players[0].value)return;
  const cutoff=players[Math.min(4,players.length-1)].value;
  const rows=players.filter((p:any)=>p.value>=cutoff&&p.value>0).map((p:any)=>
    '- '+safe(p.name)+(p.team?' ('+safe(p.team)+')':'')+' · '+p.value);
  return '**'+(kind==='goals'?'ترتيب الهدافين بالأهداف':'ترتيب صناع اللعب بالتمريرات الحاسمة')+'**\n\n'+rows.join('\n')+suffix;
}

// Call the same validated handlers as the UI. No request host, cookies or credentials are forwarded.
export async function footballAnswer(intent:Intent,signal:AbortSignal){
  const {code,kind}=intent;
  const year=seasonFor(code,new Date());
  const request=(path:string)=>new Request('https://aifball.com/api/'+path+'?league='+encodeURIComponent(code)+'&season='+year+'&kind='+kind,{signal});
  try{
    if(kind==='goals'||kind==='assists'||kind==='leader'){
      const r=kind==='leader'?await (await import('../app/api/standings/route')).GET(request('standings')):
        await (await import('../app/api/football-leaders/route')).GET(request('football-leaders'));
      if(r.ok){
        const answer=rankingAnswer(intent,await r.json(),year);
        if(answer)return answer;
      }
      // A failed leaderboard is not evidence that a player has zero goals or assists.
      // For covered leagues, do not turn a known outage into an ungrounded model answer.
      const page=officialPlayerStats(code,kind);
      if(page && !signal.aborted){
        const metric=kind==='goals'?'ترتيب الهدافين':'ترتيب صنّاع اللعب';
        return 'تعذّر تأكيد '+metric+' في '+title(code,year)+' حاليًا.\n\n[إحصائيات اللاعبين على موقع الدوري]('+page+')';
      }
    }else{
      const r=await (await import('../app/api/league-fixtures/route')).GET(request('league-fixtures'));
      if(r.ok)return scheduleAnswer(intent,await r.json(),Date.now());
    }
  }catch(e){if(signal.aborted)throw e;}
  // Let the assistant try official sources when structured information is unavailable.
}
