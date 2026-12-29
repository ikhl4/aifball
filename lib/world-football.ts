import { footballRegions } from './football-names-ar';

// Only whole, unconstrained requests may use a featured example. Everything
// else stays a search, including counts, seasons, women's teams and namesakes.
const key=(s:string)=>s.normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/ى/g,'ي')
  .replace(/ة/g,'ه').replace(/[؟?!،,.…]/g,' ').replace(/\s+/g,' ').trim();

const featured=[
  {id:'yangon',country:'ميانمار',name:'يانغون يونايتد',en:'Yangon United',aliases:['يانجون يونايتد','يانغون يونيتد','يانغون يونايتد الميانماري','Yangon United FC']},
  {id:'guaira',country:'فنزويلا',name:'ديبورتيفو لا غوايرا',en:'Deportivo La Guaira',aliases:['ديبورتيفو لا غويرا','ديبورتيفو لا غوايرا الفنزويلي','ديبورتيفو لا جوايرا','Deportivo La Guaira FC']},
  {id:'santiago',country:'كوبا',name:'سانتياغو دي كوبا',en:'Santiago de Cuba',aliases:['سانتياغو دي كوبا الكوبي','سانتياغو دي كوبا لكرة القدم','سانتياغو دي كوبا اف سي','سانتياجو دي كوبا','FC Santiago de Cuba','Santiago de Cuba FC']},
] as const;
const aliases=new Map<string,typeof featured[number]>();
for(const club of featured){
  for(const alias of [club.name,club.en,...club.aliases]){
    aliases.set(key(alias),club);
    aliases.set(key(alias+' من '+club.country),club);
    aliases.set(key(alias+' في '+club.country),club);
  }
}
const countries=new Map<string,{ar:string;en:string}>();
for(const [en,ar] of Object.entries(footballRegions)){
  for(const n of [ar,en])if(!countries.has(key(n)))countries.set(key(n),{ar,en});
}
for(const [ar,en,names] of [
  ['فنزويلا','Venezuela','فنزولي|فنزويلي|فنزويللا|فينزويلا|فنزولا|فينزولي|فنزلي'],
  ['كوبا','Cuba','كوبي'],
  ['ميانمار','Myanmar','مينمار|ميانمر|ميانماري|بورما|Burma'],
  ['البرازيل','Brazil','برازيل|برازيلي'],['الأوروغواي','Uruguay','أوروجواي|الأوروغواي|الأوروجواي|اوروغواي'],
  ['السعودية','Saudi Arabia','السعودية|السعودي|المملكة العربية السعودية'],
]){
  for(const n of names.split('|'))countries.set(key(n),{ar,en});
}
const leads={profile:'معلومات عن',history:'تاريخ',founded:'متى تأسس',honors:'أبرز بطولات'};
type Kind=keyof typeof leads;
type Turn={query:string;target?:string;answerKey?:string;kind:Kind;refs:boolean;conditional:boolean;clarify?:boolean};
function resolve(input:string,previous?:Turn):Turn|undefined {
  if(!input||input.length>160||/[<>\r\n]/.test(input))return;
  const q=key(input).replace(/^(?:طيب |لا )?(?:قصدي |اقصد )?/,'')
    .replace(/^و(?=من |تاريخه|متي |مصادر|المصادر|المعلومات|بطولاته|وش |دوله )/,'');
  const clean=q.replace(/ (?:مع (?:ذكر )?(?:المصادر|المصدر|المراجع)|بالمصادر|بالمصدر|والمصادر)$/,'');
  const refs=clean!==q;
  const suffix=refs?' مع المصادر':'';
  const rest=clean.replace(/^(?:ممكن |لو سمحت )?(?:ابي |ابغي |ودي |اريد |هات |عطني |اعطني |اعطيني |عطيني |اذكر لي )?(?:مثال (?:علي |عن )?)?(?:اسم |اي )?/,'');
  if(previous?.target){
    if(/^(?:المصادر|مصادرك|المصدر|المراجع|وش مصدرك|من وين جبتها)$/.test(rest))
      return {...previous,refs:true,query:previous.query.replace(/ مع المصادر$/,'')+' مع المصادر'};
    const follow=rest.replace(/^(?:وش|ايش|ما|وش هو) /,'');
    const kind=/^(?:تاريخه|تاريخ النادي|قصته|المعلومات والتاريخ|ابرز محطاته|تاريخ الفريق|تاريخ)$/.test(follow)?'history':
      /^(?:متي تاسس|متي تاسس النادي|تاريخ تاسيسه|تاسيسه|سنه التاسيس)$/.test(follow)?'founded':
      /^(?:ابرز |اهم )?(?:بطولاته|القابه|انجازاته|بطولات النادي)$/.test(follow)?'honors':undefined;
    if(kind){
      return {...previous,kind,refs,query:leads[kind]+' '+previous.target+suffix};
    }
  }
  const head=rest.match(/^(?:(?:وش |ايش |ما )?(متي تاسس|تاريخ تاسيس|تاسيس|تاريخ|قصه|معلومات وتاريخ|معلومات تاريخيه|نبذه تاريخيه|معلومات|نبذه|ابرز بطولات|بطولات|انجازات|كلمني|علمني|حدثني|عرفني)(?: عن)? )?(.+)$/);
  if(!head)return;
  const kind:Kind=/تاس/.test(head[1]||'')?'founded':/تاريخ|قصه/.test(head[1]||'')?'history':/بطولات|انجازات/.test(head[1]||'')?'honors':'profile';
  const label=head[2].replace(/^(?:نادي|فريق|ناد)(?: كره قدم)? /,'');
  const explicit=label!==head[2];
  const sample=label.replace(/^(?:من |في )?(?:دوله |بلد )?/,'');
  const ambiguous=sample==='ميرامار'||sample==='miramar';
  if(ambiguous && !/^(?:من |دوله |من دوله )/.test(label))
    return {query:input,kind,refs,conditional:false,clarify:true};
  const region=countries.get(ambiguous?'ميانمار':sample);
  const example=Boolean(region && (explicit || /^دوله /.test(label) || (previous && /^من /.test(label))));
  const club=region&&example ? featured.find(c=>c.country===region.ar) : aliases.get(label);
  // Never treat a country's name alone as a request for a random club.
  if(!club&&!example)return;
  if(!explicit && /^(?:سانتياغو دي كوبا|سانتياجو دي كوبا|santiago de cuba)$/.test(label) && !/تاس|بطولات|انجازات/.test(head[1]||''))return;
  const target=ambiguous?'فريق من دولة ميرامار':club?'نادي '+club.name:region?'فريق من '+region.ar:'';
  if(!target)return;
  return {target,query:leads[kind]+' '+target+suffix,answerKey:club?.id,kind,refs,conditional:ambiguous};
}

