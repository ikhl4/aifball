import { knownStory, storyVideo } from './story-video';
import { youtubeVideoId } from './summary-presentation';
export type HistoryMode = 'none' | 'story' | 'documentary';
const normalize = (s: string) => s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f\u064b-\u065f\u0670ـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي');
export function historyMode(query: string, context = ''): HistoryMode {
  const q = normalize(query);
  if (/وثا[ئي]قي|documentar/i.test(q)) return 'documentary';
  if (q.length < 100 && !/ملخص|مباراة|احصا|ترتيب|انتقال|تغريد|خبر|تدريب|match|standings|stats|transfer/i.test(q) && /يتوفر وثا[ئي]قي|وثا[ئي]قي.{0,80}(?:اذا رغبت|اذا اردت|ان رغبت|طلبت)/i.test(normalize(context)) && /^(?:ايه|نعم|ايوه|اجلبه|اجلب|جيبه|جيب|هات|ارسل|ابحث|اعرض|ابي|ابغى|yes|find|show|fetch|send)(?:\s|[.!؟?،]|$)/i.test(q.trim())) return 'documentary';
  if (/(?:^|\s)(?:قصص|قصه|سالفه|حكايه|حكايات|قصة|سالفة|حكاية|سوالف)(?:\s|$|[؟!])/.test(q)) return 'story';
  if (/(?:وش صار|ايش صار|وش حصل|ماذا حدث|احداث|وش حدث)/.test(q) && /(?:يناير|فبراير|مارس|ابريل|مايو|يونيو|يوليو|اغسطس|سبتمبر|اكتوبر|نوفمبر|ديسمبر)\s*(?:عام |سنه |سنة )?[0-9٠-٩۰-۹]{4}/.test(q)) return 'story';
  // Match dates and birth dates call for one fact, not a history article.
  if (/تاريخ (?:ميلاد|ولاده|ولادة|انضمام|توقيع|انتقال|اعتزال)|تاريخ (?:اول |اخر )?(?:مبارا[ةه]|لقاء|مواجه[ةه]|نهايي)|(?:وش|كم|ما) تاريخ اليوم|\b(?:date of birth|kick.?off date|match date)\b/.test(q)) return 'none';
  if (/المباراة القادمة|موعد|جدول|انتقالات|احصائيات|نتيجة|تاريخ المباراة|تاريخ اليوم/i.test(q)) return 'none';
  return /تاريخ|قصة|حكاية|موسس|اسس|كيف بدات|من وضع.{0,30}قوانين|تطور.{0,35}(?:كرة القدم|قوانين|الخطط)|تاسيس|تاسس|نشاة|نشات|نشوء|اصل كرة القدم|اخترع|مخترع|اول.{0,25}(?:بطولة|كاس|دوري|نادي|مباراة|كرة القدم)|تاريخ.{0,40}(?:كرة|كاس|دوري|نادي|نادي|منتخب|الاتحاد|الهلال|النصر|الاهلي|برشلونة|ريال)|قصة.{0,30}(?:نادي|لاعب|بطولة|كرة)|football history|history of|origins? of|founded|invented/i.test(q) ? 'story' : 'none';
}
export const FOOTBALL_HISTORY_RULES = `
أسلوب الأسئلة التاريخية الكروية:
- ابدأ بجواب مباشر ومقدمة جذابة من جملتين كحد أقصى، ثم 3 إلى 6 نقاط قصيرة مرتبة زمنياً؛ اجعل كل نقطة محطة أو فكرة واحدة، وأبرز السنوات والأسماء المهمة فقط. اختم بأثر الحدث عند الحاجة. لا تحول الرد إلى مقال طويل أو بطاقة أو جدول أو تقرير إحصائي للاعب.
- تحقّق بالأدوات من السنوات والأسماء والوقائع في مصادر موثوقة، وفضّل الاتحاد أو النادي أو منظم البطولة والمراجع التاريخية المعروفة. افصل نشأة الألعاب القديمة عن تقنين كرة القدم الحديثة، وافصل المعلومة المثبتة عن الرواية المختلف عليها. لا تخترع تفاصيل لإكمال القصة. ضع روابط المصادر المستخدمة بإيجاز بعد السرد.
- عند طلب قصة اروِ البداية ونقطة التحول والخاتمة بفقرات مترابطة، دون اختلاق مشاعر أو حوار. إذا سأل عن شهر وسنة فاذكر فقط أحداث كرة القدم الواقعة في ذلك الشهر مرتبة بتاريخ وقوعها، ولا تخلطها بأخبار اليوم.
- في نهاية القصة فقط اختر موضوعاً كروياً محدداً يصلح لفيديو. اكتب وسمًا داخليًا واحدًا <aifball-story-topic ar="اسم الحدث أو اللاعب كما ورد في السرد" en="نفس الاسم بالإنجليزية" />. استخدم الاسم المميز فقط بلا بيانات شخصية للسائل أو عبارات عامة، واذكر السنة في اللغتين عند الحاجة لتمييز الحدث. عند تعدد القصص اختر أبرزها. المنصة تبحث عن الفيديو بالعربية ثم الإنجليزية. لا تعرض رابط يوتيوب أو وعداً أو سؤالاً عن الفيديو ولا تضف الوسم إن طلب نصًا فقط.
`;
export const DOCUMENTARY_REQUEST_RULES = `
المستخدم يطلب البحث عن وثائقي كروي، أو يوافق على جلب الوثائقي المعروض في السياق:
- استخرج الموضوع من السؤال والسياق المرفق. لا تسأله عن الموضوع مرة أخرى إذا كان واضحاً. إذا غاب الموضوع والسياق فعلاً، اطلب تحديده.
- حاول البحث بالأدوات في يوتيوب والمصادر الرسمية والناشرين الموثوقين. فضّل وثائقياً مرتبطاً مباشرة بالموضوع، وبيّن لغته ومدته فقط إذا تحققتهما. لا تطبق قائمة قنوات ملخصات المباريات على الوثائقيات التاريخية.
- افتح المصدر المطابق وتحقق من عنوان الفيديو والناشر وصلته بالموضوع؛ لا تنشئ معرف فيديو ولا تنقل رابطاً من الذاكرة. أخرج مقطعاً واحداً موثقاً فقط بوسم <aifball-documentary title="عنوان الفيديو كما في يوتيوب" channel="اسم القناة كما في يوتيوب" url="رابط الفيديو المباشر" /> في سطر مستقل بعد وصف قصير لأهميته. لا تكرر رابط يوتيوب خاماً خارج الوسم.
- إذا تعذر العثور على رابط مطابق أو التحقق منه، قل ذلك بوضوح دون وعد بوجوده أو إرفاق مقطع عشوائي. منع التضمين لا يعني غياب الفيديو؛ المشاهدة على يوتيوب بديل مناسب.
`;
export const AUTO_VIDEO_RULES = `
إذا كان الرد سرداً عن مسيرة لاعب تأكد اعتزاله اللعب أو واقعة كروية تاريخية محددة، حتى لو ورد الاسم وحده، اذكر الاسم المميز في السرد ثم أضف بنهايته فقط <aifball-story-topic ar="الاسم كما في النص" en="الاسم بالإنجليزية" />. ميّز الواقعة بالسنة عند الحاجة. لا تنسخ سؤال المستخدم أو بياناته ولا تضع روابط فيديو. لا تضف الوسم للنشط أو لسؤال رقمي أو خبر أو عند طلب نص فقط.
`;
const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
/** Do not expose model-supplied video URLs until publisher metadata has been read. */
export async function presentHistoryAnswer(answer: string, mode: HistoryMode, signal?: AbortSignal, fetcher: typeof fetch = fetch, progress?: (s:string)=>void, question = '', club?: {ar:string;en:string}): Promise<string> {
  const tags = [...answer.matchAll(/<aifball-documentary(?:-offer)?\b([^>]*?)\/?\s*>/gi)];
  const hint=answer.match(/<aifball-story-topic\b([^>]*)>/i);
  const clean = answer.replace(/<aifball-story-topic\b[^>]*(?:>|$)/gi,'').replace(/<aifball-documentary(?:-offer)?\b[^>]*\/?\s*>/gi, '')
    .replace(/\[[^\]]*\]\(https?:\/\/(?:(?:www|m)\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)\/[^\s)]*\)/gi, '')
    .replace(/https?:\/\/(?:(?:www|m)\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)\/[^\s<>]*/gi, '')
    .replace(/^.*يتوفر وثائقي[^\n]*$/gm, '').trim();
  if (mode==='story' && (!clean || /(?:بدون|من غير|لا (?:تضيف|تحط|ترفق|ابي|أبي))\s*(?:ال)?(?:مقطع|فيديو|يوتيوب|روابط)|نص(?:ا|ًا)? فقط/.test(question))) return clean;
  if(clean) progress?.(clean);
  const attrs=(s:string)=>Object.fromEntries([...s.matchAll(/(\w+)\s*=\s*"([^"]*)"/g)].map(a=>[a[1],decode(a[2])]));
  const candidates=tags.slice(0,2).flatMap(tag=>{
    const {url,title,channel}=attrs(tag[1]);
    const id=youtubeVideoId(url||'');
    return id && title && channel ? [{id,title,channel}] : [];
  });
  const {ar,en}=attrs(hint?.[1]||'');
  const topic=mode==='story' ? club ?? knownStory(question) ?? (ar ? {ar,en:en||''} : knownStory(clean)) : undefined;
  const card=await storyVideo(clean,topic,candidates,signal,fetcher);
  if(card) return [clean,card].filter(Boolean).join('\n\n');
  return mode==='documentary' && tags.length ? clean+'\n\nتعذّر التحقق من رابط الوثائقي حاليًا.' : clean;
}

