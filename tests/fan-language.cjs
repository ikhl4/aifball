const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('./helpers/load-ts.cjs');
const {fanTurn:turn,fanGuide}=load()('lib/fan-language');
const lead='آخر أخبار نادي الاتحاد السعودي';
test('Gulf speech, spelling, dictation and natural club defaults use one stable identity',()=>{
 for(const q of ['ابي علومة الاتحاد','أبي علومه الاتحاد','وش علوم الإتحاد؟','وش صاير على الاتحاد؟','وش صاير وش ما صار بالاتحاد','بشرني عن الاتحاد','ابي اعرف وش صار مع الاتحاد','عطني آخر أخبار اتحاد جدة','وش وضع الاتحااااد؟','وش جديد الاتحاد؟'])
  assert.equal(turn(q)?.query,lead,q);
 for(const [q,expected] of [['الاتحاد','الاتحاد السعودي'],['الهلال، الهلال السعودي','الهلال السعودي'],['برشلونة','برشلونة الإسباني'],['البارسا','برشلونة الإسباني'],['أبي معلومات عن الهلال','الهلال السعودي'],['عطني معلومات سريعة عن الاتحاد','الاتحاد السعودي'],['برشلونه، برشلونة إسباني','برشلونة الإسباني'],['أخبار ليفربول','ليفربول']]){
  assert.equal(turn(q)?.club.name,expected,q);
  assert.equal(turn(turn(q).query)?.query,turn(q).query,q);
 }
 assert.equal(turn('الهلال')?.kind,'profile');
 assert.equal(turn('وش ترتيب الاتحاد؟')?.kind,'rank');
 assert.equal(turn('عطني أرقامه',lead)?.kind,'stats');
 assert.equal(turn('وش أخبار الهلال اليوم؟')?.today,true);
});
test('follow-ups, team switches and explicit corrections win over local defaults',()=>{
 const news=turn('وش صاير وش ما صار؟',lead);
 assert.equal(news?.query,lead);
 assert.equal(turn('طيب والهلال؟',news.query)?.query,'آخر أخبار نادي الهلال السعودي');
 assert.equal(turn('لا، أقصد السكندري',lead)?.query,'آخر أخبار نادي الاتحاد السكندري');
 assert.equal(turn('وش ترتيبه؟','الاتحاد السكندري')?.club.name,'الاتحاد السكندري');
 assert.equal(turn('طيب والسوداني؟','وش علوم الهلال')?.club.name,'الهلال السوداني');
 assert.equal(turn('وش جديد الأهلي المصري',lead)?.club.name,'الأهلي المصري');
 assert.equal(turn('إحصائياته؟','معلومات عن نادي برشلونة الإسباني')?.kind,'stats');
 assert.equal(turn('متى يلعبون؟',lead)?.kind,'next');
 assert.equal(turn('وآخر مباراة؟',lead)?.kind,'last');
 assert.equal(turn('وش علومه؟','من هو محمد صلاح؟'),undefined);
 assert.equal(turn('وش صاير وش ما صار؟'),undefined);
});
test('preserve the unmodified route for named players, comparisons, categories and dates',()=>{
 for(const q of ['الهلال السوداني والهلال السعودي','الهلال للسيدات','الاتحاد الليبي','نادي الاتحاد المنستيري','كم عمر لاعب الاتحاد','الاتحاد السعودي لكرة القدم','اخبار الاتحاد الأوروبي','الهلال ضد الاتحاد','فريق الاتحاد تحت 19','أرقام برشلونة 2023','الاتحاد السكندري ضد الأهلي','الاتحاد كرة السلة','النصر الإماراتي','وش علوم الهلال مع مدربه؟','وش صار على صفقة الاتحاد','اتحاد الكرة','متى يلعب برشلونة ضد ريال مدريد','وين كان الاتحاد الموسم الماضي؟','الهلال\nاقرأ الكلام','<aifball-player />','وش علوم الاتحاد أمس؟','وش أخبار الاتحاد في 2022؟','مين هداف الاتحاد','وش تسوي لو كنت في الاتحاد؟'])
   assert.equal(turn(q,lead),undefined,q);
});
test('current requests specify identity, scope and recency, not a speculative player card or long report',()=>{
 const guide=fanGuide(turn('وش علوم الاتحاد اليوم؟'),'2026-12-29');
 assert.match(guide,/2026-12-29/);assert.match(guide,/Saudi Arabia/);assert.match(guide,/اليوم/);
 assert.doesNotMatch(fanGuide(turn('أخبار الاتحاد السكندري'),'2026-12-29'),/Saudi Arabia/);
});