// Keep new, specific questions on the named club without treating mutable
// results or exact counts as a request for the historical snapshot.
function detailQuestion(input:string,previous?:Turn){
  if(!previous?.target || !previous.answerKey || input.length>80 || /[<>\r\n]/.test(input))return;
  const q=key(input).replace(/^(?:طيب )?و(?!ش)/,'').replace(/^(?:طيب |وش |ايش |ما هو )/,'');
  const field=/^(?:كم (?:عدد )?(?:بطولاته|القابه|بطوله (?:حقق|عنده|عنده حاليا)|لقب حقق))$/.test(q)?'كم عدد بطولات':
    /^(?:ملعبه|وين يلعب|اسم ملعبه|وين ملعبه)$/.test(q)?'ما ملعب':
    /^(?:مين |من |من هو )?مدربه(?: الحالي)?$/.test(q)?'من مدرب':
    /^(?:من |مين )?(?:اشهر لاعبيه|ابرز لاعبيه|اهم لاعبيه)$/.test(q)?'من أبرز لاعبي':
    /^(?:في اي دوري يلعب|باي دوري يلعب|وش دوريهم|في اي دوري)$/.test(q)?'في أي دوري يلعب':undefined;
  if(!field)return;
  const club=featured.find(c=>c.id===previous.answerKey);
  return club?{query:field+' نادي '+club.name}:undefined;
}

export function clubDetail(input:string,previous:string){
  if(typeof input!=='string'||typeof previous!=='string'||!previous)return;
  return detailQuestion(input,resolve(previous));
}

// No recursive chat history, raw assistant content or guessed club IDs.
export function worldTurn(input:string,previous='') {
  if(typeof input!=='string')return;
  return resolve(input,typeof previous==='string' && previous ? resolve(previous) : undefined);
}

export function worldClubName(input:string) {
  const q=key(input);
  return aliases.has(q) || /^(?:فريق|فرق|انديه|نادي|ناد|ميرامار|دوله|منتخب|بطوله|دوري)(?: |$)/.test(q);
}

