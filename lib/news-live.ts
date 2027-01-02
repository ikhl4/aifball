import { footballNameInArabic } from './football-names-ar';

// Only qualified domestic clubs. IDs belong to the Saudi ESPN scoreboard.
const ids=new Map([['الاتحاد السعودي','2276'],['الهلال السعودي','929'],['الأهلي السعودي','8346'],['النصر السعودي','817']]);
type Side={homeAway:string;team:{id:string;displayName:string};score:string};
type Game={date:string;status:{type:{state:string;name:string;completed:boolean}};competitions:{competitors:Side[]}[]};

export function newsScore(events:Game[],club:string,now:number){
  const id=ids.get(club);
  if(!id||!Array.isArray(events))return '';
  const current=events.filter(e=>{
    const age=now-Date.parse(e?.date);
    const phase=e?.status?.type;
    const live=age<3*3600000 && phase?.state==='in' && phase.completed===false &&
      ['STATUS_IN_PROGRESS','STATUS_HALFTIME','STATUS_FIRST_HALF','STATUS_SECOND_HALF'].includes(phase.name);
    const finished=phase?.state==='post' && phase.completed===true && phase.name==='STATUS_FULL_TIME';
    const day=(ms:number)=>Math.floor((ms+10800000)/86400000);
    return age>=0 && day(now-age)===day(now) && (live||finished) &&
      e.competitions?.[0]?.competitors?.some(s=>s.team?.id===id);
  });
  if(current.length!==1)return '';
  const match=current[0], sides=match.competitions[0].competitors;
  const home=sides.find(s=>s.homeAway==='home'),away=sides.find(s=>s.homeAway==='away');
  if(sides.length!==2||!home||!away||!home.team?.id||!away.team?.id||home.team.id===away.team.id||
    !sides.every(s=>typeof s.score==='string'&&/^\d{1,2}$/.test(s.score)))return '';
  const h=footballNameInArabic(home.team.displayName),a=footballNameInArabic(away.team.displayName);
  if(!h||!a||h===a||/إسرائيل|اسرائيل/.test(h+a))return '';
  const phase=match.status.type.completed?'انتهت':match.status.type.name==='STATUS_HALFTIME'?'بين الشوطين':'مباشر';
  return 'دوري روشن · '+phase+' · '+h+' ('+home.score+') – '+a+' ('+away.score+')';
}

export async function liveNewsContext(club:string,signal:AbortSignal){
  if(!ids.has(club)||signal.aborted)return '';
  try{
    const date=new Date().toISOString().slice(0,10).replace(/-/g,'');
    const res=await fetch('https://site.api.espn.com/apis/site/v2/sports/soccer/ksa.1/scoreboard?dates='+date+'&limit=300',{
      cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(1500)]),
    });
    if(!res.ok)return '';
    const score=newsScore((await res.json()).events,club,Date.now());
    return score?'\nابدأ بآخر تحديث من مركز المباريات عند السؤال «'+score+'». النتيجة مؤقتة ما لم تظهر كلمة انتهت. لا تستنتج أسماء المسجلين. ثم أكمل الأخبار المؤكدة دون تكرار.\n':'';
  }catch{return '';}
}

// Fast path for broad club updates only. A headline alone is not a result.
// Require both teams in local sports reporting and an independent final score.
export async function recentClubUpdate(club:string,signal:AbortSignal,now=Date.now()){
  if(!ids.has(club)||signal.aborted)return;
  const limited=AbortSignal.any([signal,AbortSignal.timeout(1500)]);
  const day=86400000, local=Math.floor((now+10800000)/day);
  const dates=[local,local-1];
  try{
    const {readSaudiHeadlines}=await import('./world-news-feed');
    const [posts,...boards]=await Promise.all([readSaudiHeadlines(limited),...dates.map(async d=>{
      const date=new Date(d*day).toISOString().slice(0,10).replace(/-/g,'');
      const r=await fetch('https://site.api.espn.com/apis/site/v2/sports/soccer/ksa.1/scoreboard?dates='+date+'&limit=150',
        {next:{revalidate:60},signal:limited});
      if(!r.ok)throw Error('scoreboard unavailable');
      return (await r.json()).events as Game[];
    })] as const);
    if(!boards.every(Array.isArray))return;
    if(newsScore(boards[0],club,now).includes('مباشر')||newsScore(boards[0],club,now).includes('بين الشوطين'))return;
    for(const [i,events] of boards.entries()){
      const score=newsScore(events,club,i===0?now:local*day-10800000-1);
      if(!score.includes('انتهت'))continue;
      const game=events.find(e=>e.status.type.completed&&e.competitions[0].competitors.some(s=>s.team.id===ids.get(club)));
      if(!game||now-Date.parse(game.date)>day)continue;
      const names=game.competitions[0].competitors.map(s=>footballNameInArabic(s.team.displayName));
      const report=posts.find(p=>p.topics.includes('السعودية')&&Date.parse(p.publishedAt)>=Date.parse(game.date)
        && Date.parse(p.publishedAt)<=now && names.every(n=>n&&p.text.includes(n))
        && !/[<>\[\]{}*_#`]|https?:|توقع|سيدات|شباب تحت|كرة السلة|الاتحاد المصري|السكندري|السوداني/.test(p.text));
      if(report)return '**'+(i===0?'اليوم':'أمس')+' · '+score+'**\n\nمن التغطية الصحفية · '+report.text;
    }
  }catch{/* Keep normal verified research if either source is missing. */}
}
