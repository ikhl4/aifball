// Read-only examples: distinct senior first teams, including loans with appearances.
// No B/youth teams, coaching jobs, repeat spells or national sides. No active
// careers in the exact-count index. Review the linked career record before editing.
const labels = {
  bar:['برشلونة','Barcelona','برشلونه|البارسا|البرشا|barca|fc barcelona'],
  vis:['فيسيل كوبي','Vissel Kobe'], emr:['الإمارات الإماراتي','Emirates Club'],
  can:['كان الفرنسي','Cannes'],bor:['بوردو','Bordeaux'], juv:['يوفنتوس','Juventus','اليوفي|يوفنتس|اليوفنتوس|juve'],
  rma:['ريال مدريد','Real Madrid','ريال مدريد الإسباني|real madrid cf'],
  mon:['موناكو','Monaco'],ars:['أرسنال','Arsenal','الارسنال|ارسنال الانجليزي'],
  nyr:['نيويورك ريد بولز','New York Red Bulls'],sporting:['سبورتينغ لشبونة','Sporting CP','سبورتنج لشبونه|sporting lisbon'],
  int:['إنتر ميلان','Inter Milan','الانتر|انتر|انترميلان|انترناسيونالي|inter|internazionale'],
  mil:['ميلان','AC Milan','اي سي ميلان|الميلان|ac milan'],
  psv:['آيندهوفن','PSV','بي اس في|psv eindhoven'],cru:['كروزيرو','Cruzeiro'],cor:['كورينثيانز','Corinthians'],
  ajax:['أياكس','Ajax','اياكس امستردام'],psg:['باريس سان جيرمان','Paris Saint-Germain','باريس|باريس سان جرمان|psg|paris saint germain'],
  mun:['مانشستر يونايتد','Manchester United','مان يونايتد|مانشستر يونايتيد|man united|man utd'],la:['لوس أنجلوس غالاكسي','LA Galaxy'],
  mal:['مالمو','Malmö FF'],liv:['ليفربول','Liverpool','ليفر بول|ليفيربول'],che:['تشيلسي','Chelsea','تشلسي'],
  atm:['أتلتيكو مدريد','Atlético Madrid','اتلتيكو|اتليتكو مدريد|atletico madrid'],sag:['ساغان توسو','Sagan Tosu'],
  rom:['روما','Roma','as roma'],tot:['توتنهام','Tottenham Hotspur','توتنهام هوتسبير|tottenham|spurs'],
  sou:['ساوثهامبتون','Southampton'],laf:['لوس أنجلوس إف سي','Los Angeles FC','lafc'],
  spa:['سبورتينغ خيخون','Sporting Gijón'], par:['بارما','Parma'], lil:['ليل','Lille'],
  sh:['الشباب السعودي','Al Shabab','الشباب|al shabab fc'],hil:['الهلال السعودي','Al Hilal','الهلال|الهلال السعودي|al hilal sfc'],
  itt:['الاتحاد السعودي','Al Ittihad','الاتحاد|اتحاد جده'],nas:['النصر السعودي','Al Nassr','النصر|al nasr saudi'],
  qad:['القادسية السعودي','Al Qadsiah','القادسيه|القادسيه السعودي|al qadisiya'],ain:['العين الإماراتي','Al Ain','العين|العين الاماراتي'],wol:['وولفرهامبتون','Wolves','wolverhampton wanderers'],
  ban:['بانفيلد','Banfield'],tal:['تاليريس دي ريميديوس','Talleres de Remedios de Escalada'],
  newc:['نيوكاسل يونايتد','Newcastle United','نيوكاسل|newcastle'],sto:['ستوك سيتي','Stoke City'],
  gro:['غرونينغن','Groningen'],bay:['بايرن ميونخ','Bayern Munich','بايرن|البايرن|بايرن ميونيخ|bayern'],
  fey:['فينورد','Feyenoord'],chem:['كيمنتسر','Chemnitzer FC'],kai:['كايزرسلاوترن','Kaiserslautern'],lev:['باير ليفركوزن','Bayer Leverkusen'],
  fen:['فنربخشة','Fenerbahçe'],eve:['إيفرتون','Everton'],dc:['دي سي يونايتد','D.C. United'],der:['ديربي كاونتي','Derby County'],
  sao:['ساو باولو','São Paulo'],orl:['أورلاندو سيتي','Orlando City'],sch:['شالكه','Schalke 04'],cos:['نيويورك كوسموس','New York Cosmos'],sad:['السد القطري','Al Sadd','السد'],
  por:['بورتو','Porto'], taee:['الطائي','Al Tai'],whu:['وست هام','West Ham United'],boc:['بوكا جونيورز','Boca Juniors'],mci:['مانشستر سيتي','Manchester City','مان سيتي|مانشستر ستي|man city'],she:['شنغهاي شينهوا','Shanghai Shenhua'],
  pre:['بريستون نورث إند','Preston North End'],samp:['سامبدوريا','Sampdoria'],bot:['بوتافوغو','Botafogo'],
  bre:['بريشيا','Brescia'],reg:['ريجينا','Reggina'],nyc:['نيويورك سيتي','New York City FC'],
  leg:['ليغانيس','Leganés'],esp:['إسبانيول','Espanyol'],malr:['مايوركا','Mallorca'],anz:['أنجي','Anzhi Makhachkala'],ant:['أنطاليا سبور','Antalyaspor'],kon:['قونيا سبور','Konyaspor'],qat:['قطر القطري','Qatar SC'],
} as const;
type Code=keyof typeof labels;
type RecordRow=[string,string,string,Code[]];
const careers:RecordRow[]=[
 ['أندريس إنييستا','Andrés Iniesta','Andr%C3%A9s_Iniesta',['bar','vis','emr']],
 ['زين الدين زيدان','Zinedine Zidane','Zinedine_Zidane',['can','bor','juv','rma']],
 ['تييري هنري','Thierry Henry','Thierry_Henry',['mon','juv','ars','bar','nyr']],
 ['لويس فيغو','Luís Figo','Lu%C3%ADs_Figo',['sporting','bar','rma','int']],
 ['رونالدو نازاريو','Ronaldo Nazário','Ronaldo_(Brazilian_footballer)',['cru','psv','bar','int','rma','mil','cor']],
 ['زلاتان إبراهيموفيتش','Zlatan Ibrahimović','Zlatan_Ibrahimovi%C4%87',['mal','ajax','juv','int','bar','mil','psg','mun','la']],
 ['ياسر القحطاني','Yasser Al-Qahtani','Yasser_Al-Qahtani',['qad','hil','ain']],
 ['سعود كريري','Saud Kariri','Saud_Kariri',['qad','itt','hil','sh']],
 ['محمد نور','Mohammed Noor','Mohammed_Noor',['itt','nas']],
 ['سامي الجابر','Sami Al-Jaber','Sami_Al-Jaber',['hil','wol']],
 ['محمد الدعيع','Mohamed Al-Deayea','Mohamed_Al-Deayea',['taee','hil']],
 ['جانلويجي بوفون','Gianluigi Buffon','Gianluigi_Buffon',['par','juv','psg']],
 ['إيدين هازارد','Eden Hazard','Eden_Hazard',['lil','che','rma']],
 ['دينيس بيركامب','Dennis Bergkamp','Dennis_Bergkamp',['ajax','int','ars']],
 ['خافيير زانيتي','Javier Zanetti','Javier_Zanetti',['tal','ban','int']],
 ['غاريث بيل','Gareth Bale','Gareth_Bale',['sou','tot','rma','laf']],
 ['لويس إنريكي','Luis Enrique','Luis_Enrique',['spa','rma','bar']],
 ['كاكا','Kaká','Kak%C3%A1',['sao','mil','rma','orl']],
 ['واين روني','Wayne Rooney','Wayne_Rooney',['eve','mun','dc','der']],
 ['روبن فان بيرسي','Robin van Persie','Robin_van_Persie',['fey','ars','mun','fen']],
 ['راؤول غونزاليس','Raúl González','Ra%C3%BAl_(footballer)',['rma','sch','sad','cos']],
 ['فرناندو توريس','Fernando Torres','Fernando_Torres',['atm','liv','che','mil','sag']],
 ['مايكل أوين','Michael Owen','Michael_Owen',['liv','rma','newc','mun','sto']],
 ['آريين روبن','Arjen Robben','Arjen_Robben',['gro','psv','che','rma','bay']],
 ['رونالد كومان','Ronald Koeman','Ronald_Koeman',['gro','ajax','psv','bar','fey']],
 ['مايكل بالاك','Michael Ballack','Michael_Ballack',['chem','kai','lev','bay','che']],
 ['إيكر كاسياس','Iker Casillas','Iker_Casillas',['rma','por']],
 ['ستيفن جيرارد','Steven Gerrard','Steven_Gerrard',['liv','la']],
 ['باولو مالديني','Paolo Maldini','Paolo_Maldini',['mil']],
 ['فرانشيسكو توتي','Francesco Totti','Francesco_Totti',['rom']],
 ['رايان غيغز','Ryan Giggs','Ryan_Giggs',['mun']],
 ['باتريك فييرا','Patrick Vieira','Patrick_Vieira',['can','mil','ars','juv','int','mci']],
 ['كارلوس تيفيز','Carlos Tevez','Carlos_Tevez',['boc','cor','whu','mun','mci','juv','she']],
 ['ديفيد بيكهام','David Beckham','David_Beckham',['mun','pre','rma','la','mil','psg']],
 ['كلارنس سيدورف','Clarence Seedorf','Clarence_Seedorf',['ajax','samp','rma','int','mil','bot']],
 ['أندريا بيرلو','Andrea Pirlo','Andrea_Pirlo',['bre','int','reg','mil','juv','nyc']],
 ['صامويل إيتو','Samuel Eto’o','Samuel_Eto%27o',['rma','leg','esp','malr','bar','int','anz','che','eve','samp','ant','kon','qat']],
];

