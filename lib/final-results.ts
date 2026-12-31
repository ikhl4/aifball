// Completed men's senior football finals only. These are audited snapshots, not a
// prediction or live data cache. Add a row only after checking the linked report.
// The winner is first; shoot-outs are NEVER part of the game score.
type Names = readonly [ar:string, en:string];
type Team = readonly [ar:string, en:string, scorers?:Names];
type Game = {
  cup:'world'|'euro'; year:number; winner:Team; other:Team;
  goals:readonly [number,number]; normal?:readonly [number,number]; penalties?:readonly [number,number];
  source:string;
};
const euros='https://www.uefa.com/uefaeuro/history/news/0259-0e5e039dd8b6-ac24fc62a240-1000--all-the-euro-finals-scores-scorers-line-ups-and-venues/';
const finals:Game[]=[
  {cup:'world',year:2006,winner:['إيطاليا','Italy',['ماتيراتزي','Materazzi']],other:['فرنسا','France',['زيدان','Zidane']],goals:[1,1],normal:[1,1],penalties:[5,3],
   source:'https://www.uefa.com/european-qualifiers/news/0254-0d7b8c042935-8b455ee4d86c-1000--italy-prevail-after-shoot-out-drama/'},
  {cup:'world',year:2010,winner:['إسبانيا','Spain',['إنييستا','Iniesta']],other:['هولندا','Netherlands'],goals:[1,0],normal:[0,0],
   source:'https://www.uefa.com/european-qualifiers/news/0253-0d7c93af1ed8-28be4efeaa14-1000--iniesta-earns-spain-world-cup-crown/'},
  {cup:'world',year:2014,winner:['ألمانيا','Germany',['غوتزه','Götze']],other:['الأرجنتين','Argentina'],goals:[1,0],normal:[0,0],
   source:'https://www.uefa.com/european-qualifiers/news/0252-0d041909b876-94c8ce6b802f-1000--gotze-goal-wins-germany-the-world-cup/'},
  {cup:'world',year:2018,winner:['فرنسا','France',['ماندزوكيتش بالخطأ في مرماه، غريزمان، بوغبا ومبابي','Mandžukić (own goal), Griezmann, Pogba and Mbappé']],other:['كرواتيا','Croatia',['بيريشيتش وماندزوكيتش','Perišić and Mandžukić']],goals:[4,2],
   source:'https://africa.espn.com/football/match/_/gameId/498139/croatia-france'},
  {cup:'world',year:2022,winner:['الأرجنتين','Argentina',['ميسي (هدفان) ودي ماريا','Messi (2) and Di María']],other:['فرنسا','France',['مبابي (ثلاثة أهداف)','Mbappé (3)']],goals:[3,3],normal:[2,2],penalties:[4,2],
   source:'https://www.uefa.com/news/027b-169a7e398f21-87e26fc718e2-1000--france-at-the-2022-world-cup/'},
  {cup:'euro',year:2004,winner:['اليونان','Greece',['خاريستياس','Charisteas']],other:['البرتغال','Portugal'],goals:[1,0],source:euros},
  {cup:'euro',year:2008,winner:['إسبانيا','Spain',['توريس','Torres']],other:['ألمانيا','Germany'],goals:[1,0],source:euros},
  {cup:'euro',year:2012,winner:['إسبانيا','Spain',['سيلفا، جوردي ألبا، توريس وخوان ماتا','Silva, Jordi Alba, Torres and Juan Mata']],other:['إيطاليا','Italy'],goals:[4,0],source:euros},
  {cup:'euro',year:2016,winner:['البرتغال','Portugal',['إيدر','Éder']],other:['فرنسا','France'],goals:[1,0],normal:[0,0],source:euros},
  {cup:'euro',year:2020,winner:['إيطاليا','Italy',['بونوتشي','Bonucci']],other:['إنجلترا','England',['شو','Shaw']],goals:[1,1],normal:[1,1],penalties:[3,2],source:euros},
  {cup:'euro',year:2024,winner:['إسبانيا','Spain',['نيكو ويليامز وأويارزابال','Nico Williams and Oyarzabal']],other:['إنجلترا','England',['بالمر','Palmer']],goals:[2,1],source:euros},
];

