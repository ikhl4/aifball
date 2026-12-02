import {NextResponse} from 'next/server';
export const dynamic='force-dynamic';
export function GET(){
 const key=process.env.VAPID_PUBLIC_KEY||'';
 // Public key is not a credential. Do not advertise delivery before persistent registration is connected.
 return NextResponse.json({publicKey:/^[A-Za-z0-9_-]{87}$/.test(key)?key:null,deliveryEnabled:false},{headers:{'Cache-Control':'no-store'}});
}