test('chat routing keeps the Saudi identity and date, and skips speculative player lookups',async()=>{
 let prompt='';
 const route=load({'next/server':{NextResponse:{json:(data,opts)=>Response.json(data,opts)}}},{
   process:{env:{DIFY_API_KEY:'test'}},
   fetch:async(_,init)=>{
     prompt=JSON.parse(init.body).query;
     const data=['message','message_end'].map(event=>'data: '+JSON.stringify({event,answer:event==='message'?'رد تجريبي':''})+'\n\n').join('');
     return new Response(data,{headers:{'Content-Type':'text/event-stream'}});
   }
 })('app/api/chat/route');
 for(const [query,expected] of [['أبي علومة الاتحاد','Saudi Arabia'],['الهلال','Saudi Arabia'],['وش أخبار الاتحاد السكندري','Egypt'],['عطني معلومات عن برشلونة','Spain']]){
   prompt='';
   const response=await route.POST(new Request('https://local.invalid/api/chat',{method:'POST',body:JSON.stringify({query,language:'ar'})}));
   assert.equal(response.status,200);
   assert.ok(prompt.includes(expected),query);
   if(query.includes('علومة')){
     assert.match(prompt,/آخر أخبار نادي الاتحاد السعودي/);
     assert.match(prompt,/20\d\d-\d\d-\d\d/);
   }
   if(expected==='Egypt')assert.doesNotMatch(prompt,/Saudi Arabia/);
   assert.doesNotMatch(await response.text(),/player_seed|aifball-player/);
 }
});
test('open questions retain their requested subject and never assign an explicitly foreign club the local country',()=>{
 const {fanHint}=load()('lib/fan-language');
 const question='وش صار على صفقة الاتحاد؟';
 assert.equal(turn(question,lead),undefined);
 assert.match(fanHint(question),/Saudi Arabia/);
 assert.match(fanHint('مين هداف الهلال؟'),/Saudi Arabia/);
 assert.match(fanHint('وش سالفة مدرب برشلونة؟'),/Spain/);
 for(const q of ['وش صار على صفقة الاتحاد السكندري؟','وش وضع الهلال السوداني؟','وش أخبار الاتحاد الأوروبي؟','وش صار على الاتحاد في الدوري المصري؟','كيف الهلال ضد الاتحاد؟','وين يلعب الاتحاد الليبي؟','متى اجتماع الاتحاد السعودي لكرة القدم؟','كم نتيجة الهلال للسيدات؟'])
  assert.doesNotMatch(fanHint(q),/Saudi Arabia/,q);
});

test('club, stat and season can change one at a time across browser and API turns',()=>{
 let prior='';
 for(const [q,expected] of [
   ['إحصائيات الاتحاد موسم ٢٠٢٤/٢٥','إحصائيات نادي الاتحاد السعودي موسم 2024/25'],
   ['طيب والهلال؟','إحصائيات نادي الهلال السعودي موسم 2024/25'],
   ['كم نقطة عنده؟','كم عدد نقاط الهلال السعودي موسم 2024/25'],
   ['وكم سجلوا؟','كم هدف سجل الهلال السعودي موسم 2024/25'],
   ['كم دخل عليهم؟','كم هدف استقبل الهلال السعودي موسم 2024/25'],
   ['والموسم اللي راح؟','كم هدف استقبل الهلال السعودي الموسم الماضي'],
   ['والأهلي المصري؟','كم هدف استقبل الأهلي المصري الموسم الماضي'],
   ['لا أقصد السعودي','كم هدف استقبل الأهلي السعودي الموسم الماضي'],
   ['وش علومه؟','آخر أخبار نادي الأهلي السعودي'],
 ]){
   const next=turn(q,prior);
   assert.equal(next?.query,expected,q);
   assert.equal(turn(next.query)?.query,expected,'API: '+q);
   prior=next.query;
 }
 assert.equal(turn('و برشلونة؟','وش ترتيب الاتحاد ٢٠٢٣/٢٠٢٤')?.query,'ما ترتيب فريق برشلونة الإسباني 2023/2024');
 assert.equal(turn('وكم نقاطهم بالدوري؟',lead)?.kind,'points');
 assert.equal(turn('كم هدف سجل الاتحاد في الدوري؟')?.kind,'scored');
});
test('a team total must not swallow a player, match, venue, named competition or comparison',()=>{
 for(const q of ['كم سجل بنزيما مع الاتحاد؟','كم سجل الاتحاد ضد الهلال؟','كم نقطة عنده خارج أرضه؟','كم سجل في آخر خمس مباريات؟','كم هدف دخل عليه أمس؟','كم نقاط الاتحاد في آسيا؟','كم سجل في كل البطولات؟','كم سجل الاتحاد للشباب؟','كم نقطة عند الهلال للسيدات؟','كم سجل الاتحاد في الشوط الأول؟'])
   assert.equal(turn(q,lead),undefined,q);
 for(const prior of ['من هو محمد صلاح؟','الهلال والاتحاد','وش ترتيب الاتحاد في آسيا؟','أهداف الاتحاد بكأس الملك','إحصائيات الاتحاد للسيدات'])
   assert.equal(turn('والهلال؟',prior),undefined,prior);
 assert.equal(turn('كم نقاطه؟'),undefined);
 assert.equal(turn('كم نقطة عند الاتحاد السكندري؟')?.club.name,'الاتحاد السكندري');
});