function normal(s:string) {
  return s.normalize('NFKC').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/[آأإٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
    .replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[؟?!،,.:؛]/g,' ').replace(/\s+/g,' ').trim();
}
const aliases=new Map<string,Code>();
for(const code of Object.keys(labels) as Code[]){
  const [ar,en,more]:readonly [string,string,string?]=labels[code];
  for(const s of [ar,en,...(more?.split('|')||[])])aliases.set(normal(s),code);
}
const numbers:Record<string,number>={واحد:1,اثنين:2,اثنان:2,ثلاث:3,ثلاثه:3,اربع:4,اربعه:4,خمس:5,خمسه:5,
  ست:6,سته:6,سبع:7,سبعه:7,ثمان:8,ثمانيه:8,تسع:9,تسعه:9,عشر:10,عشره:10,
  one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
const count=(s:string)=>/^(?:[1-9]|10)$/.test(s)?Number(s):Object.hasOwn(numbers,s)?numbers[s]:0;
type Criteria={players:number; clubs?:number; named:Code[]};
function parse(query:string):Criteria|undefined {
  if(!query || query.length>220 || /[<>\n]/.test(query))return;
  const q=normal(query)
    .replace(/^(?:من فضلك |لو سمحت |please )/,'')
    .replace(/^(?:ابي منك|ابغي منك|ودي ب|ممكن تعطيني|ابي|ابغي|ابغى|ابغا|اعطيني|عطني|اعطني|هات|عطنا|اريد|اذكر|سم|جب|جيب|طلع لي|ابحث لي عن|دور لي|من هو|مين هو|من|مين|وش اسم|ما اسم|can you name|give me|name|list|show me|who is|which|find|i want)(?: لي)? /,'')
    .replace(/^(?:اسم|اسماء|مثال علي|مثال على|مثال|example of) /,'')
    .replace(/^(?:منهم |هم )?(?:اسماء )?لاعبين اثنين /,'2 لاعبين ')
    .replace(/^(?=لعب |مثل |احترف )/,'لاعب ')
    .replace(/^(?:who played|who has played) /,'a player played ');
  const match=q.match(/^(?:(\S+) )?(لاعب|اللاعب|لاعبين|لاعبون|اللاعبين|لاعبان|(?:football |soccer )?players?) (?:(?:اللي|الي|الذي|الذين|who) )?(?:(?:لعبوا|لعبو|لعب|مثلوا|مثل|احترف|(?:has |have )?(?:played|represented)) )?(.+)$/);
  if(!match)return;
  const [,amount,noun,clause]=match;
  const players=amount?(/^(?:a|an)$/.test(amount)?1:count(amount)):noun==='لاعبان'?2:
    /^(?:لاعبين|اللاعبين|لاعبون|(?:football |soccer )?players)$/.test(noun)?3:1;
  if(!players||players>5)return;
  const rest=clause.replace(/ (?:لكل لاعب|لكل واحد|each)$/,'').replace(/^(?:للانديه التاليه|للانديه|في|مع|ل|لدي|for|at|with) /,'')
    .replace(/^(?:ل|ب)(?=[0-9]|ثلاث|اربع|خمس|ست|سبع|ثمان|تسع|عشر)/,'');
  if(/^(?:ناديين|ناديان)(?: فقط)?$/.test(rest))return {players,clubs:2,named:[]};
  const numeric=rest.match(/^(?:بالضبط |exactly )?(\S+)\s*(?:انديه|نوادي|(?:different )?(?:clubs|teams))(?: مختلفه)?(?: (?:فقط|بالضبط|في مسيرته|طوال مسيرته|خلال مسيرته|only|in (?:his|their) careers?))?$/);
  if(numeric)return count(numeric[1])?{players,clubs:count(numeric[1]),named:[]}:undefined;
  if(!/(?:لعب|مثل|احترف|played|represented)/.test(q))return;
  // Consume the entire club list. Partial matches must not discard a nationality,
  // date, club, qualifier, position, negation or other constraint.
  const specified=rest.match(/^(\S+) (?:انديه|نوادي|clubs|teams) (.+)$/);
  if(specified && !count(specified[1]))return;
  const names=(specified?.[2] ?? rest).replace(/^(?:هي|وهي|هم|namely) /,'').replace(/^(?:الانديه التاليه|هالانديه|هذي الانديه|these clubs) /,'').split(' ');
  const named:Code[]=[];
  for(let i=0;i<names.length;){
    if(named.length && ['و','and'].includes(names[i]))i++;
    if(i===names.length)return;
    let hit:Code|undefined;
    for(let end=Math.min(i+5,names.length);end>i;end--){
      const term=names.slice(i,end).join(' ');
      const bare=term.replace(/^و(?=[ء-ي])/,'');
      const linked=bare.startsWith('لل')?'ا'+bare.slice(1):bare.replace(/^ل(?=[ء-ي])/,'');
      hit=aliases.get(term)??aliases.get(bare)??aliases.get(linked);
      if(hit){i=end;break;}
    }
    if(!hit||named.includes(hit)||named.length>=6)return;
    named.push(hit);
  }
  if(specified && named.length!==count(specified[1]))return;
  return named.length>=2?{players,named}:undefined;
}

export function careerExample(query:string, locale:string):string|undefined {
  if(locale!=='ar'&&locale!=='en')return;
  const intent=parse(query);
  if(!intent)return;
  const {players,clubs,named}=intent;
  const rows=careers.filter(([, , ,teams])=>clubs?teams.length===clubs:named.every(team=>teams.includes(team)));
  // Never pad a short list or claim that a player doesn't exist from this subset.
  if(rows.length<players)return;
  const en=locale==='en';
  return rows.slice(0,players).map(([ar,name,article,teams],idx)=>{
    const show=clubs?teams:teams.filter(team=>named.includes(team));
    const list=show.map(team=>labels[team][en?1:0]).join(en?', ':'، ');
    const prefix=players===1?'':(idx+1)+'. ';
    const source='['+(en?'Career record':'سجل المسيرة')+'](https://en.wikipedia.org/wiki/'+article.replace(/\(/g,'%28').replace(/\)/g,'%29')+')';
    return prefix+'**'+(en?name:ar)+'** — '+list+'. '+source;
  }).join('\n\n')+(clubs?(en?'\n\nDistinct first teams, including loans with appearances. A return counts once.':'\n\nأحسب كل نادٍ مرة واحدة مع الفريق الأول، بما فيه الإعارات التي شارك فيها اللاعب.'):'');
}

// Constrained searches outside the small reviewed set go through the existing
// bilingual research pipeline with the original question, never a partial hit.
export const triviaRules = '\nسؤال معلومات كروية وليس طلب بطاقة أو لعبة. التزم بلغة السائل. إذا سأل عن منتخب أو نادٍ أو بطولة أو مدرب أو رقم تاريخي فأجب بالمعلومة المطلوبة أولاً ودليلها المختصر. لا تحوّله لسؤال ترتيب. عند طلب أسماء لاعبين: أجب بالاسم أولاً، بلا جدول أو بطاقة لاعب أو مقدمة. فرّق بين عدد الأسماء المطلوبة وعدد الأندية لكل لاعب. تحقّق لكل اسم من جميع الأندية والشروط (البلد والمركز والحقبة والبطولة والإعارات والفئة) من مصادر موثوقة. فرّق بين مثّل الأندية المذكورة وبين مثّل هذا العدد فقط. احسب الأندية المختلفة للفريق الأول فقط مع الإعارات التي شارك فيها إلا إذا حدد السائل خلاف ذلك. لا تحسب الناشئين أو التوقيع دون مشاركة أو العودة مرتين. اذكر الدليل المختصر ورابط المصدر مع كل اسم، ولا تكمل العدد بالتخمين. إن تعذر التحقق بعد البحث باللغتين، أعط ما ثبت وبيّن النقص. لا تطلب أسماء الأندية إن طلب مجرد مثال بعدد محدد.';

// Bind a short follow-up only to an answer actually produced by this index.
// In particular, a bare number after a match result is not a club count.
export function careerFollowup(query:string, prior:string, answer:string):string|undefined {
  if(!prior || !answer.includes('](https://en.wikipedia.org/wiki/'))return;
  const criteria=parse(prior);
  if(!criteria || (careerExample(prior,'ar')!==answer && careerExample(prior,'en')!==answer))return;
  const q=normal(query).replace(/^(?:طيب |تمام |ok )?(?:و\s*|and )?/,'');
  // The preceding turn was local, so a search model has never seen it.
  // Restore the original request when the user narrows the eligible group.
  if(/^(?:ابيه |ابيهم |بس |خله |يكون |يكونون |بشرط |شرط |only |make (?:him|them) )?(?:برازيلي|سعودي|مصري|ارجنتيني|اسباني|فرنسي|انجليزي|ايطالي|الماني|برتغالي|عربي|افريقي|اوربي|اوروبي|مهاجم|مدافع|حارس|لاعب وسط|معتزل|محترف|هداف|جناح)(?:ين|ون)?$/.test(q)
    || /^(?:only )?(?:brazilian|saudi|argentinian|english|spanish|french|german|italian|portuguese|retired|forwards?|defenders?|midfielders?|goalkeepers?)(?: only)?$/.test(q)
    || /^(?:بدون اعارات|بدون الاعارات|بس بدون اعارات|without loans|excluding loans)$/.test(q))
    return prior.replace(/[؟?!.]+$/,'')+' '+query;
  const amount=q.match(/^(?:(?:عطني|ابي|اعطيني|give me|name) )?(\S+) (?:لاعبين|لاعبون|players)$/);
  if(amount && count(amount[1])){
    const total=count(amount[1]);
    const clubs=criteria.clubs;
    const en=/[a-z]/i.test(q);
    const target=clubs?(en?'exactly '+clubs+' clubs':clubs+' أندية'):
      criteria.named.map(key=>labels[key][en?1:0]).join(en?' and ':' و');
    if(en)return 'Name '+total+' players who played for '+target;
    return 'عطني '+total+' لاعبين لعبوا '+(clubs?'في ':'مع ')+target;
  }
  if(!criteria.clubs)return;
  const n=count(q.replace(/^(?:في |ل|for )/,'').replace(/ (?:انديه|نوادي|clubs|teams)$/,''));
  if(!n)return;
  const en=/[a-z]/i.test(q)||(!/[ء-ي]/.test(query)&&!/[ء-ي]/.test(prior));
  const players=criteria.players;
  if(en)return 'Name '+(players===1?'a player':players+' players')+' who played for exactly '+n+' clubs';
  return (players===1?'عطني لاعب لعب':players===2?'عطني لاعبين اثنين لعبوا':'عطني '+players+' لاعبين لعبوا')+' في '+n+' أندية';
}

export function careerQuestions(prior:string, answer:string, en:boolean):string[]|undefined {
  if(!answer.includes('](https://en.wikipedia.org/wiki/') || careerExample(prior,en?'en':'ar')!==answer)return;
  const criteria=parse(prior);
  if(!criteria)return;
  const questions=(en?['Name a player who played for Barcelona, Real Madrid and Inter Milan','Who played for Al Hilal and Al Ittihad?']:
    ['من لعب لبرشلونة وريال مدريد وإنتر ميلان؟','من لعب للهلال والاتحاد؟']);
  const counts=[3,4,5].filter(n=>n!==criteria.clubs).map(n=>en?'And '+n+' clubs?':'طيب '+n+' أندية؟');
  return [...(criteria.clubs?counts:[]),...questions.filter(q=>careerExample(q,en?'en':'ar')!==answer),
    en?'Name three players who played for exactly five clubs':'عطني ٣ لاعبين لعبوا في ٥ أندية'].slice(0,3);
}
