// The UI and API interpret the same short turns. Only carry a recognized
// user question forward, never a previous answer, source or arbitrary text.
import { clubMentions } from './football-names-ar';
import { wantsReferences } from './reply-display';

export type ArchiveKind='squad'|'xi'|'position'|'coach'|'foundation'|'story'|'derby'|'profile'|'honors'|'players'|'history';
export type ArchiveTurn={query:string;kind:ArchiveKind;refs:boolean;period:string;entity:string;yearOnly:boolean};
const digits=(s:string)=>s.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15));
export function archiveKey(value:string){
  return digits(value.normalize('NFKD')).toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/ى/g,'ي').replace(/ة/g,'ه')
    .replace(/[؟?!.،,؛]/g,' ').replace(/[–—−]/g,'-').replace(/\s+/g,' ').trim();
}
const season=/\b((?:18|19|20)\d{2})(?:\s*[/⁄∕-]\s*(\d{4}|\d{2}))?\b/;
const position=/(?:^| )(?:ال)?(?:ظهير(?:ه)?(?: (?:ال)?(?:ايمن|ايسر|يمين|يسار))?|حارس(?: مرمي)?|حراس|راس حربه|محور|صانع العاب|قلب دفاع|جناح|مهاجم|ليبرو|ارتكاز|قايد|كابتن|right[ -]back|left[ -]back|goalkeeper|captain|striker)(?= |$)/;
const names=[
  ['Borussia Dortmund','بروسيا دورتموند|بروسيا دورتمند|بوروسيا دورتموند|بورسيا دورتموند|دورتموند|دورتمند|borussia dortmund|bvb'],
  ['FC Barcelona','برشلونه|البرسا|البارسا|برسا|barcelona|barca'],
  ['KRC Genk','جينك البلجيكي|جنيك البلجيكي|جينك|جينك البلجيكي|krc genk|genk'],
  ['Bobby Charlton','السير بوبي تشارلتون|بوبي تشارلتون|بوبي شارلتون|بوبي تشارلتن|bobby charlton'],
  ['Deutscher Fußball-Bund (DFB)','الاتحاد الالماني لكره القدم|الاتحاد الالماني|dfb'],
  ['Revierderby: Borussia Dortmund vs Schalke 04','ديربي الرور|ديربي الروهر|ديربي الرور الالماني|ديربي شالكه ودورتموند|ديربي دورتموند وشالكه|revierderby'],
] as const;
export function archiveAliases(q:string){
  const words=' '+archiveKey(q).replace(/(^| )ل(?=برشلونه|دورتموند|بروسيا|بوروسيا|جينك|جنيك)/g,'$1')+' ';
  return names.filter(([,list])=>list.split('|').some(n=>words.includes(' '+n+' '))).map(([name])=>name);
}
function normalizePeriod(value:string){
  return digits(value).replace(/[–—−]/g,'-').replace(/[⁄∕]/g,'/').replace(/(\d)\s*([-\/])\s*(?=\d)/g,'$1$2')
    .replace(/\b(\d{2})\/(\d{2})\b/g,(all,start:string,end:string,index:number,whole:string)=>{
      if(whole[index-1]==='/' || whole[index+all.length]==='/' || (Number(start)+1)%100!==Number(end) || Number(start)<10)return all;
      return (Number(start)>new Date().getFullYear()%100?'19':'20')+all;
    });
}
function parse(input:string):ArchiveTurn|undefined {
  if(!input||input.length>220||/[\p{Cc}<>]|https?:/iu.test(input))return;
  const clean=normalizePeriod(input.trim());
  const q=archiveKey(clean);
  if(!q || /وثايقي|تغريده|تاريخ اليوم|تاريخ بكره|قصه قصيره|خياليه|تشكيلتك|تاريخ الميلاد|تاريخ ولادته|تاريخ ميلاده|تاريخ هجري|تاريخ الرياض|كاس العالم للانديه القادم|بوستر|صمم|صوره|توقع|الان |القادمه|المقبل|اليوم|تشكيلتي|لعبه|اختبرني|فانتازي|تحليل تكتيكي|documentary|poster|tonight|next match|predicted|highlights/.test(q))return;
  const found=q.match(season);
  const period=found?.[0]?.replace(/\s/g,'')||'';
  const hasYear=!!period&&Number(found?.[1])<=new Date().getFullYear();
  const clue=q.replace(/^(?:(?:انا |طيب )?(?:ابي|اريد|ابغي|ابغي اعرف|ودي|عطني|اعطني|اعطيني|هات|جب لي|عطيني|قل لي|احكي لي|احك لي|علمني|كلمني|تكلم|قول لي|ممكن) )?(?:عن )?/,'');
  let kind:ArchiveKind|undefined;
  if(hasYear && position.test(q) && /(?:من |مين |منو |منهو )/.test(q) && !/اسماء|تشكيله كامله/.test(q))kind='position';
  else if(hasYear && /(?:تشكيل|قايمه|اسماء لاعب|لاعبين |لاعبو |البدلاء|بدلاء |احتياط |كتيبه|سكواد|\b(?:squad|line[ -]?up|roster|starting xi)\b)/.test(q)){
    kind=/(?:تشكيل|اساسي|بدا|ضد |امام |مباراه|نهايي|line[ -]?up|starting xi)/.test(q)&&!/قايمه|كامل|كل اللاعبين|squad|roster/.test(q)?'xi':'squad';
  }else if(hasYear && position.test(q))kind='position';
  else if(hasYear && /(?:مدرب|درب |يدرب|coach|manager)/.test(q))kind='coach';
  else if(/(?:تاسس|تاسست|تاسيس|انشئ|متي انشا|متي نشا|founded|established)/.test(q))kind='foundation';
  else if(/(?:^| )(?:ال)?(?:قصه|حكايه|سيره|نشاه|قصته|تاريخ|مسيره|تطور|قوانين|بدايه|story|history|origins?|biography)(?: |$)/.test(q)
    && !/تاريخ (?:ميلاد|ولاده|مباراه|اول مباراه|اليوم|انضمام|توقيع|انتقال|اعتزال)|(?:تاريخ|موعد) (?:لقاء|نهائي)|كم .*عبر التاريخ/.test(q)){
    kind=/ديربي|كلاسيكو|derby|clasico/.test(q)?'derby':/^(?:تاريخ|نشاه) (?:نادي|فريق) /.test(clue)?'history':'story';
  }else if(/^(?:(?:معلومات|نبذه|معلومات عامه|عرفني) (?:عن )?)?(?:نادي |فريق )?(?:جنيك البلجيكي|جينك البلجيكي|جينك|krc genk|genk)$/.test(clue.replace(/ (?:مع المصادر|بالمصادر)$/,'')))kind='profile';
  else if(/^(?:(?:ابرز |اهم )?(?:بطولات|انجازات)|اشهر لاعبي|ابرز لاعبي) (?:نادي )?.+/.test(clue)&&archiveAliases(q).length)kind=/لاعب/.test(clue)?'players':'honors';
  else if(/^(?:ديربي |الكلاسيكو |من هو بوبي تشارلتون|بوبي تشارلتون$)/.test(clue))kind=clue.startsWith('ديربي')?'derby':'profile';
  else if(hasYear && /(?:دوري|منتخب|كاس|بطوله|مباراه|موسم|نهايي|هداف|لاعب|سجل|صنع|ديربي|توج|فاز|حقق|top scorer|cup|league|season)/.test(q))kind='history';
  if(!kind && hasYear && /(?:^| )(?:من |وش |مين )?(?:ال)?(?:ملعب|بديل|مساعد|هداف|جوايز|رقم|حكم|قايد|اساسي|نهايي|نتيجه|بدلاء|وسط|دفاع|هجوم|مباريات|ابطال|بطل|الافضل|احصاييات|افضل|اول)(?: |$)/.test(q))kind='history';
  if(!kind && /^(?:قصه |مسيره |من هو |نبذه عن )?(?:السير )?(?:بوبي (?:تشارلتون|شارلتون|تشارلتن)|bobby charlton)$/.test(clue))kind='profile';
  if(!kind && /^(?:معلومات عن|نبذه عن|نبذه تاريخيه عن|من هو|من هي) (?:نادي |فريق |مدرب |اللاعب |الاسطوره |الاتحاد |المنتخب |منتخب |بطوله |دوري |ديربي )/.test(clue))kind='profile';
  if(!kind)return;
  const entity=archiveAliases(q)[0]||clubMentions(q)[0]?.en||'';
  return {query:clean,kind,period,yearOnly:period.length===4,refs:wantsReferences(clean),entity};
}
const referenceOnly=/^(?:و?المصادر|و?المصدر|مصادرك|و?المراجع|مع المصادر|هات المصادر|من وين جبتها|وش مصدرك|sources?)$/;
const inScope=/^[\p{L}\p{M}\d /?؟.،-]+$/u;
function nextQuestion(input:string,old:ArchiveTurn) {
  const q=archiveKey(normalizePeriod(input)).replace(/^(?:طيب |زين )?/,'').replace(/^و(?!ش)/,'');
  const previous=old.query.replace(/\s+(?:مع المصادر|بالمصادر)[؟? ]*$/,'');
  if(referenceOnly.test(q))return previous+' مع المصادر';
  const swapped=q.match(/^(?:في |موسم |سنه |عام )?((?:18|19|20)\d{2}(?:[/-](?:\d{4}|\d{2}))?)$/);
  if(swapped&&old.period&&!/ضد |امام |نهايي|تحت |\d{1,2} [^ ]+ \d{4}/.test(archiveKey(previous))&&previous.match(new RegExp(season.source,'g'))?.length===1)
    return previous.replace(/(?:(?:عام|سنة|سنه|موسم) )?(?:18|19|20)\d{2}(?:[/-](?:\d{4}|\d{2}))?(?: ميلادي)?/, (swapped[1].length===4?'عام ':'موسم ')+swapped[1]);
  const team=clubMentions(previous);
  const id=old.entity;
  const subject=id==='Borussia Dortmund'?'بوروسيا دورتموند':id==='FC Barcelona'?'برشلونة':id==='KRC Genk'?'جينك البلجيكي':
    id==='Deutscher Fußball-Bund (DFB)'?'الاتحاد الألماني لكرة القدم':id==='Bobby Charlton'?'بوبي تشارلتون':
    id.startsWith('Revierderby')?'ديربي الرور':team.length===1?team[0].ar:'';
  if(!subject||team.length>1||archiveAliases(previous).length>1||/قارن|مقارنه|ضد |امام |للسيدات|النساء|للشباب|تحت |رديف|نساء|ناشئين|كاس|دوري|بطوله|مباراه|نهايي|تعليمات|تجاهل/.test(archiveKey(previous)))return;
  const time=old.period?(old.yearOnly?' سنة ':' موسم ')+old.period:'';
  const follow=q.replace(/^(?:ابي |ابغي |عطني |اعطني |وش |مين |من |كان )+/,'').replace(/^ال/,'')
    .replace(/^(مدرب|حارس|قايد|كابتن|هداف)(?:هم|ه|ها)$/,'$1');
  if(old.period && /^(?:قايمه|تشكيله|تشكيل|اساسيين|بدلاء|احتياط|مدرب|حارس|هداف|قايد|كابتن|ظهير (?:ال)?(?:ايمن|ايسر)|يمين|يسار)(?: كامله| كامل)?$/.test(follow)){
    const field=/^قايمه/.test(follow)?'قائمة':follow==='الاساسيين'||follow==='اساسيين'?'التشكيلة الأساسية':
      /^(?:يسار|يمين)$/.test(follow)?'ظهير '+(follow==='يسار'?'أيسر':'أيمن'):follow;
    return (field==='قايد'?'قائد':field)+' '+subject+time;
  }
  if(/^متي تاسس(?:ت)?$|^تاريخ تاسيسه$/.test(follow))return 'متى تأسس '+subject;
  if(/^(?:تاريخه|قصته|وش قصته|تاريخ النادي)$/.test(follow))return 'قصة '+subject;
  if(/^(?:بطولاته|انجازاته|اشهر لاعبيه|ابرز لاعبيه)$/.test(follow))return (/لاعب/.test(follow)?'أبرز لاعبي ':'أبرز بطولات ')+subject+time;
}
export function archiveTurn(input:string,prior=''):ArchiveTurn|undefined{
  if(typeof input!=='string'||!input||input.length>220)return;
  const direct=parse(input);
  if(direct&&!/^(?:ومتي|متي) تاسس(?:ت)?$|^تاريخ تاسيسه$/.test(archiveKey(input)))return direct;
  if(typeof prior!=='string'||!prior||prior.length>180||input.length>65||!inScope.test(digits(input))||!inScope.test(digits(prior)))return;
  const old=parse(prior);
  if(!old)return direct;
  const next=nextQuestion(input,old);
  return next?parse(next):direct;
}

