import { clubMentions, teamSearchNames } from './football-names-ar';
// Football chat only. Match the complete request, not a substring of a
// federation, player, city, different sport or explicitly qualified club.
const normalize=(s:string)=>s.normalize('NFKD').replace(/[\p{M}ـ]/gu,'').replace(/[أإآٱ]/g,'ا')
  .replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/(.)\1{2,}/gu,'$1')
  .replace(/[؟?!،,.…]/g,' ').replace(/\s+/g,' ').trim();

type Club={name:string;search:string;names:string[]};
const clubs:Club[]=[
  {name:'الاتحاد السعودي',search:'Al Ittihad Jeddah, Saudi Arabia',names:['الاتحاد','الاتحاد السعودي','اتحاد جده','الاتحاد جده','اتحاد جدة السعودي','اتحاد']},
  {name:'الهلال السعودي',search:'Al Hilal SFC, Riyadh, Saudi Arabia',names:['الهلال','الهلال السعودي','هلال الرياض','هلال']},
  {name:'برشلونة الإسباني',search:'FC Barcelona, Spain',names:['برشلونة','برشلونة الإسباني','برشلونة إسباني','البارسا','برسا','برشا','البرشا','البلوغرانا']},
  {name:'النصر السعودي',search:'Al Nassr, Riyadh, Saudi Arabia',names:['النصر','النصر السعودي','نصر الرياض']},
  {name:'الأهلي السعودي',search:'Al Ahli Jeddah, Saudi Arabia',names:['الأهلي','الأهلي السعودي','أهلي جدة','الأهلي جدة']},
  {name:'الاتحاد السكندري',search:'Al Ittihad Alexandria, Egypt',names:['الاتحاد السكندري','الاتحاد المصري','اتحاد الإسكندرية','اتحاد سكندري','الاتحاد السكندرى المصري']},
  {name:'الهلال السوداني',search:'Al Hilal Omdurman, Sudan',names:['الهلال السوداني','هلال أم درمان','الهلال أم درمان']},
  {name:'الأهلي المصري',search:'Al Ahly SC, Cairo, Egypt',names:['الأهلي المصري','أهلي مصر','الأهلي القاهري']},
];

const names = new Map(clubs.flatMap(club=>[club.name,...club.names].map(n=>[normalize(n),club] as const)));
// Other unambiguous team names are resolved using the existing football
// dictionary. Never synthesize a country for a name outside the local list.
function exactClub(span:string):Club|undefined {
  const alias=span.replace(/^لل/,'ال').replace(/^[بل](?=ال)/,'');
  const known=names.get(span) ?? names.get(alias);
  if(known)return known;
  if(!/^[ء-ي ]+$/.test(alias)||/^(?:الاتحاد|الهلال|الاهلي|النصر|الرياض|الشباب|الفتح|السد|الخليج|الريال)$/.test(alias))return;
  const found=clubMentions(alias);
  if(found.length!==1)return;
  const [club]=found;
  if(!teamSearchNames(club.en).some(a=>normalize(a)===alias))return;
  return {name:club.ar,search:club.en,names:[club.ar]};
}

