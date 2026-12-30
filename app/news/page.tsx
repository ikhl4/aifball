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
  prev:'m9 5 7 7-7 7', next:'m15 5-7 7 7 7',pause:'M8 5v14M16 5v14',play:'M6 4v16l13-8Z',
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

function StoryCard({story,lead,saved,toggle,now,onFailure}:{onFailure?:()=>void;story:Story;lead:boolean;saved:boolean;toggle:()=>void;now:number}) {
  const [failed,setFailed]=useState('');
  const src=story.images[0];
  const photo=!!src && failed!==src;
  const label=saved?'إزالة الخبر من المحفوظات':'حفظ الخبر';
  const Heading=lead?'h2':'h3';
  return <article className={lead?styles.lead:styles.item}>
    <a href={story.url} target="_blank" rel="noopener noreferrer" className={styles.article} aria-label={story.text+'، قراءة الخبر لدى '+story.author}>
      {(photo||!lead) && <div className={styles.thumb}>
        {photo?<img src={src} alt="" loading={lead?'eager':'lazy'} referrerPolicy="no-referrer" decoding="async" onError={()=>{setFailed(src);onFailure?.();}} />:<Icon name="news"/>}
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

function Highlights({stories,render,exclude}:{stories:Story[];render:(s:Story,lead:boolean,onFailure:()=>void)=>React.ReactNode;exclude:(url:string)=>void}) {
  const [selected,select]=useState('');
  const [paused,pause]=useState(false);
  const [reduced,reduce]=useState(false);
  const [hover,hovering]=useState(false);
  const [held,hold]=useState(false);
  const [inactive,hide]=useState(false);
  const [offscreen,outside]=useState(false);
  const [direction,turn]=useState(1);
  const root=useRef<HTMLDivElement>(null);
  const start=useRef<{x:number;y:number;id:number}|null>(null);
  const swiped=useRef(false);
  const count=stories.length;
  const index=Math.max(0,stories.findIndex(s=>s.id===selected));
  const next=stories[(index+1)%count].id;
  const running=count>1&&!paused&&!reduced&&!hover&&!held&&!inactive&&!offscreen;
  useEffect(()=>{
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync=()=>{reduce(motion.matches);hide(document.hidden);};
    sync();
    motion.addEventListener('change',sync);
    document.addEventListener('visibilitychange',sync);
    const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(([entry])=>outside(entry.intersectionRatio<.35),{threshold:.35});
    if(root.current)observer?.observe(root.current);
    return ()=>{observer?.disconnect();motion.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync);};
  },[]);
  useEffect(()=>{
    if(!running)return;
    const timer=setTimeout(()=>{turn(1);select(next);},6500);
    return ()=>clearTimeout(timer);
  },[running,next]);
  function move(step:number){
    turn(Math.sign(step));
    select(stories[(index+step+count)%count].id);
  }
  return <div ref={root} className={styles.reel} role="region" aria-label="أبرز الأخبار بالصور"
    data-direction={direction} data-running={running}
    onMouseEnter={()=>{if(matchMedia('(hover:hover)').matches)hovering(true);}}
    onMouseLeave={()=>hovering(false)}
    onFocus={e=>{if(e.target.matches(':focus-visible'))pause(true);}}
    onKeyDown={e=>{
      if(count<2 || !['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();
      move(e.key==='ArrowLeft'?1:-1);
    }}>
    <div className={styles.stack} aria-live={running?'off':'polite'}
      onPointerDown={e=>{
        if(!e.isPrimary||e.button!==0)return;
        swiped.current=false;
        if(count<2||(e.target as HTMLElement).closest('button'))return;
        start.current={x:e.clientX,y:e.clientY,id:e.pointerId};hold(true);
      }}
      onPointerMove={e=>{
        const p=start.current;
        if(!p||p.id!==e.pointerId)return;
        const x=e.clientX-p.x;
        if(Math.abs(x)>10 && Math.abs(x)>Math.abs(e.clientY-p.y)){
          swiped.current=true;e.currentTarget.setPointerCapture(e.pointerId);
        }
      }}
      onPointerCancel={()=>{start.current=null;hold(false);}}
      onPointerLeave={()=>{if(!swiped.current){start.current=null;hold(false);}}}
      onPointerUp={e=>{
        const p=start.current;
        start.current=null;hold(false);
        if(!p||p.id!==e.pointerId)return;
        const x=e.clientX-p.x;
        if(Math.abs(x)>32&&Math.abs(x)>Math.abs(e.clientY-p.y)){
          swiped.current=true;move(x>0?1:-1);
        }
      }}
      onClickCapture={e=>{if(swiped.current&&e.detail){e.preventDefault();e.stopPropagation();swiped.current=false;}}}
      onDragStart={e=>e.preventDefault()}>
      {stories.map((story,i)=><div key={story.id} className={styles.slide} aria-hidden={i!==index}>
        {render(story,true,()=>exclude(story.images[0]))}
      </div>)}
    </div>
    {count>1 && <div className={styles.controls}>
      <button type="button" aria-label="الخبر السابق" onClick={()=>move(-1)}><Icon name="prev"/></button>
      <div className={styles.steps}>{stories.map((s,i)=><button type="button" key={s.id}
        aria-label={'الخبر '+digits(i+1)+' من '+digits(count)} aria-current={i===index} onClick={()=>{if(i!==index)move(i-index);}}><span/></button>)}</div>
      <button type="button" aria-label="الخبر التالي" onClick={()=>move(1)}><Icon name="next"/></button>
      {!reduced&&<button type="button" aria-label={paused?'تشغيل العرض التلقائي':'إيقاف العرض التلقائي'} onClick={()=>pause(!paused)}><Icon name={paused?'play':'pause'} fill={paused}/></button>}
    </div>}
  </div>;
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
          setFeed(data);setBroken([]);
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
  const [broken,setBroken]=useState<string[]>([]);
  const pictures=new Set(broken);
  const highlights:Story[]=[];
  if(!savedOnly&&!query.trim()){
    for(const story of visible){
      const src=story.images[0];
      if(!src||pictures.has(src)||story.text.length>110)continue;
      pictures.add(src);
      highlights.push(story);
      if(highlights.length===5)break;
    }
  }
  const rows=visible.filter(s=>!highlights.includes(s));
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
  function storyCard(s:Story,lead=false,onFailure?:()=>void) {
    return <StoryCard onFailure={onFailure} key={s.id} story={s} lead={lead} saved={saved.some(p=>p.id===s.id)} toggle={()=>toggle(s)} now={now}/>;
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
          {highlights.length>0 && <Highlights key={section} stories={highlights} render={storyCard}
            exclude={src=>setBroken(items=>items.includes(src)?items:[...items,src])}/>}
          {rows.length>0 && <>
            <div className={styles.line}>
              <h2>{query.trim()?'نتائج البحث':savedOnly?'قائمة القراءة':'آخر الأخبار'}</h2>
              <span aria-live="polite">{query.trim()||savedOnly?digits(rows.length)+' خبر':'آخر ٢٤ ساعة'}</span>
            </div>
            <div key={section} className={styles.list}>{rows.slice(0,count).map(s=>storyCard(s))}</div>
            {rows.length>count && <button type="button" className={styles.more} onClick={()=>setCount(c=>c+pageSize)}>عرض المزيد</button>}
          </>}
          <footer>العناوين من ناشريها، وفتح الخبر ينقلك إلى المصدر. أخبار الانتقالات قد لا تكون مؤكدة رسميًا.</footer>
        </section>}
    </div>
  </main>;
}