// Use the final answer only. Never send the user's free-form question to YouTube.
export async function autoDocumentary(answer:string, question:string, signal:AbortSignal,
  retiredTag?:string, progress?:(value:string)=>void, fetcher:typeof fetch=fetch) {
  const hint=answer.match(/<aifball-story-topic\b([^>]*)>/i);
  const clean=answer.replace(/<aifball-story-topic\b[^>]*(?:>|$)/gi,'').trimEnd();
  const q=normalize(question).trim();
  if (signal.aborted || clean.length<55 || /<aifball-|youtu(?:be\.com|\.be)/i.test(clean) ||
    /^(?:كم|متي|هل|نتيجة|موعد|احصا|ترتيب|من سجل|من فاز|ما نتيجة|تاريخ ميلاد)\s|بدون|من غير|نص فقط|لا (?:تضيف|تحط|ترفق|ابي)|ملخص|تشكيل|اخبار|قارن|مقارنة/.test(q)) return clean;
  const attr=(tag:string,field:string)=>decode(tag.match(new RegExp('\\s'+field+'\\s*=\\s*"([^"]+)"','i'))?.[1]||'');
  const namedPlayer=question.replace(/^(?:(?:من هو|نبذة عن|كلمني عن|تكلم عن|معلومات عن) )?(?:اللاعب )?(?:المعتزل )?/,'').replace(/[؟?.!]+$/,'').trim();
  const retired=/اعتزل (?:لعب )?كرة القدم|اعتزل اللعب|بعد اعتزاله|لاعب (?:كرة قدم )?سابق|لاعب معتزل/.test(normalize(clean));
  const name=attr(retiredTag||'','name') || (retired && /^[ء-ي]+(?: [ء-ي]+){0,3}$/.test(namedPlayer) ? namedPlayer : '');
  const ar=attr(hint?.[1]||'','ar');
  const en=attr(hint?.[1]||'','en');
  const known=knownStory(question) ?? (clean.includes('بوبي تشارلتون') && /بوبي|charlton/i.test(question) ? knownStory(clean) : undefined);
  const event=clean.match(/(?:كارثة|معجزة|موقعة|ملحمة|ريمونتادا|مأساة) [ء-ي]+(?: (?:[12]\d{3}|[١٢][٠-٩]{3}))?/g)?.find(label=>normalize(question).includes(normalize(label)));
  const topic=known ?? (name && clean.includes(name) ? {ar:name,en:attr(retiredTag||'','lookup_name') || (ar===name?en:'')} :
    ar ? {ar,en} : event ? {ar:event,en:''} : undefined);
  if(!topic || !clean.includes(topic.ar) || /[0-9٠-٩۰-۹]{6,}/.test(topic.ar+topic.en)) return clean;
  progress?.(clean);
  try {
    const card=await storyVideo(clean,topic,[],signal,fetcher,true);
    return card && !signal.aborted ? clean+'\n\n'+card : clean;
  } catch { return clean; }
}
