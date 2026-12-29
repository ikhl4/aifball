const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const local=load();
const {worldTurn:turn,worldSearch:guide}=local('lib/world-football');
const {worldAnswer:answer}=local('lib/world-archive');
const {playerLookupSeed:seed}=local('lib/chat-intent');
const {searchInstructions:search}=local('lib/club-search');

test('regional examples, spelling variants and round trips to chat stay on the same football club',()=>{
  for(const [q,club,year] of [
    ['أبي معلومات عن فريق فنزولي؟','Deportivo La Guaira','2020'],
    ['عطني مثال على نادي من فنزويلا','Deportivo La Guaira','2014'],
    ['فريق من كوبا','Santiago de Cuba','2017'],
    ['معلومات عن نادي سانتياجو دي كوبا','Santiago de Cuba','2018'],
    ['عطني معلومات عن فريق من بورما','Yangon United','2013'],
    ['نادي يانغون يونايتد','Yangon United','2007'],
    ['تاريخ نادي Yangon United FC','Yangon United','2013'],
  ]){
    const a=turn(q);
    assert.ok(a,q);assert.equal(turn(a.query)?.query,a.query);
    const reply=answer(turn(a.query));
    assert.ok(reply.includes(club)&&reply.includes(year),q);
    assert.doesNotMatch(reply,/https:|<aifball-/);
    assert.equal(seed(q),'',q);
  }
  assert.match(seed('محمد صلاح'),/محمد صلاح/);
  assert.equal(seed('سانتياغو دي كوبا'),'');
});
test('country change, pronouns, citations, and unknown fields',()=>{
  const one=turn('فريق فنزولي');
  const two=turn('ومن كوبا؟',one.query);
  assert.match(answer(two),/Santiago de Cuba/);
  const story=turn('وش تاريخه؟',two.query);
  assert.match(answer(story),/2023/);
  const sources=turn('والمصادر؟',story.query);
  assert.match(answer(turn(sources.query)),/https:\/\/www\.granma\.cu/);
  assert.equal(answer(turn('متى تأسس؟',story.query)),undefined);
  assert.match(answer(turn('وش بطولاته؟',one.query)),/2024/);
  assert.equal(turn('وش تاريخه؟','وش رايك بالاتحاد'),undefined);
  assert.equal(turn('من كوبا؟'),undefined);
  assert.equal(turn('كوبا'),undefined);
  assert.equal(turn('تاريخ نادي يانغون يونايتد للسيدات'),undefined);
});
test('a country typo is not an unconditional club or country alias',()=>{
  assert.match(answer(turn('نادي ميرامار')),/تقصد.*أو نادي/);
  for(const q of ['لا دولة ميرامار','فريق من ميرامار']){
    const a=turn(q);
    assert.match(answer(turn(a.query)),/^إذا تقصد.*ميانمار.*Yangon/);
    assert.match(answer(turn('متى تأسس؟',a.query)),/إذا تقصد.*2007/);
  }
  for(const q of ['نادي ميرامار في كوبا','Miramar Misiones','تاريخ نادي ميرامار ميسيونيس','منتخب ميانمار','لاعب من كوبا','نادي من كوبا لكرة السلة','فريق للسيدات من كوبا','فريق من فنزويلا هبط عام ١٩٩٠','من أقدم فريق من ميانمار','كم بطولة حقق نادي يانغون يونايتد','تاريخ نادي كاراكاس من فنزويلا','معلومات عن فريق من كوبا ومن ميانمار','قارن يانغون يونايتد وسانتياغو دي كوبا']){
    assert.equal(answer(turn(q,'فريق من فنزويلا')),undefined,q);
  }
});
test('international lookup preserves the exact scope even without a local profile',()=>{
  for(const [q,hint] of [['عطني نادي من كمبوديا',/Cambodia.*កម្ពុជា/],['فريق من بوتان',/Bhutan/],['نادي من البرازيل',/Brazil.*fundação/],['نادي من اليابان',/Japan.*日本/],['نادي ميرامار من كوبا',/Cuba.*fútbol/],['تاريخ لاعب من الأرجنتين',/Argentina/]]){
    assert.match(guide(q),hint,q);
    assert.equal(answer(turn(q)),undefined,q);
    assert.match(search(q,'ar','english'),hint);
  }
  assert.doesNotMatch(guide('نادي ميرامار من كوبا'),/Myanmar|ميانمار|Yangon/);
  assert.doesNotMatch(guide('تاريخ نادي كاراكاس من فنزويلا'),/La Guaira|اختر ناد/);
  assert.match(guide('متى تأسس نادي سانتياغو دي كوبا'),/Santiago de Cuba/);
  assert.doesNotMatch(search('فريق من اليابان','ar','agent','basketball'),/クラブ/);
});
test('chat archive avoids network, while named, missing and constrained questions actually reach research',async()=>{
  const prompts=[];
  const api=load({'next/server':{NextResponse:{json:(v,o)=>Response.json(v,o)}}},{
    process:{env:{DIFY_API_KEY:'test'}},
    fetch:async(_,init)=>{
      prompts.push(JSON.parse(init.body).query);
      return new Response('data: {"event":"message","answer":"mock"}\n\ndata: {"event":"message_end"}\n\n',{headers:{'Content-Type':'text/event-stream'}});
    }
  })('app/api/chat/route');
  const ask=async(query,prior_question='')=>{
    const res=await api.POST(new Request('https://local.invalid/api/chat',{method:'POST',body:JSON.stringify({query,prior_question,language:'ar'})}));
    assert.equal(res.status,200);
    return res.text();
  };
  assert.match(await ask('فريق فنزولي'),/Guaira/);
  assert.match(await ask('ومن كوبا؟','فريق فنزولي'),/Santiago/);
  assert.match(await ask('والمصادر؟','فريق من ميانمار'),/rsssf/);
  assert.match(await ask('لا دولة ميرامار'),/ميانمار/);
  assert.match(await ask('نادي ميرامار'),/تقصد/);
  assert.equal(prompts.length,0);
  await ask('فريق من كمبوديا');
  assert.match(prompts.at(-1),/Cambodia.*កម្ពុជា/);
  await ask('متى تأسس؟','فريق من كوبا');
  assert.match(prompts.at(-1),/متى تأسس نادي سانتياغو دي كوبا/);
  await ask('تاريخ فريق السيدات من كوبا في موسم 2017');
  assert.match(prompts.at(-1),/السيدات من كوبا في موسم 2017/);
  await ask('تاريخ نادي كاراكاس من فنزويلا');
  assert.match(prompts.at(-1),/كاراكاس من فنزويلا/);
  assert.doesNotMatch(prompts.at(-1),/La Guaira/);
  assert.equal(prompts.length,4);
});
test('specific follow-ups preserve identity but bypass the archive for exact counts or changing information',()=>{
  const {clubDetail}=local('lib/world-football');
  const prior=turn('فريق من كوبا').query;
  for(const [input,expected] of [['وش ملعبه؟',/ما ملعب/],['مين مدربه؟',/من مدرب/],['كم بطولاته؟',/كم عدد بطولات/],['وفي أي دوري يلعب؟',/في أي دوري يلعب/]]){
    const next=clubDetail(input,prior);
    assert.match(next?.query||'',expected,input);
    assert.match(next.query,/سانتياغو دي كوبا/);
    assert.equal(answer(turn(next.query)),undefined);
  }
  for(const q of ['متى تأسس الهلال؟','مدربه موسم 2017؟','قارن بينهم','وش ملعب نادي كاراكاس؟'])assert.equal(clubDetail(q,prior),undefined);
  assert.equal(clubDetail('من مدربه؟','قارن بين فريقين من كوبا'),undefined);
  assert.equal(clubDetail('من مدربه؟','فريق من تايلاند'),undefined);
});