// Search hints come from fixed aliases only, never from model prose or a URL.
// Resolve longest country names first (e.g. Dominican Republic vs Dominica).
const domesticTerms:Record<string,string>={
  Myanmar:'Burma · မြန်မာ · မြန်မာနေရှင်နယ်လိဂ်',
  Cambodia:'កម្ពុជា · លីគកំពូលកម្ពុជា', Japan:'日本サッカー · クラブ沿革',
  Thailand:'ไทยลีก · ประวัติสโมสร', Indonesia:'sejarah klub sepak bola',
  Vietnam:'lịch sử câu lạc bộ bóng đá', Brazil:'futebol · história · fundação · títulos',
  Portugal:'futebol · história · fundação · títulos', France:'football · histoire · palmarès',
  Germany:'Fußball · Vereinsgeschichte · Gründung', Italy:'calcio · storia · fondazione',
};
function places(words:string[]) {
  const found=new Map<string,string>();
  for(let i=0;i<words.length && found.size<3;i++){
    for(let n=Math.min(5,words.length-i);n>0;n--){
      const part=words.slice(i,i+n).join(' ');
      const region=countries.get(part)??countries.get(part.replace(/^[وب](?=ال)/,''));
      if(region){
        found.set(region.ar,region.en);
        i+=n-1;
        break;
      }
    }
  }
  return found;
}
export function worldSearch(subject:string) {
  const q=key(subject.slice(0,600));
  const clubs=featured.filter(c=>[c.name,c.en,...c.aliases].some(n=>(' '+q+' ').includes(' '+key(n)+' ')));
  if(!clubs.length && !/(?:^| )(?:ال)?(?:نادي|انديه|ناد|فريق|فرق|دوري|منتخب|بطوله|لاعب|كاس|اتحاد كره|كره قدم|كره القدم|كروي|هداف|مدرب|club|clubs|team|teams|fc|football|soccer|league|player|cup)(?: |$)/.test(q))return;
  const regions=places(q.split(' '));
  const sample=worldTurn(subject);
  if(sample?.conditional)regions.set('ميانمار','Myanmar');
  const terms=Array.from(regions,([ar,en])=>{
    const domestic=/^(?:Cuba|Venezuela|Uruguay|Chile|Spain|Argentina|Colombia|Costa Rica|Bolivia|Ecuador|Peru|Paraguay|Mexico|Panama|Honduras|Guatemala|El Salvador|Nicaragua)$/.test(en)
      ? 'fútbol · historia · fundación · palmarés' : domesticTerms[en];
    return ar+' = '+en+(domestic?' ('+domestic+')':'');
  });
  // A name that is also a place is only a spelling hint, not proof.
  const names=clubs.map(c=>c.name+' = '+c.en+' ('+c.country+')');
  const guide=sample?.conditional?'تأكد أولاً أن المقصود هو ميانمار وليس نادياً باسم ميرامار. ':sample && !sample.answerKey && !sample.clarify ?
    'طُلب مثال من بلد بلا اسم محدد. اختر نادياً واحداً موثّقاً واكتب اسمه كاملاً بالعربية وبالتهجئة الرسمية وبلده لتسهيل المتابعة. ' : '';
  const scope=[...terms,...names].join('؛ ');
  const constraints=/(?:السيدات|النساء|الناشئين|الشباب|تحت |للشابات|للسيدات|الشابات|[0-9٠-٩]{4}|اول |اقدم |women|under )/.test(q);
  if(!scope&&!constraints&&!/(?:تاريخ|تاسيس|تاسس|معلومات|بطولات|نبذه|منحل|سابق|مغمور|history|founded)/.test(q))return;
  return '\n'+(scope?'مفاتيح بحث جغرافية وليست دليلاً: '+scope+'. ':'')+guide+
    'ابحث حتى خارج الدوريات المغطاة، بما فيها الدرجات الأدنى والأندية المنحلّة. ابحث بالاسم المحلي والقديم وبلغة المسابقة لدى الاتحاد أو الدوري وأرشيف النتائج والصحافة المحلية. لا تستبدل اسماً محدداً بمثال آخر. طابق البلد واللعبة والفئة والفترة، وميّز التأسيس عن تغيير الاسم والاندماج. إذا التبس الاسم اسأل عن البلد أو الدوري. لا تستنتج سنة أو مجموع ألقاب من سجل ناقص.\n';
}