const leads=[
 ['news','آخر أخبار نادي'],
 ['profile','معلومات عن نادي'],
 ['history','تاريخ نادي'],
 ['founded','متى تأسس نادي'],
 ['rank','ما ترتيب فريق'],
 ['stats','إحصائيات نادي'],
 ['points','كم عدد نقاط'],
 ['scored','كم هدف سجل'],
 ['conceded','كم هدف استقبل'],
 ['next','متى مباراة'],
 ['last','نتيجة آخر مباراة'],
] as const;
type Kind=typeof leads[number][0];
type FanTurn={club:Club;kind:Kind;query:string;today:boolean;season?:string};
function intent(s:string):Kind|undefined {
  if (/^(?:وش كان ترتيبهم|كم كان ترتيبه|وين وصلوا بالترتيب|هم باي مركز|اي مركز هم|كم مركزهم)$/.test(s))return 'rank';
  if (/^(?:كم لهم من نقطه|كم نقطه معهم|كم معهم نقطه|كم عندهم نقطه|كم جمعوا من نقطه|كم حصدوا نقطه)$/.test(s))return 'points';
  if (/^(?:كم هدف لهم|كم لهم هدف|كم سجلوا من هدف|كم جابوا من هدف|كم هدف جابوا)$/.test(s))return 'scored';
  if (/^(?:كم دخل مرماهم|كم هدف في مرماهم|كم جا عليهم|كم عليهم هدف|كم دخل فيهم هدف|كم تلقوا هدف)$/.test(s))return 'conceded';
  if (/^(?:من يقابلون|مين يقابلون|من يواجهون|ضد مين الجايه|من خصمهم الجاي|مين خصمهم الجاي|متي يلعبون الجايه)$/.test(s))return 'next';
  if (/^(?:وش سووا باخر مباراه|كم خلصت اخر مباراه|كم انتهت مباراتهم الاخيره|وش كانت نتيجتهم الاخيره)$/.test(s))return 'last';
  // Exact phrases only: a fixture date, a player's signing or a trophy count
  // must never be reduced to the founding date of the club.
  if(/^(?:تاريخ تاسيس النادي|متي تاسس الفريق|تاسس اي سنه|باي سنه تاسس|باي عام تاسس|عام كم تاسس النادي|سنه كم تاسس النادي)$/.test(s))return 'founded';
  if(/^(?:(?:متي|اي عام|اي سنه|في اي سنه|في اي عام|عام كم|سنه كم) (?:تاسس|تاسسوا|انشئ|انشا)|تاسس (?:متي|عام كم|سنه كم)|(?:وش |ايش |ما |وش هو |ما هو )?(?:تاريخ|سنه|عام) (?:تاسيس|تاسيسه|التاسيس|انشاء)|متي كان تاسيسه|تاسيسه متي|تاسيسه|متي تاسس النادي)$/.test(s))return 'founded';
  if(/^(?:(?:وش |ايش |ما |وش هو |ما هو |احك لي |احكي لي |كلمني عن |علمني عن )?(?:ال)?(?:تاريخ|تاريخه|تاريخهم|قصه|قصته|نشاه|نشاته|تاريخ النادي|تاريخ الفريق|التاريخ الكروي)|(?:معلومات|نبذه) (?:وتاريخ|وتاريخه|تاريخيه)|معلومات عنه وتاريخه|نبذه عن تاريخه|اهم محطاته|ابرز محطاته|كيف بدا|كيف تاسس)$/.test(s))return 'history';
  if(/^(?:(?:وش |ايش |اهم |ابرز )?معلومات (?:عنه|عنهم|عن النادي|عن الفريق)|نبذه عنه|وش تعرف عنه|عرفني عليه|من هو النادي|معلومات مختصره|معلومات مفيده|وش معلوماته|وش معلومات)$/.test(s))return 'profile';
  if(/^(?:وش|ايش) (?:صاير|صار)(?: (?:ووش |وش |و ?)ما ?صار)?$/.test(s))return 'news';
  if(/^(?:(?:وش|ايش|شلون|ش|وش هي|وش اخر|وش جديد|وش هي اخر|اخر|جديد|ايش اخر) )?(?:ال)?(?:علوم|علومه|علومهم|اخبار|اخباره|اخبارهم|مستجدات|مستجداته|جديده|جديدهم|هرجه|سالفه|وضع|وضعه|حال|احوال|احواله|جديد|صار|صاير|قايلين|مسوي|مسوين|سوا|سوي|مستجد)$/.test(s))return 'news';
  if(/^(?:علمني وش صار|وش فيه|وش السالفه|وش الوضع|وش عندهم|بشرني|طمني|وش وضعهم|شلونه|وش اخر شي|وش جديدهم|وش الجديد|وش اخر الاخبار|وش عنده|وش اخبار النادي|وش علوم النادي|وش حاصل|وش اخر علوم|وش جديد عليه|كيف حاله|كيف حالهم|وش سالفته|وش وضع النادي|وش العلوم|وش مستجدات الفريق|وش اخبار الفريق|وش علوم الفريق)$/.test(s))return 'news';
  if(/^وش (?:صار|صاير) (?:عليه|عليهم|فيه|معه|معهم)$/.test(s))return 'news';
  if(/^(?:معلومات|معلوماته|معلومه|نبذه|تعريف|من هو|وش هو|عرفني|كلمني|علمني|حدثني|تكلم|سولف لي|وش تعرف|منهو|مين هو|معلومات عامه|اهم المعلومات|معلومات بسيطه|وش عندك|معلومات سريعه)$/.test(s))return 'profile';
  if(/^(?:(?:وش|ايش|كم|وين|ما|ماهو|وش هو|وش صار) )?(?:ال)?(?:ترتيب|ترتيبه|ترتيبهم|مركز|مركزه|مرتبته)(?: بالدوري| في الدوري| كم)?$/.test(s)||/^(?:بكم|وينه بالدوري|وين بالدوري|وين واصل بالدوري|اي مركز|المركز كم|كم ترتيبه|كم مركزه|باي مركز|وينه بالترتيب)$/.test(s))return 'rank';
  if(/^(?:(?:وش|ايش|كم|كيف|ابرز|اهم) )?(?:ال)?(?:احصا(?:ءات|يي?ات)(?:ه|هم)?|ارقام|ارقامه|ارقامهم)$/.test(s))return 'stats';
  if(/^(?:كم (?:عدد )?(?:نقطه|نقاط|نقاطه|نقاطهم|عنده نقاط|عنده نقطه|نقطه عنده|نقطه عندهم|له نقطه|له من نقطه|نقطه له|جمع من نقطه|جمع نقطه|حصد نقطه|رصيده من النقاط)|(?:عدد )?نقاط(?:ه|هم)?(?: كم)?)$/.test(s))return 'points';
  if(/^(?:كم (?:هدف )?(?:سجل|سجلوا|جاب|جابوا)(?: هدف)?|كم اهدافه|عدد اهدافه)$/.test(s))return 'scored';
  if(/^(?:كم (?:هدف )?(?:استقبل|استقبلوا|دخل عليه|دخل عليهم)(?: هدف)?|كم عليه من هدف|كم هدف عليه|كم هدف عليهم)$/.test(s))return 'conceded';
  if(/^(?:متي يلعب|متي يلعبون|متي بيلعب|متي لعبه|متي مباراه|متي مباراته|متي مباراتهم|مباراته الجايه|مباراه الجايه|متي مباراه الجايه|متي مباراته الجايه|متي الجايه|مع مين يلعب|مين خصمه الجاي|متي مباراه القادمه|متي مباراته القادمه|متي يلعب المره الجايه|متي مباراه القادمه)$/.test(s))return 'next';
  if(/^(?:وش سوي باخر مباراه|وش سوا باخر مباراه|نتيجه اخر مباراه|اخر مباراه|كم انتهت اخر مباراه|كم كانت اخر مباراه|وش نتيجه اخر مباراه|اخر مباراه كم انتهت)$/.test(s))return 'last';
}

