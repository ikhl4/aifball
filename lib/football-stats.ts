import { clubMentions, teamSearchNames } from './football-names-ar';
import { COMPETITIONS } from './competitions';
import { domestic, seasonFor } from './league-fixtures';

const norm=(s:string)=>s.normalize('NFKD').replace(/[\p{M}ـ]/gu,'').replace(/ة/g,'ه').replace(/ى/g,'ي')
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
// NFKD turns إحصائياته into احصايياته. Accept Gulf spellings too.
const stats=/احصا|ارقام|مؤشرات|\bstats?\b|statistics/i;
const extended=/تسديد|تسديه|تصدي|استحواذ|تمرير|صناعه فرص|صانع فرص|فرص محقق|فرص كبير|افضل ممرر|اهداف متوقع|افتكاك|اعتراض|مراوغ|\b(?:shots?|saves?|chances?|possession|passes|passer|xg|xa|tackles?)\b/i;
const more=/بالتفصيل|شامل|مفصل|كامله|كامل|كل شي|تفاصيل|اكثر|breakdown|comprehensive|detailed/;
const scopeStats=/^(?:(?:طيب|تمام|لا|و) )?و?(?:(?:عطني|اعطني|ابي|ابغي|اعرض|ابغاها|ورني|وش|وين|هات|وش عن|ما هي|ايه|نعم|اعطيني) )?(?:ال)?(?:احصا(?:يي?ات|ءات|ييه|ء)(?:ه|ها|هم)?|ارقامه|ارقامهم|ارقامها|stats|statistics|team stats|their stats|his stats)(?: (?:كامله|بالتفصيل|كلها|الموسم الحالي|الشامله))?$/;

// Carry only a narrowly phrased statistical follow-up. A new name, period,
// sport or fixture must not inherit someone else's statistics.
export function statisticalTurn(query:string) {
  if(query.length>240 || /[<>\n]/.test(query))return false;
  const q=norm(query);
  if(scopeStats.test(q))return true;
  if(/^(?:ابيها|ابغاها|عطني اياها|عطني الاحصاييات|اعطني اياها) (?:كامله|بالتفصيل|شامله)$/.test(q))return true;
  if(!/^(?:(?:طيب|و|ابي|ابغي|عطني|اعطني|اعرض|ابيها|اعطنيها|اريد|احتاج) )?(?:ال)?(?:احصا|تسديد|كم تسديد|تفاصيل احصا|ابي احصا|ارقامه|stats |statistics )/.test(q))return false;
  if(!extended.test(q) && !more.test(q))return false;
  // A closed vocabulary is deliberate. Don't carry a previous club into "إحصائيات صلاح ...".
  const rest=q.replace(/\b(?:stats|statistics|including|goals|assists|shots|passes|key|chances|shots|and|saves|on|target|all|his|their|full|detailed)\b/g,'')
    .split(' ').filter(Boolean).map(w=>w.replace(/^و(?!ش|ين)/,'').replace(/^ال/,''));
  return rest.every(w=>/^(?:احصا\S*|ي|وش|ابي|ابغي|اريد|عطني|اعطني|اعرض|طيب|كم|ما|الي|اي|اليه|لي|من|اليها|كل|شي|شيء|بعد|عدد|حتي|علي|عن|في|مع|بما|فيها|بجدول|جدول|كامله?|كلها|اكثر|تفاصيل|بالتفصيل|اعطيني|تعطيني|اياها|افضل|ابرز|اهداف|هدافين|هداف|سجل|سجلها|صناع|صناعه|صنع|صانع|صناعات|فرص|فرصه|تسديد\S*|تصدي\S*|تمرير\S*|ممرر\S*|مرر|استحواذ|دقه|مساهمات|دفاع|هجوم|شامل\S*|متوقع\S*|تسجل|حاسمه|مرمي|غيرها|ذلك|الخ|منها|ركنيات|لعب|مباريات|نقاط|نسبه|خطره|كبيره|كله|مفصل\S*|ارقامه)$/.test(w));
}

