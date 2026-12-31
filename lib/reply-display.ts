// Formatting is a view of an answer, not evidence. Keep the verified original
// for corrections, explicit source requests and structured match widgets.
export const wantsReferences = (q = '') =>
  /(?:^|\s)(?:[وفب]?(?:ال)?(?:مصادر|مصدر)(?:كم|ك|ه|ها)?|من (?:وين|فين) (?:جبت(?:ها)?|المعلومه|المعلومة)|روابط|الرابط|رابط|المراجع|توثيق)(?=$|[\s؟?.,،])|\b(?:cite|citations?|sources?|references?|links?|urls?)\b/i.test(q.normalize('NFKD').replace(/[\p{M}ـ]/gu,''))
  && !/بدون|دون ذكر|لا تذكر|no (?:links|sources)|without/i.test(q);

const presentation = '\nعرض الجواب النهائي فقط: تحقّق داخلياً من المعلومة وتاريخها كما سبق. ابدأ بالإجابة مباشرة ولا تعرض أسماء منصات البيانات أو إحالات أو روابط استشهاد أو قائمة مراجع في النص أو الجدول، حتى لو طلبت تعليمات التحقق إرفاقها. حافظ على تاريخ التغطية وأي نقص أو خلاف مؤثر بصياغة مختصرة، ولا تتظاهر باكتمال البيانات. لا تغيّر وسوم العرض وحقول البطاقات والوسائط.';
export function answerPresentation(q:string) {return wantsReferences(q)?'':presentation;}

const providers = /\b(?:365\s*scores?|fot\s*mob|sofa\s*score|usa\s*today|espn(?:\s*fc)?|opta(?:\s*analyst)?|transfermarkt|fbref|whoscored|soccerway|wikipedia|flashscore|capology|the athletic|sky sports|bbc sport|statsbomb|fifa\.com|uefa\.com)\b|فوت\s*موب|سوفا\s*سكور|ترانسفير ماركت|ويكيبيديا|اوبتا|أوبتا/gi;
const sourceHeading = /^(?:#{1,6}\s*)?(?:[-*•]\s*)?[*_ ]*(?:(?:ال)?(?:مصدر|مصادر|مراجع)(?:\s+(?:المباشر[ةه]?|المستخدم[ةه]?|الرئيسي|الرسمي[ةه]?|البيانات|الارقام|الإحصائيات))?|(?:direct |data )?(?:sources?|references?|citations?))[*_ ]*(?:[:：\-–—]|$)/i;
const media = /(?:youtu\.be\/|youtube\.com\/|\.(?:png|jpe?g|gif|webp|avif|svg|mp4)(?:[?#]|$))/i;
const marker='\u0001';
function plainLine(line:string, live:boolean):string {
  if(!line.trim())return line;
  // Keep incomplete links invisible between SSE packets. No partial URL or label.
  if(live){
    // Don't flash a half-built row or emphasis delimiter as literal Markdown.
    if(/^\s*\|/.test(line) && !/\|\s*$/.test(line))return '';
    if((line.match(/\*\*/g)?.length ?? 0)%2)line=line.slice(0,line.lastIndexOf('**'));
    line=line.replace(/!?\[[^\]\n]{0,240}(?:\](?:\([^)]*)?)?$|(?:^|\s)(?:h|ht|htt|https?:?\/?\/?)$/i,'');
    line=line.replace(/(?:^|[،,\s])\s*(?:وفق(?:ً?ا)?|بحسب|حسب|according to)(?:\s+|$)(?:(?:تقرير|موقع|منصة|بيانات)\s+)?[\w .-]{0,40}$/i,'');
  }
  // Strip only the generated citation suffix. Preserve competition, stage and season.
  line=line.replace(/\s*·\s*(?:\[(?:المصدر|source)\s*·\s*(?:UEFA|ESPN)\]\(https?:\/\/[^\s)]+\)|المصدر\s+(?:ESPN|FotMob|API-Football|SAFF))\s*$/i,'');
  if(sourceHeading.test(line)){
    // Never take a dot in a hostname for the end of an attribution.
    line=line.replace(sourceHeading,'').replace(/^[^،؛。!?؟]*?(?:[،؛。!?؟]|\.(?=\s|$)|$)/,'').trim();
    if(!line)return '';
  }
  if(/^\s*(?:[-*•]|\d+[.)])?\s*\[.+?\]\(https?:\/\/[^\s)]+\)[.،؛ ]*$/.test(line) && !media.test(line))return '';
  if(!/[\x01\[【]|https?:\/\/|لا (?:يغطي|يشمل) المصدر|تتضمن (?:الصفحة|المصادر)|المصدر|وفق|حسب/i.test(line) && !line.match(providers))return line;
  return line
    .replace(/(?:وفق(?:ً?ا)?|بحسب|حسب|استنادًا إلى|according to|via|as per|reported by)\s+(?:(?:تقرير|موقع|صحيفة|منصة|بيانات)\s+)?\[([^\]\n]{1,140})\]\((https?:\/\/[^\s)]+)\)/gi,(full,_,url:string)=>media.test(url)?full:marker)
    .replace(/\[([^\]\n]{1,220})\]\((https?:\/\/[^\s)]+)\)/gi, (full,label:string,url:string)=>{
      if(media.test(url))return full;
      if(/^(?:مصدر|المصدر|التقرير|الرابط|هنا|مصادر|source|link|report|here|\d+|[\w.-]+\.\w+)$/i.test(label))return marker;
      return label;
    })
    .replace(/https?:\/\/[^\s<>\])،؛]+/gi,url=>media.test(url)?url:marker)
    .replace(providers,marker)
    .replace(/\x01\s*(?:المنشور[ةه]?|الصادر[ةه]?)\s+(?:في|بتاريخ|يوم)\s+[^.،؛\n]+/g,marker)
    .replace(/(?:ولا|لا) (?:يغطي|يشمل) المصدر/g, m=>m.startsWith('و')?'ولا تشمل الإحصائية':'لا تشمل الإحصائية')
    .replace(/(?:ولا|لا) تتضمن (?:الصفحة|المصادر)/g,m=>m.startsWith('و')?'ولا تتضمن البيانات':'لا تتضمن البيانات')
    .replace(/(?:التي|الذي) (?:غطاها|يغطيها|يغطيه) المصدر/g,'المتاحة')
    .replace(/(?:[،؛]\s*)?(?:وفق|حسب|بحسب)\s+(?:هذا )?(?:المصدر|المصادر)(?=[،.؛\s]|$)/g,marker)
    .replace(/(?:\*\*)?\s*(?:و?فق(?:ً?ا)?(?: ل(?:ـ)?|اً لـ)?|بحسب|حسب|استنادًا إلى|نقلا عن|نقلًا عن|كما (?:ذكر|ورد في)|according to|reported by|via|as per|from)\s*(?:(?:موقع|بيانات|منصة|تقرير|تحديث|صفحة|إحصائيات|إحصاءات|تطبيق|صحيفة|شبكة|تقرير موقع)\s+)?\*{0,2}\s*\x01\*{0,2}/gi,marker)
    .replace(/(?:المصدر|المصادر|مصدر الأرقام|sources?)\s*[:：]\s*\x01/gi,marker)
    .replace(/(?:\[\d{1,3}\]|【[^】\n]{1,65}】|\*\*\x01\*\*|\(\s*\x01\s*\)|\[\x01\])/g,marker)
    .replace(/(?:[،,؛;]\s*)?\s*\x01(?:\s*\x01)*\s*([،,؛;:.؟!?])?/g,(_,punct:string)=>punct ? punct+' ' : ' ')
    .replace(/([.!؟،؛,]) {2,}/g,'$1 ').replace(/([.!؟])\s*\./g,'$1').replace(/^\s*[،,؛;:]\s*/,'').replace(/^\s*[.،,؛;:*\-•]+\s*$/,'')
    .replace(/^\s+(?=\S)/,'').trimEnd();
}

