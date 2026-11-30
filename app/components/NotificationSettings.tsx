'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AppLanguage } from '../../lib/app-language';

const key='aifball-notification-preferences-v1';
const defaults={team:'',reminders:true,goals:true,highlights:true,news:false,announcements:true};
type Preferences=typeof defaults;
export default function NotificationSettings({language='ar',isDark=true}:{language?:AppLanguage;isDark?:boolean}){
 const ar=language==='ar', t=(a:string,b:string)=>ar?a:b;
 const [open,setOpen]=useState(false),[supported,setSupported]=useState(false),[installed,setInstalled]=useState(false),[ios,setIos]=useState(false);
 const [permission,setPermission]=useState<NotificationPermission>('default'),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [prefs,setPrefs]=useState<Preferences>(defaults);
 useEffect(()=>{
   const available='Notification' in window && 'serviceWorker' in navigator && window.isSecureContext;
   setSupported(available);
   setIos(/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1));
   setInstalled(window.matchMedia('(display-mode: standalone)').matches||Boolean((navigator as Navigator & {standalone?:boolean}).standalone));
   if(available)setPermission(Notification.permission);
   try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved&&typeof saved==='object')setPrefs({...defaults,...saved});}catch{}
 },[]);
 function change<K extends keyof Preferences>(name:K,value:Preferences[K]){
   const next={...prefs,[name]:value};setPrefs(next);
   try{localStorage.setItem(key,JSON.stringify(next));}catch{}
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
 const options=[['reminders',t('مواعيد المباريات','Match reminders')],['goals',t('الأهداف والنتائج','Goals and scores')],['highlights',t('الملخصات','Highlights')],['news',t('الأخبار','News')],['announcements',t('إعلانات فوتبلاي','AiFBall announcements')]] as const;
 return <>
 <button type="button" onClick={()=>{if(supported)setPermission(Notification.permission);setOpen(true);}} aria-label={t('الإشعارات','Notifications')} title={t('الإشعارات','Notifications')} className={`h-8 w-8 sm:h-9 sm:w-9 shrink-0 grid place-items-center rounded-xl border ${isDark?'bg-white/5 border-white/10':'bg-gray-100 border-gray-200'}`}>
 <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg></button>
 {open&&createPortal(<div className="fixed inset-0 z-[80] grid place-items-center bg-black/70 p-3" onClick={()=>setOpen(false)}><section role="dialog" aria-modal="true" aria-label={t('إعدادات الإشعارات','Notification settings')} dir={ar?'rtl':'ltr'} onClick={e=>e.stopPropagation()} className={`w-full max-w-sm max-h-[85dvh] overflow-y-auto rounded-2xl border p-4 space-y-3 text-sm ${isDark?'bg-[#102a20] text-white border-emerald-700':'bg-white text-gray-900 border-gray-200'}`}>
 <header className="flex items-center justify-between"><h2 className="font-bold">{t('إشعارات فوتبلاي','AiFBall notifications')}</h2><button type="button" aria-label={t('إغلاق','Close')} onClick={()=>setOpen(false)} className="h-9 w-9">×</button></header>
 {ios&&!installed?<p>{t('على الآيفون: أضف فوتبلاي للشاشة الرئيسية من قائمة المشاركة في Safari ثم افتحه من الأيقونة.','On iPhone, add AiFBall to your Home Screen in Safari and open the app icon.')}</p>:!supported?<p>{t('هذا المتصفح لا يدعم الإشعارات هنا.','Notifications are unavailable in this browser.')}</p>:permission==='denied'?<p>{t('الإذن مرفوض. يمكنك تغييره من إعدادات الجهاز أو المتصفح.','Permission denied. Change it in your device or browser settings.')}</p>:<div className="flex flex-wrap gap-2">{permission!=='granted'?<button type="button" disabled={busy} onClick={enable} className="rounded-lg bg-emerald-700 text-white px-3 py-2">{t('تفعيل الإشعارات','Enable notifications')}</button>:<button type="button" disabled={busy} onClick={test} className="rounded-lg bg-emerald-700 text-white px-3 py-2">{t('إشعار تجريبي','Test notification')}</button>}</div>}
 <p role="status" className="text-xs text-emerald-500">{message}</p>
 <label className="block text-xs">{t('الفريق المفضل','Favorite team')}<input value={prefs.team} maxLength={80} onChange={e=>change('team',e.target.value)} className="block w-full mt-1 rounded-lg border border-emerald-700/30 bg-transparent p-2" placeholder={t('اسم الفريق','Team name')}/></label>
 {options.map(([name,label])=><label key={name} className="flex items-center justify-between gap-2 border-b border-emerald-700/20 py-2"><span>{label}</span><input type="checkbox" checked={prefs[name]} onChange={e=>change(name,e.target.checked)} className="h-4 w-4 accent-emerald-600"/></label>)}
 <p className="text-xs opacity-75">{t('معاينة: التفضيلات محفوظة على هذا الجهاز فقط. الإرسال التلقائي من الخادم غير مفعّل بعد.','Preview: preferences are saved on this device only. Automatic server delivery is not enabled yet.')}</p>
 </section></div>,document.body)}
 </>;
}
