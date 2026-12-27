import { clubMentions } from './football-names-ar';
import { preferredAnswerLanguage } from './app-language';
import { consumeChatStream, createChatAnswer, verifiedChatStream } from './chat-stream';

const miss = 'AIFBALL_AR_SOURCE_MISS';

// Answer locale and lookup locale are independent. A Latin club name alone isn't a language switch.
export function answerLocale(query:string, ui:unknown) {
  const normalized=query.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
  // "ابحث بالإنجليزي ورد بالعربي" sets the source, not the reply language.
  const reply=normalized.match(/(?:جاوب(?:ني)?|اجب(?:ني)?|رد(?:ك)?|الرد|الجواب|الاجابه|اكتب(?:ها|ه)?|answer|respond|reply|write)\s+(?:(?:علي|لي|يكون|باللغه|باللغة|in)\s+)?(?:ب?ال|ب)?(انجليزي|انقليزي|انكليزي|عربي|ايطالي|فرنسي|اسباني|الماني|english|arabic|italian|spanish|german|french)/i);
  const withoutSource=normalized.replace(/(?:ابحث|دور|فتش|المصادر|مصادر|البحث|search|sources?)\s+(?:ب(?:اللغه |اللغة |ال)?|in )?(?:انجليزي|انقليزي|انكليزي|عربي|ايطالي|فرنسي|اسباني|الماني|english|arabic|italian|spanish|french|german)[هة]?/gi,'');
  const explicit=reply?.[1] || withoutSource.match(/(?:ب(?:اللغه |اللغة |ال)?|\bin\s+)(انجليزي|انقليزي|انكليزي|عربي|ايطالي|فرنسي|اسباني|الماني|english|arabic|italian|spanish|german|french)/i)?.[1];
  if(explicit)return /انجليزي|انقليزي|انكليزي|english/.test(explicit)?'en':/عربي|arabic/.test(explicit)?'ar':'other';
  if(/^(?:who|what|when|how|where|give|show|tell|compare|can you|please|list)\b/i.test(normalized))return 'en';
  if(/[ء-ي]/.test(normalized))return 'ar';
  if(/\b(?:who|what|when|how|where|give|show|stats|statistics|standings|fixtures?|news|goals|results?|matches|highlights|season|players?|tell|compare|latest|top|assists|injuries)\b/i.test(normalized))return 'en';
  return ui==='en'?'en':'ar';
}

export function clubResearch(query:string) {
  const q=query.normalize('NFKD').replace(/\p{M}/gu,'');
  if(!/(?:احصا|ارقام|اهداف|نقاط|هداف|ترتيب|مركز|موسم|اخبار|اصابات|انتقالات|تاريخ|نتائج|بطولات|مباريات|تشكيل|صفقات|لاعب|مدرب|صناع|مستجدات|معلوم|تسديد|استحواذ|كم |متى |\b(?:stats?|statistics|standings|fixtures?|injuries|transfers|news|history|results?|goals?|points|season|squad|players?|coach|assists?)\b)/i.test(q))return false;
  return clubMentions(query).length>0;
}

