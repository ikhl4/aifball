'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { lineup, shapes, games, positions, states, suggestions, type Board, type Game, type Player } from '../../lib/fantasy';
import type { Story } from '../../lib/football-news';
import s from './fantasy.module.css';

const tabs=['الترشيحات','النقاط','الغيابات','الأخبار','متابعتي','التشكيلة'];
const number=(n:number|null)=>n===null?'—':n.toLocaleString('ar-EG',{maximumFractionDigits:1});
const clock=(d:string)=>Number.isFinite(Date.parse(d))?new Date(d).toLocaleString('ar-EG',{timeZone:'Asia/Riyadh',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'—';
const normalize=(q:string)=>q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064B-\u065F.]/g,'').replace(/[أإآ]/g,'ا').trim();
const flags:Player['status'][]=['injured','suspended','doubtful','out'];

const colors:Record<string,string>={
  'الاتحاد':'#ffda48','النصر':'#ffe357','التعاون':'#ffd749','الحزم':'#f6ce58','الهلال':'#428aff','الفتح':'#48afff','الدرعية':'#ff9662',
  'الأهلي':'#36d99e','الشباب':'#ffffff','القادسية':'#ff535a','الاتفاق':'#ef5463','الفيحاء':'#ff874a','الفيصلي':'#d85776',
  'مانشستر سيتي':'#86d5ff','مانشستر يونايتد':'#ff5757','ليفربول':'#ff4157','أرسنال':'#ff5252','تشيلسي':'#437eff','نيوكاسل يونايتد':'#ffffff',
  'برشلونة':'#708aff','ريال مدريد':'#ffffff','أتلتيكو مدريد':'#ff5b65','فياريال':'#ffed58',
};
function Portrait({player}:{player:Player}){
  const [failed,setFailed]=useState('');
  const src=player.photo;
  if(!src||failed===src)return <Shirt player={player}/>;
  return <Image key={src} className={s.photo} alt="" src={src} width={48} height={48}
    onError={()=>setFailed(src)} />;
}

function Shirt({player}:{player:Player}){
  const color=player.pos===1?'#d1fa74':colors[player.team]||['#a3ecff','#ffd0a3','#f3e8ff','#80eccd'][player.pos-1];
  const stripe=player.team==='برشلونة'?'#a60b44':player.team==='النصر'?'#2464d6':'#082931';
  return <svg className={s.shirt} viewBox="0 0 48 44" aria-hidden="true">
    <path d="M16 3 8 6 1 17l8 5 4-5-1 23q12 3 24 0l-1-23 4 5 8-5L40 6l-8-3Q24 10 16 3Z" fill={color} stroke="#ffffff80"/>
    <path d="M16 3q8 15 16 0M3 15l8 5m26 0 8-5" fill="none" stroke={stripe} strokeWidth="2"/>
    <path d="M13 17 12 40l6 1V14L9 6zM35 17l1 23-5 1V15l8-9z" fill="#000" opacity=".09"/>
    <path d="M21 11h6v30h-6z" fill={stripe} opacity=".75"/>
    <path d="M29 15h4v4h-4z" fill={stripe}/>
  </svg>
}