// Keep a season on the structured turn and in the canonical question. The
// browser sends the latter to the API, which parses it again independently.
function seasonal(kind:Kind) {
  return kind==='rank'||kind==='stats'||kind==='points'||kind==='scored'||kind==='conceded';
}
function make(club:Club,kind:Kind,today=false,season?:string):FanTurn|undefined {
  if((today && kind!=='news') || (season && !seasonal(kind)))return;
  const prefix=leads.find(pair=>pair[0]===kind)![1];
  const suffix=kind==='next'?' القادمة':today?' اليوم':season?' '+season:'';
  return {club,kind,today,season,query:prefix+' '+club.name+suffix};
}

// Only a user question with a known topic can supply an omitted subject.
// Never parse the assistant's answer, or carry one team into a comparison.
export function fanTurn(input:string,previous=''):FanTurn|undefined {
  if(typeof input!=='string' || !input || input.length>155 || /[<>\n]/.test(input))return;
  // Voice dictation can echo «الهلال، الهلال السعودي» before the qualifier.
  const raw=normalize(input).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/^ال([^ ]{3,}) ال\1(?= |$)/,'ال$1')
    .replace(/^برشلونه برشلونه (?:ال)?اسباني$/,'برشلونه الاسباني').replace(/^(?:طيب )?ووش /,'وش ').replace(/^(?:بشكل عام |عموما )/,'');
  const swap=/^(?:طيب |زين |تمام )?(?:و(?!ش|ين|شوف)|وش عن |ماذا عن |اقصد |لا اقصد |لا قصدي |قصدي )/.test(raw);
  const q=raw.replace(/^(?:طيب|زين|تمام|ايه|نعم|اي) /,'').replace(/^(?:لا )?(?:قصدي|اقصد|ماذا عن|وش عن) /,'')
    .replace(/^و\s+(?=\S)/,'')
    .replace(/^و(?=تاريخ|معلومات|نبذه|قصته|سنه |عام |كيف |ال|برشل|برشا|برسا|ليفربول|كم |نقاط|متي |اخر |ايش |اخبار|احصا|ارقام|ترتيب|مبارا|نتيجه|وش )/,'').trim()
    .replace(/^(?:ممكن|لو سمحت|تكفي|بالله) /,'')
    .replace(/^(?:ودي اعرف|ابي اعرف|ابغي اعرف|ودي|ابي|ابغي|ابغ|عطني|اعطني|عطيني|اعطيني|هات|ورني|جب لي|جيب لي|ابغالي) (?:لي )?/,'')
    .replace(/^اليوم (?=وش |اخبار |علوم )(.+)$/,'$1 اليوم')
    .replace(/^(?:بسرعه|باختصار|بالله) /,'').replace(/ (?:وبشكل عام|بالله|بسرعه|باختصار|بشكل سريع|بشكل عام|الحين|حاليا|الان|اللحين|تكفي)$/,'');
  if(!q)return;
  // Preserve a citation request through the client -> chat API round trip.
  // This suffix must not enable the fast path on other subjects.
  const noRefs=q.replace(/ (?:مع (?:ذكر )?(?:المصادر|المصدر|المراجع)|بالمصادر|بالمصدر|والمصادر)$/,'');
  if(noRefs!==q){
    if(/ (?:مع المصادر|مع المصدر|بالمصادر|بالمصدر)$/.test(noRefs))return;
    const base=fanTurn(noRefs,previous);
    if(!base || (base.kind!=='founded' && base.kind!=='history'))return;
    return {...base,query:base.query+' مع المصادر'};
  }
  if(/^(?:المصدر|المصادر|مصادرك|المراجع|وش مصدرك|وين المصدر|من وين جبتها)$/.test(q) && previous){
    const old=fanTurn(previous);
    if(!old || (old.kind!=='founded' && old.kind!=='history'))return;
    return {...old,query:old.query.replace(/ مع المصادر$/,'')+' مع المصادر'};
  }
  const today=/(?:^| )اليوم$/.test(q);
  const period=q.match(/(?:^| )((?:موسم (?:19|20)\d{2}|(?:موسم )?(?:19|20)\d{2}[/-](?:\d{2}|\d{4}))|الموسم (?:الماضي|السابق|الحالي|اللي (?:راح|فات))|هذا الموسم|هالموسم)$/);
  const season=period?.[1].replace(/^هالموسم$/,'هذا الموسم').replace(/^الموسم اللي (?:راح|فات)$/,'الموسم الماضي');
  const core=period?q.slice(0,period.index).trim():q.replace(/ اليوم$/,'');
  const leagueOnly=/(?: بالدوري| في الدوري)$/.test(core);
  const subject=core.replace(/(?: بالدوري| في الدوري)$/,'')
    .replace(/^(?:المعلومات والتاريخ|معلومات وتاريخ|معلومات وتاريخه|معلوماته وتاريخه|تاريخ ومعلومات)$/,'تاريخه')
    .replace(/^(?:معلومات|نبذه) عن (.+) وتاريخه$/,'تاريخ $1')
    .replace(/^(?:المعلومات|معلومات) (?:و ?تاريخ|والتاريخ) (?:عن )?(.+)$/,'تاريخ $1')
    .replace(/^(?:نبذه عن |معلومات عن )?تاريخ (?:عن )?(.+)$/,'تاريخ $1')
    .replace(/^معلومات تاريخيه عن (.+)$/,'تاريخ $1')
    .replace(/^تاريخ (.+) (?:من البدايه|من يوم تاسس|من بدايته)$/,'تاريخ $1');
  const words=subject.split(' ');
  if(words.length>19)return;
  const prior=()=>typeof previous==='string' && previous ? fanTurn(previous) : undefined;
  // Relative changes need a specific, contiguous two-year season.
  // Never infer a year from a reference to a single match or a calendar year.
  if (/^و?(?:الموسم )?اللي (?:قبله|بعده)$/.test(q)) {
    const old=prior();
    const years=old?.season?.match(/^(?:موسم )?((?:19|20)\d{2})[/-](\d{2}|\d{4})$/);
    if(!old || !seasonal(old.kind) || !years)return;
    const first=Number(years[1]);
    if(String(first+1).slice(-years[2].length)!==years[2])return;
    const start=first+(q.endsWith('قبله')?-1:1);
    if(start<1900||start>2098)return;
    return make(old.club,old.kind,false,'موسم '+start+'/'+(start+1));
  }
  if(season && !subject && !leagueOnly){
    const old=prior();
    return old && seasonal(old.kind) ? make(old.club,old.kind,false,season) : undefined;
  }
  const switched=swap ? prior() : undefined;
  if(switched && !leagueOnly){
    const family=switched.club.name.split(' ')[0];
    const correction=names.get(normalize(family+' '+subject));
    if(correction)return make(correction,switched.kind,today||switched.today,season??switched.season);
  }
  // Use complete aliases. Extra words have to be an understood request;
  // "الاتحاد الليبي" cannot be reduced to "الاتحاد".
  for(let i=0;i<words.length;i++){
    for(let k=Math.min(words.length,i+4);k>i;k--){
      const span=words.slice(i,k).join(' ');
      const team=exactClub(span);
      if(!team)continue;
      const left=words.slice(0,i).join(' ').replace(/(?:^| )(?:عن|علي|مع|عند|في|ل|حق|لنادي|نادي|لفريق|فريق|بنادي|بفريق|حول)(?: (?:نادي|فريق))?$/,'').trim();
      const right=words.slice(k).join(' ');
      const ask=(left+' '+right).trim();
      const old=switched;
      const kind=ask?intent(ask):old?.kind??'profile';
      if(!kind || (leagueOnly && !seasonal(kind)) || (!ask && !swap && subject!==span && !/^(?:نادي|فريق) /.test(q)))continue;
      if(!ask && ['هلال','اتحاد'].includes(span) && !swap && !/^نادي /.test(q))continue;
      // A switch must never turn an unrecognised scoped request into a club bio.
      if(swap && !ask && previous && !old)return;
      return make(team,kind,today||Boolean(!ask && old?.today),season??(seasonal(kind)?old?.season:undefined));
    }
  }
  const kind=intent(subject);
  if(!kind||!previous||(leagueOnly&&!seasonal(kind)))return;
  const old=switched??prior();
  if(old)return make(old.club,kind,today,season??(seasonal(kind)?old.season:undefined));
}