export function searchInstructions(query:string, ui:unknown, stage:'agent'|'arabic'|'english'='agent') {
  const locale=answerLocale(query,ui);
  const teams=clubMentions(query).slice(0,6);
  const names=teams.map(c=>c.ar+' = '+c.en).join('؛ ');
  const language=locale==='other'?'\nالتزم بلغة الرد التي طلبها المستخدم صراحةً.':preferredAnswerLanguage(locale);
  const identity=names?'\nتهجئات بحث لنفس الأندية (ليست إثباتًا للهوية): '+names+'. اعرض الاسم العربي المعتمد في الرد العربي. لا تحول اسم النادي إلى بطاقة لاعب. تحقق من البلد والفئة والبطولة.':'';
  const scope=query.normalize('NFKD').replace(/\p{M}/gu,'');
  const topic=/احصا|ارقام|stats?|statistics/i.test(scope)?'team statistics':
    /ترتيب|مركز|نقاط|standings|points/i.test(scope)?'league standings':
    /اصابات|injuries/i.test(scope)?'injuries':
    /اخبار|news/i.test(scope)?'club news':'football';
  const years=query.match(/[0-9٠-٩]{4}(?:[-/][0-9٠-٩]{2,4})?/g)?.slice(0,3).join(' ')||'';
  const englishHint=stage==='english'?' Search: '+[...teams.map(c=>c.en),topic,years].join(' ').trim()+'. ':'';
  const order=stage==='arabic'
    ? 'ابحث فعليًا بالأسماء العربية المصححة أولاً في المصادر العربية. إذا لم تجد أدلة كافية للإجابة أو وجدت معلومات ناقصة فقط، لا تعرض للمستخدم رسالة عدم العثور. أخرج الرمز '+miss+' وحده لإكمال البحث تلقائيًا.'
    : stage==='english'
      ? 'لم تكفِ المصادر العربية. نفذ الآن بحثاً جديداً بالإنجليزية عبر أداة البحث بالاسم الإنجليزي الكامل. ترجم السؤال مع الحفاظ على البطولة والموسم والتاريخ ونوع الإحصائية، وراجع موقع النادي أو الدوري والمصادر الموثوقة. لا تكرر البحث العربي أو رمز المحاولة. إذا لم يكفِ الإنجليزي جرّب لغة البطولة.'
      : 'عند الحاجة للمصادر ابدأ بالبحث بالعربية، وإذا غابت الإجابة أو كانت ناقصة ابحث تلقائياً بالإنجليزية بترجمة السؤال والاسم الرسمي، ثم بلغة البطولة عند الحاجة. لا تعتبر فشل البحث العربي دليلاً على عدم وجود المعلومة.';
  const replyRule=locale==='ar'?' اكتب الجواب النهائي والعناوين بالعربية حتى لو كانت الأدلة إنجليزية بالكامل.':
    locale==='en'?' Answer in English even when the evidence is Arabic.':'';
  return identity+'\n'+englishHint+order+replyRule+' لا تخلط بين لغة المصدر ولغة الجواب. ترجم الشرح والعناوين، وأبقِ الأرقام وروابط المصادر كما هي. لا تخمّن.'+language;
}

function noEvidence(answer:string) {
  const plain=answer.replace(/[*_#]/g,'').trim();
  if(!plain || answer.includes(miss))return true;
  if(plain.length>550||/https?:|\d+\s*(?:هدف|نقط|مباراة|%|goals?|points?)/i.test(plain))return false;
  return /^(?:عذر[ًا]*[،, ]*)?(?:لم (?:أ|ا)(?:جد|عثر|تمكن)|لا (?:تتوفر|توجد|أجد|استطيع|أستطيع)|تعذ[ّ]?ر|ما (?:لقيت|حصلت|قدرت)|I (?:could not|couldn't|can't|cannot|couldn’t) (?:find|verify)|no (?:reliable |verified )?(?:data|results|information))/i.test(plain);
}

// A completed Arabic lookup with no evidence can trigger ONE new English search.
// Never replay a failed dispatch, a partial stream, a paid background job, or an upload.
export function bilingualStream(first:ReadableStream<Uint8Array>, signal:AbortSignal,
  englishSearch:(signal:AbortSignal,conversation?:string)=>Promise<Response>, failure:string) {
  return verifiedChatStream(first,signal,async (answer,active,conversation)=>{
    if(!noEvidence(answer)||active.aborted)return answer;
    const response=await englishSearch(active,conversation);
    if(!response.ok || !response.body){await response.body?.cancel(); throw Error('SEARCH_UNAVAILABLE');}
    let ended=false,started=false,finished=false,text='';
    const result=createChatAnswer();
    await consumeChatStream(response.body,event=>{
      if(event.event==='error')throw Error('SEARCH_FAILED');
      if(event.event==='workflow_started')started=true;
      if(event.event==='message_end'){ended=true;return started;}
      if(event.event==='workflow_finished'){
        finished=(event.data as {status?:string})?.status==='succeeded';
        return false;
      }
      text=result.apply(event)??text;
    },undefined,{signal:active});
    if(!ended || (started&&!finished) || !text.trim() || text.includes(miss))throw Error('SEARCH_INCOMPLETE');
    return text;
  },failure);
}
