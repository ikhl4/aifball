// Only exact, self-contained questions qualify for local answers. In particular
// never turn “what was their xG yesterday?” into a dictionary lookup.
const key = (raw: string) => raw.normalize('NFKD').replace(/[\p{M}ـ]/gu,'').toLowerCase()
  .replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .replace(/(\d)[.٫](?=\d)/g,'$1٫').replace(/[?!؟،.,:]/g,' ').replace(/\s+/g,' ').trim();
const definitions = [
  {
    name:['التسلل','offside'],
    short:['موقف التسلل وحده ما يكفي. المهم وين كان اللاعب لحظة تمريرة زميله، وهل شارك في اللعب أو أثّر على الخصم.','Offside depends on position when a teammate plays the ball and subsequent involvement, not position alone.'],
    example:['تخيّل مهاجمًا في موقف تسلل ترك الكرة تمر لزميله غير المتسلل من دون ما يؤثر على أحد. اللعب يستمر. لو لعب المهاجم نفسه التمريرة مباشرة، تُحتسب عليه مخالفة تسلل.','Imagine an attacker in an offside position letting a pass reach an onside teammate without interfering. Play continues. If that attacker plays the pass directly instead, it’s offside.'],
    next:['وش الفرق بين موقف التسلل ومخالفة التسلل؟','How does an offside position differ from an offside offence?'],
    contrast:['**الموقف** يصف مكان اللاعب لحظة تمرير زميله. **المخالفة** تُحتسب إذا شارك في اللعب من هذا الموقف، مثل استلام التمريرة أو التأثير على منافس.','**Position** describes where the attacker was when a teammate played the ball. **An offence** requires involvement, such as playing that pass or interfering with an opponent.'],
    context:'التسلل في كرة القدم / offside',
    topic:/^(?:ال)?(?:تسلل|اوفسايد|اوف سايد|offside)(?: (?:في كرة القدم|in football|in soccer))?$/,
    ar:'**التسلل مو مجرد وقوف المهاجم خلف الدفاع.** يُنظر لموقعه لحظة لعب زميله الكرة، ثم لمشاركته في اللعب.\n\nإذا كان في نصف الخصم وأقرب لخط المرمى من الكرة وثاني آخر منافس، يكون في موقف تسلل. تُحتسب المخالفة إذا تدخل في اللعب أو أثّر على منافس أو استفاد من ارتداد أو تصدٍّ.\n\n**مثال:** لو ترك التمريرة لزميل غير متسلل وما أثّر على الخصم، فموقعه وحده ما يكفي لاحتساب التسلل.',
    en:'**Being in an offside position is not an offence by itself.** When a teammate plays the ball, an attacker in the opponents’ half nearer the goal line than both the ball and the second-last opponent is in an offside position.\n\nThe attacker is penalised for interfering with play or an opponent, or gaining an advantage from a rebound or save. Simply letting an onside teammate take the pass without interfering is not enough.',
    source:'[IFAB · Law 11](https://theifab.com/laws/latest/offside/)',
  },
  {
    name:['الأهداف المتوقعة','xG'],
    short:['**xG يقيس جودة الفرص، مو النتيجة.** تجمع احتمال تسجيل كل تسديدة، أما الأهداف الفعلية فهي اللي دخلت المرمى.','**xG measures chance quality, not the score.** It sums the scoring probabilities of shots. Actual goals count what went in.'],
    example:['تخيّل فريق سدّد مرتين: فرصة قيمتها 0.6 وأخرى 0.2. المجموع **0.8 xG**. لو سجّل من التسديدتين، عنده هدفان فعليان، وتبقى قيمة فرصه 0.8.','Imagine two shots worth 0.6 and 0.2. They add up to **0.8 xG**. If both go in, the team has two actual goals, but its xG is still 0.8.'],
    next:['هل 0.8 xG تعني فرصة فوز 80%؟','Does 0.8 xG mean an 80% chance of winning?'],
    contrast:['**لا، 0.8 xG ما تعني إن فرصة الفوز 80%.** مجموع الفريق يصف جودة فرصه. لو كانت القيمة لتسديدة واحدة، فالـ80% تخص احتمال دخول التسديدة، مو فوز الفريق.','**No.** A total of 0.8 xG measures the chances created, not win probability. A single shot worth 0.8 xG has an estimated 80% chance of going in.'],
    context:'الأهداف المتوقعة xG في كرة القدم',
    topic:/^(?:xg|(?:ال)?اهداف (?:ال)?متوقع[هة]|expected goals)(?: (?:في (?:الكوره|الكره|كرة القدم)|in football|in soccer))?$/,
    ar:'**الأهداف المتوقعة (xG) تقيس جودة فرص التسجيل.** يعطي النموذج كل تسديدة احتمالًا بين صفر وواحد بناءً على فرص مشابهة، ثم يجمع الاحتمالات.\n\n**مثال:** تسديدتان بقيمتَي 0.7 و0.1 تعطيان الفريق 0.8 xG. هذا لا يعني أن الفريق سجّل هدفًا، ولا أن احتمال فوزه 80%.',
    en:'**Expected goals (xG) measures chance quality.** A model estimates how likely each shot is to become a goal using similar shots. The values add up.\n\n**Example:** shots worth 0.7 and 0.1 give a team 0.8 xG, not an 80% chance of winning.',
    source:'[Opta Analyst · xG](https://theanalyst.com/articles/what-is-expected-goals-xG)',
  },
  {
    name:['التريبل دبل','triple-double'],
    short:['التريبل دبل يعني أن اللاعب وصل لعشرة أو أكثر في ثلاث فئات إحصائية مختلفة في نفس المباراة.','A triple-double means getting at least 10 in three different statistical categories in one game.'],
    example:['لاعب عنده 18 نقطة و11 متابعة و9 تمريرات حاسمة، وباقي أرقامه أقل من 10. **ناقصه تمريرة حاسمة واحدة** عشان يحقق التريبل دبل.','A player has 18 points, 11 rebounds, 9 assists and single digits elsewhere. **One more assist** completes the triple-double.'],
    next:['وش الفرق بين الدبل دبل والتريبل دبل؟','How does a double-double differ from a triple-double?'],
    contrast:['**الفرق في عدد الفئات.** 16 نقطة و12 متابعة تعطي اللاعب دبل دبل لو كانت باقي فئاته أقل من 10. لو أضاف 10 تمريرات حاسمة في نفس المباراة، يصير تريبل دبل.','**It’s the number of categories.** With 16 points, 12 rebounds and single digits elsewhere, it’s a double-double. Add 10 assists in the same game and it’s a triple-double.'],
    context:'التريبل دبل في كرة السلة / basketball triple-double',
    topic:/^(?:ال)?(?:تريبل دبل|تربل دبل|تريبل دابل|تربل دابل|triple[ -]double)(?: (?:في (?:كرة )?السلة|in basketball|في nba))?$/,
    ar:'**التريبل دبل** إن اللاعب يحقق 10 أو أكثر في ثلاث فئات إحصائية مختلفة في مباراة سلة واحدة. الفئات هي النقاط، المتابعات، التمريرات الحاسمة، سرقات الكرة والصدّات.\n\n**مثال:** 24 نقطة و12 متابعة و10 تمريرات حاسمة.',
    en:'**A triple-double** means reaching double digits in three categories in one basketball game: points, rebounds, assists, steals or blocks.\n\n**Example:** 24 points, 12 rebounds and 10 assists.',
    source:'[NBA · Jr. NBA](https://jr.nba.com/double-double-and-triple-double/)',
  },
  {
    name:['الإيس في التنس','ace in tennis'],
    short:['الإيس إرسال صحيح يكسبك النقطة من دون ما يلمس المنافس الكرة.','An ace is a legal serve that wins the point untouched.'],
    example:['نزل إرسالك في المربع الصحيح ومرّ من جنب مضرب خصمك. **إذا ما لمسه، هذا إيس.** لو لمس الكرة بطرف المضرب وطلعت برّا، النقطة لك لكن ما تُحسب إيس.','Your serve lands in the correct box and goes past the receiver untouched: **an ace**. If the receiver clips it out with the racket, you still win the point, but it is not an ace.'],
    next:['وش الفرق بين الإيس والإرسال اللي ما قدر الخصم يردّه؟','Is every unreturned serve an ace in tennis?'],
    contrast:['**لا، مو كل إرسال ما رجع يُحسب إيس.** الفارق هو لمس الكرة: لو لمسها المستقبل بمضربه وما ردّها، يكسب المرسل النقطة لكن ما تُسجّل إيس.','**No.** If the receiver touches a legal serve but fails to return it, the server wins the point, but it isn’t an ace. The serve must go untouched.'],
    context:'الإيس في التنس / tennis ace',
    topic:/^(?:ال)?(?:ايس|ace|ارسال ساحق) (?:في (?:كرة )?التنس|بالتنس|in tennis)$/,
    ar:'**الإيس في التنس** إرسال صحيح ينزل داخل مربع الإرسال المطلوب ويفوز به المرسل بالنقطة من دون أن يلمس الخصم الكرة.\n\nإذا لمسها الخصم بمضربه وما قدر يرجعها، المرسل يكسب النقطة لكن ما تُحسب له «إيس».',
    en:'**An ace** is a legal serve that lands in the correct service box and wins the point without the receiver touching it. If the receiver touches the serve but fails to return it, it is not an ace.',
    source:'[USTA · Tennis Terms](https://www.usta.com/en/home/improve/tips-and-instruction/national/tennis-terms-definitions.html)',
  }
];

