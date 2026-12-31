'use client';
import { rankingNumber } from '../../lib/match-display-ar';
import FootballTeamBadge from './FootballTeamBadge';
import {useEffect,useState} from 'react';
import {calendarYear,nextGame,type Schedule,type Fixture,type Side} from '../../lib/league-fixtures';
import {footballNameInArabic} from '../../lib/football-names-ar';

export default function LeagueFixtures({league,dark,ar,compact,open}:{
  league:string;dark:boolean;ar:boolean;compact:boolean;open:()=>void;
}){
  const t=(a:string,b:string)=>ar?a:b;
  const [data,setData]=useState<Schedule>();
  const [error,setError]=useState(false);
  const [reload,setReload]=useState(0);
  const [mode,setMode]=useState<'round'|'date'>('round');
  const [chosen,choose]=useState('');
  const [club,setClub]=useState('');
  useEffect(()=>{
    const ctrl=new AbortController();
    setError(false);
    fetch('/api/league-fixtures?league='+encodeURIComponent(league),{signal:ctrl.signal})
      .then(r=>{if(!r.ok)throw Error();return r.json()})
      .then((d:Schedule)=>{if(!ctrl.signal.aborted)setData(d)})
      .catch(()=>{if(!ctrl.signal.aborted)setError(true)});
    return ()=>ctrl.abort();
  },[league,reload]);
  useEffect(()=>{
    if(league!=='ksa.1')return;
    const tick=()=>{if(!document.hidden)setReload(n=>n+1)};
    const timer=setInterval(tick,90000);
    document.addEventListener('visibilitychange',tick);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)};
  },[league]);
  const shell='rounded-2xl border overflow-hidden '+(dark?'border-emerald-800/60 bg-[#121f1b] text-white':'border-emerald-200 bg-white text-slate-900');
  if(error||!data?.games.length)return <div className={shell+' p-3 text-xs'} role="status">
    {error?<>{t('تعذّر تحميل المباريات.','Fixtures unavailable.')} <button type="button" className="underline" onClick={()=>setReload(n=>n+1)}>{t('إعادة المحاولة','Retry')}</button></>:t('جارٍ جلب مباريات الدوري…','Loading fixtures…')}</div>;
  const now=Date.now();
  const dayKey=(g:Fixture)=>new Date(g.time+10800000).toISOString().slice(0,10);
  const fmt=(time:number,opts:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat(ar?'ar-SA-u-ca-gregory-nu-arab':'en-GB',{...opts,timeZone:'Asia/Riyadh'}).format(time);
  const dateLabel=(g:Fixture)=>fmt(g.time,{weekday:'long',day:'numeric',month:'long'});
  const labels=new Map(data.games.flatMap(g=>[g.home,g.away]).map(s=>[s.name,s.arabic] as const));
  const name=(s:string)=>ar?labels.get(s)||footballNameInArabic(s)||s:s;
  const clubs=[...new Set(data.games.flatMap(g=>[g.home.name,g.away.name]))].sort((a,b)=>name(a).localeCompare(name(b)));
  const games=data.games.filter(g=>!club||g.home.name===club||g.away.name===club);
  const next=nextGame(games,now);
  if(!next)return null;
  const numbered=games.some(g=>g.round!==null);
  const rounds=numbered&&mode==='round';
  const key=(g:Fixture)=>rounds&&g.round!==null?(g.phase?g.phase+' · ':'')+g.round:dayKey(g);
  const keys=[...new Set(games.map(key))];
  if(rounds&&games.every(g=>!g.phase&&g.round!==null)) keys.sort((a,b)=>Number(a)-Number(b));
  const active=keys.includes(chosen)?chosen:key(next);
  const index=keys.indexOf(active);
  const group=games.filter(g=>key(g)===active);
  const label=(k:string)=>rounds&&!/^\d{4}-/.test(k)?t('الجولة ','Round ')+rankingNumber(k,ar):dateLabel(games.find(g=>key(g)===k)!);
  const upcoming=next.time>=now||next.state==='live';
  const heading=next.state==='live'?t('مباشر الآن','Live now'):upcoming?t('المباراة القادمة','Next match'):t('آخر مباراة متاحة','Last available match');
  const field='min-w-0 rounded-xl border border-emerald-600/30 px-2 py-2 font-bold text-xs '+(dark?'bg-[#192823]':'bg-white');
  function side(s:Side,home:boolean){
    return <div className={'flex min-w-0 items-center gap-1.5 '+(home?'justify-end text-end':'flex-row-reverse justify-end text-start')}>
      <bdi className="text-xs font-bold break-words min-w-0">{name(s.name)}</bdi>
      <FootballTeamBadge name={name(s.name)} logo={s.logo} size={26}/>
    </div>;
  }
  function row(g:Fixture){
    const status=g.state==='postponed'?t('مؤجلة','Postponed'):g.state==='cancelled'?t('ملغاة','Cancelled'):
      g.state==='tbd'?t('غير محدد','TBD'):g.state==='live'?t('مباشر','Live'):g.state==='final'?t('انتهت','FT'):
      g.time<now?t('بانتظار التحديث','Awaiting update'):'';
    return <div key={g.id} className="grid grid-cols-[1fr_4.5rem_1fr] items-center gap-1 py-3 px-2 border-t border-emerald-600/15">
      {side(g.home,true)}
      <div className="text-center">
        <bdi dir="ltr" className="font-bold tabular-nums text-sm">{g.score?rankingNumber(g.score,ar):(!status?fmt(g.time,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}):'')}</bdi>
        {status&&<div className={'text-[10px] '+(g.state==='live'?'text-emerald-500':'opacity-70')}>{status}</div>}
      </div>
      {side(g.away,false)}
    </div>;
  }
  return <section className={shell}>
    <div className="flex items-center justify-between gap-2 px-3 py-2">
      <div className="font-bold text-xs">{compact?(rounds&&next.round!==null&&upcoming&&next.state!=='live'?t('الجولة القادمة','Next round')+' · '+rankingNumber(active,ar):heading+(rounds?' · '+label(active):'')):t('مباريات الدوري','League matches')}</div>
      {compact?<button type="button" className="rounded-lg bg-emerald-700 text-white px-3 py-2 text-xs font-bold" onClick={open}>{rounds?t('عرض الجولة','View round'):t('كل المباريات','All matches')}</button>:
      <button type="button" className="text-xs font-bold underline underline-offset-4" onClick={()=>{setClub('');choose('');setMode('round')}}>{upcoming&&numbered&&next.round!==null?t('الجولة القادمة','Next round'):heading}</button>}
    </div>
    {!compact&&<div className="px-2 pb-2 space-y-2">
      <div className="flex gap-1">
        {numbered&&<button type="button" className={field} aria-pressed={rounds} style={rounds?{background:'#047857',color:'white'}:{}} onClick={()=>{setMode('round');choose('')}}>{t('الجولة','Round')}</button>}
        <button type="button" className={field} aria-pressed={!rounds} style={!rounds?{background:'#047857',color:'white'}:{}} onClick={()=>{setMode('date');choose('')}}>{t('التاريخ','Date')}</button>
        <select aria-label={t('الفريق','Team')} value={club} className={field+' flex-1'} onChange={e=>{setClub(e.target.value);choose('')}}>
          <option value="">{t('كل الفرق','All teams')}</option>{clubs.map(c=><option key={c} value={c}>{name(c)}</option>)}
        </select>
      </div>
      <div className="flex gap-1">
        <button type="button" className={field+' disabled:opacity-30'} disabled={!index} onClick={()=>choose(keys[index-1])}>{t('السابق','Prev')}</button>
        <select className={field+' flex-1 text-center'} aria-label={rounds?t('اختر الجولة','Select round'):t('اختر التاريخ','Select date')} value={active} onChange={e=>choose(e.target.value)}>
          {keys.map(k=><option key={k} value={k}>{label(k)}</option>)}
        </select>
        <button type="button" className={field+' disabled:opacity-30'} disabled={index===keys.length-1} onClick={()=>choose(keys[index+1])}>{t('التالي','Next')}</button>
      </div>
      {!numbered&&<p className="text-xs opacity-75">{t('أرقام الجولات غير متاحة من المصدر. المباريات مرتبة حسب التاريخ.','Round numbers unavailable. Showing match dates.')}</p>}
    </div>}
    {data.partial&&<p className="px-3 text-xs">{t('التغطية جزئية وقد تنقص بعض المباريات أو الجولات.','Partial coverage. Some matches or rounds may be missing.')}</p>}
    {data.snapshot&&!!data.refreshedCount&&<p className="px-3 pb-2 text-[11px]">{t('تحديث تلقائي للمباريات القريبة · بقية المواعيد من الجدول المحفوظ','Nearby fixtures refresh automatically. Other dates use the saved calendar.')}</p>}
    {data.snapshot&&!data.refreshedCount&&<p className="px-3 pb-2 text-[11px] opacity-75">{t('جدول محفوظ في ٢٦ ديسمبر ٢٠٢٦ · المواعيد قابلة للتغيير','Saved 26 Dec 2026 · Dates subject to change')}</p>}
    <div aria-live="polite">{(compact?[next]:group).map((g,i)=><div key={g.id}>
      {(i===0||dayKey(group[i-1])!==dayKey(g))&&<div className="bg-emerald-600/10 text-xs font-bold px-3 py-2">{dateLabel(g)}</div>}
      {row(g)}
    </div>)}</div>
    <div className="px-3 pb-2 text-[11px] opacity-75">{t('توقيت الرياض','Riyadh time')} · <bdi dir="ltr">{data.source} · {rankingNumber(data.season,ar)}{!calendarYear(league)&&'/'+rankingNumber(String(data.season+1).slice(-2),ar)}</bdi></div>
  </section>;
}
