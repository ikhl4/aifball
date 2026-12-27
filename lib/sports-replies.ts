// Only exact, self-contained questions qualify for local answers. In particular
// never turn “what was their xG yesterday?” into a dictionary lookup.
const key = (raw: string) => raw.normalize('NFKD').replace(/[\p{M}ـ]/gu,'').toLowerCase()
  .replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .replace(/[?!؟،.,:]/g,' ').replace(/\s+/g,' ').trim();
const definitions = [
  {
    context:'التسلل في كرة القدم / offside',
    topic:/^(?:ال)?(?:تسلل|اوفسايد|اوف سايد|offside)(?: (?:في كرة القدم|in football|in soccer))?$/,
    ar:'**التسلل مو مجرد وقوف المهاجم خلف الدفاع.** يُنظر لموقعه لحظة لعب زميله الكرة، ثم لمشاركته في اللعب.\n\nإذا كان في نصف الخصم وأقرب لخط المرمى من الكرة وثاني آخر منافس، يكون في موقف تسلل. تُحتسب المخالفة إذا تدخل في اللعب أو أثّر على منافس أو استفاد من ارتداد أو تصدٍّ.\n\n**مثال:** لو ترك التمريرة لزميل غير متسلل وما أثّر على الخصم، فموقعه وحده ما يكفي لاحتساب التسلل.',
    en:'**Being in an offside position is not an offence by itself.** When a teammate plays the ball, an attacker in the opponents’ half nearer the goal line than both the ball and the second-last opponent is in an offside position.\n\nThe attacker is penalised for interfering with play or an opponent, or gaining an advantage from a rebound or save. Simply letting an onside teammate take the pass without interfering is not enough.',
    source:'[IFAB · Law 11](https://theifab.com/laws/latest/offside/)',
  },
  {
    context:'الأهداف المتوقعة xG في كرة القدم',
    topic:/^(?:xg|(?:ال)?اهداف (?:ال)?متوقع[هة]|expected goals)(?: (?:في (?:الكوره|الكره|كرة القدم)|in football|in soccer))?$/,
    ar:'**الأهداف المتوقعة (xG) تقيس جودة فرص التسجيل.** يعطي النموذج كل تسديدة احتمالًا بين صفر وواحد بناءً على فرص مشابهة، ثم يجمع الاحتمالات.\n\n**مثال:** تسديدتان بقيمتَي 0.7 و0.1 تعطيان الفريق 0.8 xG. هذا لا يعني أن الفريق سجّل هدفًا، ولا أن احتمال فوزه 80%.',
    en:'**Expected goals (xG) measures chance quality.** A model estimates how likely each shot is to become a goal using similar shots. The values add up.\n\n**Example:** shots worth 0.7 and 0.1 give a team 0.8 xG, not an 80% chance of winning.',
    source:'[Opta Analyst · xG](https://theanalyst.com/articles/what-is-expected-goals-xG)',
  },
  {
    context:'التريبل دبل في كرة السلة / basketball triple-double',
    topic:/^(?:ال)?(?:تريبل دبل|تربل دبل|تريبل دابل|تربل دابل|triple[ -]double)(?: (?:في (?:كرة )?السلة|in basketball|في nba))?$/,
    ar:'**التريبل دبل** إن اللاعب يحقق 10 أو أكثر في ثلاث فئات إحصائية مختلفة في مباراة سلة واحدة. الفئات هي النقاط، المتابعات، التمريرات الحاسمة، سرقات الكرة والصدّات.\n\n**مثال:** 24 نقطة و12 متابعة و10 تمريرات حاسمة.',
    en:'**A triple-double** means reaching double digits in three categories in one basketball game: points, rebounds, assists, steals or blocks.\n\n**Example:** 24 points, 12 rebounds and 10 assists.',
    source:'[NBA · Jr. NBA](https://jr.nba.com/double-double-and-triple-double/)',
  },
  {
    context:'الإيس في التنس / tennis ace',
    topic:/^(?:ال)?(?:ايس|ace|ارسال ساحق) (?:في (?:كرة )?التنس|بالتنس|in tennis)$/,
    ar:'**الإيس في التنس** إرسال صحيح ينزل داخل مربع الإرسال المطلوب ويفوز به المرسل بالنقطة من دون أن يلمس الخصم الكرة.\n\nإذا لمسها الخصم بمضربه وما قدر يرجعها، المرسل يكسب النقطة لكن ما تُحسب له «إيس».',
    en:'**An ace** is a legal serve that lands in the correct service box and wins the point without the receiver touching it. If the receiver touches the serve but fails to return it, it is not an ace.',
    source:'[ATP · Tennis Explained](https://www.atptour.com/en/news/tennis-explained-learn-the-game)',
  }
];

