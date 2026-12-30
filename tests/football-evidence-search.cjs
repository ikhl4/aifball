const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const local=load();
const {archiveTurn}=local('lib/football-archive');
const {archiveAnswer}=local('lib/football-records');
const {clubFoundation}=local('lib/club-foundation-search');
const answer=q=>archiveAnswer(archiveTurn(q));
const ajax='من كان حارس أياكس الأساسي في نهائي دوري أبطال أوروبا ١٩٩٥ ضد ميلان؟';
const novel='متى تأسس نادي هيكاري يونايتد؟';
const claim=value=>({rank:'normal',mainsnak:{datavalue:{value}}});
const date=(year,precision=9)=>({...claim({time:'+'+year+'-01-01T00:00:00Z',precision,calendarmodel:'http://www.wikidata.org/entity/Q1985727'}),references:[{snaks:{}}]});
const club=(dates=[date(2003)],type='Q476028',name='هيكاري يونايتد')=>({
  id:'Q1151357',labels:{ar:{value:name}},claims:{P31:[claim({id:type})],P571:dates}
});
const result=(...items)=>Response.json({entities:Object.fromEntries(items.map(x=>[x.id,x]))});
const ask=(q,fetch)=>clubFoundation(q,new AbortController().signal,fetch);

test('recover the starting XI roles for the specified final only',()=>{
  assert.match(answer(ajax),/فان دير سار.*1995.*ميلان/);
  assert.match(answer(ajax.replace('؟',' مع المصادر')),/uefa.com/);
  assert.match(answer('مين درب بورتو يوم أخذ دوري الأبطال ٢٠٠٤؟'),/مورينيو/);
  assert.match(answer('من كان قائد ليفربول في نهائي دوري أبطال أوروبا ٢٠٠٥؟'),/جيرارد/);
  assert.match(answer('من كان حارس ريال مدريد الأساسي في نهائي دوري أبطال أوروبا ٢٠٠٢؟'),/سيزار.*كاسياس.*بديل/);
  for(const q of [ajax.replace('ميلان','برشلونة'),ajax.replace('١٩٩٥','١٩٩٧'),
    ajax.replace('نهائي','نصف نهائي'),ajax.replace('دوري أبطال أوروبا','كأس هولندا'),
    ajax.replace('الأساسي','الاحتياطي'),ajax.replace('ميلان؟','ميلان ومن البديل؟'),
    'من مدرب بورتو في موسم ٢٠٠٤؟','من حارس ميلان في نهائي ٢٠٠٣؟']){
    assert.equal(answer(q),undefined,q);
  }
});
test('exact, cited football club and Gregorian date, with no invented precision',async()=>{
  let calls=0;
  const search=async(url,init)=>{
    calls++;
    const u=new URL(url);
    assert.equal(u.origin,'https://www.wikidata.org');
    assert.equal(u.searchParams.get('titles'),'نادي هيكاري يونايتد|هيكاري يونايتد');
    assert.ok(init.signal);
    return result(club());
  };
  assert.match(await ask(novel,search),/2003\*\*\.$/);
  assert.match(await ask(novel.replace('؟',' مع المصادر'),search),/Q1151357#P571/);
  assert.match(await ask(novel,async()=>result(club([date(2003,11)]))),/يناير.*2003/);
  assert.equal(await ask('متى تأسس نادي هيكاري يونايتد ومن مدربه؟',search),undefined);
  assert.equal(calls,2);
});
test('ambiguous clubs, wrong sport, multiple or unsupported dates and network errors defer',async()=>{
  for(const items of [[],[club(),{...club(),id:'Q2'}],[club([], 'Q5')],[club([date(2003)],'Q476028','هيكاري')],
    [club([date(2003),date(2004)])],[club([{...date(2003),references:[]}])],
    [club([{...date(2003),qualifiers:{P1480:[]}}])],[club([date(2003,8)])],[club([date(2150)])]]){
    assert.equal(await ask(novel,async()=>result(...items)),undefined);
  }
  assert.equal(await ask(novel,async()=>{throw Error('offline')}),undefined);
  assert.equal(await clubFoundation(novel,AbortSignal.abort(),async()=>assert.fail('aborted')),undefined);
});
test('chat streams supported facts immediately and forwards unresolved questions to broader research',async()=>{
  const prompts=[];
  let attempts=0;
  const {POST}=load({'next/server':{NextResponse:{json:(v,o)=>Response.json(v,o)}}},{
    process:{env:{DIFY_API_KEY:'test'}},
    fetch:async(url,init)=>{
      if(new URL(url).hostname==='www.wikidata.org'){
        if(++attempts===1)return result(club());
        throw new Error('timeout');
      }
      prompts.push(JSON.parse(init.body).query);
      return new Response('data: {"event":"message","answer":"broader research"}\n\ndata: {"event":"message_end"}\n\n',{headers:{'Content-Type':'text/event-stream'}});
    }
  })('app/api/chat/route');
  const askChat=async query=>{
    const res=await POST(new Request('https://local.invalid/api/chat',{method:'POST',body:JSON.stringify({query,language:'ar'})}));
    assert.equal(res.status,200);
    return res.text();
  };
  assert.match(await askChat(ajax),/فان دير سار/);
  assert.match(await askChat('متى تأسس نادي سانتوس البرازيلي؟'),/1912/);
  assert.equal(attempts,0);
  assert.match(await askChat(novel),/2003/);
  assert.equal(prompts.length,0);
  assert.match(await askChat(novel),/broader research/);
  assert.equal(prompts.length,1);
  assert.match(prompts[0],/هيكاري يونايتد/);
});
