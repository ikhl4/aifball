import { finalRole } from './european-finals';
import { archiveKey, archiveTurn } from './football-archive';

// Server-only, stable, source-linked records. Match the whole request; the
// research path owns every additional qualifier and competing interpretation.
const refs=[
  ['قائمة الدوري 1994/95','https://datencenter.dfb.de/bundesliga/1994-1995/mannschaft/borussia-dortmund'],
  ['قائمة الدوري 1995/96','https://datencenter.dfb.de/bundesliga/1995-1996/mannschaft/borussia-dortmund'],
  ['ورقة هامبورغ','https://datencenter.dfb.de/en/data-center/bundesliga/1994-1995/34-matchday/borussia-dortmund-hamburger-sv-178778'],
  ['تقرير غلطة سراي','https://www.uefa.com/uefachampionsleague/news/025a-0eab13047022-d295decfee11-1000--barcelona-leave-out-overmars/'],
  ['تقرير بلد الوليد','https://www.mundodeportivo.com/20111112/fc-barcelona/11-11-11-una-decada-despues-del-primer-gol-de-puyol-de-azulgrana_54238070724.html'],
  ['مسيرة تشارلتون','https://www.manutd.com/en/news/manchester-united-deeply-saddened-as-club-legend-sir-bobby-charlton-passes-away-aged-86'],
  ['نهائي كأس أوروبا','https://www.manutd.com/en/club/history/trophy-room/european-cup-champions-league'],
  ['بدايات تشارلتون','https://www.manutd.com/en/news/your-united-pic-poll-to-pick-sir-bobby-charlton-photo-25-january-2022'],
  ['تاريخ الاتحاد','https://www.dfb.de/historie'],
  ['سجل المواجهات','https://www.bvb.de/de/de/aktuelles/news/news.html/News/Uebersicht/Sieben-Dinge-die-man-ueber-das-Derby-wissen-muss.html'],
  ['عودة شالكه','https://www.bundesliga.com/en/bundesliga/news/borussia-dortmund-schalke-5-of-the-best-revierderbies-in-history-3888/'],
  ['سجل جينك','https://www.krcgenk.be/nl/club/algemene-info'],
  ['اللقب الأول','https://www.krcgenk.be/nl/nieuws/5547/krc-genk-viert-historische-eerste-titel-met-exclusief-special-edition-shirt'],
  ['اندماج الناديين','https://www.krcgenk.be/nl/nieuws/9/96'],
  ['ورقة فرانكفورت','https://datencenter.dfb.de/datencenter/bundesliga/1995-1996/7-spieltag/eintracht-frankfurt-borussia-dortmund-178227'],
  ['تكوين اللاعبين','https://www.uefa.com/uefaeuropaleague/news/0205-0ea570ae9891-7e02a5ea86c0-1000--been-and-vossen-reveal-secrets-of-genk-success/'],
  ['سجل أبطال ألمانيا','https://www.bundesliga.com/en/faq/10-things-on-the-bundesliga/german-champions-in-the-bundesliga-10554'],
  ['بطاقة الاتحاد','https://datencenter.dfb.de/clubs/deutscher-fussball-bund'],
] as const;
type RecordAnswer={body:string;evidence:number[]};
function entry(body:string,...evidence:number[]):RecordAnswer{return {body,evidence};}
const matches=[
  {label:'أمام هامبورغ يوم 17 يونيو 1995، في آخر جولة من الدوري الألماني، فاز دورتموند 2–0',sheet:2,
   xi:['شتيفان كلوس','خوليو سيزار','شتيفان رويتر','ماتياس زامر','بودو شميت','شتيفن فرويند','أندرياس مولر','لارس ريكن','رينيه تريتشوك','ميشائيل تسورك','إبراهيم تانكو']},
  {label:'أمام آينتراخت فرانكفورت يوم 22 سبتمبر 1995، في الجولة السابعة من الدوري الألماني، فاز دورتموند 4–3',sheet:14,
   xi:['شتيفان كلوس','خوليو سيزار','يورغن كوهلر','مارتن كري','شتيفان رويتر','ماتياس زامر','باتريك بيرغر','أندرياس مولر','لارس ريكن','ميشائيل تسورك','هايكو هيرليخ']},
];
// Registration is not an appearance. Use the DFB's roster categories, not a
// reconstructed formation. A summer move can appear on both registrations.
const squads=[
  ['شتيفان كلوس، فولفغانغ دي بير',
   'نيد زيليتش، بودو شميت، خوليو سيزار، ماتياس زامر، شتيفان رويتر، مارتن كري، ماركو كورتس، غونتر كوتوفسكي',
   'مارك أرنولد، فرانك ريتمان، كنوت راينهارت، شتيفن فرويند، ميشائيل تسورك، أندرياس مولر، لارس ريكن، رينيه تريتشوك، توماس فرانك، مالام يحيى، لارس مولر',
   'فليمنغ بولسن، ستيفان شابويزا، كارل هاينتس ريدله، إبراهيم تانكو'],
  ['شتيفان كلوس، فولفغانغ دي بير، توني شوماخر',
   'نيد زيليتش، بودو شميت، خوليو سيزار، ماتياس زامر، شتيفان رويتر، يورغن كوهلر، مارتن كري، يورغ هاينريش، ماركو كورتس، غونتر كوتوفسكي',
   'كنوت راينهارت، شتيفن فرويند، ميشائيل تسورك، أندرياس مولر، باتريك بيرغر، لارس ريكن، كارستن فولترز، رينيه تريتشوك، توماس فرانك، مالام يحيى، لارس مولر',
   'ستيفان شابويزا، هايكو هيرليخ، كارل هاينتس ريدله، إبراهيم تانكو، روبن سوسا'],
];
const periods=['1994/95','1995/96'];
const example=(i:number)=>matches[i].label+'.\n\n**الأساسيون:** '+matches[i].xi.join('، ')+'.';
function roster(i:number){
  const lines=squads[i].map((group,j)=>'- **'+['الحراسة','الدفاع','الوسط','الهجوم'][j]+':** '+group+'.');
  return '**قائمة بوروسيا دورتموند في الدوري الألماني '+periods[i]+'**، بقيادة أوتمار هيتسفيلد:\n\n'+lines.join('\n')+
    '\n\nهذه قائمة الموسم وليست أسماء من شاركوا في مباراة واحدة.'+(i?' انضم يورغ هاينريش وتوني شوماخر في 1996، فلا يُحسبان ضمن لاعبي عام 1995.':'');
}
function dortmund(q:string) {
  const shape=q.match(/^(?:وش |ما هي |من هم )?(?:ال)?(تشكيل(?:ه)?(?: الاساسيه)?|قايمه|لاعبو|لاعبين|اسماء لاعبي|مدرب|حارس|حارس مرمي)(?: كامله)? (?:نادي |فريق )?(?:(?:بروسيا|بوروسيا|بورسيا) )?دورتمو?ند (?:في )?(?:(?:سنه|عام|موسم) )?(1995|1994[/-](?:95|1995)|1995[/-](?:96|1996))(?: ميلادي| م|م)?$/);
  if(!shape)return;
  const [,field,period]=shape;
  const season=period==='1995'?-1:period.startsWith('1994')?0:1;
  const both=season<0;
  const mark=both?'عام 1995':'موسم '+periods[season];
  if(field==='مدرب')return entry('درّب **أوتمار هيتسفيلد** بوروسيا دورتموند '+mark+'. وقاده إلى لقب الدوري الألماني في موسمي 1994/95 و1995/96.',0,1,16);
  if(field.startsWith('حارس'))return entry('**شتيفان كلوس** بدأ في حراسة دورتموند '+(both?'أمام هامبورغ في يونيو وأمام فرانكفورت في سبتمبر 1995':season===0?'أمام هامبورغ في 17 يونيو 1995':'أمام فرانكفورت في 22 سبتمبر 1995')+'. هذا إثبات للمباراة، وليس حصرًا لكل مشاركات الموسم.',...(both?[2,14]:[matches[season].sheet]));
  if(!field.startsWith('تشكيل')){
    return both?entry('**عام 1995 يجمع جزأين من موسمين**. هذه القائمتان للدوري، وليستا حصرًا لمن شارك بين يناير وديسمبر فقط.\n\n'+roster(0)+'\n\n'+roster(1),0,1):
      entry(roster(season),season);
  }
  if(!both)return entry('من موسم **'+periods[season]+'**، هذه تشكيلة أساسية موثقة لدورتموند:\n\n'+example(season),matches[season].sheet);
  return entry('تغيّرت تشكيلة **بوروسيا دورتموند** خلال 1995. هذي تشكيلتان فعليتان قبل الصيف وبعده، بقيادة أوتمار هيتسفيلد:\n\n**نهاية موسم 1994/95**\n\n'+example(0)+'\n\n**بداية موسم 1995/96**\n\n'+example(1)+'\n\nمن الفروق إن يورغن كوهلر وباتريك بيرغر وهايكو هيرليخ بدؤوا في سبتمبر. إذا تبي كل اللاعبين، قل «القائمة كاملة».',2,14,0,1);
}
const genkStart='تأسّس **جينك البلجيكي (KRC Genk)** عام **1988** باندماج ناديَي فينترسلاغ وواترشاي.';
const genkTitles='فاز جينك بالدوري البلجيكي في **1999 و2002 و2011 و2019**، وبكأس بلجيكا في **1998 و2000 و2009 و2013 و2021**.';
function record(q:string):RecordAnswer|undefined{
  const team=dortmund(q);
  if(team)return team;
  if(/^(?:(?:من|مين|من هو|من كان|مين كان|من هو اللي لعب|من كان يلعب|مين كان يلعب) )?(?:في مركز )?(?:ال)?ظهير (?:نادي )?(?:برشلونه|البرسا|البارسا|برسا) (?:ال)?(?:ايمن|يمين) (?:في )?(?:موسم )?2001[-/](?:2002|02)$/.test(q)
    ||/^(?:(?:من|مين|من هو|من كان|مين كان) )?(?:ال)?ظهير (?:ال)?(?:ايمن|يمين) (?:ل)?(?:نادي )?(?:برشلونه|البرسا|البارسا|برسا) (?:في )?(?:موسم )?2001[-/](?:2002|02)$/.test(q)){
    return entry('**كارليس بويول** لعب ظهيرًا أيمن لبرشلونة في موسم **2001/02**. كان أساسيًا في هذا المركز أمام بلد الوليد يوم 11 نوفمبر 2001، وعاد له أمام غلطة سراي في دوري الأبطال يوم 5 ديسمبر بعد غيابه للإيقاف أمام ليفربول.\n\nلعب بويول في قلب الدفاع أيضًا. هالمثالان يثبتان مشاركته على اليمين، مو أنه الوحيد اللي شغل المركز طوال الموسم.',3,4);
  }
  if(/^(?:متي (?:تاسس|انشئ)|(?:وش |ما )?تاريخ تاسيس|سنه تاسيس|تاسيس|متي كان تاسيس) (?:الاتحاد الالماني(?: لكره القدم| الكروي)?|dfb)$/.test(q))
    return entry('تأسّس **الاتحاد الألماني لكرة القدم (DFB)** يوم **28 يناير 1900** في لايبزيغ. جمع الاجتماع التأسيسي ممثلين عن 86 ناديًا واتحادًا إقليميًا.',8,17);
  if(/^(?:قصه |سيره |حكايه |مسيره |من هو |نبذه عن |تاريخ )?(?:السير )?(?:بوبي (?:تشارلتون|شارلتون|تشارلتن)|bobby charlton)$/.test(q)){
    const intro='**بوبي تشارلتون** خريج أكاديمية مانشستر يونايتد وأحد أبطال كأس العالم مع إنجلترا عام 1966.';
    if(/^من هو /.test(q))return entry(intro+' لعب مع يونايتد 758 مباراة وسجّل 249 هدفًا.',5);
    return entry('في ويمبلي عام **1968**، سجّل بوبي تشارلتون هدفين أمام بنفيكا في نهائي كأس أوروبا. قبلها بعشر سنوات، كان واحدًا من الناجين من كارثة ميونخ التي فقد فيها مانشستر يونايتد ثمانية من لاعبيه.\n\n'+
      'بدأ تشارلتون في أكاديمية يونايتد ووصل إلى الفريق الأول في أكتوبر **1956**. بعد كارثة **1958** رجع للملاعب، وصار من اللاعبين اللي ربطوا بين الفريق القديم والفريق الذي بناه مات بسبي من جديد.\n\n'+
      'في **1966** فاز بكأس العالم مع إنجلترا. وبعد عامين في ويمبلي، صار يونايتد أول نادٍ إنجليزي يرفع كأس أوروبا.\n\n'+
      'خلال 17 عامًا مع يونايتد، لعب **758 مباراة وسجّل 249 هدفًا**.',7,5,6);
  }
  if(/^(?:(?:وش |ايش |ما هي )?(?:قصه|تاريخ|حكايه|سبب تسميه) )?(?:ديربي (?:الرور|الروهر)(?: الالماني)?|ديربي شالكه ودورتموند|ديربي دورتموند وشالكه|revierderby)$/.test(q))
    return entry('**ديربي الرور** يجمع بوروسيا دورتموند وشالكه 04. اسمه مأخوذ من منطقة الرور الصناعية في غرب ألمانيا، اللي ينتمي لها الناديان.\n\n'+
      'في **3 مايو 1925**، التقى الفريقان في هيرنه على بطولة المنطقة. فاز شالكه 4–2 في أول مواجهة بينهما.\n\n'+
      'بعد أكثر من تسعين سنة، في **25 نوفمبر 2017**، تقدّم دورتموند 4–0 مع نهاية الشوط الأول. في الشوط الثاني سجل شالكه ثلاثة أهداف، وفي الدقيقة 94 ارتقى نالدو وسجّل بالرأس هدف التعادل **4–4**. هذي المباراة صارت من أشهر أمثلة تقلّب الديربي.',9,10);
  const genk=q.match(/^(?:(متي تاسس|تاريخ تاسيس|تاريخ|قصه|معلومات عن|نبذه عن|ابرز بطولات|بطولات|انجازات|ابرز لاعبي|اشهر لاعبي) )?(?:نادي |فريق )?(?:جنيك البلجيكي|جينك(?: البلجيكي)?|krc genk|genk)$/);
  if(genk){
    if(/تاس/.test(genk[1]||''))return entry(genkStart,13,11);
    if(/بطولات|انجازات/.test(genk[1]||''))return entry(genkTitles,11);
    const youth='من الأسماء اللي تخرّجت من أكاديميته الحارس **تيبو كورتوا** والمهاجم **كريستيان بنتيكي**.';
    if(/لاعبي/.test(genk[1]||''))return entry(youth,15);
    return entry(genkStart+'\n\nفي **1998** فاز بكأس بلجيكا، وبعدها بسنة حسم أول لقب دوري في تاريخه بالفوز 2–1 على هاريلبيكه يوم **16 مايو 1999**. وعاد وحقق الدوري في 2002 و2011 و2019.\n\n'+youth,11,12,15,13);
  }
}
export function archiveAnswer(turn:ReturnType<typeof archiveTurn>){
  if(!turn)return;
  const q=archiveKey(turn.query).replace(/ (?:مع (?:ذكر )?(?:المصادر|المراجع)|بالمصادر|والمصادر|مع المصدر)$/,'')
    .replace(/^(?:لو سمحت |ممكن )?(?:ابي |ابغي |اريد |عطني |اعطني |اعطيني |هات |عرفني |علمني |احكي لي |احك لي |تكلم |كلمني |قل لي |جب لي )?(?:عن )?/,'');
  const historicalRole=finalRole(q,turn);
  if(historicalRole)return historicalRole;
  const found=record(q);
  if(!found)return;
  const links=turn.refs?'\n\n'+found.evidence.map(i=>'['+refs[i][0]+']('+refs[i][1]+')').join(' · '):'';
  return found.body+links;
}
