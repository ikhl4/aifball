import { worldClubName } from './world-football';
import { clubMentions } from './football-names-ar';
/** Conservative prompt selection; this is a hint, never a player identity lookup. */
const shortPlayerNames: Record<string, string> = {
  'سورلوث': 'Alexander Sørloth', 'سورلوت': 'Alexander Sørloth',
  'sorloth': 'Alexander Sørloth', 'sørloth': 'Alexander Sørloth',
};
/** Explicit search spellings only; never fuzzy-match an arbitrary one-word topic. */
export function playerNameSearchHint(query: string): string | undefined {
  const key = query.normalize('NFKC').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').trim();
  return Object.prototype.hasOwnProperty.call(shortPlayerNames, key) ? shortPlayerNames[key] : undefined;
}
/** These exact bare spellings were verified to match multiple provider athletes.
 * Do not extend this guard to names with a club/full-name qualifier or arbitrary names.
 */
export function ambiguousPlayerQuestion(query: string, options: { hasImage?: boolean; english?: boolean } = {}): string | undefined {
  if (options.hasImage) return;
  const key = query.normalize('NFKC').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/\s+/g, ' ').trim();
  if (!['خافي غيرا', 'خافي غويرا', 'javi guerra'].includes(key)) return;
  return options.english
    ? 'Do you mean Javi Guerra, the Valencia midfielder, or the retired Spanish striker?'
    : 'هل تقصد خافي غيرا لاعب وسط فالنسيا، أم خافي غيرا المهاجم الإسباني المعتزل؟';
}
// A football player card is not a default for short sports questions or terms.
export function isSportsTopic(q:string) {
  return /(?:السباحة|السباحه|ألعاب القوى|العاب القوى|الريشة الطائرة|الماراثون|الهوكي|رياضة البادل|الجولف|هوكي الجليد|الفنون القتالية|المصارعة|المبارزة|الجمباز|تنس الطاولة|كرة السلة|كرة الطائرة|كرة اليد|كرة المضرب|التنس|فورمولا|البيسبول|الكريكيت|الملاكمة|الاولمبياد|الأولمبياد|السلة|التسلل|الفار|الأهداف المتوقعة|الاهداف المتوقعة|فارق الأهداف|فارق الاهداف|تريبل دبل|تربل دبل|تكتيك|قانون اللعبة|التمريرات المفتاحية|\b(?:basketball|tennis|formula 1|f1|volleyball|handball|golf|motogp|chess|swimming|ufc|mma|boxing|cricket|olympics|baseball|hockey|athletics|marathon|rugby|padel|fiba|lakers|nba|wnba|mlb|nfl|nhl|atp|wta|offside|xg|xga|xA|var|triple.double)\b)/i.test(q);
}
// An unnamed player is the answer to a clue, not a name to look up.
export function footballTriviaIntent(query:string):boolean {
  const q=query.normalize('NFKC').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/[أآإٱ]/g,'ا').trim();
  if(/اختبرني|لغز|لعبة من اللاعب|تحدي الثلاثين|\bquiz\b/.test(q))return false;
  return /^(?:من|مين|وش|ما|اي) (?:هو |هي )?(?:اول|اخر|اسرع|اصغر|اكبر|اكثر) (?:\S+ ){0,2}(?:نادي|ناد|فريق|منتخب|مدرب|لاعب|هدف|بطوله|بطولة|هداف|مباراة|مباراه)(?:\s|$)/.test(q)
    || /^(?:which|what|who) (?:was |is )?(?:the )?(?:first |last )?(?:team|club|country|coach|manager|national team) (?:to|that|who|won|scored|reached)\b/.test(q)
    || /(?:^|\s)(?:ال)?لاعب(?:ين|ان|ون)?\s+(?:اللي|الي|الذي|الذين|(?:\S+ ){0,3}(?:سبق له|لعب|شارك|مثل|احترف|فاز|حقق|سجل|توج|جمع بين|انتقل|حصد|حصل|صنع|احرز|واجه|ب[0-9٠-٩]|في [0-9٠-٩]))/.test(q)
    || /^(?:من|مين) (?:اول |اخر |هو اول |هو اخر )?(?:من |لاعب )?(?:لعب|مثل|حقق|فاز|توج|سجل|احرز|منتخب|نادي|فريق|مدرب)(?:\s|$)/.test(q)
    || /^(?:عطني|اعطني|اعطيني|هات|اذكر|سم|ابي|ابغى|اريد|جيب|جب|ابي منك|ابغى منك) (?:لي )?(?:اسماء? )?(?:\S+ )?(?:لاعبين|لاعبون|لاعبان)(?:\s|$)/.test(q)
    || /\bplayers? (?:who|that|to (?:play|win|score)|(?:has |have )?(?:played|represented|won|scored))\b|^(?:who (?:has )?(?:played|represented|won|scored)|(?:name|list|give me|show me|find) (?:\S+ ){0,3}players?)\b/.test(q);
}