export function visibleAnswer(raw:string,query='',live=false):string {
  if(!raw || wantsReferences(query))return raw;
  // Preserve dedicated requests about the service itself, not its citations.
  if(query.match(providers) && /^(?:ما هو|ما هي|وش هو|وش هي|اشرح|عرّف|what is|explain)\s/i.test(query.trim()))return raw;
  // Leave machine-readable cards/analysis, code blocks and media attributes untouched.
  const parts=raw.split(/(<aifball-[^>]*>|\x60\x60\x60[\s\S]*?(?:\x60\x60\x60|$)|!\[[^\]\n]*\]\(https?:\/\/[^)]+\))/gi);
  const text=parts.map((part,i)=>{
    if(i%2)return part;
    const lines=part.split('\n');
    return lines.map((line,n)=>{
      const value=plainLine(line,live && n===lines.length-1 && i===parts.length-1);
      return value || (!line.trim()?'':null);
    }).filter(line=>line!==null).join('\n');
  }).join('').replace(/\n{3,}/g,'\n\n').trim();
  if(live || text || !raw.trim())return text;
  return /[a-z]/i.test(query) && !/[\u0600-\u06ff]/.test(query)
    ? 'I couldn’t confirm that information.' : 'ما قدرت أتأكد من المعلومة المطلوبة.';
}

// Preserve completed Markdown atoms. A large single response (including a
// proxied JSON snapshot) should not skip the whole paragraph because it has a table.
export function nextReplyFrame(shown:string,target:string,instant=false):string {
  if(instant || !target.startsWith(shown) || target.length>24000 || target.length-shown.length<10)return target;
  const rest=target.slice(shown.length);
  if(/^[\s]*(?:<|\x60\x60\x60|!\[)/.test(rest))return target;
  if(/^\s*\|/.test(rest)) {
    const prefix=rest.match(/^\s*\|[^\n]+\|[ \t]*\n(?:[ \t]*\|[ :|\-]+\|[ \t]*\n)?/);
    return prefix?shown+prefix[0]:target;
  }
  const chunk=Math.max(5,Math.ceil(rest.length/20));
  // Do not split emphasis, inline links, media, or a row. Each step is a prefix.
  let bold=false;
  for(let i=0;i<rest.length;i++){
    const ch=rest[i];
    if(ch==='<' || ch==='\x60')return target;
    if(ch==='*' && rest[i+1]==='*'){bold=!bold;i++;continue;}
    if(ch==='['){
      const boundary=rest.indexOf('](',i);
      if(boundary<0)return target;
      const end=rest.indexOf(')',boundary+2);
      if(end<0)return target;
      i=end;continue;
    }
    if(!bold && /\s/.test(ch) && (i>=chunk || ch==='\n'))return shown+rest.slice(0,i+1);
  }
  return target;
}