export function statsInstructions(query:string,topic?:string) {
  const q=norm(query);
  if(!stats.test(q)&&!extended.test(q)&&!scopeStats.test(q)&&!(topic&&more.test(q)&&stats.test(norm(topic))))return '';
  const context=(topic||'')+' '+query;
  return '\nالسؤال الحالي إحصائي. ثبّت هوية المقصود والمسابقة والموسم أو الفترة وتاريخ آخر تغطية. لا تكرّر ملخص الترتيب في متابعة عن الأرقام. إن طلب مقياسًا واحدًا أجب عنه أولاً بلا حشو. إن طلب إحصاءً عامًا أو شاملاً، اعرض المتاح في أقسام قصيرة لا في جدول أفقي عريض. '+
    'للفريق: المباريات والنتائج والنقاط والأهداف والفارق، آخر خمس مباريات والداخل والخارج. الهجوم: التسديدات وعلى المرمى والفرص المصنوعة والكبيرة والأهداف المتوقعة. التمرير: العدد والدقة والاستحواذ. الدفاع: الشباك النظيفة والتصديات والافتكاكات. أبرز اللاعبين بالأهداف والصناعة وصناعة الفرص والتمريرات المكتملة. لا تخلط إجمالي الفريق وأفضل لاعب، ولا التمريرات الحاسمة وصناعة الفرص أو دقة التمرير وعدد التمريرات. '+
    'للاعب: النادي والمركز والدقائق والأساسي والبديل والمساهمات والأهداف والتمريرات الحاسمة وتفصيل البطولات، وأرقام تناسب مركزه (التسديد وصناعة الفرص والتمرير أو الدفاع والتصديات). لا تجمع بطولات وفترات متداخلة. للرياضات الأخرى استخدم مؤشرات اللعبة الصحيحة. '+
    'استخدم أرقاماً مؤكدة فقط. لا تحوّل المجهول إلى صفر. ميّز الإجمالي عن المتوسط وعن كل 90 دقيقة، ولا تحسب لكل 90 بلا دقائق. اجمع المقاييس من صفحة الإحصاءات نفسها أولا. إذا نقصت فئات مطلوبة، سمّها في سطر واحد ولا تخمّن أسماء أو قيماً. حدّ أقصى ثلاثة أعمدة لكل جدول. '+
    (extended.test(q)?'تأكّد من تغطية البنود التي عدّدها المستخدم، بما فيها الأسماء والعدد لأفضل ممرر والهدافين إن طُلبوا. ':'')+
    (/روشن/.test(context)?'حافظ على نطاق دوري روشن فقط ما لم يغيّره المستخدم. ':'');
}

const aliases=Object.keys(domestic).flatMap(code=>{
  const league=COMPETITIONS[code];
  return [league.ar,league.en,...league.aliases,...(code==='ksa.1'?['روشن','دوري روشن']:[])]
    .map(s=>({code,name:norm(s)}));
}).sort((a,b)=>b.name.length-a.name.length);

export type ClubScope={code:string; club:string; year:number};
export function clubStatsIntent(query:string,prior?:string,now=new Date()):ClubScope|undefined {
  if(query.length>240 || !/[ء-ي]/.test(query) || /[<>\n]/.test(query))return;
  const q=norm(query);
  if(!stats.test(q)&&!scopeStats.test(q))return;
  const root=statisticalTurn(query) && prior ? prior.split(' → ')[0] : query;
  if(root.length>145 || /[0-9٠-٩<>\n]|مقارنة|جميع البطولات|منتخب|سيدات/.test(root))return;
  let words=' '+norm(root).replace(/(?:^| )بروشن(?= |$)/,' روشن')+' ';
  const league=aliases.find(l=>words.includes(' '+l.name+' '));
  if(league)words=words.replace(' '+league.name+' ',' ');
  words=words.replace(/\b(?:standings|stats|statistics)\b/g,' ')
    .replace(/(?:^| )(?:الموسم الحالي|هذا الموسم|في الدوري|هذا العام|ترتيب|مركز|احصا\S*|ارقام|طيب|عطني|اعطني|ابي|ابغي|نعم|ايه|هو|ماهو|ما|وش|كم|ماهي|هي|ابرز|نادي|فريق|لنادي|لفريق|في|موسم|حاليا|الحين|الان|بالتفصيل|كامله|كامل|للدوري|بجدول|بالدوري)(?= |$)/g,' ').trim().replace(/\s+/g,' ');
  if(!words || /^(?:الدوري|الموسم|هو|هم|الفريق|روشن)$/.test(words))return;
  const clubs=clubMentions('نادي '+words);
  if(clubs.length!==1)return;
  const team=clubs[0];
  if(!teamSearchNames(team.en).some(a=>norm(a)===words||'ل'+norm(a)===words))return;
  const saudi=/^(?:الاتحاد|الهلال|الاهلي|النصر|التعاون|الفتح|الشباب|الاتفاق|القادسيه|الفيحاء|الخليج|الحزم|الرياض|الخلود|ضمك|الرائد|نيوم|النجمه|الدرعيه|الفيصلي|ابها)$/.test(norm(team.ar));
  const code=league?.code || (saudi?'ksa.1':'');
  if(!code || !['ksa.1','esp.1','ita.1','eng.1','ger.1','fra.1'].includes(code))return;
  // No unqualified cross-competition totals or previews for an old season.
  if(prior && prior.split(" → ").slice(1).some(part=>!statisticalTurn(part)))return;
  if(prior && /[0-9٠-٩]|الماضي|الموسم السابق|جميع البطولات|كل البطولات/.test(prior))return;
  if(extended.test(q)||more.test(q)||/كلها|كامله|بالتفصيل/.test(q))return;
  return {code,club:team.ar,year:seasonFor(code,now)};
}
