import { clubMentions, teamSearchNames } from './football-names-ar';
import { sportContext } from './sports-replies';

// Resolve only complete, single-club questions. Never pass previous prose,
// arbitrary search text or a model-provided name into a new request.
const clean = (s:string) => s.normalize('NFKC').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي')
  .replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .replace(/[؟?!،,.]/g,' ').replace(/\s+/g,' ').trim();
const intents = {
  stats: ['أبرز إحصائيات', 'Team stats for'],
  next: ['ما المباريات القادمة لفريق', 'Next fixtures for'],
  form: ['نتائج آخر 5 مباريات لفريق', 'Last 5 results for'],
  rank: ['ما ترتيب فريق', 'League position of'],
  news: ['آخر أخبار نادي', 'Latest news about'],
} as const;
type Intent = keyof typeof intents;
type Club = {ar:string;en:string};
type Topic = { club:Club; intent?:Intent; season?:string };

function intentOf(q:string):Intent|undefined {
  if (/^(?:(?:ابرز|اهم|ما هي|وش|عطني|اعطني) )?(?:ال)?(?:احصائيات|احصاءات|ارقام|ارقامه|احصائياته|احصاءاته|احصاياته|احصايات|احصاييات|احصايياته)$|^(?:team )?(?:stats|statistics|numbers)(?: for)?$/.test(q))return 'stats';
  if (/^(?:ما |وش |متي )?(?:مباريات|مبارياته|المباريات|مباراته|المباراه) (?:القادمة|القادمه|الجايه|الجاية|الجاي|المقبله)$|^(?:next|upcoming) (?:fixtures?|matches?|games?)(?: for)?$/.test(q))return 'next';
  if (/^(?:نتائج )?اخر (?:5|خمس) مباريات$|^last (?:5|five) (?:matches|results|games)(?: for)?$/.test(q))return 'form';
  if (/^(?:ما |وش |كم )?(?:ترتيب|الترتيب|ترتيبه|مركزه|مركز)(?: في الدوري)?$|^(?:league )?(?:position|standing|standings)(?: of)?$/.test(q))return 'rank';
  if (/^(?:اخر |احدث )?(?:اخبار|الاخبار|اخباره)$|^(?:latest )?news(?: about)?$/.test(q))return 'news';
}

function parseTopic(query:string):Topic|undefined {
  if (!query || query.length>140 || query.trim().split(/\s+/).length>18 || /[<>\n]/.test(query) || sportContext(query))return;
  const teams=clubMentions(query);
  if(teams.length!==1)return;
  const club=teams[0];
  // Keep the user's actual date scope, not a guessed season based on today's date.
  const input=clean(query);
  const season=input.match(/(?:^| )(?:(?:موسم|season) )?((?:19|20)\d\d(?:[/-](?:\d{4}|\d{2}))?|هذا الموسم|الموسم (?:الحالي|الماضي|السابق)|(?:this|last) season)$/);
  const words=(season?input.slice(0,season.index):input).trim().split(' ');
  const names=new Set(teamSearchNames(club.en).map(clean));
  for(let i=0;i<words.length;i++){
    for(let end=words.length;end>i;end--){
      const span=words.slice(i,end).join(' ');
      if(!names.has(span)&&!names.has(span.replace(/^ل(?=[ء-ي])/,'')))continue;
      const rest=[...words.slice(0,i),...words.slice(end)].join(' ')
        .replace(/^(?:نادي|فريق) /,'').replace(/(?:^| )(?:نادي|فريق|لنادي|لفريق)$/,'').trim();
      const intent=intentOf(rest);
      if(rest&&!intent)continue;
      return {club,intent,season:season?.[1]};
    }
  }
}

function question({club,season}:Topic,intent:Intent,en:boolean) {
  const scoped=Boolean(season) && (intent==='stats'||intent==='rank');
  const current=season && /^(?:هذا الموسم|الموسم الحالي|this season)$/.test(season);
  const period=!season||!scoped?'':/^\d/.test(season)?' '+season:
    (current ? (en?' this season':' هذا الموسم') : (en?' last season':' الموسم الماضي'));
  return intents[intent][en?1:0]+' '+(en?club.en:club.ar)+period;
}

// Only the immediately previous scoped USER request is eligible. Explicitly
// naming another subject, a category, a comparison or a player wins by default.
export function clubFollowup(query:string, previous:string):string|undefined {
  if(!previous || !query || query.length>100 || /[<>\n]/.test(query))return;
  const q=clean(query).replace(/^(?:طيب|تمام|زين|ok|okay) /,'');
  // Do not strip the first letter of a real word (وش، وقت، وولفرهامبتون).
  const direct=intentOf(q);
  const subject=q.match(/^(?:و\s*|ماذا عن |وش عن |and |what about |how about )(.+)$/);
  const next=direct?q:subject?.[1]??q;
  const season=next.match(/^(?:الموسم (?:اللي (?:قبله|فات|راح)|الماضي|السابق|الحالي)|(?:last|previous|this) season|(?:موسم |season )?(?:19|20)\d\d(?:[/-](?:\d{4}|\d{2}))?)$/);
  const intent=direct??intentOf(next);
  if(!season&&!intent&&!subject)return;
  const prior=parseTopic(previous);
  if(!prior)return;
  const en=/^(?:and |what about |how about )/.test(q)||(!/[ء-ي]/.test(q)&&/[a-z]/.test(q));
  if(intent)return question(prior,intent,en);
  if(prior.intent!=='stats'&&prior.intent!=='rank')return;
  if(season){
    // Relative dates can be reinterpreted if the last turn already specified a season.
    if(prior.season && /اللي قبله|previous season/.test(next))return;
    return question({...prior,season:next.replace(/^(موسم |season )/,'')},prior.intent,/^\d/.test(next)?!/[ء-ي]/.test(previous):en);
  }
  const swap=parseTopic(next);
  if(!swap || swap.intent || swap.club.en===prior.club.en)return;
  // Do not change the reply language by attaching the previous Arabic question to English input.

  return question({club:swap.club,season:swap.season??prior.season},prior.intent,en);
}

export function clubQuestions(query:string, english:boolean) {
  const context=parseTopic(query);
  if(!context)return;
  const keys:Intent[]=context.season?['stats','rank']:['stats','rank','next','form','news'];
  return keys.filter(k=>k!==context.intent).slice(0,3).map(k=>question(context,k,english)+(english?'?':'؟'));
}
