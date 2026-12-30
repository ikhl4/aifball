'use client';
import {useState} from 'react';

// Only try URLs supplied for this entry. A network failure should not leave
// a broken image, hide the other asset or affect the next competition.
export default function RankingMedia({name, photo, logo, alternateLogo, driver = false}:{
  name:string; photo?:string|null; logo?:string|null; alternateLogo?:string|null; driver?:boolean;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const portrait = photo && !failed.includes(photo) ? photo : null;
  const badge = [logo, alternateLogo].find(src => src && !failed.includes(src));
  const fail = (src:string) => setFailed(old => old.includes(src) ? old : [...old,src]);
  const initials = name.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('');
  return <span aria-hidden="true" className="relative inline-grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-600/10 text-[10px] font-bold text-emerald-600 dark:text-emerald-300">
    {portrait && <img key={portrait} alt="" loading="lazy" decoding="async" src={portrait}
      className={'h-8 w-8 rounded-full object-cover '+(driver?'object-top':'object-center')}
      onError={()=>fail(portrait)}/>}
    {badge && <img key={badge} alt="" loading="lazy" decoding="async" src={badge}
      className={portrait ? 'absolute -bottom-0.5 -end-1 h-4 w-4 rounded-full bg-white object-contain p-px shadow-sm' :
        'h-7 w-7 rounded-full object-contain '+(logo?.includes('logowhite.webp')?'bg-slate-800 p-1':'')}
      onError={()=>fail(badge)}/>}
    {!portrait && !badge && (initials || '—')}
  </span>;
}
