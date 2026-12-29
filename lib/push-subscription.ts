/** Browser-side Web Push registration; this does not imply server persistence or delivery. */
export function decodeVapidKey(key:string):Uint8Array{
 if(!/^[A-Za-z0-9_-]{87}$/.test(key))throw Error('Invalid VAPID public key');
 const bytes=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
 if(bytes.length!==65||bytes[0]!==4)throw Error('Invalid P-256 key');
 return bytes;
}
export async function preparePushSubscription(registration:ServiceWorkerRegistration,key:string){
 const existing=await registration.pushManager.getSubscription();
 if(existing){
  const current=existing.options.applicationServerKey;
  const expected=decodeVapidKey(key);
  if(!current||new Uint8Array(current).length!==expected.length||new Uint8Array(current).some((v,i)=>v!==expected[i]))throw Error('Subscription uses another key');
  return existing;
 }
 const publicKey=decodeVapidKey(key);
 return registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey.buffer as ArrayBuffer});
}
