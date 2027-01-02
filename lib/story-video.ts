import { pageJson, youtubeSearchEntries } from './highlight-video';

export type StoryTopic = { ar: string; en: string };
export function knownStory(text: string): StoryTopic | undefined {
  if (/بوبي تشارلتون/.test(text)) return {ar:'بوبي تشارلتون',en:'Bobby Charlton'};
  if (/ديربي الرور/.test(text)) return {ar:'ديربي الرور',en:'Revierderby'};
  if (/جينك البلجيكي/.test(text)) return {ar:'جينك البلجيكي',en:'KRC Genk'};
  if (/معجزة (?:إ|ا)سطنبول/.test(text)) return {ar:'معجزة إسطنبول',en:'Miracle of Istanbul'};
}

const key = (s:string) => s.normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'')
  .replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15)).replace(/[^\p{L}\p{N}]/gu,'');
const esc = (s:string) => s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\s+/g,' ');
const valid = (s:string) => /^[\p{L}\p{N}\p{M} '’.-]{3,80}$/u.test(s) && key(s).length>=4;
type Candidate = {id:string;title:string;channel:string;channelId?:string};

export async function storyVideo(story:string, topic:StoryTopic|undefined, supplied:Candidate[],
  signal:AbortSignal|undefined, fetcher:typeof fetch, documentaryOnly=false) {
  const controller=new AbortController();
  const stop=()=>controller.abort();
  const timer=setTimeout(stop,6500);
  signal?.addEventListener('abort',stop,{once:true});
  const documentary = (title:string) => /وثائقي|وثايقي|قصة|قصه|مسيرة|حكاية|سيرة|documentary|story|biography|career|film/i.test(title)
    && !/ملخص|اهداف|أهداف|مباشر|highlights|#shorts|gaming|efootball/i.test(title);
  const seen=new Set<string>();
  async function read(path:string,variable:string) {
    if(signal?.aborted || controller.signal.aborted) return;
    const response=await fetcher('https://www.youtube.com/'+path,{signal:controller.signal,redirect:'error',cache:'no-store'});
    if(!response.ok || signal?.aborted || controller.signal.aborted) return;
    const html=await response.text();
    if(html.length<=4_000_000) return pageJson(html,variable);
  }
  async function verify(v:Candidate,subject?:string) {
    if((documentaryOnly && !documentary(v.title)) || seen.has(v.id) || !/^[\w-]{11}$/.test(v.id) || !v.title || !v.channel) return;
    seen.add(v.id);
    try {
      const p=await read('watch?v='+v.id,'ytInitialPlayerResponse');
      const d=p?.videoDetails, status=p?.playabilityStatus;
      const channel=p?.microformat?.playerMicroformatRenderer?.ownerChannelName || d?.author;
      if(status?.status!=='OK' || d?.videoId!==v.id || d.isPrivate || d.isLiveContent && d.isLive ||
        !/^UC[\w-]{22}$/.test(d.channelId||'') || (v.channelId && v.channelId!==d.channelId) ||
        !channel || !d.title || key(d.title)!==key(v.title) || key(channel)!==key(v.channel) ||
        (subject && !key(d.title).includes(key(subject)))) return;
      const seconds=Number(d.lengthSeconds);
      const duration=Number.isSafeInteger(seconds) && seconds>0 && seconds<86400 ?
        ' duration="'+new Date(seconds*1000).toISOString().slice(seconds>=3600?11:14,19)+'"' : '';
      return '<aifball-documentary title="'+esc(d.title)+'" channel="'+esc(channel)+'" url="https://www.youtube.com/watch?v='+v.id+'" verified="true" embed="'+String(status.playableInEmbed===true)+'"'+duration+' />';
    } catch { return; }
  }
  try {
    if(!topic) return supplied[0] ? await verify(supplied[0]) : undefined;
    if(!valid(topic.ar) || !/[ء-ي]/.test(topic.ar) || !key(story).includes(key(topic.ar))) return;
    for(const lang of ['ar','en'] as const) {
      const subject=topic[lang];
      if(!valid(subject) || /\d{6,}/.test(subject) || (lang==='en' && !/[a-z]/i.test(subject))) continue;
      for(const candidate of supplied.filter(v=>key(v.title).includes(key(subject)))) {
        const tag=await verify(candidate,subject);
        if(tag) return tag;
      }
      try {
        const terms=subject+(lang==='ar'?' كرة القدم قصة وثائقي':' football documentary');
        const data=await read('results?hl='+lang+'&search_query='+encodeURIComponent(terms),'ytInitialData');
        const hits=youtubeSearchEntries(data).filter(v=>(!documentaryOnly || documentary(v.title)) && v.channelId && v.channelName &&
          !/مباشر|بلايستيشن|gaming|efootball|EA FC|#shorts/i.test(v.title) &&
          /قصة|قصه|وثائقي|حكاية|تاريخ|أسطورة|معجزة|ملخص|مسيرة|history|story|documentary|legend|miracle|highlights|career|film|derby|football/i.test(v.title) && key(v.title).includes(key(subject)) &&
          !/فيفا \d\d|توقعات/i.test(v.title) &&
          (lang==='ar'?/[ء-ي]/:/[a-z]/i).test(v.title));
        for(const hit of hits.slice(0,2)) {
          const tag=await verify({...hit,channel:hit.channelName},subject);
          if(tag) return tag;
        }
      } catch { /* Keep the story when discovery is unavailable. */ }
    }
  } finally {clearTimeout(timer);signal?.removeEventListener('abort',stop);}
}
