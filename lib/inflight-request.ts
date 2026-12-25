/** Share only pending identical public requests, not cached scores or user data. */
export function createInflightRequests<T>(limit=256){
 const pending=new Map<string,Promise<T>>();
 return (key:string,load:()=>Promise<T>):Promise<T>=>{
  const existing=pending.get(key);if(existing)return existing;
  if(pending.size>=limit)return Promise.resolve().then(load);
  const promise=Promise.resolve().then(load);
  pending.set(key,promise);
  const cleanup=()=>{if(pending.get(key)===promise)pending.delete(key);};
  void promise.then(cleanup,cleanup);
  return promise;
 };
}