export function fanGuide(turn:FanTurn,riyadh:string) {
  const who='المقصود '+turn.club.name+' ('+turn.club.search+'). ثبّت هذه الهوية في البحث والجواب دون سؤال توضيحي ولا تغيّر النادي بسبب سؤال سابق. ';
  const brief='جاوب مباشرة بعربي سعودي بسيط ومفهوم، دون مقدمة أو سؤال ختامي. ابدأ بأهم معلومة مؤكدة. لا تذكر المواقع والروابط في الجواب.';
  if(turn.kind==='news')return '\n'+who+brief+' تاريخ الرياض '+riyadh+
    '. تحقّق من آخر الأخبار قبل الإجابة. لخّص المتاح في ثلاث نقاط قصيرة كحد أقصى مع تاريخ كل حدث، ولا تكرر الخبر. لا تستبدل الأخبار بجدول مباريات أو تعريف. افصل الرسمي عن التقارير، ولا تعرض الإشاعة كحقيقة. '+
    (turn.today?'اقتصر على ما ثبت اليوم.':'ابدأ بآخر 48 ساعة، وعند الحاجة ارجع لأسبوع بحد أقصى وبيّن التاريخ.')+
    ' إن تعذّر تأكيد خبر حديث قل ذلك مباشرة بلا اختلاق.';
  if(turn.kind==='history')return '\n'+who+' ابدأ بالنشأة ثم رتّب المحطات بالتاريخ واذكر أثر كل محطة. ميّز الاسم الأول عن تغيير الاسم، ونسخة البطولة عن يوم النهائي. لا تعرض أحدث الأخبار بدلاً من التاريخ.';
  if(turn.kind==='founded')return '\n'+who+' أجب عن تاريخ التأسيس فقط في سطر واحد. استخدم أرشيف النادي أو الاتحاد الرياضي وتحقق من تاريخ التأسيس مقابل التسجيل وتغيير الاسم. لا تخترع اليوم أو الشهر إن لم يُعرف سوى العام.';
  if(turn.kind==='profile')return '\n'+who+brief+' اذكر المدينة والدولة وسنة التأسيس ثم أبرز إنجاز مؤرّخ وما يميّز النادي. إن أضفت مدربًا أو قائدًا أو بطولة حالية فتحقّق منها بتاريخ السؤال، ولا تعوّض المفقود بالتخمين.';
  const period=turn.season?' التزم بالموسم المطلوب '+turn.season+' ولا تستبدله بموسم آخر.':'';
  const metric=['points','scored','conceded'].includes(turn.kind)
    ?' أجب بالرقم المطلوب في الدوري المحلي فقط، مع اسم الدوري والموسم وعدد المباريات. لا تخمّن الرقم إذا لم يتأكد.':'';
  return '\n'+who+(turn.kind==='stats'?'':brief)+period+metric;
}

