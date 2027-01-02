import { cleanHeadline, isRecent, newsSources, normalizeNews, safeNewsUrl, type Section, type Story } from './football-news';

type Source = keyof typeof newsSources;
const arabicSearch = (q:string) =>
  'https://news.google.com/rss/search?'+new URLSearchParams({q:q+' when:1d',hl:'ar',gl:'SA',ceid:'SA:ar'});
const feeds: [Source,string][] = [
  ['riyadh','https://arriyadiyah.com/rss'],
  ['saudi','https://www.sportksa.net/main/feed'],
  ['europe','https://hihi2.com/feed'],
  ['search',arabicSearch('كرة القدم (دوري روشن OR المنتخب السعودي OR دوري أبطال آسيا)')],
  ['search',arabicSearch('كرة القدم (منتخب OR كأس العالم OR كأس أفريقيا OR كأس آسيا)')],
  ['search',arabicSearch('كرة القدم (دوري أبطال أوروبا OR الدوري الإنجليزي OR سوق الانتقالات)')],
];

const entities:Record<string,string>={amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' ',hellip:'…',ndash:'–',mdash:'—'};
function plain(raw:string) {
  return raw.replace(/<!\[CDATA\[|\]\]>/g,'').replace(/<[^>]*>/g,' ')
    .replace(/&(#[0-9]{1,7}|#x[a-f\d]{1,6}|[a-z]+);/gi,(_,code:string)=>{
      if(!code.startsWith('#'))return Object.hasOwn(entities,code)?entities[code]:' ';
      const n=code[1].toLowerCase()==="x"?parseInt(code.slice(2),16):Number(code.slice(1));
      return n>0 && n<=0x10ffff && !(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):' ';
    }).replace(/<[^>]*>/g,' ').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim();
}

const saudi=/المنتخب السعودي|السعوديه لكره القدم|دوري روشن|دوري يلو|كاس الملك السعودي|الاخضر السعودي|نادي (?:الهلال|النصر|الاتحاد)|الاتحاد (?:جده|السعودي)|الهلال (?:السعودي|الرياض)|اتحاد جده|القادسيه السعودي|دوري المحترفين السعودي|الدوري السعودي|اهلي جده|الاهلي السعودي|الفيحاء|الجبلين|الخلود|نادي ضمك|نادي التعاون|الهلال والنصر|النصر والهلال|النصر السعودي/;
const domesticClub=/(?:^| )(الهلال|النصر|الاتحاد|ضمك|الاهلي|الفيحاء|القادسيه|الفتح|الاتفاق|الجبلين|التعاون|الخلود|الوحده|الاهلاويين)( |$)/;
const european=/اوروب|الانجليزي|الاسباني|الايطالي|الالماني|الفرنسي|البريميرليج|بريميرليغ|الليجا|الليغا|البوندسليغا|مانشستر|برشلونه|برشالونه|باريس سان|ارسنال|بايرن|تشيلسي|ليفربول|ريال مدريد|اتلتيكو|يوفنتوس|ميلان|بوروسيا|دورتموند|انتر ميلان|توتنهام|توتنام|السيتي|اليونايتد|ايفرتون|نوتنجهام|اتلانتا الايطالي|بنفيكا|بورتو البرتغالي/;
const markets=/الانتقالات|انتقال |ينتقل|تعاقد|صفقه|صفقات|يضم |رحيل|اعاره|يعير |معار |ميركاتو|تجديد عقد|تجدد عقد|يجدد عقد|يوقع مع|توقيع عقد|ضم اللاعب|الميركاتو/;
const countries=/المنتخب|منتخب |المنتخبات|كاس العالم(?! للانديه)|المونديال(?! الانديه)|دوري الامم|كاس امم|كاس اسيا|كاس افريقيا|كوبا امريكا|الاخضر السعودي/;
const otherSport=/كره (?:السله|اليد|الطائره|الريشه|الطاوله)|كره قدم امريكيه|كره القدم الامريكيه|العاب القوي|السنوكر|مصارع|التنس|الملاكمه|البادل|الرياضات الالكترونيه|فورمولا|السباحه|الفروسيه|كريكت|الجودو|التايكوندو|رجبي|هوكي/;
const football=/كره القدم|لكره قدم|كره قدم|الساحره المستديره|حارس المرمي|دوري الابطال|دوري ابطال|المستديره|الفيفا|فيفا |كاس الملك|كاس السوبر|ابطال اسيا|كاس القارات/;

function classify(key:string, body:string, source:Source): Section[] | undefined {
  if(/السينما|الاولمبياد|ذهب اولمبي|الحفلات الغنائيه|هوثورن|الرجبي|كاس العالم للرياضات|دوري كره السله/.test(key+' '+body.slice(0,180)) || otherSport.test(key) || otherSport.test(body.slice(0,145)))return;
  // General sports wires also publish entertainment, US football and other sports.
  if(source==='riyadh' && !football.test(body) && !football.test(key) && !countries.test(key) &&
    !european.test(key) && !saudi.test(key))return;
  if(source==='search' && !football.test(key) && !countries.test(key) && !european.test(key) && !saudi.test(key) &&
    !/كوره|التهديف|الدوري المصري|الدوري المغربي|دوري ابطال|لاعب كره|ميسي|رونالدو|مبابي|صلاح |فينيسيوس|هالاند/.test(key))return;
  const topics:Section[]=[];
  if(markets.test(key+' '))topics.push('الانتقالات');
  if(countries.test(key))topics.push('المنتخبات');
  const localTeam=domesticClub.test(key) && !/المصري|المغربي|الاماراتي|القطري|السوداني|الليبي|اهلي القاهره|الاهلي والزمالك|اتحاد كره القدم|الاتحاد الدولي/.test(key);
  if(saudi.test(key) || localTeam || source==='saudi')topics.push('السعودية');
  if(european.test(key))topics.push('أوروبا');
  if(!topics.length)topics.push('العالم');
  return topics;
}

