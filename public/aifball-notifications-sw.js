/* Notification-only worker: no caching or interception of football requests. */
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch {}
  const title = typeof data.title === 'string' ? data.title.slice(0,100) : 'فوتبلاي';
  const body = typeof data.body === 'string' ? data.body.slice(0,250) : 'لديك تحديث جديد';
  event.waitUntil(self.registration.showNotification(title, {body, icon:'/aifball-icon-192.png', badge:'/aifball-icon-192.png', tag:typeof data.tag==='string'?data.tag.slice(0,80):undefined, data:{url:'/'}}));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const existing=windows.find(client=>new URL(client.url).origin===self.location.origin);
    if(existing) return existing.focus();
    return self.clients.openWindow('/');
  })());
});