// In an open question keep the user's entire text ("وش صار على صفقة الاتحاد؟").
// Hint only on a single bare name, never a different location, sport or category.
export function fanHint(input:string) {
  if(!input || input.length>240 || /[\n<>]/.test(input))return '';
  const q=normalize(input);
  if(!/(?:^| )(?:وش|ووش|ابي|ابغي|ودي|مين|كم|وين|ليش|ايش|عطني|عطيني|وشو|متي|شرايك|وشرايك|وشلون|علمني|هل|كيف|ترتيب|اهداف|هداف|صفقه|صفقات|انتقالات|اخبار|مباراه|مدرب|لاعب)(?: |$)/.test(q))return '';
  const short='\nافهم العامية من سياق السؤال الرياضي. جاوب بالعربية السعودية البسيطة إذا كان السؤال بالعامية، وابدأ بالزبدة. حافظ على التفاصيل المطلوبة ولا تطلب إعادة الصياغة بالفصحى. ';
  if(/منتخب|اتحاد كره|اتحاد القدم|الاتحاد الدولي|الاتحاد السعودي|الاتحاد الاوروب|الاتحاد الاسيو|السعوديه|نساء|بنات|الناشيين|الناشي|رديف|الاولمبي|سيدات|كويت|الاردني|سله|طائره|الصالات|للشباب|تحت |سكندر|سودان|ام درمان|بيروت|فلسطين|تونس|سوريا|السوري|الاردن|اردني|البحرين|الجزاير|الجزائر|المغرب|قطر|مصر|امارات|طرابلس|ليبي|الكويت|العراق|الافريقي|افريقيا|الاسيوي لكره|مونديال السيدات/.test(q))return short;
  const hits=[...q.matchAll(/(?:^| )(?:و|ب|ل)?(الاتحاد|الهلال|برشلونه|للاتحاد|للهلال)(?= |$)/g)];
  if(hits.length!==1)return short;
  const m=hits[0];
  const next=q.slice((m.index??0)+m[0].length).trim();
  if(next&&!/^(?:في|مع|من|ضد|علي|الي|عند|بخصوص|هذا|هالموسم|هالسنه|الموسم|للموسم|اللي|امس|اليوم|بكره|يوم|الحين|الان|كم|وش|متي|وين|كيف|ليه|ليش|بكم|لو|بعد|قبل|بسبب|عشان|سنه|عام|وقع|جاب|باع|يلعب|بيلعب|اخذ|سجل|فاز|انهزم|خسر|بالدوري|للدوري|دوري|بالبطوله|بالكاس|بالابطال|بالشتويه|بالصيف|انتقل|تعاقد|يقدر|ناوي|عنده|له|[0-9٠-٩]+)(?: |$)/.test(next))return short;
  const club=names.get(m[1].replace(/^لل/,'ال'));
  return short+(club?'في سؤال كرة القدم هذا، عند غياب أي تحديد آخر في كلام السائل أو سياق المتابعة، المقصود '+club.name+' ('+club.search+'). أجب عن طلبه المحدد لا عن النادي عموما ولا تسأل «أي نادٍ؟». ':'');
}
