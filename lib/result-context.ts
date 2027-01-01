const months = 'يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر'.split(' ');
const clean = (q:string) => q.trim().replace(/[؟?.!،]+$/u,'').trim().replace(/\s+/g,' ')
  .replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));

export type ResultScope = { team:string; opponent:string; day?:string; query:string };

// Keep the subject explicit even when the previous lookup failed or had no conversation ID.
export function resultScope(question:string, previous:string, identify:(q:string)=>string|null, now=Date.now()):ResultScope|undefined {
  const q=clean(question);
  const full=/^نتيجة مباراة (.+?) ضد (.+)$/.exec(q);
  const prior=/^نتيجة مباراة (.+?) ضد (.+)$/.exec(clean(previous));
  const team=full ? identify('آخر مباراة '+full[1]) : prior ? identify('آخر مباراة '+prior[1]) : identify(previous);
  if(!team)return;
  if(!full && ['نادي '+team+' اقصد','نادي '+team+' أقصد','اقصد نادي '+team,'أقصد نادي '+team].includes(q)){
    return prior ? resultScope(previous,'',identify,now) : {team,opponent:'',query:'آخر مباراة '+team};
  }
  const rest=full?.[2] ?? /^(?:لعب(?:وا)? |كانت )?(?:ضد|أمام|امام|مع) (.+)$/.exec(q)?.[1];
  if(!rest)return;
  const parts=/^([\p{L} -]{2,45}?)(?: (?:بتاريخ |يوم |في )?(\d{1,2}) (\p{L}+)(?: (20\d\d))?)?$/u.exec(rest);
  if(!parts || /(?:بتاريخ|يوم|هدف|سجل|متى|كيف|ليش|ملخص|تشكيل|الدوري|الكأس|السيدات)/.test(parts[1]))return;
  const opponent=parts[1].replace(/^نادي /,'');
  let day:string|undefined, suffix='';
  if(parts[2]){
    const month=months.findIndex(m=>m.replace(/أ/g,'ا')===parts[3].replace(/أ/g,'ا'));
    const local=new Date(now+10800000);
    let year=Number(parts[4] || local.getUTCFullYear());
    if(!parts[4] && Date.UTC(year,month,+parts[2])>local.getTime())year--;
    const date=new Date(Date.UTC(year,month,+parts[2]));
    if(month<0 || date.getUTCMonth()!==month)return;
    day=date.toISOString().slice(0,10);
    suffix=' بتاريخ '+Number(parts[2])+' '+months[month]+' '+year;
  }
  return {team,opponent,day,query:'نتيجة مباراة '+team+' ضد '+opponent+suffix};
}

export function wantsNews(q:string){
  return /(?:عاجل|اخبار|أخبار|مستجدات|شائعات|انتقالات|صفقات|ميركاتو|\bnews\b|\btransfers?\b)/i.test(q);
}

export function resultDetail(question:string) {
  const q=clean(question).replace(/[ً-ْـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه')
    .replace(/^(?:طيب |تمام )?(?:و(?!ش))?\s*(?:(?:عطني|اعطني|ابي|ابغى|هات|اعرض) )?/,'').trim();
  if (/^(?:(?:مين|من|من اللي|مين اللي) سجل(?:وا)?(?: الاهداف| اهداف المباراه| فيها| بالمباراه)?|(?:من هم |مين )?(?:الهدافين|مسجلي الاهداف)|اهداف المباراه)$/.test(q))return 'goals';
  if (/^(?:متى (?:كانت|لعبوا|انلعبت|بدت|بدا اللقاء|كانت المباراه|المباراه)|(?:الساعه كم|كم الساعه)(?: بدت| كانت)?|(?:تاريخ|وقت) المباراه)$/.test(q))return 'time';
  if (/^(?:احصائياتها|احصاءاتها|ارقامها|(?:وش |ما هي )?(?:ال)?(?:احصائيات|احصاءات|ارقام)(?: (?:المباراه|اللقاء))?(?: كامله| بالتفصيل)?)$/.test(q))return 'stats';
  if (/^(?:كم (?:انتهت|خلصت|النتيجه|كانت النتيجه)|وش النتيجه|النتيجه)$/.test(q))return 'score';
}
