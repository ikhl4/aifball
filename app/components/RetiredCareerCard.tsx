'use client';
import {useState} from 'react';
import FootballTeamBadge from './FootballTeamBadge';
import {careerStats} from '../../lib/retired-career';
import {footballDisplayName} from '../../lib/match-display-ar';
export default function RetiredCareerCard({attrs,language,isDark}:{attrs:Record<string,string>;language:'ar'|'en';isDark:boolean}){
 const ar=language==='ar',t=(a:string,b:string)=>ar?a:b;
 const [failed,setFailed]=useState(false);
 const safe=(v?:string)=>{try{const u=new URL(v||'');return u.protocol==='https:'&&!u.username&&!u.password?u.href:undefined;}catch{return undefined;}};
 if(attrs.kind==='intro')return <div className="flex items-center gap-4 my-4"><div className="shrink-0">{safe(attrs.image)&&!failed&&<img src={safe(attrs.image)} alt={attrs.name} onError={()=>setFailed(true)} className="w-20 h-24 rounded-xl object-cover" referrerPolicy="no-referrer"/>}</div><div className="min-w-0"><h2 className="text-xl font-bold">{attrs.name}</h2><div className="text-sm opacity-70">{attrs.nationality} · {attrs.position}</div><div className="text-xs opacity-70">{t('لاعب معتزل','Retired player')}</div></div></div>;
 const stats=careerStats(attrs);
 const name=footballDisplayName(attrs.name||'',language);
 if(!name)return null;
 return <section className={`my-2 rounded-xl border p-3 ${isDark?'border-white/15 bg-white/5':'border-gray-200 bg-white'}`} dir={ar?'rtl':'ltr'}>
 <div className="flex items-center gap-2 mb-3">{attrs.kind!=='total'&&<FootballTeamBadge name={attrs.name} logo={safe(attrs.logo)} size={32}/>}<div className="flex-1 min-w-0"><div className="font-bold break-words">{name}</div><div className="text-xs opacity-70">{attrs.period} {attrs.scope}</div></div></div>
 <div className="grid grid-cols-4 gap-1 text-center">{[[t('المباريات','Apps'),stats.matches],[t('الأهداف','Goals'),stats.goals],[t('الصناعات','Assists'),stats.assists],[t('المساهمات','G+A'),stats.contributions]].map(([label,value],i)=><div key={i} className="min-w-0"><div className="font-bold text-lg text-emerald-500 tabular-nums">{value??'—'}</div><div className="text-[10px] sm:text-xs opacity-70">{label}</div></div>)}</div>
 {attrs.honours&&<p className="text-xs mt-2">{attrs.honours}</p>}
 {stats.source&&<a href={stats.source} target="_blank" rel="noopener noreferrer" className="text-[10px] underline opacity-60">{t('المصدر','Source')}</a>}
 </section>;
}