function clean(raw:string) {
  return raw.normalize('NFKD').replace(/[\p{M}ـ]/gu,'').replace(/ى/g,'ي')
    .replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .toLowerCase().replace(/[؟?،,!.:؛]/g,' ').replace(/\s+/g,' ').trim();
}

// Only one explicit competition and edition. A club, gender, age group,
// named opponent, league, different year, or extra request is NOT filler.
function selectFinal(q:string) {
  const competition=q.match(/(?:^| )(?:(?:نهايي (?:بطول[ةه] )?(كاس العالم|المونديال|مونديال|يورو|اليورو|كاس امم اوروبا|كاس اوروبا)(?: (?:لعام|عام|نسخ[هة]|سن[هة]))? (20\d\d))|(?:(20\d\d) (?:men's )?(?:fifa )?(world cup|euro|uefa euro) final)|(?:(?:men's )?(?:fifa )?(world cup|euro|uefa euro) (20\d\d) final)|(?:(?:fifa )?(world cup|euro|uefa euro) final (20\d\d)))(?= |$)/);
  if(!competition)return;
  const cup=/عالم|مونديال|world/.test(competition[0])?'world':'euro';
  const year=Number(competition[0].match(/20\d\d/)?.[0]);
  const game=finals.find(g=>g.cup===cup && g.year===year);
  if(game)return {game,rest:q.replace(competition[0],' ').trim().replace(/\s+/g,' ')};
}

