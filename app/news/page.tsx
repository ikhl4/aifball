'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { isRecent, newsMatches, readBookmarks, sections, type Section, type Story } from '../../lib/football-news';
import styles from './news.module.css';

const savedKey = 'aifball_news_saved_v1';
const digits = (x:string|number) => String(x).replace(/\d/g,n=>'٠١٢٣٤٥٦٧٨٩'[Number(n)]);
const clock = new Intl.DateTimeFormat('ar-EG',{hour:'numeric', minute:'2-digit',timeZone:'Asia/Riyadh'});
const fullDate = new Intl.DateTimeFormat('ar-EG',{day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Asia/Riyadh'});
function age(iso:string,now:number) {
  const minutes = Math.max(0,Math.floor((now-Date.parse(iso))/60000));
  if(minutes<1)return 'الآن';
  if(minutes<60)return minutes===1?'قبل دقيقة':minutes===2?'قبل دقيقتين':'قبل '+digits(minutes)+(minutes<11?' دقائق':' دقيقة');
  const hours=Math.floor(minutes/60);
  if(hours<24)return hours===1?'قبل ساعة':hours===2?'قبل ساعتين':'قبل '+digits(hours)+(hours<11?' ساعات':' ساعة');
  return fullDate.format(new Date(iso));
}

const paths={
  back:'M4 12h16m-7-7 7 7-7 7',
  refresh:'M20 11a8 8 0 1 0-2 6M20 4v7h-7',
  search:'M16.5 16.5 21 21 M18.5 10.5a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  saved:'M6 3.5h12a1 1 0 0 1 1 1v17L12 17l-7 4.5v-17a1 1 0 0 1 1-1Z',
  clear:'m6 6 12 12M18 6 6 18',
  news:'M6 3h15v15a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V8h4v10a3 3 0 0 1-1 2.5M10 8h7M10 12h7M10 16h4',
  link:'M6 18 18 6M6 6h12v12',
};
function Icon({name,fill=false}:{name:keyof typeof paths;fill?:boolean}) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill={fill?'currentColor':'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}

function StoryCard({story,lead,saved,toggle,now}:{story:Story;lead:boolean;saved:boolean;toggle:()=>void;now:number}) {
  const [failed,setFailed]=useState('');
  const src=story.images[0];
  const photo=!!src && failed!==src;
  const label=saved?'إزالة الخبر من المحفوظات':'حفظ الخبر';
  const Heading=lead?'h2':'h3';
  return <article className={lead?styles.lead:styles.item}>
    <a href={story.url} target="_blank" rel="noopener noreferrer" className={styles.article} aria-label={story.text+'، قراءة الخبر لدى '+story.author}>
      {(photo||!lead) && <div className={styles.thumb}>
        {photo?<img src={src} alt="" loading={lead?'eager':'lazy'} referrerPolicy="no-referrer" decoding="async" onError={()=>setFailed(src)} />:<Icon name="news"/>}
      </div>}
      <div className={styles.copy}>
        <div className={styles.meta}>
          <span>{story.topics[0]}</span><time dateTime={story.publishedAt} title={fullDate.format(new Date(story.publishedAt))}>{age(story.publishedAt,now)}</time>
        </div>
        <Heading>{digits(story.text)}</Heading>
        <div className={styles.byline}><bdi>{story.author}</bdi><Icon name="link"/></div>
      </div>
    </a>
    <button type="button" className={styles.mark} aria-label={label+' · '+story.text} aria-pressed={saved} title={label} onClick={toggle}>
      <Icon name="saved" fill={saved}/>
    </button>
  </article>;
}

type Feed = { status:string; posts:Story[]; updatedAt:string };
const pageSize=12;
export default function WorldNewsPage() {
  const [query,setQuery]=useState('');
  const [section,setSection]=useState<Section>('الكل');
  const [savedOnly,setSavedOnly]=useState(false);
  const [saved,setSaved]=useState<Story[]>([]);
  const [count,setCount]=useState(pageSize);
  const [feed,setFeed]=useState<Feed>();
  const [failed,setFailed]=useState(false);
  const [refresh,setRefresh]=useState(0);
  const [loading,setLoading]=useState(true);
  const [now,setNow]=useState(0);
  const [storageError,setStorageError]=useState(false);
  const input=useRef<HTMLInputElement>(null);

  useEffect(()=>{
    try {setSaved(readBookmarks(localStorage.getItem(savedKey)));}catch{setStorageError(true);}
    const tick=()=>setNow(Date.now());
    tick();
    const timer=setInterval(tick,60000);
    document.addEventListener('visibilitychange',tick);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);};
  },[]);
  useEffect(()=>{
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),14000);
    let active=true;
    setLoading(true);
    fetch('/api/football-news?category=world'+(refresh?'&refresh=1':''),{signal:controller.signal,cache:'no-store'})
      .then(async response=>{
        if(!response.ok)throw new Error();
        const data=await response.json() as Feed;
        if(!Array.isArray(data.posts)||data.status==='upstream_unavailable'||
           !Number.isFinite(Date.parse(data.updatedAt)))throw new Error();
        if(active){
          setFeed(data);
          setFailed(false);
          setNow(Date.now());
        }
      })
      .catch(()=>{if(active)setFailed(true);})
      .finally(()=>{clearTimeout(timeout);if(active)setLoading(false);});
    return ()=>{active=false;controller.abort();clearTimeout(timeout);};
  },[refresh]);

  const visible=useMemo(()=>{
    const list=savedOnly?saved:(feed?.posts||[]).filter(p=>isRecent(p.publishedAt,now));
    return list.filter(p=>newsMatches(p,query,section));
  },[feed,savedOnly,saved,query,section,now]);
  // Keep the timeline chronological. Feature a photo from the most recent six hours, never a stale lead.
  const feature=!savedOnly&&!query.trim()?visible.find(s=>s.images.length && now-Date.parse(s.publishedAt)<=6*3600000):undefined;
  const rows=visible.filter(s=>s!==feature);
  const filtered=!!query.trim()||section!=='الكل';
  const reset=()=>{setQuery('');setSection('الكل');setCount(pageSize);};
  const refreshFeed=()=>setRefresh(x=>x+1);
  const hardError=failed&&!feed&&!savedOnly;
  const loadingFirst=!feed&&loading&&!savedOnly;
  function toggle(story:Story) {
    const next=saved.some(p=>p.id===story.id)?saved.filter(p=>p.id!==story.id):[story,...saved].slice(0,50);
    setSaved(next);
    try{localStorage.setItem(savedKey,JSON.stringify(next));setStorageError(false);}catch{setStorageError(true);}
  }
  function storyCard(s:Story,lead=false) {
    return <StoryCard key={s.id} story={s} lead={lead} saved={saved.some(p=>p.id===s.id)} toggle={()=>toggle(s)} now={now}/>;
  }

  return <main className={styles.page} lang="ar" dir="rtl">
    <div className={styles.inner}>
      <header className={styles.bar}>
        <Link href="/" className={styles.action} aria-label="العودة إلى فوتبلاي" title="العودة إلى فوتبلاي"><Icon name="back"/></Link>
        <div className={styles.heading}>
          <h1>{savedOnly?'الأخبار المحفوظة':'أخبار كرة القدم'}</h1>
          <span role="status">{savedOnly?'آخر ٥٠ خبرًا تحفظها على جهازك':loading?'جارٍ التحديث…':feed?'آخر تحديث '+clock.format(new Date(feed.updatedAt)):'تعذّر التحديث'}</span>
        </div>
        <button className={styles.action} type="button" onClick={()=>{setSavedOnly(!savedOnly);reset();}} aria-label={savedOnly?'العودة إلى كل الأخبار':'الأخبار المحفوظة'} aria-pressed={savedOnly}>
          <Icon name={savedOnly?'news':'saved'}/>
        </button>
        {!savedOnly && <button className={styles.action} type="button" aria-label="تحديث الأخبار" title="تحديث الأخبار" onClick={refreshFeed} disabled={loading}><Icon name="refresh"/></button>}
      </header>
      <div className={styles.search}>
        <Icon name="search"/>
        <input type="search" dir="auto" ref={input} value={query} onChange={e=>{setQuery(e.target.value);setCount(pageSize);}}
          aria-label="ابحث في الأخبار" placeholder="ابحث عن فريق، لاعب أو مصدر…" maxLength={90} />
        {query && <button type="button" aria-label="مسح البحث" onClick={()=>{setQuery('');setCount(pageSize);input.current?.focus();}}><Icon name="clear"/></button>}
      </div>
      <div role="group" className={styles.tabs} aria-label="تصنيف الأخبار">
        {sections.map(topic=><button type="button" key={topic} aria-pressed={topic===section} onClick={e=>{
          setSection(topic);setCount(pageSize);e.currentTarget.scrollIntoView({block:'nearest',inline:'nearest'});
        }}>{topic}</button>)}
      </div>
      {storageError && <p role="status" className={styles.notice}>تعذّر حفظ التغييرات على الجهاز. المحفوظات متاحة مؤقتًا هنا.</p>}
      {!savedOnly && !loading && (feed?.status==='partial'||failed) && !hardError &&
        <p className={styles.notice} role="status">{failed?'تعذّر التحديث. نعرض آخر أخبار متاحة خلال ٢٤ ساعة.':'بعض المصادر غير متاحة حاليًا.'} <button type="button" onClick={refreshFeed}>إعادة المحاولة</button></p>}
      {loadingFirst ? <div className={styles.skeleton} aria-label="تحميل الأخبار"><div/><div/><div/></div> :
        hardError ? <div role="alert" className={styles.empty}>تعذّر تحميل الأخبار حاليًا.<button type="button" onClick={refreshFeed}>إعادة المحاولة</button></div> :
        !visible.length ? <div role="status" className={styles.empty}>
          {filtered?'ما لقينا أخبار تطابق بحثك في هذا القسم.':savedOnly?'ما حفظت أي خبر بعد. اضغط علامة الحفظ بجانب الخبر للرجوع له هنا.':'لا توجد أخبار جديدة خلال آخر ٢٤ ساعة.'}
          {filtered?<button type="button" onClick={reset}>عرض الكل</button>:savedOnly?<button type="button" onClick={()=>setSavedOnly(false)}>تصفّح الأخبار</button>:<button type="button" onClick={refreshFeed} disabled={loading}>تحديث الأخبار</button>}
        </div> :
        <section aria-label={savedOnly?'الأخبار المحفوظة':'أخبار آخر ٢٤ ساعة'} aria-busy={loading}>
          {feature && storyCard(feature,true)}
          {rows.length>0 && <>
            <div className={styles.line}>
              <h2>{query.trim()?'نتائج البحث':savedOnly?'قائمة القراءة':'آخر الأخبار'}</h2>
              <span aria-live="polite">{query.trim()||savedOnly?digits(rows.length)+' خبر':'آخر ٢٤ ساعة'}</span>
            </div>
            <div className={styles.list}>{rows.slice(0,count).map(s=>storyCard(s))}</div>
            {rows.length>count && <button type="button" className={styles.more} onClick={()=>setCount(c=>c+pageSize)}>عرض المزيد</button>}
          </>}
          <footer>العناوين من ناشريها، وفتح الخبر ينقلك إلى المصدر. أخبار الانتقالات قد لا تكون مؤكدة رسميًا.</footer>
        </section>}
    </div>
  </main>;
}