export function playerPromptIntent(query: string, options: { conversationId?: string; hasImage?: boolean } = {}) {
  const q = query.normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[؟?!.,،]/g, ' ').replace(/\s+/g, ' ').trim();
  const none = { playerCareer: false, nameOnlyPlayer: false };
  if (options.hasImage || isSportsTopic(q) || footballTriviaIntent(q)) return none;
  // These flows already have their own presentation and verification rules.
  if (/(?:مباراة|مباريات|المباراة|المباريات|ترتيب|الترتيب|جدول|الجدول|الدوري|دوري|تدريب|تدريبات|تمرين|تمارين|فانتازي|فنتازي|ملخص|ملخصات|هايلايت|أخبار|اخبار|تغريد|منشور|انتقالات|ميركاتو|قارن|مقارنة|تشكيل|تكتيك|تحليل|الضغط|دفاع|هجوم|استحواذ|لياقة|إحماء|احماء|\b(?:match|matches|standings|table|league|training|drill|drills|fantasy|highlights?|news|tweet|post|transfers?|compare|comparison|formation|tactics?)\b)/i.test(q)) return none;
  const seasonProfile = /(?:ملف|بروفايل)\s+.{1,100}(?:إحصا|احصا|موسم|بطولة)/u.test(q);
  const explicit = /اعتزال|اعتزل|معتزل|retired|retirement|مسير|لاعب|بطاقة|بطاقه|راتب|عقد|سوقي|\b(?:career|player|profile|salary|contract)\b/i.test(q);
  const question = /^(?:متى|كيف|لماذا|وين|من|هل|كم|وش|ايش|ما|أين|اين|ابي|أبي|ابغى|أبغى|اعطني|أعطني|اكتب|اشرح|أشرح|وضح|عرّف|عرف|وشلون|where|when|how|who|what|why|can|is|show|give|tell)(?:\s|$)/i.test(q);
  const club = clubMentions(q).length>0 || /(?:ريال مدريد|بايرن ميونخ|كريستال بالاس|توتنهام|إشبيلية|اشبيلية|فالنسيا|كومو|نابولي|الاتحاد|الهلال|النصر|الأهلي|الاهلي|برشلونة|برشلونه|منتخب|نادي|\b(?:real madrid|bayern munich|crystal palace|tottenham|sevilla|valencia|como|napoli|barcelona|club|fc|united|city)\b)/i.test(q);
  // Bare names are inferred only at the start of a conversation; short followups
  // such as «كم عمره» retain their existing conversation context.
  // A short biography or date question isn't a literal player name.
  const infoRequest=/^(?:(?:و|ف)?(?:معلومات|نبذ[هة]|تاريخ|قص[هة]|مسير[هة]|مواليد|ميلاد|تاسيس|تأسيس|تأسس|تاسس|تاريخه|مصدر|المصدر|المصادر|التاريخ|المعلومات|عطني|علمني|كلمني|حدثني|عرفني|ورني)|(?:history|date|information|biography|bio|career|profile|sources?))(?= |$)/i.test(q);
  const bareName = !worldClubName(q) && !infoRequest && !question && !club && (Boolean(playerNameSearchHint(q)) ||
    (!options.conversationId && /^[\p{L}\p{M}]+(?:[ \t]+[\p{L}\p{M}]+){1,3}$/u.test(q)));
  const statistics = /^(?:أرقام|ارقام|إحصائيات|احصائيات|stats|statistics)(?:\s|$)/i.test(q);
  return { playerCareer: seasonProfile || explicit || (statistics && !club) || bareName, nameOnlyPlayer: bareName && !explicit && !statistics };
}

/** Fact-free lookup placeholder: safe to show before any paid model request. */
export function playerLookupSeed(query: string, options: { conversationId?: string; hasImage?: boolean } = {}, now = new Date()): string {
  if (ambiguousPlayerQuestion(query, options) || !playerPromptIntent(query, options).nameOnlyPlayer) return '';
  const escape = (value: string) => value.replace(/[&"<>]/g, c => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' }[c] || c));
  const year = now.getUTCFullYear() - (now.getUTCMonth() < 6 ? 1 : 0);
  return `<aifball-player name="${escape(query.trim())}" current_season="${year}-${year + 1}" lookup_pending="true" />`;
}