// Research goes through the existing search agent. Only fixed labels, typed
// dates and dictionary names are added as hints, never user text as rules.
const topics:Record<ArchiveKind,string>={
  squad:'first team squad / Kader / plantilla: اعرض قائمة الموسم حسب المراكز. لا تخلط المسجل بمن شارك، ولا تعتبر قائمة بطولة قائمة كل الموسم. اذكر انتقالات منتصف الموسم المؤثرة إن ثبتت. إن نقص الأرشيف سمّها قائمة جزئية.',
  xi:'starting XI / Aufstellung / alineación titular: استخدم ورقة المباراة. حدد التاريخ والخصم والبطولة، وافصل البدلاء. عند غياب مباراة محددة أعط مثالاً موثقًا بتاريخ واضح، وليس 11 ثابتين للموسم. لا تستنتج الرسم التكتيكي من ترتيب الأسماء.',
  position:'positional appearances / starting lineups / Spielberichte: ابدأ بالاسم، وافصل من شارك في المركز عن الأكثر مشاركة وعن الأساسي في لقاء محدد. تحقق من التمركز بتقارير مؤرخة، لا تستنتجه من رقم القميص أو وصف «مدافع» أو مركز اللاعب لاحقاً. لا تجزم بالأكثر بلا حصر.',
  coach:'head coach / trainer: راجع تواريخ تولي المدرب ورحيله والمدرب المؤقت خلال الفترة، ولا تجلب المدرب الحالي.',
  foundation:'foundation / Gründung / fundación: ابدأ بتاريخ التأسيس ومكانه مباشرة. طابق الاتحاد أو النادي بالاسم القانوني والبلد. لا تخلط الاجتماع التأسيسي بتاريخ الاعتراف أو أول مباراة أو الاندماج. سؤال متى لا يحتاج سيرة طويلة.',
  story:'football biography / history: احكِ بالعربية بترتيب زمني، اربط نقطة التحول بأثرها، وميّز الأسماء المتشابهة. لا تضف حوارات أو دوافع أو مشاعر مُتخيّلة ولا بطاقة لاعب حالي.',
  derby:'derby origins / rivalry history: عرّف الطرفين والمنطقة، سبب التنافس، أول مواجهة رسمية ولقاءً غيّر القصة. لا تعرض المباراة المقبلة أو رواية شعبية كحقيقة.',
  profile:'club profile: طابق الاسم الرسمي والمدينة والدولة لا مجرد تشابه النطق، ثم النشأة والمحطات الكروية.',
  honors:'honours: ميّز اللقب عن الوصافة والبطولات الرسمية عن الودية وحدد النطاق الزمني.',
  players:'notable players: اربط كل اسم بفترة لعبه للنادي وميّز الأكاديمية عن المشاركة مع الفريق الأول.',
  history:'football records: التزم بالسنة والمسابقة والفئة ومرحلة البطولة، واستخدم سجلات الفترة لا التشكيلة أو ترتيب اليوم.',
};
export function archiveRules(turn:ArchiveTurn){
  const {entity,period,yearOnly,kind}=turn;
  const national=/منتخب|كاس العالم|كاس اسيا|امم افريقيا|كوبا امريكا|world cup|national team/.test(archiveKey(turn.query));
  const teamType=national?'التزم بالمنتخب والبطولة، راجع قوائم البطولة الرسمية وتقارير FIFA أو الاتحاد القاري، لا تبحث عن ناد بديل. ':'';
  const calendar=yearOnly?'سنة ميلادية '+period+' من يناير إلى ديسمبر. فرّق بين جزأي الموسمين عند تداخل السنة ولا تفترض أن الدوري يتبع تقويم أوروبا.':
    period?'الموسم المطلوب '+period+'، لا تستبدله بالموسم الحالي ولا تعكس عام البداية والنهاية.':'';
  const aliases=archiveAliases(turn.query);
  const identity=aliases.length?aliases.join('؛ '):entity;
  const local=/Dortmund|Schalke|DFB|Bayern|Leipzig|Leverkusen/.test(identity)?'DFB Datencenter · Bundesliga · Kader · Aufstellung':
    /Barcelona|Madrid|Sevilla|Valencia/.test(identity)?'acta del partido · plantilla · alineación · hemeroteca':
    /Genk/.test(identity)?'KRC Genk · geschiedenis · erelijst':'';
  return '\nبحث أرشيف كرة القدم. '+(identity?'تهجئة بحث فقط: '+identity+'. ':'')+calendar+
    teamType+' '+topics[kind]+' '+local+' ابحث فعلياً في أرشيف الجهة المنظمة أو النادي وتقارير زمن الحدث بالاسم الأصلي ولغة البلد، ثم صحافة الفترة أو سجلات RSSSF. طابق التاريخ والهوية والفئة والمنافسة. إن نقص الدليل حدّد الجزء المؤكد وما تعذّر إثباته، ولا تكمل أسماء أو أرقاماً بالتخمين.'+
    (turn.refs?' اربط كل معلومة بصفحة الدليل المباشرة التي قرأتها، بدون روابط مخمّنة.':'')+'\n';
}