function definitionFor(query:string, locale:string) {
  if(locale==='other'||query.length>160 || /(?:[،,؛].*[؟?])/.test(query))return;
  const q=key(query).replace(/(?: (?:بالعربي[هة]?|بالانجليزي[هة]?|in arabic|in english))$/,'');
  const topic=q.replace(/^(?:وش (?:معن[يى] |يعني |هو )?|ايش (?:يعني |هو |معن[يى] )?|ما (?:هو |هي |معن[يى] )|يعني ايه |اشرح(?: لي)? |عرف |تعريف |what(?: is|'s) (?:an? |the )?|explain (?:the )?)/,'');
  return definitions.find(row=>row.topic.test(topic));
}

type Concept = typeof definitions[number];
const withSource = (text:string, row:Concept) => text+'\n\n'+row.source;

export function quickExplanation(query:string, locale:string) {
  const row=definitionFor(query,locale);
  if(row)return withSource(locale==='ar'?row.ar:row.en,row);
}

// A closed set of trusted replies. No arbitrary past content is attached to a request.
function lastExplanation(previous:string) {
  if(!previous || previous.length>1400 || !previous.endsWith(')'))return;
  for(const row of definitions) {
    if(!previous.endsWith(row.source))continue;
    if(previous==='المصدر: '+row.source || previous==='Source: '+row.source)return {row,form:'source' as const};
    for(const form of ['full','short','example','contrast'] as const) {
      const variants=form==='full'?[row.ar,row.en]:row[form];
      for(const body of variants){
        if(previous===withSource(body,row))return {row,form};
      }
    }
  }
}

export function quickContinuation(query:string, previous:string, locale:string) {
  if(!previous || query.length>90 || !['ar','en'].includes(locale))return;
  const last=lastExplanation(previous);
  if(!last)return;
  const q=key(query).replace(/^(?:طيب|اوكي|ok|okay|please) /,'');
  const {row,form}=last;
  const lang=locale==='en'?1:0;
  if(/^(?:(?:اعطني|عطني|اعطيني|هات|ابي|ابغي) (?:لي )?مثال|مثال(?: بسيط| بالارقام)?|(?:give me |show me )?(?:an? )?(?:simple |numerical )?example(?: please)?)$/.test(q) && form!=='example')
    return withSource(row.example[lang],row);
  if(/^(?:بسطها|بسطها لي|بجمله|بجملة|باختصار|اختصر(?:ها|ه)?|بسطر واحد|in one sentence|short version|simplify(?: it)?|summari[sz]e(?: it)?)$/.test(q) && form!=='short')
    return withSource(row.short[lang],row);
  if(q===key(row.next[lang]) && form!=='contrast')
    return withSource(row.contrast[lang],row);
  if(/^(?:المصدر|وش المصدر|وش مصدرك|من وين المعلومه|من وين المعلومة|source|your source|what(?: is|'s) your source|show me the source)$/.test(q))
    return (lang?'Source: ':'المصدر: ')+row.source;
  if(/^(?:بال(?:عربي|انجليزي|انقليزي)[هة]?|(?:in )?(?:english|arabic)(?: please)?)$/.test(q))
    return withSource(form==='full' || form==='source' ? (lang?row.en:row.ar) : row[form][lang],row);
}

export function conceptQuestions(answer:string, english:boolean) {
  const known=lastExplanation(answer);
  if(known) {
    const {row,form}=known;
    const i=english?1:0;
    return [
      form==='example' ? (english?'Summarize it':'اختصرها') : (english?'Give me an example':'عطني مثال'),
      form==='short' || form==='source' || form==='contrast' ? (english?'Explain '+row.name[i]:'اشرح لي '+row.name[i]) : row.next[i],
    ];
  }
  if(!answer || answer.length>1800 || /<aifball-/i.test(answer))return;
  if(answer===tennisAr || answer===tennisEn)return english?['Men','Women']:['الرجال','السيدات'];
  if(answer===f1Ar || answer===f1En)return english?['Drivers','Constructors']:['السائقين','الصانعين'];
  // For open-ended answers use self-contained questions only. Never infer
  // a fixed answer, a result or a source from model-generated prose.
  if(/\bxg\b/i.test(answer) && /(?:جودة الفرص|جودة فرص|الأهداف المتوقعة|expected goals|chance quality)/i.test(answer))
    return english?['How is team xG calculated?', 'Can a team win with lower xG?']:['كيف ينحسب مجموع xG للفريق؟','هل ممكن يفوز فريق رغم أن xG عنده أقل؟'];
}

const sports = [
  [/(?:^| )(?:البادل|بادل|كره البادل|كرة البادل|باديل|الباديل)(?: |$)|\bpadel\b/i,'padel','FIP أو منظم البطولة؛ لا تستخدم تصنيف التنس. افصل ترتيب اللاعب عن تصنيف الثنائي.'],
  [/(?:^| )(?:تنس الطاول[ةه]|كره الطاول[ةه]|كرة الطاول[ةه]|بينج بونج|بنج بونج)(?: |$)|\b(?:ittf|table tennis|ping[ -]pong)\b/i,'sport','تنس الطاولة (table tennis): ITTF أو WTT أو منظم المسابقة؛ ميّز الأشواط عن المباراة والفردي عن الزوجي.'],
  [/(?:^| )(?:الشطرنج|شطرنج|كارلسن|ماغنوس كارلسن|ماجنوس كارلسن)(?: |$)|\b(?:chess|fide|magnus carlsen)\b/i,'chess','FIDE أو المنظم؛ افصل الكلاسيكي والسريع والخاطف، والتصنيف المنشور عن الحي.'],
  [/(?:^| )(?:الريش[ةه] الطا[يئ]ر[ةه]|ريش[ةه] طا[يئ]ر[ةه]|تنس الريش[ةه])(?: |$)|\b(?:badminton|bwf)\b/i,'badminton','BWF أو المنظم؛ ميّز الفردي والزوجي والمختلط.'],
  [/(?:^| )(?:كر[هة] (?:ال)?طاير[هة]|الكر[هة] الطاير[هة]|دوري الطاير[هة])(?: |$)|\b(?:fivb|volleyball|volleyball nations league)\b/i,'volleyball','FIVB أو منظم المسابقة؛ افصل الصالات عن الشاطئية، ونتيجة الأشواط عن نقاط كل شوط.'],
  [/(?:^| )(?:كره اليد|كرة اليد|كره يد|كرة يد|دوري اليد|مونديال اليد|كاس العالم لليد)(?: |$)|\b(?:ihf|ehf|handball)\b/i,'handball','IHF أو اتحاد المسابقة؛ تحقق من الفئة والزمن الإضافي والرميات الفاصلة.'],
  [/الكريكيت|كريكيت|\b(?:icc|cricket|ipl|odi|t20i?|bbl|test cricket)\b/i,'cricket','ICC أو صفحة اللقاء؛ عيّن الصيغة والأدوار، وافصل الركضات عن الويكيت ولا تعامل الـ overs ككسور عشرية.'],
  [/هوكي الجليد|الهوكي علي الجليد|دوري الهوكي|\b(?:nhl|ice hockey|stanley cup)\b/i,'ice hockey','NHL أو IIHF حسب البطولة؛ حدّد الفترة والوقت الإضافي والترجيح.'],
  [/(?:^| )(?:الملاكمة|ملاكمه|ملاكمة|الفنون القتالية المختلطة|الفنون القتاليه المختلطه|يو اف سي|نزالات|نزال)(?: |$)|\b(?:ufc|mma|boxing|wbc|wbo|ibf|bellator)\b/i,'combat sports','اعتمد نتيجة الجهة المنظمة والوزن والفئة. افصل النزال المعلن عن المكتمل.'],
  [/الماراثون|ماراثون|العاب القو[ىي]|سباق (?:العدو|الجري|المشي)|ارقام (?:الجري|العدائين)|الوثب (?:الطويل|العالي|الثلاثي)|\b(?:athletics|track and field|marathon|sprint hurdles|diamond league)\b/i,'athletics','World Athletics أو المنظم؛ ميّز السباق والمسافة والفئة والرقم الشخصي من القياسي.'],
  [/(?:^| )(?:سباح[هة]|السباح[هة])(?: |$)|سباق (?:الفراش[هة]|الصدر|الظهر)|\b(?:swimming|world aquatics|freestyle relay)\b/i,'swimming','World Aquatics أو منظم السباق؛ حدّد المسافة ونوع السباحة وطول الحوض والفئة.'],
  [/(?:^| )(?:الغولف|جولف|غولف|الجولف)(?: |$)|\b(?:golf|pga tour|lpga|ryder cup)\b/i,'golf','PGA أو LPGA أو الجهة المنظمة، مع عدد الجولات والنتيجة بالنسبة للبار.'],
  [/موتو ?جي ?بي|الدراجات الناري[هة]|\b(?:motogp|moto2|moto3)\b/i,'MotoGP','الموقع الرسمي للبطولة؛ لا تخلط الفئات أو نتائج السبرنت بالسباق.'],
  [/البيسبول|بيسبول|\b(?:baseball|mlb|world series)\b/i,'baseball','MLB أو منظم البطولة؛ حدد الموسم والشوط والنتيجة.'],
  [/البارالمبي|الاولمبياد|الالعاب الاولمبي[هة]|\b(?:olympics|olympic games|paralympics)\b/i,'Olympics','اللجنة المنظمة أو اتحاد اللعبة. لا تخلط دورات الصيف والشتاء أو الألعاب البارالمبية والأولمبية.'],
  [/كر[ةه] السل[ةه]|(?:^| )السل[ةه](?= |$)|ليبرون جيمس|ليبرون|ليك(?:ر|ار)ز|ليكرز|ووريرز|ستيف(?:ن)? كيري|كوبي براينت|دوري السلة|\b(?:basketball|[w]?nba|euroleague|lebron james|lakers|celtics|warriors|stephen curry|fiba|eurobasket)\b/i,'basketball','NBA/WNBA أو الاتحاد المنظّم؛ افصل الموسم العادي عن الأدوار الإقصائية والدقائق عن المتوسطات.'],
  [/(?:^| )(?:كرة المضرب|كره المضرب|التنس(?! الطاولة)|التنس الارضي|تنس(?! الطاولة)|كرة المضرب|كره المضرب|ديوكوفيتش|جوكوفيتش|الكاراز|كارلوس الكاراز|يان[يك]+ سينر|رافاييل نادال|ويمبلدون|رولان غاروس|رولان جاروس)(?: |$)|\b(?:(?<!table )tennis|atp|wta|wimbledon|djokovic|alcaraz|roland garros|davis cup|jannik sinner|rafael nadal)\b/i,'tennis','ATP أو WTA أو ITF؛ افصل التصنيف عن سباق الموسم، والفردي عن الزوجي، والأشواط عن المجموعات.'],
  [/فورمولا ?(?:1|ون|واحد)|فورميلا ?1|فيرستابن|فيرستابين|لويس هاميلتون|\b(?:f1|lewis hamilton|formula (?:1|one)|verstappen)\b/i,'Formula 1','FIA أو Formula 1؛ فرّق بين السائقين والصانعين والسباق والتأهيل والسبرنت.'],
  [/كر[ةه] القدم الامريكي[ةه]|\bnfl\b|american football/i,'American football','NFL أو الجهة المنظمة، لا تستخدم بيانات كرة القدم العادية.'],
  [/تنس الطاولة|البادل|البلياردو|الاسكواش|السكواش|الشطرنج|الدراجات|التزلج|الرماية|التجديف|التايكوندو|الكاراتيه|رمي الرمح|الجمباز|الريشة الطايره|رفع الاثقال|الدراجات النارية|الماراثون|الترايثلون|الفروسية|القفز بالزانة|سباق الخيل|البيسبول|الهوكي|هوكي|كر[ةه] (?:اليد|الطائر[ةه]|الريش[ةه]|الطاول[ةه])|السباحة|الكريكيت|العاب القو[ىي]|الملاكمة|المصارعة|الجودو|الاولمبياد|الالعاب الاولمبية|الرجبي|القولف|الجولف|البادل|\b(?:baseball|mlb|nhl|ice hockey|table tennis|squash|rowing|archery|fencing|badminton|chess|weightlifting|cycling|gymnastics|marathon|volleyball|handball|cricket|golf|rugby|ufc|mma|boxing|olympics|swimming|athletics|padel|motogp)\b/i,'sport','اختر اتحاد اللعبة أو الجهة المنظمة، وراع نظام النقاط والفئات ووحدات القياس الخاص بهذه الرياضة.']
] as const;
export function definitionFollowup(query:string,previous:string){
  if(!previous || query.length>110 || !/^(?:طيب |و)?(?:اعطني مثال|عطني مثال|مثال|عطيني مثال|هات مثال|ابي مثال|اعطيني مثال|وضح اكثر|اشرح اكثر|بسطها|اختصر|كيف اطبقه|وش الفرق|كيف ينحسب|كيف يحسب|ومتي|متي ينحسب|ليش|كيف يعني|give me an example|another example|can you give another example|show me an example|explain it|summarize it|example|why|explain more|how is it calculated)(?: |$)/i.test(key(query)))return;
  const known=lastExplanation(previous)?.row;
  if(!known)return;
  const term=known.context;
  const context=/[ء-ي]/.test(query)?term:term.includes('/')?term.split('/').pop()?.trim():'expected goals (xG) in football';
  return query+' — '+(/[ء-ي]/.test(query)?'متابعة حول ':'Follow-up about ')+context;
}

export function sportContext(query:string) {
  if(!query||query.length>12000)return;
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
  const evidence=/ارقام|احصا|كم |نتيج|ترتيب|اخر |اليوم|امس|الان|الموسم|هداف|مصدر|توثيق|\b(?:stats?|statistics|latest|current|today|yesterday|season|results?|standings|sources?|how many|how much|score)\b/.test(q)
    ? ' اربط الرقم بالمباراة أو المسابقة والفترة المطلوبة. اذكر وقت التحقق للبيانات المباشرة. ضع رابط صفحة الدليل بجوار الرقم إن قرأتها؛ الصفحة الرئيسية ومقتطف البحث لا يثبتانه. لا تخترع رابطاً ولا تنسب معلومة لمصدر لم يذكرها. عند اختلاف الأرقام راجع نطاقها ولا تجمعها.'
    : '';
  const tailored=/بكلم[هة]|الاسم (?:فقط|بس)|بس الاسم|الارقام فقط|الرقم (?:بس|فقط)|الناتج فقط|just (?:the )?(?:name|number)|one word|only the (?:name|number)/.test(q)
    ? ' التزم بالصيغة القصيرة المطلوبة إن ثبت الجواب. عند الشك لا تخمّن.'
    : /صح ولا|هل صحيح|هل فعلا|تاكد|تحقق|ما اتوقع|متاكد|verify|fact.check|is it true|are you sure/.test(q)
    ? ' افحص الادعاء قبل تأكيده. ابدأ بالحكم وسبب مختصر، وصحح الفرضية الخاطئة من دليل مستقل. لا تغيّر جوابك لمجرد اعتراض المستخدم.'
    : /ليش|ليه |لماذا|وش السبب|how come|why /.test(q)
    ? ' اشرح السبب الأقوى بلغة بسيطة ثم مثال مرتبط بالسؤال. افصل ما تثبته الوقائع عن التفسير المحتمل.' : '';
  return '\n'+style+kind+evidence+tailored+(followup?' في المتابعة القصيرة استخدم آخر موضوع مؤكد وغيّر فقط ما غيّره السائل. إن التبس المقصود اسأل سؤال توضيح واحداً.':'')+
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
