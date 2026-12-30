'use client';

import { useEffect, useState } from 'react';
import { games, positions, states, suggestions, type Board, type Game, type Player } from '../../lib/fantasy';
import type { Story } from '../../lib/football-news';
import s from './fantasy.module.css';

const tabs=['الترشيحات','النقاط','الغيابات','الأخبار','متابعتي'];
const number=(n:number|null)=>n===null?'—':n.toLocaleString('ar-EG',{maximumFractionDigits:1});
const clock=(d:string)=>Number.isFinite(Date.parse(d))?new Date(d).toLocaleString('ar-EG',{timeZone:'Asia/Riyadh',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'—';
const normalize=(q:string)=>q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064B-\u065F.]/g,'').replace(/[أإآ]/g,'ا').trim();
const flags:Player['status'][]=['injured','suspended','doubtful','out'];

export default function Fantasy(){
  const [game,setGame]=useState<Game>('ksa');
  const [dark,setDark]=useState(false);
  useEffect(()=>{
    try {
      const theme=localStorage.getItem('aifball_theme');
      setDark(theme==='dark'||(theme!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches));
    } catch {}
  },[]);
  return <main className={s.page} dir="rtl" data-dark={dark}>
    <div className={s.inner}>
      <header><a href="/" aria-label="العودة إلى فوتبلاي">→ فوتبلاي</a><h1>مركز الفانتازي</h1>
        <a href={games[game][2]} target="_blank" rel="noreferrer">اللعبة ↖</a></header>
      <nav aria-label="الدوري">{(['ksa','eng','esp'] as const).map(g=>
        <button key={g} aria-pressed={g===game} onClick={()=>setGame(g)}>{games[g][0]}</button>)}</nav>
      <League key={game} game={game}/>
    </div>
  </main>
}

