import { normalizeMatchDetails } from './match-details';
import { footballNameInArabic } from './football-names-ar';
import type { SummaryFixture } from './match-followup';
import type { resultDetail } from './result-context';

type Detail=NonNullable<ReturnType<typeof resultDetail>>;
const ar=(name:string)=>footballNameInArabic(name) || name;
const missing='ما قدرت أتأكد من تفاصيل هالمباراة الآن.';
const missingGoals='ما قدرت أتأكد من جميع مسجّلي الأهداف في هالمباراة.';

export async function resultDetails(f:SummaryFixture,kind:Detail,signal:AbortSignal) {
  if(!f.event || !f.league || !f.date)return missing;
  try {
    const response=await fetch('https://site.api.espn.com/apis/site/v2/sports/soccer/'+f.league+'/summary?event='+f.event,
      {signal:AbortSignal.any([signal,AbortSignal.timeout(6500)]),cache:'no-store'});
    if(!response.ok)return missing;
    const raw=await response.json();
    const m=normalizeMatchDetails(raw,f.event,f.league);
    const c=raw.header.competitions.find((x:any)=>String(x.id)===f.event);
    const date=new Date(c.date);
    const {home,away}=m;
    if(m.state!=='post' || c.status.type.completed!==true || date.getTime()>Date.now() ||
      new Date(date.getTime()+10800000).toISOString().slice(0,10)!==f.date ||
      home.name!==f.home || away.name!==f.away || !/^\d+$/.test(home.score??'') || !/^\d+$/.test(away.score??''))return missing;
    const title='**'+ar(home.name)+' '+home.score+' – '+away.score+' '+ar(away.name)+'**';
    if(kind==='score')return title;
    if(kind==='time'){
      const options:Intl.DateTimeFormatOptions={timeZone:'Asia/Riyadh',weekday:'long',day:'numeric',month:'long',year:'numeric'};
      if(c.timeValid!==false)Object.assign(options,{hour:'numeric',minute:'2-digit',hour12:true});
      return title+'\n\n'+new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn',options).format(date)+' بتوقيت الرياض.';
    }
    if(kind==='stats'){
      const rows=m.statistics.filter(s=>s.home!==null && s.away!==null && [s.home,s.away].every(v=>/^\d+(?:\.\d+)?%?$/.test(v??'')));
      if(!rows.length)return title+'\n\nما توفرت إحصائيات مؤكدة للفريقين.';
      const lines=rows.map(s=>{
        const format=(v:string|null)=>s.percent?v?.replace(/%$/,'')+'%':v;
        return '| '+s.label+' | '+format(s.home)+' | '+format(s.away)+' |';
      });
      return '| الإحصائية | '+ar(home.name)+' | '+ar(away.name)+' |\n|---|---|---|\n'+lines.join('\n');
    }
    const goals=m.events.filter(e=>!e.shootout && ['Goal','Penalty - Scored','Own Goal'].includes(e.englishLabel));
    if(new Set(goals.map(g=>g.id)).size!==goals.length || goals.some(g=>!g.players[0] || ![home.id,away.id].includes(g.teamId??'')) ||
       [home,away].some(t=>goals.filter(g=>g.teamId===t.id).length!==Number(t.score)))return title+'\n\n'+missingGoals;
    if(!goals.length)return 'انتهت مباراة '+ar(home.name)+' و'+ar(away.name)+' بدون أهداف.';
    return title+'\n\n'+goals.map(g=>{
      const minute=g.minute?.replace(/['′]/g,'');
      const time=minute && /^\d+(?:\+\d+)?$/.test(minute)?'الدقيقة '+minute+' · ':'';
      const note=g.englishLabel==='Own Goal'?' (هدف عكسي)':g.englishLabel==='Penalty - Scored'?' (ركلة جزاء)':'';
      return '- '+time+'**'+ar(g.players[0])+'**'+note+' — '+ar(g.teamId===home.id?home.name:away.name);
    }).join('\n');
  } catch {return missing;}
}
