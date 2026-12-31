// Fixed public canaries. Never log response bodies, user traffic or headers.
import { pathToFileURL } from 'node:url';
const origin = 'https://aifball.com';
export const checks = [
  ['home', '/', text => /<textarea\b/i.test(text) && text.includes('فوتبلاي')],
  ['chat', '/api/chat', text => {
    const frames = text.split(/\r?\n/).filter(s=>s.startsWith('data:')).map(s=>JSON.parse(s.slice(5)));
    return frames.at(-1)?.event==='message_end' &&
      !frames.some(f=>f.event==='error') && frames.some(f=>f.event==='message' && /1927|١٩٢٧/.test(f.answer));
  }, {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query:'متى تأسس الاتحاد؟',language:'ar'})}],
  ['fixtures', '/api/espn?league=ksa.1&date=today', text => {
    const board=JSON.parse(text);
    if (!Array.isArray(board.events) || board.error) return false;
    return board.partial ? 'partial' : true;
  }],
  ['standings', '/api/standings?league=ksa.1', text=>{
    const t=JSON.parse(text);
    return t.league==='ksa.1' && Array.isArray(t.rows) && t.rows.length>1 &&
      t.rows.every(r=>r.name && Number.isFinite(r.pts));
  }],
  ['news','/api/football-news?category=world', text=>{
    const feed=JSON.parse(text);
    if (!Array.isArray(feed.posts)) return false;
    return feed.status==='partial' ? 'partial' : feed.status==='ok';
  }],
  ...['ksa','eng','esp'].map(code=>['fantasy-'+code,'/api/fantasy?league='+code,text=>{
    const board=JSON.parse(text);
    return board.league===code && Array.isArray(board.players) && board.players.length>0;
  }])
];

export async function probe([name,path,validate,init], fetcher=fetch, delay=3000) {
  let result;
  for (let n=1;n<=2;n++) {
    const start=performance.now();
    const signal=AbortSignal.timeout(15000);
    let status='network';
    try {
      const response=await fetcher(origin+path,{...init,signal,redirect:'error',cache:'no-store'});
      if (!response.ok) {
        status='http-'+response.status;
        await response.body?.cancel();
      } else {
        status='invalid';
        const value=validate(await response.text());
        if(value===true) status='ok';
        if(value==='partial') status='partial';
      }
    } catch { if(signal.aborted) status='timeout'; }
    result={name,status,attempt:n,ms:Math.round(performance.now()-start),firstFailure:result?.status};
    if (['ok','partial','http-429'].includes(status) || n===2) break;
    await new Promise(resolve=>setTimeout(resolve,delay));
  }
  return result;
}

export async function run() {
  const rows=[];
  for(let i=0;i<checks.length;i+=2) {
    rows.push(...await Promise.all(checks.slice(i,i+2).map(check=>probe(check))));
  }
  for(const row of rows) {
    const failed=!['ok','partial'].includes(row.status);
    const severity=failed?'::error::':row.attempt>1||row.status==='partial'||row.ms>8000?'::warning::':'';
    console.log(severity+JSON.stringify(row));
    if(failed) process.exitCode=1;
  }
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) await run();
