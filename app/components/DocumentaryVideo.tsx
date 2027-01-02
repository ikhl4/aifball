'use client';
import { useState } from 'react';
import { youtubeVideoId } from '../../lib/summary-presentation';

export default function DocumentaryVideo({ attrs }: { attrs: Record<string, string> }) {
  const [active, setActive] = useState('');
  const id = youtubeVideoId(attrs.url || '');
  if (!id || attrs.verified !== 'true' || !attrs.title || !attrs.channel) return null;
  const watch = 'https://www.youtube.com/watch?v=' + id;
  const preview = <>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover opacity-85" src={'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg'} />
    <span className="relative grid place-items-center w-14 h-10 bg-red-600 rounded-xl text-white shadow-md">
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M5 2L18 10L5 18Z"/></svg>
    </span>
    {attrs.duration && <span dir="ltr" className="absolute bottom-2 right-2 bg-black/80 text-white text-xs px-2 py-1 rounded tabular-nums">{attrs.duration}</span>}
  </>;
  const media='relative grid place-items-center aspect-video w-full bg-black';
  return <section dir="rtl" aria-label="فيديو القصة" className="my-4 max-w-md w-full overflow-hidden rounded-2xl border border-emerald-600/25 bg-emerald-500/5">
    {active === id ?
      <iframe className="aspect-video w-full" title={attrs.title} src={'https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0'} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
      : attrs.embed==='true' ?
        <button type="button" className={media} aria-label="تشغيل الفيديو داخل المحادثة" onClick={()=>setActive(id)}>{preview}</button>
        : <a className={media} href={watch} target="_blank" rel="noopener noreferrer" aria-label="شاهد المقطع على يوتيوب">{preview}</a>}
    <div className="p-3">
      <h3 dir="auto" className="text-start text-base font-bold leading-snug break-words">{attrs.title}</h3>
      <div className="mt-2 flex items-center justify-between flex-wrap gap-2 text-sm">
        <bdi className="min-w-0 break-words opacity-80">{attrs.channel}</bdi>
        <a href={watch} target="_blank" rel="noopener noreferrer" className="font-bold underline underline-offset-4 decoration-emerald-500">فتح في يوتيوب ↗</a>
      </div>
    </div>
  </section>;
}