type Ask='winner'|'result'|'normal'|'extra'|'before'|'pens'|'scorers';
function intent(rest:string):Ask|undefined{
  const words=rest
    .replace(/(?:^| )(?:مع (?:رابط )?(?:المصدر|تقرير المبارا[هة]|مصدر موثوق)|بسطر واحد|باختصار|لو سمحت|with (?:a )?(?:link to (?:the )?)?(?:source|match report)|in one line|please|بالانجليزي[ةه]?|بالعربي[ةه]?|in english|in arabic)(?= |$)/g,' ')
    .replace(/\s+/g,' ').trim().replace(/^(?:طيب |ok |and )?و?(?=قبل |بعد |مين |من |كم |الترجيح|ركلات )/,'')
    .replace(/^(?:and |ok |طيب )/,'');
  if(/^(?:مين سجل(?: الاهداف)?|من سجل(?: الاهداف)?|من سجل اهداف|من احرز الاهداف|مسجلو الاهداف|مين جاب الاهداف|who scored(?: in(?: the)?)?|goalscorers|scorers)(?: في)?$/.test(words))return 'scorers';
  if(/^(?:(?:مين|من) فاز(?: في| ب)?|who won(?: the)?)$/.test(words))return 'result';
  const body=words
    .replace(/^(?:كم (?:كانت |كان |انتهت |انتهي |خلصت |خلص |صارت |صار )?|(?:وش |ايش |ما )(?:كانت |كان |هي )?|ابي |اعطني |عطني |هات |what (?:was |is )?|what's |give me |show me )/,'')
    .replace(/^(?:ال)?(?:نتيج[هة]|المبارا[هة]|مبارا[هة])(?: (?:النهايي[هة]|المبارا[هة]))?(?: |$)/,'')
    .replace(/^(?:the )?(?:(?:final )?(?:score|result)(?: (?:of|in|for))?(?: the)?|did (?:it|the match) end)(?: |$)/,'')
    .replace(/^(?:ابي |ابغي |فقط |بس )?(?:ال)?نتيج[هة](?: |$)/,'')
    .replace(/^(بعد (?:الوقت )?الاضافي) (?:ابي|ابغي|اعطني|عطني) النتيج[هة] (قبل )/,'$1 $2')
    .replace(/^(?:the |في )/,'').replace(/ (?:فقط|بس|only)$/,'').trim();
  if(!body || /^(?:فقط|بس|كم انتهي|كم انتهت|كم النتيج[ةه]|وش النتيج[ةه]|وش كانت النتيج[ةه]|كم كانت النتيج[ةه])$/.test(words))return 'result';
  if(/^(?:بعد (?:الوقت )?الاضافي|after extra time|aet)$/.test(body))return 'extra';
  if(/^(?:(?:بعد (?:الوقت )?الاضافي و?)?قبل (?:ركلات |ضربات )?الترجيح|(?:after extra time (?:and )?)?before (?:the )?(?:shootout|penalties|penalty shoot-?out))$/.test(body))return 'before';
  if(/^(?:بعد (?:الوقت )?(?:الاصلي|النظامي)|(?:بعد )?90 (?:دقيقه|دقيقة)|(?:after )?90 (?:min|minutes)|after (?:normal|regular) time|in regulation)$/.test(body))return 'normal';
  if(/^(?:ركلات الترجيح|الترجيح|بلنتيات|ركلات الجزاء الترجيحية|penalties|(?:penalty )?shoot-?out(?: score)?)$/.test(body))return 'pens';
}

// The edition label stays with every follow-up, including the delayed EURO 2020.
const title=(g:Game,en:boolean)=> (g.cup==='world'?(en?'World Cup':'كأس العالم'):(en?'EURO':'يورو'))+' '+g.year;
function render(g:Game,ask:Ask,en:boolean):string{
  const i=en?1:0, winner=g.winner[i],other=g.other[i];
  const label=title(g,en);
  const ref='['+(en?'Source':'المصدر')+' · '+(g.year===2018?'ESPN':'UEFA')+']('+g.source+')';
  const pens=g.penalties;
  const goals=g.goals;
  const normal=g.normal ?? goals;
  const pair=(s:readonly number[])=>winner+' '+s[0]+'–'+s[1]+' '+other;
  const shots=pens ? (en?winner+' won '+pens.join('–')+' on penalties':'فازت '+winner+' بركلات الترجيح '+pens.join('–')) : '';
  let answer:string;
  switch(ask) {
    case 'winner':
      return (en ? '**'+winner+'** won the '+label+'.' : 'بطل '+label+' هو **'+winner+'**.')+
        '\n\n'+render(g,'result',en);
    case 'scorers': {
      const names=[g.winner,g.other].filter(t=>t[2]).map(t=>t[i]+': '+t[2]?.[i]);
      answer=names.join(en?'; ':'؛ ');
      if(pens)answer+=en?' (shoot-out excluded)':' (دون ركلات الترجيح)';
      break;
    }
    case 'normal':
      answer=(en?'After 90 minutes: ':'بعد ٩٠ دقيقة: ')+pair(normal);break;
    case 'before':
    case 'extra':
      if(!g.normal)answer=(en?'No extra time was played. ':'ما كان فيه وقت إضافي. ')+pair(goals);
      else answer=(ask==='before' && pens ? (en?'Before the shoot-out: ':'قبل الترجيح: '):(en?'After extra time: ':'بعد الوقت الإضافي: '))+pair(goals);
      break;
    case 'pens':
      answer=shots||((en?'There was no shoot-out. ':'ما كان فيه ترجيح. ')+pair(goals));break;
    default:
      answer=pair(goals)+(g.normal?(en?' after extra time':' بعد الوقت الإضافي'):'')+(shots?(en?'; ':'؛ ')+shots:'');
  }
  return '**'+answer+'** — '+(en?label+' final':'نهائي '+label)+' · '+ref;
}

// No previous free-form output or instructions can select the match. Match
// only exact text previously rendered by this module, including edition and URL.
const requests:Ask[]=['winner','result','normal','extra','before','pens','scorers'];
function previousGame(text:string){
  if(!text || text.length>650 || !text.endsWith(')'))return;
  return finals.find(g=>text.endsWith('('+g.source+')') &&
    requests.some(kind=>[false,true].some(en=>text===render(g,kind,en))));
}

export function finalAnswer(query:string,locale:string,previous=''){
  if(query.length>210 || (locale!=='ar' && locale!=='en'))return;
  const q=clean(query);
  if(!q)return;
  // Winner questions use the same reviewed editions as final scores.
  // Match the whole request so qualifiers and other competitions survive.
  const winner=q.match(/^(?:(?:(?:من|مين|منهو)(?: هو| كان)? (?:بطل |اخذ |حقق |فاز ب|توج ب)|بطل )(?:بطولة )?(كاس العالم|المونديال|مونديال|يورو|اليورو|كاس امم اوروبا)(?: عام| سنة| نسخة)? (20[0-9]{2})|who won (?:the )?(20[0-9]{2}) ((?:fifa )?world cup|(?:uefa )?euro)|who won (?:the )?((?:fifa )?world cup|(?:uefa )?euro) (?:in )?(20[0-9]{2}))$/);
  if(winner){
    const cup=/عالم|مونديال|world/.test(q)?'world':'euro';
    const year=Number(winner[2]||winner[3]||winner[6]);
    const game=finals.find(g=>g.cup===cup&&g.year===year);
    return game ? render(game,'winner',locale==='en') : undefined;
  }
  const edition=q.match(/^(?:طيب |و|what about |and |how about )?(20\d{2})$/);
  if(edition) {
    const last=previousGame(previous);
    const game=last && finals.find(g=>g.cup===last.cup && g.year===Number(edition[1]));
    if(game)return render(game,previous.startsWith('بطل ')||previous.includes('** won the ')?'winner':'result',/^(?:what|how|and) /.test(q) || (/^\d+$/.test(q)&&previous.includes('[Source')) );
    return;
  }
  const matched=selectFinal(q);
  const ask=intent(matched?.rest??q);
  if(!ask)return;
  if(matched)return render(matched.game,ask,locale==='en');
  if(!previous || q.length>80 || (ask==='result' && !/^(?:وش كانت النتيج[ةه]|كم كانت النتيج[ةه]|what was the score|what was the result)$/.test(q)))return;
  const game=previousGame(previous);
  if(game)return render(game,ask,locale==='en');
}

export function finalQuestions(text:string,en:boolean){
  const g=previousGame(text);
  if(!g)return;
  const choices:ReadonlyArray<readonly [Ask,string,string]>=[
    ['scorers','مين سجل الأهداف؟','Who scored?'],
    ...(g.normal ? [['normal','كم كانت النتيجة بعد ٩٠ دقيقة؟','What was the score after 90 minutes?'] as const] : []),
    ...(g.penalties ? [['pens','كم كانت نتيجة ركلات الترجيح؟','What was the shootout score?'] as const] : []),
    ['result','وش كانت النتيجة؟','What was the score?'],
  ];
  return choices.filter(([ask])=>text!==render(g,ask,en)).map(v=>v[en?2:1]).slice(0,2);
}

// A client-only answer never entered the upstream conversation. Resolve a
// short unsupported request to a standalone search, not a stale Dify subject.
// Pass the fixed competition label only, never the previous assistant text.
export function finalResearchQuery(query:string, previous:string, locale:string) {
  if(!previous || !query || query.length>90 || locale==='other')return;
  const q=clean(query);
  const switchYear=q.match(/^(?:طيب |و|what about |and |how about )?(20\d{2})$/);
  if(!switchYear && !/^(?:طيب |and )?و?(?:مين حكم|من حكم|مين كان الحكم|مين كان الحارس|من كان المدرب|كم كان الاستحواذ|كم كان الحضور|وين انلعبت|اي ملعب|وش كانت التشكيل[هة]|هات الملخص|عطني الملخص|عطني الاحصاييات|كم كانت النتيج[هة] في الشوط الاول|كيف انتهي الشوط الاول|كم انتهي الشوط الاول|مين سجل اول هدف|مين سجل الهدف الاول|who scored first|who refereed(?: it)?|who was the referee|where was it played|who assisted|what was the attendance|who were the coaches|what was the half[- ]time score|show me the highlights|match stats)$/.test(q))return;
  const last=previousGame(previous);
  if(!last)return;
  const en=locale==='en';
  const context=title(last,en).replace(/\d{4}$/,switchYear?.[1]??String(last.year));
  if(switchYear)return en?'What was the score of the '+context+' final?':'كم كانت نتيجة نهائي '+context+'؟';
  return query+(en?' — about the '+context+' final':' — عن نهائي '+context);
}