// Parse a bounded subset of RSS. Never dereference XML entities or fetch a URL from an item.
export function parseNews(xml:string, source:Source, now:number):Story[] {
  if(!/<rss[\s>]/i.test(xml)||!/<\/rss>/i.test(xml))throw new Error('Invalid news feed');
  const publisher=newsSources[source];
  const items:Story[]=[];
  for(const row of xml.split(/<item(?:\s[^>]*)?>/i).slice(1,101)){
    const end=row.indexOf('</item>');
    if(end<0 || end>120_000)continue;
    const xmlItem=row.slice(0,end);
    const field=(tag:string)=>plain(xmlItem.match(new RegExp('<'+tag+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+tag+'>','i'))?.[1]||'');
    const url=safeNewsUrl(field('link'),[publisher.host]);
    if (!url || (source==='search' && !/^https:\/\/news\.google\.com\/(?:rss\/)?articles\//.test(url))) continue;
    const date=field('pubDate');
    if(!/(?:GMT|UTC|[+-]\d\d:?\d\d|Z)$/i.test(date) || !isRecent(date,now))continue;
    const author=source==='search'?field('source'):publisher.name;
    if(!author || /[«»<>]/.test(author) || author.length>70 || /الصفحة الرئيسية|البث المباشر|يلا لايف|كورة لايف/.test(author) || (source==='search' && !/[\u0621-\u064a]/.test(author)))continue;
    const text=cleanHeadline(field('title'),author);
    if(text.length<9 || text.length>300 || !/[\u0621-\u064a]/.test(text) ||
       /(?:مشاهدة|رابط|يلا شوت|بث)\s+(?:مباشر|البث|المباراة)|بث حي|مواعيد مباريات اليوم|أسعار التذاكر فقط/.test(text))continue;
    const labels=Array.from(xmlItem.matchAll(/<category(?:\s[^>]*)?>([\s\S]*?)<\/category>/gi)).slice(0,10).map(v=>plain(v[1]));
    const context=normalizeNews([text,field('tags'),...labels].join(' '));
    const summary=normalizeNews(field('description').slice(0,440));
    const topics=classify(context,summary,source);
    if(!topics)continue;
    // Only inspect media attached to this item, never a generic channel logo.
    let photo=safeNewsUrl(field('main_image'),publisher.images);
    if(!photo && publisher.images.length){
      for(const [tag] of xmlItem.matchAll(/<(?:media:content|media:thumbnail|enclosure|img)\b[^>]*>/gi)){
        if(/\s(?:width|height)=["'](?:0|1)["']/i.test(tag))continue;
        const candidate=plain(tag.match(/\s(?:url|src|data-src)\s*=\s*["']([^"']+)["']/i)?.[1]||'');
        if(/^<(?:media:content|enclosure)\b/i.test(tag) &&
          !/\s(?:type=["']image\/|medium=["']image["'])/i.test(tag) &&
          !/\.(?:jpe?g|webp|png|avif)(?:[?#]|$)/i.test(candidate))continue;
        photo=safeNewsUrl(candidate,publisher.images);
        if(photo)break;
      }
    }
    items.push({id:url,url,text,author,publishedAt:new Date(date).toISOString(),images:photo?[photo]:[],topics,classification:'unverified_report'});
  }
  return items;
}

export function mergeNews(items:Story[],now:number) {
  const seen=new Set<string>(), titles:string[]=[], merged:Story[]=[];
  for(const item of items.filter(s=>isRecent(s.publishedAt,now)).sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt))){
    const title=normalizeNews(item.text);
    if(!title || seen.has(item.url) || titles.some(t=>title===t ||
      (Math.min(t.length,title.length)>=54 && (t.includes(title)||title.includes(t)))))continue;
    seen.add(item.url);titles.push(title);merged.push(item);
  }
  return merged.slice(0,100);
}

async function readFeed(source:Source,url:string,refresh:boolean,signal?:AbortSignal) {
  const response=await fetch(url,{
    ...(refresh?{cache:'no-store' as const}:{next:{revalidate:120}}),
    signal:signal??AbortSignal.timeout(6500),headers:{Accept:'application/rss+xml,application/xml,text/xml'},
  });
  if(!response.ok || !response.body)throw new Error('Unavailable feed');
  const reader=response.body.getReader(), decoder=new TextDecoder();
  let xml='',size=0;
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>1_500_000){ await reader.cancel();throw new Error('Feed too large'); }
    xml+=decoder.decode(value,{stream:true});
  }
  return parseNews(xml+decoder.decode(),source,Date.now());
}

export async function worldNews(refresh:boolean) {
  const results=await Promise.allSettled(feeds.map(([key,url])=>readFeed(key,url,refresh)));
  const failed=results.filter(r=>r.status==='rejected').length;
  const now=Date.now();
  const posts=mergeNews(results.flatMap(r=>r.status==='fulfilled'?r.value:[]),now);
  return {
    status:failed===results.length?'upstream_unavailable':failed?'partial':'ok',
    provider:'arabic_rss',windowHours:24,posts,failedSearches:failed,updatedAt:new Date(now).toISOString(),
  };
}

export async function readSaudiHeadlines(signal:AbortSignal){
  const local=feeds.filter(([key])=>key==='riyadh'||key==='saudi');
  const results=await Promise.allSettled(local.map(([key,url])=>readFeed(key,url,false,signal)));
  return mergeNews(results.flatMap(r=>r.status==='fulfilled'?r.value:[]),Date.now());
}
