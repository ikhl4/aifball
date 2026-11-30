'use client';
import { footballDisplayName } from '../../lib/match-display-ar';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { COMPETITIONS } from '../../lib/competitions';
import { footballNameInArabic } from '../../lib/football-names-ar';
import FootballTeamBadge from './FootballTeamBadge';
import type { AppLanguage } from '../../lib/app-language';

type Team={id:string;name:string;logo:string|null;league:string;source:string};
const key='aifball-notification-preferences-v2';
const defaults={teams:[] as Team[],reminders:true,goals:true,highlights:true};
const norm=(v:string)=>v.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').trim();
const leagues=Object.entries(COMPETITIONS).filter(([code,c])=>c.kind==='club'&&!c.searchOnly&&!/^(uefa|afc|caf|conmebol|fifa)\./.test(code));
const teamKey=(team:Team)=>team.source+':'+team.league+':'+team.id;
const validTeam=(x:any):x is Team=>!!x&&typeof x.id==='string'&&typeof x.name==='string'&&x.name.length<=150&&typeof x.league==='string'&&typeof x.source==='string'&&(x.logo===null||(typeof x.logo==='string'&&x.logo.startsWith('https://')))&&!/\bisrael\b|إسرائيل|اسرائيل/i.test(x.name);
type Preferences=typeof defaults;
export default function NotificationSettings({language='ar',isDark=true}:{language?:AppLanguage;isDark?:boolean}){
 const ar=language==='ar', t=(a:string,b:string)=>ar?a:b;
 const [open,setOpen]=useState(false),[supported,setSupported]=useState(false),[installed,setInstalled]=useState(false),[ios,setIos]=useState(false);
 const [permission,setPermission]=useState<NotificationPermission>('default'),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [prefs,setPrefs]=useState<Preferences>(defaults);
 const [league,setLeague]=useState('ksa.1'),[search,setSearch]=useState(''),[teams,setTeams]=useState<Team[]>([]);
 const [teamStatus,setTeamStatus]=useState<'loading'|'ready'|'error'>('loading');
 const [saved,setSaved]=useState(false);
 useEffect(()=>{
   if(!open)return;
   const controller=new AbortController();
   setTeamStatus('loading');setTeams([]);
   fetch('/api/standings?league='+encodeURIComponent(league),{signal:controller.signal})
     .then(async r=>{if(!r.ok)throw Error();return r.json();})
     .then(data=>{
       if(controller.signal.aborted)return;
       const rows=Array.isArray(data.rows)?data.rows:[];
       const entries:Team[]=rows.map((x:any)=>({id:String(x.id??''),name:x.name,logo:x.logo??null,league,source:data.source})).filter((x:Team)=>validTeam(x)&&x.id);
       setTeams(Array.from(new Map(entries.map(x=>[teamKey(x),x])).values()));setTeamStatus('ready');
     }).catch(()=>{if(!controller.signal.aborted)setTeamStatus('error');});
   return ()=>controller.abort();
 },[open,league]);
 useEffect(()=>{
   const available='Notification' in window && 'serviceWorker' in navigator && window.isSecureContext;
   setSupported(available);
   setIos(/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1));
   setInstalled(window.matchMedia('(display-mode: standalone)').matches||Boolean((navigator as Navigator & {standalone?:boolean}).standalone));
   if(available)setPermission(Notification.permission);
   try{const stored=JSON.parse(localStorage.getItem(key)||'null');if(stored&&typeof stored==='object')setPrefs({teams:Array.isArray(stored.teams)?stored.teams.filter(validTeam).slice(0,20):[],reminders:stored.reminders!==false,goals:stored.goals!==false,highlights:stored.highlights!==false});}catch{}
 },[]);
 function change<K extends keyof Preferences>(name:K,value:Preferences[K]){
   setPrefs(prev=>({...prev,[name]:value}));setSaved(false);
 }
 function toggleTeam(team:Team){
   setPrefs(prev=>({...prev,teams:prev.teams.some(x=>teamKey(x)===teamKey(team))?prev.teams.filter(x=>teamKey(x)!==teamKey(team)):[...prev.teams,team].slice(0,20)}));setSaved(false);
 }
 function save(){
   try{localStorage.setItem(key,JSON.stringify(prefs));setSaved(true);setMessage(t('تم حفظ تفضيلاتك على هذا الجهاز.','Preferences saved on this device.'));}catch{setMessage(t('تعذر حفظ التفضيلات.','Could not save preferences.'));}
 }
 async function enable(){
   if(!supported||busy)return;
   setBusy(true);setMessage('');
   try{
     const p=await Notification.requestPermission();setPermission(p);
     if(p!=='granted')return;
     await navigator.serviceWorker.register('/aifball-notifications-sw.js',{scope:'/'});
     setMessage(t('تم السماح بالإشعارات على هذا الجهاز. جرّب الإشعار أدناه.','Notifications permitted on this device. Try a test below.'));
   }catch{setMessage(t('تعذر تهيئة الإشعارات.','Could not initialize notifications.'));}
   finally{setBusy(false);}
 }
 async function test(){
   if(!supported||permission!=='granted'||busy)return;
   setBusy(true);setMessage('');
   try{
     await navigator.serviceWorker.register('/aifball-notifications-sw.js',{scope:'/'});
     let timeout:ReturnType<typeof setTimeout>|undefined;
     const registration=await Promise.race([navigator.serviceWorker.ready,new Promise<never>((_,reject)=>{timeout=setTimeout(()=>reject(Error('timeout')),8000);})]).finally(()=>{if(timeout)clearTimeout(timeout);});
     await registration.showNotification(t('فوتبلاي','AiFBall'),{body:t('هذا إشعار تجريبي من فوتبلاي.','This is a test notification from AiFBall.'),icon:'/aifball-icon-192.png',tag:'aifball-local-test',data:{url:'/'}});
     setMessage(t('تم طلب عرض الإشعار التجريبي.','Test notification requested.'));
   }catch{setMessage(t('تعذر عرض الإشعار التجريبي.','Could not display test notification.'));}
   finally{setBusy(false);}
 }
 const options=[['reminders',t('مواعيد المباريات','Match reminders')],['goals',t('الأهداف والنتائج','Goals and scores')],['highlights',t('الملخصات','Highlights')]] as const;
 return <>
 <button type="button" onClick={()=>{if(supported)setPermission(Notification.permission);setOpen(true);}} aria-label={t('الإشعارات','Notifications')} title={t('الإشعارات','Notifications')} className={`h-8 w-8 sm:h-9 sm:w-9 shrink-0 grid place-items-center rounded-xl border ${isDark?'bg-white/5 border-white/10':'bg-gray-100 border-gray-200'}`}>
 <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg></button>
 {open&&createPortal(<div className="fixed inset-0 z-[80] grid place-items-center bg-black/70 p-3" onClick={()=>setOpen(false)}><section role="dialog" aria-modal="true" aria-label={t('إعدادات الإشعارات','Notification settings')} dir={ar?'rtl':'ltr'} onClick={e=>e.stopPropagation()} className={`w-full max-w-sm max-h-[85dvh] overflow-y-auto rounded-2xl border p-4 space-y-3 text-sm ${isDark?'bg-[#102a20] text-white border-emerald-700':'bg-white text-gray-900 border-gray-200'}`}>
 <header className="flex items-center justify-between"><h2 className="font-bold">{t('إشعارات فوتبلاي','AiFBall notifications')}</h2><button type="button" aria-label={t('إغلاق','Close')} onClick={()=>setOpen(false)} className="h-9 w-9">×</button></header>
 {ios&&!installed?<p>{t('على الآيفون: أضف فوتبلاي للشاشة الرئيسية من قائمة المشاركة في Safari ثم افتحه من الأيقونة.','On iPhone, add AiFBall to your Home Screen in Safari and open the app icon.')}</p>:!supported?<p>{t('هذا المتصفح لا يدعم الإشعارات هنا.','Notifications are unavailable in this browser.')}</p>:permission==='denied'?<p>{t('الإذن مرفوض. يمكنك تغييره من إعدادات الجهاز أو المتصفح.','Permission denied. Change it in your device or browser settings.')}</p>:<div className="flex flex-wrap gap-2">{permission!=='granted'?<button type="button" disabled={busy} onClick={enable} className="rounded-lg bg-emerald-700 text-white px-3 py-2">{t('تفعيل الإشعارات','Enable notifications')}</button>:<button type="button" disabled={busy} onClick={test} className="rounded-lg bg-emerald-700 text-white px-3 py-2">{t('إشعار تجريبي','Test notification')}</button>}</div>}
 <p role="status" className="text-xs text-emerald-500">{message}</p>
 <div className="space-y-2">
 <h3 className="text-xs font-bold">{t('فرقك المفضلة','Favorite teams')} ({prefs.teams.length})</h3>
 <div className="flex flex-wrap gap-1">{prefs.teams.map(team=><button type="button" key={teamKey(team)} onClick={()=>toggleTeam(team)} className="flex items-center gap-1 rounded-lg border border-emerald-600/30 px-2 py-1 text-xs"><FootballTeamBadge name={team.name} logo={team.logo} size={20}/>{footballDisplayName(team.name,language)}<span aria-label={t('إزالة','Remove')}>×</span></button>)}</div>
 <label className="block text-xs">{t('الدوري','League')}<select value={league} onChange={e=>{setLeague(e.target.value);setSearch('');}} className={`block w-full mt-1 rounded-lg border border-emerald-700/30 p-2 ${isDark?'bg-[#102a20]':'bg-white'}`}>{leagues.map(([code,c])=><option key={code} value={code}>{ar?c.ar:c.en}</option>)}</select></label>
 <input type="search" aria-label={t('ابحث عن فريق','Search teams')} value={search} onChange={e=>setSearch(e.target.value)} maxLength={80} className="block w-full rounded-lg border border-emerald-700/30 bg-transparent p-2 text-sm" placeholder={t('ابحث عن فريق…','Search teams…')}/>
 <div className="max-h-36 overflow-y-auto rounded-lg border border-emerald-700/20">
 {teamStatus==='loading'?<p className="p-2 text-xs">{t('جارٍ جلب الفرق…','Loading teams…')}</p>:teamStatus==='error'?<p className="p-2 text-xs">{t('تعذر تحميل الفرق، اختر دوريًا آخر أو أعد فتح الإعدادات.','Could not load teams. Choose another league or reopen settings.')}</p>:teams.filter(team=>[team.name,footballDisplayName(team.name,'ar')].some(n=>norm(n).includes(norm(search)))).length===0?<p className="p-2 text-xs">{t('لا توجد نتائج في هذا الدوري.','No results in this league.')}</p>:teams.filter(team=>[team.name,footballDisplayName(team.name,'ar')].some(n=>norm(n).includes(norm(search)))).map(team=><button type="button" key={teamKey(team)} aria-pressed={prefs.teams.some(x=>teamKey(x)===teamKey(team))} onClick={()=>toggleTeam(team)} className="flex w-full items-center gap-2 border-b border-emerald-700/15 px-2 py-1.5 text-start text-xs"><FootballTeamBadge name={team.name} logo={team.logo} size={24}/><span className="flex-1">{footballDisplayName(team.name,language)}</span><span className="text-emerald-500">{prefs.teams.some(x=>teamKey(x)===teamKey(team))?'✓':'+'}</span></button>)}
 </div>
 </div>
 {options.map(([name,label])=><label key={name} className="flex items-center justify-between gap-2 border-b border-emerald-700/20 py-2"><span>{label}</span><input type="checkbox" checked={prefs[name]} onChange={e=>change(name,e.target.checked)} className="h-4 w-4 accent-emerald-600"/></label>)}
 <button type="button" onClick={save} className="w-full rounded-lg bg-emerald-700 py-2 text-white font-bold">{saved?t('تم الحفظ ✓','Saved ✓'):t('حفظ التفضيلات','Save preferences')}</button>
 <p className="text-xs opacity-75">{t('معاينة: التفضيلات محفوظة على هذا الجهاز فقط. الإرسال التلقائي من الخادم غير مفعّل بعد.','Preview: preferences are saved on this device only. Automatic server delivery is not enabled yet.')}</p>
 </section></div>,document.body)}
 </>;
}
