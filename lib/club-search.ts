import { withoutVideoHint } from './chat-stream';
import { worldSearch } from './world-football';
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
  if(!/[ء-ي]/.test(normalized)&&/^(?:and |but )?(?:last (?:[0-9]+|five|ten|three) (?:games|matches|races|rounds)|compare them|away from home|at home|league only|all competitions|sources?|which|why|how|his|her|their|without|today|tomorrow|yesterday|last season|in detail|verify|are you sure|more details|tell me more|compare|where did|simplify|someone else|any others|double.check|shorter|what about|who won it|what|give|check again)\b/i.test(normalized))return 'en';
  if(/^(?:who|what|when|how|where|give|show|tell|compare|can you|please|list|explain|define|why|which)\b/i.test(normalized))return 'en';
  if(!/[ء-ي]/.test(normalized) && /^(?:summari[sz]e|simplify|example|(?:your )?source|another example|in one sentence|short version|drivers|constructors|men|women|do|does|did|is|are|could|would|should|will|was|were|isn't|can|and|now|then|yes|no)\b/i.test(normalized))return 'en';
  if(/[ء-ي]/.test(normalized))return 'ar';
  if(/\b(?:final|shootout|penalties|scorers|euro|score|extra time)\b/i.test(normalized))return 'en';
  if(/\b(?:who|what|when|how|where|give|show|clubs?|played|represented|stats|statistics|standings|fixtures?|news|rankings?|explain|goals|results?|matches|highlights|season|players?|tell|compare|latest|top|assists|injuries)\b/i.test(normalized))return 'en';
  if(!/[ء-ي]/.test(normalized)&&/\b(?:pace|swam|ran|scored|attempts?|made|shots?|percentage|per 90|minutes?|per game|per match|motogp|wimbledon|playoffs|olympics|mma|volleyball|f1|ufc|athletics|cricket|boxing|hockey)\b/i.test(normalized))return 'en';
  return ui==='en'?'en':'ar';
}

// Route ordinary information requests before dispatch. A missing team alias must
// not prevent a lookup for a player, competition, referee, or a follow-up.
export function researchQuestion(query:string) {
  const q=query.normalize('NFKD').replace(/[\p{M}ـ]/gu,'').trim().toLowerCase();
  if(!/[\p{L}]/u.test(q))return false;
  if(/^(?:هلا|مرحبا|السلام عليكم|شكرا|تمام|نعم|لا|سوال|سؤال|hi|hello|thanks|ok|yes|no)[.,!؟،? ]*$/.test(q))return false;
  return !/^(?:ترجم|لخص النص|اعد صياغ|صمم|ارسم|اكتب (?:لي )?(?:قصيده|تغريد|منشور)|اختبرني|لعبه|لغز|translate\b|rewrite\b|draw\b|design\b|quiz\b)/i.test(q);
}

export function searchInstructions(query:string, ui:unknown, stage:'agent'|'arabic'|'english'|'english-first'|'arabic-retry'='agent', sport?:string, prior?:string) {
  const locale=answerLocale(query,ui);
  const subject=prior?prior+' '+query:query;
  const globalLookup=sport?'':worldSearch(subject);
  const teams=sport?[]:clubMentions(subject).slice(0,6);
  const names=teams.map(c=>c.ar+' = '+c.en).join('؛ ');
  const language=locale==='other'?'\nالتزم بلغة الرد التي طلبها المستخدم صراحةً.':preferredAnswerLanguage(locale);
  const identity=names?'\nتهجئات بحث لنفس الأندية (ليست إثباتًا للهوية): '+names+'. اعرض الاسم العربي المعتمد في الرد العربي. لا تحول اسم النادي إلى بطاقة لاعب. تحقق من البلد والفئة والبطولة.':'';
  const scope=subject.normalize('NFKD').replace(/\p{M}/gu,'');
  const topic=/احصا|ارقام|stats?|statistics/i.test(scope)?(teams.length?'team statistics':'statistics'):
    /ترتيب|مركز|نقاط|standings|points/i.test(scope)?'league standings':
    /لعب ل|لعب في|لعبوا|مثل الانديه|played for/i.test(scope)?'senior club career appearances':
    /اصابات|injuries/i.test(scope)?'injuries':
    /اخبار|news/i.test(scope)?'football news':'football';
  const years=subject.match(/[0-9٠-٩]{4}(?:[-/][0-9٠-٩]{2,4})?/g)?.slice(0,3).join(' ')||'';
  const englishHint=stage==='english' && sport?' Search in English: '+sport+' '+years+'. Preserve the sport, competition, category and individual in the translated search. ':stage==='english' && teams.length?' Search: '+[...teams.map(c=>c.en),topic,years].join(' ').trim()+'. ':'';
  const order=stage==='english-first'
    ? 'When external evidence is needed, search in English first with official names and the requested time range. If insufficient, output only '+miss+' to continue in Arabic. Never print a search preamble.'
    : stage==='arabic-retry'
    ? 'لم تكفِ المصادر الإنجليزية. ابحث الآن بالعربية بأسماء الجهات والفرق العربية الصحيحة مع حفظ التاريخ والبطولة والفئة. لا تكرر البحث السابق أو رمز المحاولة. أجب بالإنجليزية ما لم يطلب المستخدم لغة أخرى.'
    : stage==='arabic'
    ? 'إذا احتاج السؤال معلومات خارجية، ابحث فعليًا بالأسماء العربية المصححة أولاً في المصادر العربية. لا يشترط وجود اسم نادٍ، واستعمل سياق المحادثة للأسئلة التابعة. إذا لم تجد أدلة كافية للإجابة أو وجدت معلومات ناقصة فقط، لا تعرض للمستخدم رسالة عدم العثور. أخرج الرمز '+miss+' وحده لإكمال البحث تلقائيًا.'
    : stage==='english'
      ? 'لم تكفِ المصادر العربية. نفذ الآن بحثاً جديداً بالإنجليزية عبر أداة البحث بالاسم الإنجليزي الرسمي للفريق أو اللاعب أو البطولة المقصودة، حتى إن لم يرد اسمها في قاموس الأندية. ترجم السؤال مع الحفاظ على البطولة والموسم والتاريخ ونوع الإحصائية، وراجع موقع النادي أو الدوري والمصادر الموثوقة. لا تكرر البحث العربي أو رمز المحاولة. إذا لم يكفِ الإنجليزي جرّب لغة البطولة.'
      : locale==='en' ? 'If needed, search in English first, then in Arabic if the evidence is insufficient. Keep the answer in the requested language.'
      : 'عند الحاجة للمصادر ابدأ بالبحث بالعربية، وإذا غابت الإجابة أو كانت ناقصة ابحث تلقائياً بالإنجليزية بترجمة السؤال والاسم الرسمي، ثم بلغة البطولة عند الحاجة. لا تعتبر فشل البحث العربي دليلاً على عدم وجود المعلومة.';
  const replyRule=locale==='ar'?' اكتب الجواب النهائي والعناوين بالعربية حتى لو كانت الأدلة إنجليزية بالكامل.':
    locale==='en'?' Answer in English even when the evidence is Arabic.':'';
  return identity+'\n'+englishHint+order+(globalLookup||'')+replyRule+' لا تخلط بين لغة المصدر ولغة الجواب. ترجم الشرح والعناوين، وأبقِ الأرقام وروابط المصادر كما هي. لا تخمّن.'+language;
}

function noEvidence(answer:string) {
  const plain=answer.replace(/<aifball-player\b[^>]*\blookup_pending="true"[^>]*>/gi,'')
    .normalize('NFKD').replace(/[\p{M}ـ*_#]/gu,'').trim();
  if(answer.trim()===miss || plain===miss.replace(/_/g,''))return true;
  if(!plain || /<aifball-(?!player\b)/i.test(plain))return false;
  if(plain.length>550||/https?:|\d+\s*(?:هدف|نقط|مباراة|%|goals?|points?)/i.test(plain))return false;
  const lead=plain.replace(/^(?:عذرا|للاسف|اعتذر|sorry|unfortunately)[،,:.\s]*/i,'');
  return /^(?:لم (?:اجد|اعثر|اتمكن|يتسن|تتوفر)|لا (?:تتوفر|توجد|يتوفر|يوجد|املك) (?:لدي |حاليا |اي |لي )*(?:معلوم|مصدر|دليل|بيان|نتيج|ارقام|احصا|ادله|تفاصيل|اجاب|تقارير)|لا (?:اجد|استطيع|يمكنني)|تعذر|ما (?:لقيت|حصلت|قدرت|فيه)|I (?:could not|couldn't|can't|cannot|couldn’t|was unable to) (?:find|verify|locate)|no (?:reliable |verified )?(?:data|results|information))/i.test(lead);
}

// A pending refusal, partial control token or structured card must not flicker
// in the visible reply while the agent is deciding whether to search again.
function canStreamProse(answer:string) {
  const lead=answer.trimStart();
  if(lead.length<9 || miss.startsWith(lead.toUpperCase()) || /<aifball-|\x60\x60\x60|AIFBALL_AR_/i.test(answer))return false;
  if(noEvidence(answer))return false;
  // A negative explanation ("لا يعني ذلك…") isn't a failed lookup.
  // Release only complete, unambiguous openings; hold partial refusals.
  const start=lead.replace(/^[\s#*_>-]+/,'').normalize('NFKD').replace(/[\p{M}ـ]/gu,'');
  if(/^(?:لا (?:يعني|تعني|يحسب|تحسب|يشترط|يتطلب|يعتبر|تعتبر|يعد|تعد|تحتاج|يمكن اعتبار) |ما (?:يعني|تعني|ينحسب|تنحسب) |no (?:player|team|club|goal|penalty|offside) (?:can|may|is|has|was|will|counts)\b|i (?:would|think|recommend|suggest|prefer)\b)/i.test(start))return true;
  return !/^(?:[\s#*_>-]*)(?:عذر|للأسف|للاسف|أعتذر|اعتذر|لم |لا |تعذ|ما |sorry|unfortunately|I |no )/i.test(lead);
}

// A completed lookup with no evidence can trigger ONE alternate-language search.
// Never replay a failed dispatch, a partial stream, a paid background job, or an upload.
export function bilingualStream(first:ReadableStream<Uint8Array>, signal:AbortSignal,
  alternateSearch:(signal:AbortSignal,conversation?:string)=>Promise<Response>, failure:string, progressive=false,
  enrich?: (answer:string, signal:AbortSignal, retiredTag?:string, progress?:(s:string)=>void)=>Promise<string>) {
  return verifiedChatStream(first,signal,async (answer,active,conversation,progress,onRetry,retiredTag)=>{
    if(active.aborted)return answer;
    if(!noEvidence(answer)) {
      if(answer.includes(miss))throw Error('INVALID_SEARCH_MARKER');
      return enrich ? enrich(answer,active,retiredTag,progress) : answer;
    }
    onRetry?.();
    const response=await alternateSearch(active,conversation);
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
      const next=result.apply(event);
      if(next!==null) {
        text=next;
        if(progress && progressive) { const preview=withoutVideoHint(text); progress(canStreamProse(preview)?preview:''); }
      }
    },undefined,{signal:active});
    if(!ended || (started&&!finished) || !text.trim() || text.includes(miss))throw Error('SEARCH_INCOMPLETE');
    return enrich ? enrich(text,active,result.retiredTag(),progress) : text;
  },failure,progressive ? canStreamProse : enrich ? ()=>false : undefined);
}