function Squad({data,watch,toggle}:{data:Board;watch:string[];toggle:(id:string)=>void}){
  const [future,setFuture]=useState(false);
  const [shape,setShape]=useState('');
  const [active,setActive]=useState('');
  const team=lineup(data.players,future,shape);
  const selected=team?.lines.flat().find(p=>p.id===active)??team?.star;
  const digit=(x:string)=>x.split('-').map(n=>number(Number(n))).join('\u200e-\u200e');
  return <section className={s.squad}>
    <nav aria-label="نوع التشكيلة">
      <button aria-pressed={!future} onClick={()=>{setFuture(false);setActive('')}}>نجوم الجولة {number(data.week)}</button>
      <button disabled={!data.next} aria-pressed={future} onClick={()=>{setFuture(true);setActive('')}}>ترشيحات الجولة {data.next?number(data.next):'المقبلة'}</button>
    </nav>
    <div className={s.toolbar}>
      <strong>{future?'اختيارات فوتبلاي':team?number(team.points)+' نقطة · دون مضاعفة':'تشكيلة الجولة'}</strong>
      <select aria-label="خطة اللعب" dir="ltr" value={shape} onChange={e=>{setShape(e.target.value);setActive('')}}>
        <option value="">{team?digit(team.code)+' · ':''}تلقائي</option>
        {shapes.map(code=><option key={code} value={code}>{digit(code)}</option>)}
      </select>
    </div>
    {team&&selected?<><div className={s.field}>
      <svg viewBox="0 0 320 400" preserveAspectRatio="none" aria-hidden="true" className={s.lines}>
        <g stroke="#edfff967" strokeWidth="1.2" fill="none">
          <rect x="8" y="8" width="304" height="384" rx="3"/>
          <path d="M8 200h304M80 8v60h160V8M122 8v25h76V8M80 392v-60h160v60M122 392v-25h76v25M132 68q28 31 56 0M132 332q28-31 56 0"/>
          <circle cx="160" cy="200" r="39"/><circle cx="160" cy="200" r="2" fill="white"/>
        </g>
      </svg>
      {team.lines.map((line,i)=><div className={s.line} key={i}>
        {line.map(p=><button key={p.id} aria-pressed={p.id===selected.id} aria-label={p.name+'، '+p.team} onClick={()=>setActive(p.id)}>
          <Portrait player={p}/>{team.star===p&&<em aria-hidden="true">★</em>}
          <span>{p.name}</span><b>{number(future?p.form:p.round)}</b>
        </button>)}
      </div>)}
    </div>
    <div className={s.focus}>
      <Portrait player={selected}/>
      <div><strong>{selected.name}</strong><small>{selected.team} · {positions[selected.pos]} · {states[selected.status]}</small></div>
      <strong>{number(future?selected.form:selected.round)}<small>{future?'المستوى':'نقطة'}</small></strong>
      <button className={s.star} aria-label={'متابعة '+selected.name} aria-pressed={watch.includes(selected.id)} onClick={()=>toggle(selected.id)}>{watch.includes(selected.id)?'★':'☆'}</button>
    </div>
    <p>{future?'★ مرشح القيادة حسب المستوى بين المتاحين. لا تشمل التشكيلة الميزانية أو حدّ النادي.':'★ الأعلى نقاطًا في التشكيلة. يختار فوتبلاي أعلى مجموع حسب الخطة من نقاط اللعبة، وقد تتغيّر أثناء الجولة.'}</p>
    </>:<p>لا تتوفر نقاط كافية لتكوين تشكيلة كاملة بهذه الخطة.</p>}
  </section>
}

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
  const [tab,setTab]=useState(5);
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
    {data&&tab!==5&&<section className={s.hero}>
      <div className={s.pitch} aria-hidden="true"><span>★</span></div>
      <small>{data.next?'الجولة '+number(data.next):'ملخص الموسم'} {data.deadline&&' · الإغلاق '+clock(data.deadline)+' بتوقيت الرياض'}</small>
      {top&&data.next?<><h2>ترشيح الجولة · <bdi>{top.name}</bdi></h2>
        <p>{top.team} · {positions[top.pos]} · {formTitle} {number(top.form)}</p></>:<h2>حصيلة الموسم</h2>}
      <div className={s.stats}>{(['injured','suspended','doubtful'] as const).map(f=>
        <button key={f} onClick={()=>{select(2);setStatus(f)}}><b>{number(alerts.filter(p=>p.status===f).length)}</b> {f==='injured'?'إصابات':f==='suspended'?'إيقافات':'محل شك'}</button>)}</div>
    </section>}
    <div className={s.sections}>{[5,0,1,2,3,4].map(i=><button key={i} aria-pressed={tab===i} onClick={()=>select(i)}>{tabs[i]}{i===4&&danger>0?' •':''}</button>)}</div>
    {tab===5?(data&&<Squad data={data} watch={saved} toggle={toggle}/>):tab===3?<section>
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
              <span className={s.rank}>{number(i+1)}</span><Portrait player={p}/>
              <span className={s.name}><strong><bdi>{p.name}</bdi></strong><small>{p.team} · {positions[p.pos]}</small></span>
              <span className={s.score}>{tab===0?number(p.form):number(tab===1?metric(p):p.total)}<small>{tab===0?'المستوى':'نقطة'}</small></span>
              {p.status!=='ok'&&<span className={s.flag} data-risk={p.status}>{states[p.status]}</span>}
            </button>
            <button className={s.star} aria-label={'متابعة '+p.name} aria-pressed={watched} onClick={()=>toggle(p.id)}>{watched?'★':'☆'}</button>
          </div>
          {open&&<div className={s.detail}>
            <strong>{states[p.status]}{p.chance!==null?' · احتمال المشاركة في الجولة القادمة '+number(p.chance)+'٪':''}</strong>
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