export function quickExplanation(query:string, locale:string) {
  if(locale==='other'||query.length>160 || /(?:[،,؛].*[؟?])/.test(query))return;
  const q=key(query).replace(/(?: (?:بالعربي[هة]?|بالانجليزي[هة]?|in arabic|in english))$/,'');
  const topic=q.replace(/^(?:وش (?:معن[يى] |يعني |هو )?|ايش (?:يعني |هو |معن[يى] )?|ما (?:هو |هي |معن[يى] )|يعني ايه |اشرح(?: لي)? |عرف |تعريف |what(?: is|'s) (?:an? |the )?|explain (?:the )?)/,'');
  const entry=definitions.find(row=>row.topic.test(topic));
  if(entry)return (locale==='ar'?entry.ar:entry.en)+'\n\n'+entry.source;
}

const sports = [
  [/كر[ةه] السل[ةه]|(?:^| )السل[ةه](?= |$)|ليبرون جيمس|دوري السلة|\b(?:basketball|[w]?nba|lebron james|lakers)\b/i,'basketball','NBA/WNBA أو الاتحاد المنظّم؛ افصل الموسم العادي عن الأدوار الإقصائية والدقائق عن المتوسطات.'],
  [/(?:^| )(?:التنس(?! الطاولة)|التنس الارضي|تنس(?! الطاولة)|كرة المضرب|كره المضرب|ديوكوفيتش|الكاراز|ويمبلدون)(?: |$)|\b(?:(?<!table )tennis|atp|wta|wimbledon|djokovic|alcaraz)\b/i,'tennis','ATP أو WTA أو ITF؛ افصل التصنيف عن سباق الموسم، والفردي عن الزوجي، والأشواط عن المجموعات.'],
  [/فورمولا ?(?:1|ون|واحد)|فورميلا ?1|فيرستابن|\b(?:f1|formula (?:1|one)|verstappen)\b/i,'Formula 1','FIA أو Formula 1؛ فرّق بين السائقين والصانعين والسباق والتأهيل والسبرنت.'],
  [/كر[ةه] القدم الامريكي[ةه]|\bnfl\b|american football/i,'American football','NFL أو الجهة المنظمة، لا تستخدم بيانات كرة القدم العادية.'],
  [/تنس الطاولة|البادل|البلياردو|الاسكواش|السكواش|الشطرنج|الدراجات|التزلج|الرماية|التجديف|التايكوندو|الكاراتيه|رمي الرمح|الجمباز|الريشة الطائرة|رفع الاثقال|الدراجات النارية|الماراثون|الترايثلون|الفروسية|القفز بالزانة|سباق الخيل|البيسبول|الهوكي|هوكي|كر[ةه] (?:اليد|الطائر[ةه]|الريش[ةه]|الطاول[ةه])|السباحة|الكريكيت|العاب القو[ىي]|الملاكمة|المصارعة|الجودو|الاولمبياد|الالعاب الاولمبية|الرجبي|القولف|الجولف|البادل|\b(?:baseball|mlb|nhl|ice hockey|table tennis|squash|rowing|archery|fencing|badminton|chess|weightlifting|cycling|gymnastics|marathon|volleyball|handball|cricket|golf|rugby|ufc|mma|boxing|olympics|swimming|athletics|padel|motogp)\b/i,'sport','اختر اتحاد اللعبة أو الجهة المنظمة، وراع نظام النقاط والفئات ووحدات القياس الخاص بهذه الرياضة.']
] as const;
export function definitionFollowup(query:string,previous:string){
  if(!previous || query.length>110 || !/^(?:طيب |و)?(?:اعطني مثال|عطني مثال|مثال|وضح اكثر|اشرح اكثر|بسطها|اختصر|وش الفرق|كيف ينحسب|كيف يحسب|ومتي|متي ينحسب|ليش|كيف يعني|give me an example|another example|why|explain more|how is it calculated)(?: |$)/i.test(key(query)))return;
  const known=definitions.find(d=>[d.ar,d.en].some(a=>previous===a+'\n\n'+d.source));
  if(!known)return;
  const term=known.context;
  const context=/[ء-ي]/.test(query)?term:term.includes('/')?term.split('/').pop()?.trim():'expected goals (xG) in football';
  return query+' — '+(/[ء-ي]/.test(query)?'متابعة حول ':'Follow-up about ')+context;
}

export function sportContext(query:string) {
  const q=key(query);
  return sports.find(([pattern])=>pattern.test(q));
}

export function replyStyle(query:string,followup:boolean) {
  const q=key(query);
  const concise=/اختصر|باختصار|مختصر|الزبده|الزبدة|بسرعه|بسرعة|بس النتيجه|فقط النتيجه|brief|just the|in one sentence/.test(q);
  const detail=/بالتفصيل|بالتفاصيل|مفصل|تعمق|بالتوسع|in detail|in depth|comprehensive/.test(q);
  const style=concise?'اختصر لجواب مباشر في سطر أو سطرين ما لم يطلب جدولاً.':
    detail?'ابدأ بالخلاصة ثم فسّر الأسباب والأدلة على مراحل بأمثلة محددة.':
    'قدّم الجواب نفسه في أول جملة، بلا ترحيب أو إعادة للسؤال. اكتفِ بجملتين للسؤال البسيط وتوسّع بقدر الحاجة.';
  const kind=/قارن|مقارنه|مقارنة|الفرق بين|compare|versus|\bvs\b/.test(q)
    ? ' قارن بنفس الموسم والمسابقة ووحدة القياس. أعطِ الفارق الحاسم ثم جدولاً قصيراً إذا خدم المقارنة. لا تعوّض القيمة المجهولة بصفر.'
    : /وش يعني|اشرح|ما هو|ما هي|الفرق|explain|what is/.test(q)
    ? ' فسّر المصطلح بلغة بسيطة ومثال واحد. لا تبحث عن خبر حديث لتعريف ثابت، ولا ترسل بطاقة لاعب.'
    : /متى|موعد|الساعة|القادم|when|kick.off/.test(q)
    ? ' ابدأ باليوم والتاريخ والوقت مع المنطقة الزمنية. لا تعرض مباراة مؤجلة كموعد مؤكد.'
    : /توقع|برايك|وش رايك|predict|opinion/.test(q)
    ? ' ميّز الرأي والتوقع عن النتيجة الفعلية، واشرح سبب الترجيح دون نسبة مختلقة.'
    : '';
  return '\n'+style+kind+(followup?' في المتابعة القصيرة استخدم آخر موضوع مؤكد وغيّر فقط ما غيّره السائل. إن التبس المقصود اسأل سؤال توضيح واحداً.':'')+
    ' لا تكرر محتوى البطاقة فوقها. قدّم المعلومة المثبتة المتاحة حتى لو غاب جزء آخر. عند غياب قرينة حاسمة اسأل سؤالاً واحداً فقط.';
}

export function sportsPrompt(query:string,followup:boolean){
  const sport=sportContext(query);
  return '\nالسؤال عن رياضة '+(sport?.[1]||'sport')+'، وليس طلب بطاقة كرة قدم. '+(sport?.[2]||'')+
    ' حدّد اللعبة والبطولة والفئة والتاريخ. لا تخلط أندية الرياضات المختلفة حتى لو تطابق اسم النادي. لا تستخدم وسوم أو ملاعب كرة القدم. في النتائج الحية اذكر وقت التحديث، وفي الأرقام المتغيرة تحقّق من المصدر وأرفق رابطه المباشر إن توفر. لا تدّع توفر أداة لم تستخدمها.'+replyStyle(query,followup);
}

const rankings = {
  ATP:['تصنيف التنس للرجال','ATP singles','ESPN (ATP/WTA)'],
  WTA:['تصنيف التنس للسيدات','WTA singles','ESPN (ATP/WTA)'],
  F1_DRIVERS:['ترتيب سائقي الفورمولا 1','F1 drivers','Jolpica F1'],
  F1_TEAMS:['ترتيب صانعي الفورمولا 1','F1 constructors','Jolpica F1']
} as const;
type Code=keyof typeof rankings;

export function rankingQuestion(query:string) {
  if(query.length>140)return;
  const q=key(query).replace(/^(?:اعطني|عطني|ابي|ابغي|ابغى|اعرض|show me|show|give me) /,'')
    .replace(/ (?:الان|الحالي|حاليا|هذا الموسم|today|now|currently)$/,'');
  const topic=q.replace(/^(?:(?:من|مين) (?:هو |هي )?(?:متصدر|يتصدر|اول|الاول في)|(?:جدول )?(?:ترتيب|تصنيف|التصنيف العالمي|التصنيف|الترتيب)|who leads|who is leading|who is number 1 in|(?:current |latest )?(?:standings|rankings)(?: for)?) /,'')
    .replace(/ (?:standings|rankings)$/,'');
  if(topic===q)return;
  if(/^(?:التنس|تنس|tennis)$/.test(topic))return 'tennis';
  if(/^(?:فورمولا ?(?:1|ون|واحد)|الفورمولا ?(?:1|ون|واحد)|f1|formula 1)$/.test(topic))return 'f1';
  const names: [Code,RegExp][]=[
    ['ATP',/^(?:atp|التنس (?:لل)?رجال|تنس الرجال|التنس للرجال|تنس رجال|التنس رجال|التنس للرجال atp|men'?s tennis)$/],
    ['WTA',/^(?:wta|التنس (?:لل)?سيدات|تنس السيدات|التنس للسيدات|تنس سيدات|التنس سيدات|التنس للسيدات wta|women'?s tennis)$/],
    ['F1_DRIVERS',/^(?:(?:سائقي|سايقي|السائقين|السايقين) (?:ال)?فورمولا ?(?:1|ون|واحد)|(?:ال)?فورمولا ?(?:1|ون|واحد) (?:للسائقين|السائقين|السايقين)|f1 drivers?|f1 driver'?s championship)$/],
    ['F1_TEAMS',/^(?:(?:فرق|صانعي|الصانعين|الفرق) (?:ال)?فورمولا ?(?:1|ون|واحد)|(?:ال)?فورمولا ?(?:1|ون|واحد) (?:للصانعين|الصانعين|الفرق|للفرق)|f1 (?:teams?|constructors?))$/]
  ];
  return names.find(([,pattern])=>pattern.test(topic))?.[0];
}

export function renderRanking(code:Code,data:unknown,english:boolean,leader:boolean){
  const result=data as {source?:string;season?:string;entries?:Array<{rank:number;name:string;value:string}>};
  const [ar,en,source]=rankings[code];
  if(result?.source!==source||!Array.isArray(result.entries)||!result.entries.length)return;
  if(code.startsWith('F1_')&&result.season!==String(new Date().getUTCFullYear()))return;
  const entries=result.entries.slice(0,leader?1:5);
  const seen=new Set<string>();
  if(entries.some((e,i)=>{
    if(!e||e.rank!==i+1||typeof e.name!=='string'||!e.name.trim()||e.name.length>90||
      /[\n\r<>\[\]*`|]/.test(e.name)||seen.has(e.name.trim())||!/^\d{1,8}(?:\.\d{1,3})?$/.test(e.value)||Number(e.value)<=0||(i>0&&Number(e.value)>Number(entries[i-1].value)))return true;
    seen.add(e.name.trim());return false;
  }))return;
  const list=entries.map(e=>e.rank+'. **'+e.name.trim()+'** · '+e.value+(english?' pts':' نقطة')).join('\n');
  return '**'+(english?en:ar)+(code.startsWith('F1_')?' · '+result.season:'')+'**\n\n'+list+'\n\n'+(english?'Source: ':'المصدر: ')+source;
}

const tennisEn='Do you want the ATP (men) or WTA (women) singles rankings?';
const tennisAr='تقصد تصنيف الرجال (ATP) أو السيدات (WTA)؟';
const f1En='Do you mean the drivers’ or constructors’ standings?';
const f1Ar='تقصد ترتيب السائقين أو ترتيب الصانعين؟';

// Quick clarification replies never reached the model. Scope the next turn
// using only known labels; never forward previous free-form assistant content.
export function rankingFollowup(query:string,last:string) {
  if(!last || query.length>45)return;
  const q=key(query);
  if(last===tennisAr || last===tennisEn){
    if(/^(?:الرجال|رجال|للرجال|atp|men|men's)$/.test(q))return /[ء-ي]/.test(q)?'تصنيف ATP':'ATP rankings';
    if(/^(?:السيدات|سيدات|للسيدات|النساء|wta|women|women's)$/.test(q))return /[ء-ي]/.test(q)?'تصنيف WTA':'WTA rankings';
  }
  if(last===f1Ar || last===f1En){
    if(/^(?:السايقين|السائقين|سائقين|drivers?)$/.test(q))return /[ء-ي]/.test(q)?'ترتيب سائقي الفورمولا 1':'F1 driver standings';
    if(/^(?:الفرق|فرق|الصانعين|المصنعين|constructors?|teams?)$/.test(q))return /[ء-ي]/.test(q)?'ترتيب فرق الفورمولا 1':'F1 constructor standings';
  }
}

export async function directRanking(query:string,locale:string,signal:AbortSignal) {
  const code=rankingQuestion(query);
  if(!code||locale==='other')return;
  const english=locale==='en';
  if(code==='tennis')return english?tennisEn:tennisAr;
  if(code==='f1')return english?f1En:f1Ar;
  // Same provider/validation and revalidation policy as the sports hub. No
  // connection to a user-supplied host or second paid model on provider failure.
  const timeout=new AbortController();
  const stop=()=>timeout.abort();
  const timer=setTimeout(stop,2200);
  signal.addEventListener('abort',stop,{once:true});
  try{
    if(signal.aborted)throw Error('ABORTED');
    const {GET}=await import('../app/api/other-sports-rankings/route');
    const request=new Request('https://aifball.com/api/other-sports-rankings?code='+code+'&lang='+(english?'en':'ar'),{signal:timeout.signal});
    const response=await GET(request);
    if(response.ok&&!timeout.signal.aborted)return renderRanking(code,await response.json(),english,/^(?:من |مين |who )/.test(key(query)));
  }catch{ /* Use normal research for a timeout or an unverified table. */ }
  finally{clearTimeout(timer);signal.removeEventListener('abort',stop);}
  if(signal.aborted)throw Error('ABORTED');
}
