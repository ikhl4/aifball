// Stable archival facts only. Exact club IDs are the qualified names returned
// by fanTurn, never substrings. Do not put live staff or running totals here.
type Entry={start:string;steps:readonly string[];refs:readonly [string,string][]};
const records=new Map<string,Entry>([
  ['الاتحاد السعودي',{
    start:'تأسّس نادي الاتحاد السعودي في **26 ديسمبر 1927** بمدينة جدة.',
    steps:['1999: تُوّج بكأس الكؤوس الآسيوية.','2004: فاز بدوري أبطال آسيا.','2005: احتفظ باللقب الآسيوي للموسم الثاني على التوالي.'],
    refs:[['نادي الاتحاد','https://www.ittihadclub.sa/ar/about'],
          ['الآسيوي','https://assets.the-afc.com/Corporate_Page/Technical/AFC-Champions-League-Elite-2025_2026%E2%84%A2-Technical-Report.pdf#page=55']]
  }],
  ['الهلال السعودي',{
    start:'تأسّس نادي الهلال في الرياض باسم الأولمبي في **أكتوبر 1957**. يحتفل النادي بذكرى تأسيسه في 16 أكتوبر، بينما تذكر سعوديبيديا 14 أكتوبر.',
    steps:['1991 و2000: فاز ببطولة الأندية الآسيوية أبطال الدوري.','2019: أحرز دوري أبطال آسيا.','2021: هزم بوهانغ ستيلرز 2–0 في الرياض وحقق لقبه الرابع في البطولة بمسمّييها.'],
    refs:[['تاريخ الهلال','https://alhilal.com/ar/history-ar/1957-1969'],
          ['ذكرى التأسيس','https://alhilal.com/ar/news/alhlal-w-bwma-ytlqan-tqm-thkra-tasys-alhlal-al-69'],
          ['سعوديبيديا','https://saudipedia.com/%D9%86%D8%A7%D8%AF%D9%8A-%D8%A7%D9%84%D9%87%D9%84%D8%A7%D9%84'],
          ['الآسيوي','https://www.the-afc.com/en/about_afc/about_afc/the_president/news/shaikh_salman_congratulates_al_hilal_sfc_on_securing_historic_continental_club_victory.html']]
  }],
  ['النصر السعودي',{
    start:'تأسّس نادي النصر السعودي في **24 أكتوبر 1955** بمدينة الرياض.',
    steps:['1955: أسّس زيد وحسين الجبعاء النادي مع أبناء حيّهما.','1998: فاز بالسوبر الآسيوي على بوهانغ ستيلرز وتأهل إلى كأس العالم للأندية.','2000: شارك في النسخة الأولى من كأس العالم للأندية بالبرازيل وواجه ريال مدريد.'],
    refs:[['سعوديبيديا','https://saudipedia.com/%D9%86%D8%A7%D8%AF%D9%8A-%D8%A7%D9%84%D9%86%D8%B5%D8%B1'],
          ['فيفا','https://www.fifa.com/ar/articles/al-nassr-vs-real-madrid-fifa-club-world-cup-2000-on-this-day-ar']]
  }],
  ['الأهلي السعودي',{
    start:'ترجع بدايات تأسيس النادي الأهلي السعودي إلى عام **1937** في جدة.',
    steps:['نشأت الفكرة بين طلاب مدرسة الفلاح في جدة.','2025: حقق أول ألقابه في دوري أبطال آسيا للنخبة بالفوز على كاواساكي فرونتال 2–0 في جدة. صنع روبرتو فيرمينو الهدفين.'],
    refs:[['سعوديبيديا','https://saudipedia.com/%D8%A7%D9%84%D9%86%D8%A7%D8%AF%D9%8A-%D8%A7%D9%84%D8%A3%D9%87%D9%84%D9%8A'],
          ['الآسيوي','https://www.the-afc.com/en/club/afc_champions_league_elite.html/news/al-ahli%E2%80%99s-roberto-firmino-named-mvp-1']]
  }],
  ['برشلونة الإسباني',{
    start:'تأسّس نادي برشلونة في **29 نوفمبر 1899** بمدينة برشلونة الإسبانية.',
    steps:['1899: اجتمع جوان غامبر مع 11 رجلًا لتأسيس النادي.','24 سبتمبر 1957: افتتح النادي ملعب كامب نو.','20 مايو 1992: فاز بأول كأس أوروبية للأندية البطلة بعد هدف رونالد كومان في الوقت الإضافي أمام سامبدوريا في ويمبلي.'],
    refs:[['تأسيس برشلونة','https://www.fcbarcelona.com/en/card/643865/1899-1909-foundation-and-survival'],
          ['كامب نو','https://www.fcbarcelona.com/en/club/stadium/history'],
          ['نهائي 1992','https://www.fcbarcelona.com/en/news/1098924/may-fc-barcelona-win-european-cup']]
  }],
  ['ريال مدريد',{
    start:'يعتمد ريال مدريد **6 مارس 1902** تاريخًا لتأسيسه في مدريد، يوم انتخاب أول مجلس إدارة للنادي.',
    steps:['8 سبتمبر 1955: خاض أول مباراة له في كأس أوروبا أمام سيرفيت في جنيف.','13 يونيو 1956: فاز بأول نسخة من كأس أوروبا بعد التفوق على ستاد ريمس 4–3 في باريس.'],
    refs:[['تأسيس ريال مدريد','https://www.realmadrid.com/en-US/news/club/latest-news/124-anos-de-leyenda-06-03-2026'],
          ['أول كأس أوروبية','https://www.realmadrid.com/en-US/news/club/latest-news/se-cumplen-69-anos-de-la-primera-copa-de-europa-13-06-2025']]
  }]
]);

export function clubHistoryAnswer(name:string,kind:string,withRefs=false) {
  if(kind!=='founded' && kind!=='history')return;
  const entry=records.get(name);
  if(!entry)return;
  const {start,steps,refs}=entry;
  const answer=kind==='founded'?start:
    start+'\n\n'+steps.map(step=>'- '+step).join('\n');
  return withRefs?answer+'\n\n'+refs.map(([label,url])=>'['+label+']('+url+')').join(' · '):answer;
}

// Only a standalone calendar question. A fixture or a historical date bypasses it.
export function riyadhDateAnswer(question:string,now=new Date()){
  if(question.length>65)return;
  const q=question.normalize('NFKD').replace(/[\p{M}ـ]/gu,'').replace(/[؟?!،,.]/g,' ').replace(/\s+/g,' ').trim();
  if(!/^(?:(?:وش|كم|ايش|ما|ما هو|عطني|اعطني) )?(?:تاريخ اليوم|التاريخ اليوم|اليوم كم التاريخ|اليوم تاريخ كم|اليوم كم تاريخ|اليوم كم تاريخه)(?: بالميلادي| ميلادي| بتوقيت الرياض)?$/.test(q))return;
  const date=new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn',{timeZone:'Asia/Riyadh',dateStyle:'full'}).format(now);
  return 'اليوم **'+date+'** بتوقيت الرياض.';
}