function League({game}:{game:Game}){
  const [data,setData]=useState<Board>();
  const [error,setError]=useState(false);
  const [reload,setReload]=useState(0);
  const [busy,setBusy]=useState(true);
  const [stories,setStories]=useState<Story[]>();
  const [newsError,setNewsError]=useState(false);
  const [tab,setTab]=useState(0);
  const [round,setRound]=useState(false);
  const [status,setStatus]=useState('');
  const [query,setQuery]=useState('');
  const [pos,setPos]=useState(0);
  const [limit,setLimit]=useState(12);
  const [expanded,setExpanded]=useState('');
  const [saved,setSaved]=useState<string[]>([]);
  const key='aifball-fantasy-'+game;
  useEffect(()=>{
    try { const list=JSON.parse(localStorage.getItem(key)||'[]'); if(Array.isArray(list)) setSaved(list); } catch {}
  },[key]);
  function toggle(id:string){
    const next=saved.includes(id)?saved.filter(v=>v!==id):[...saved,id];
    setSaved(next);
    try { localStorage.setItem(key,JSON.stringify(next)); } catch {}
  }
  const url='/api/fantasy?league='+game;
  useEffect(()=>{
    const c=new AbortController();
    setBusy(true);
    setError(false);
    fetch(url,{signal:c.signal,cache:'no-store'}).then(r=>{
      if(!r.ok) throw Error();
      return r.json();
    }).then(b=>{if(!c.signal.aborted)setData(b)}).catch(()=>{if(!c.signal.aborted)setError(true)})
      .finally(()=>{if(!c.signal.aborted)setBusy(false)});
    return ()=>c.abort();
  },[url,reload]);
  useEffect(()=>{
    if(tab!==3)return;
    const c=new AbortController();
    setNewsError(false);
    setStories(undefined);
    fetch(url+'&news=1',{signal:c.signal}).then(r=>{
      if(!r.ok)throw Error();
      return r.json();
    }).then(list=>{if(!c.signal.aborted)setStories(list)}).catch(()=>{if(!c.signal.aborted)setNewsError(true)});
    return ()=>c.abort();
  },[url,tab,reload]);
  function select(i:number){
    setTab(i);setQuery('');setStatus('');setPos(0);setLimit(12);setExpanded('');
  }
  const players=data?.players||[];
  const picks=suggestions(players);
  const top=picks[0];
  const metric=(p:Player)=>round?p.round:p.total;
  const byScore=(a:Player,b:Player)=>b.total-a.total;
  const alerts=players.filter(p=>flags.includes(p.status)).sort(byScore);
  const reports=players.filter(p=>p.news && p.date && Date.parse(p.date)>Date.now()-7*86400000)
    .sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,12);
  const rows=(tab===0?picks:tab===1?players.filter(p=>metric(p)!==null).sort((a,b)=>Number(metric(b))-Number(metric(a))||byScore(a,b)):
    tab===2?alerts.filter(p=>!status||p.status===status):players.filter(p=>saved.includes(p.id)))
    .filter(p=>(!pos||p.pos===pos)&&normalize(p.name+' '+p.original+' '+p.team).includes(normalize(query)));
  const danger=saved.filter(id=>alerts.some(p=>p.id===id)).length;
  const formTitle=game==='esp'?'متوسط آخر ٣ جولات':'مؤشر المستوى في اللعبة';
  return <>
    <div className={s.meta}><span>{games[game][1]} · {data?'تحديث '+clock(data.updated):busy?'جارٍ جلب البيانات…':'تعذّر الاتصال'}</span>
      <button disabled={busy} onClick={()=>setReload(v=>v+1)}>{busy?'…':'↻ تحديث'}</button></div>
    {error&&<p role="alert">{data?'تعذّر التحديث. الظاهر آخر بيانات جلبناها.':'تعذّر جلب بيانات اللعبة. جرّب تحديث أو افتح اللعبة الرسمية.'}</p>}
    {data&&<section className={s.hero}>
      <div className={s.pitch} aria-hidden="true"><span>★</span></div>
      <small>{data.next?'الجولة '+number(data.next):'ملخص الموسم'} {data.deadline&&' · الإغلاق '+clock(data.deadline)+' بتوقيت الرياض'}</small>
      {top&&data.next?<><h2>ترشيح الجولة · <bdi>{top.name}</bdi></h2>
        <p>{top.team} · {positions[top.pos]} · {formTitle} {number(top.form)}</p></>:<h2>حصيلة الموسم</h2>}
      <div className={s.stats}>{(['injured','suspended','doubtful'] as const).map(f=>
        <button key={f} onClick={()=>{select(2);setStatus(f)}}><b>{number(alerts.filter(p=>p.status===f).length)}</b> {f==='injured'?'إصابات':f==='suspended'?'إيقافات':'محل شك'}</button>)}</div>
    </section>}
    <div className={s.tabs}>{tabs.map((t,i)=><button key={t} aria-pressed={tab===i} onClick={()=>select(i)}>{t}{i===4&&danger>0?' •':''}</button>)}</div>
    {tab===3?<section>
      <h3>أخبار اللاعبين · آخر ٢٤ ساعة</h3>
      <p>تقارير صحفية قد تتغيّر. راجع تبويب الغيابات لمعرفة حالة اللاعب في اللعبة.</p>
      {stories?.map(st=><a key={st.url} href={st.url} target="_blank" rel="noreferrer" className={s.story}>
        <small>{st.author} · {clock(st.publishedAt)}</small>{st.text} ↖</a>)}
      <p>{newsError?'تعذّر جلب الأخبار.':!stories?'جارٍ جلب الأخبار…':!stories.length?'لا توجد أخبار حديثة مطابقة.':''}</p>
      {!!reports.length&&<h3>تحديثات اللعبة خلال أسبوع</h3>}
      {reports.map(p=><article className={s.story} key={p.id}><small>{clock(p.date)} · {p.team}</small><bdi>{p.name}</bdi> · {p.news}</article>)}
    </section>:data&&<>
      {tab===0&&<p>نرشّح المتاحين حسب {formTitle}، ثم نقاط الموسم. المشاركة الأساسية غير مضمونة.</p>}
      {tab===1&&<nav><button aria-pressed={!round} onClick={()=>setRound(false)}>الموسم</button>
        <button aria-pressed={round} disabled={!data.week} onClick={()=>setRound(true)}>الجولة {number(data.week)}</button></nav>}
      {tab===2&&<div className={s.tabs}>{['',...flags].map(f=><button key={f} aria-pressed={status===f} onClick={()=>setStatus(f)}>{f?states[f as Player['status']]:'الكل'}</button>)}</div>}
      {tab===4&&<p>{danger?'راجع حالة '+number(danger)+' من لاعبيك قبل الجولة.':'اضغط ☆ بجوار اللاعب لمتابعته على هذا الجهاز.'}</p>}
      <div className={s.filters}>
        <input type="search" placeholder="ابحث باسم اللاعب أو النادي" aria-label="بحث" value={query} onChange={e=>setQuery(e.target.value)}/>
        <select aria-label="المركز" value={pos} onChange={e=>setPos(Number(e.target.value))}>{positions.map((v,i)=><option key={i} value={i}>{v}</option>)}</select>
      </div>
      <div className={s.list}>
      {rows.slice(0,limit).map((p,i)=>{
        const alt=picks.find(v=>v.pos===p.pos&&v.id!==p.id);
        const open=expanded===p.id;
        const watched=saved.includes(p.id);
        return <article key={p.id}>
          <div className={s.row}>
            <button className={s.player} aria-expanded={open} onClick={()=>setExpanded(open?'':p.id)}>
              <span className={s.rank}>{number(i+1)}</span>
              <span className={s.name}><strong><bdi>{p.name}</bdi></strong><small>{p.team} · {positions[p.pos]}</small></span>
              <span className={s.score}>{tab===0?number(p.form):number(tab===1?metric(p):p.total)}<small>{tab===0?'المستوى':'نقطة'}</small></span>
              {p.status!=='ok'&&<span className={s.flag} data-risk={p.status}>{states[p.status]}</span>}
            </button>
            <button className={s.star} aria-label={'متابعة '+p.name} aria-pressed={watched} onClick={()=>toggle(p.id)}>{watched?'★':'☆'}</button>
          </div>
          {open&&<div className={s.detail}>
            <strong>{states[p.status]}{p.chance!==null?' · احتمال المشاركة في الجولة القادمة '+number(p.chance)+'٪':''}</strong>
            <p><bdi>{p.original}</bdi></p>
            {p.news&&<p dir="auto">{p.news}</p>}
            <p>الموسم {number(p.total)} نقطة · الجولة {number(data.week)} · {number(p.round)} نقطة</p>
            <p>{formTitle} {number(p.form)}{p.minutes!==null?' · '+number(p.minutes)+' دقيقة':''}</p>
            {p.yellow!==null&&<p>🟨 {number(p.yellow)} إنذارات · 🟥 {number(p.red)} طرد خلال الموسم</p>}
            {alt&&<button onClick={()=>{select(0);setQuery(alt.name);setExpanded(alt.id)}}>بديل بنفس المركز · <bdi>{alt.name}</bdi> · {alt.team} ←</button>}
          </div>}
        </article>
      })}
      </div>
      {!rows.length&&<p>{tab===4&&!saved.length?'قائمتك فارغة حاليًا.':'لا توجد نتائج مطابقة.'}</p>}
      {limit<rows.length&&<button className={s.more} onClick={()=>setLimit(n=>n+20)}>عرض المزيد</button>}
    </>}
    <footer>النقاط وحالة اللاعبين من <a href={games[game][2]} target="_blank" rel="noreferrer">{games[game][1]} ↖</a> · الترشيحات من فوتبلاي. قد تتغيّر نقاط الجولة أثناء اللعب. الرمز — يعني أن المعلومة غير متاحة.</footer>
  </>
}
