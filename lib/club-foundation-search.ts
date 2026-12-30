import { archiveKey } from './football-archive';
import { wantsReferences } from './reply-display';

// Where a club's charter/archive is more precise than the year in structured data,
// keep its own wording of the date (formation, not its first match or later rebrand).
const primary=[
  {names:['أوكلاند سيتي','أوكلاند سيتي النيوزيلندي','أوكلاند سيتي النيوزلندي','أوكلاند سيتي النيوزيلاندي'],
   label:'أوكلاند سيتي النيوزيلندي',date:'عام 2004',url:'https://www.aucklandcityfc.com/history-legacy-identity-authenticity/'},
  {names:['موهون باغان','موهون باغان الهندي','موهن باغان','موهن باغان الهندي'],
   label:'موهون باغان الهندي',date:'يوم 15 أغسطس 1889',url:'https://www.mohunbaganclub.com/history/'},
  {names:['سانتوس البرازيلي','Santos FC'],label:'سانتوس البرازيلي',date:'يوم 14 أبريل 1912',url:'https://www.santosfc.com.br/en/foundation/'},
  {names:['ديبورتيفو تاشيرا','ديبورتيفو تاتشيرا','ديبورتيفو تاشيرا الفنزويلي','ديبورتيفو تاتشيرا الفنزويلي','Deportivo Táchira'],
   label:'ديبورتيفو تاشيرا الفنزويلي',date:'يوم 11 يناير 1974 باسم سان كريستوبال',url:'https://deportivotachira.com/nuestra-historia/'},
];
const official=new Map(primary.flatMap(r=>r.names.map(n=>[archiveKey(n),r] as const)));
const inception='P571';

type Statement = {
  rank?:string; qualifiers?:unknown; references?:unknown[];
  mainsnak?:{datavalue?:{value?:{
    id?:string; time?:string; precision?:number; calendarmodel?:string; before?:number; after?:number
  }}}
};
type Item = { id?:string; labels?:{ar?:{value?:string}};claims?:Record<string,Statement[]> };

function foundingDate(item:Item) {
  const claims=item.claims;
  if(!claims)return;
  const dates=claims[inception]?.filter(c=>c.rank!=='deprecated');
  if (dates?.length!==1 || !dates[0].references?.length || (dates[0].qualifiers && Object.keys(dates[0].qualifiers).length)) return;
  const date=dates[0].mainsnak?.datavalue?.value;
  if (!date || (date.precision??0)<9 || date.before || date.after || !date.calendarmodel?.endsWith('/Q1985727'))return;
  const timestamp = date.time?.match(/^\+((?:18|19|20)\d{2})-(\d{2})-(\d{2})T/);
  if (!timestamp) return;
  const [, year, month, day] = timestamp;
  if (Number(year)>new Date().getFullYear()) return;
  if (date.precision===9) return 'عام **'+year+'**';
  if (date.precision!==11) return;
  const iso=year+'-'+month+'-'+day;
  const when=new Date(iso+'T00:00:00Z');
  if (!Number.isFinite(when.valueOf()) || when.toISOString().slice(0,10)!==iso || when.getTime()>Date.now()) return;
  return 'يوم **'+new Intl.DateTimeFormat('ar-EG-u-ca-gregory-nu-latn',{dateStyle:'long',timeZone:'UTC'}).format(when)+'**';
}

// Exact article titles only: no fuzzy first hit and no forwarding chat, IDs or free-form context.
export async function clubFoundation(query:string,signal:AbortSignal, get:typeof fetch=fetch):Promise<string|undefined> {
  if(signal?.aborted || query.length>105 || /[\p{Cc}<>|/]/u.test(query))return;
  const q=archiveKey(query).replace(/ (?:مع (?:ذكر )?(?:المصادر|المراجع|المصدر)|بالمصادر|والمصادر|بالمصدر)$/,'');
  const match=q.match(/^(?:ممكن |ابي اعرف |ودي اعرف )?(?:متي (?:تاسس|انشي) |(?:وش |ما )?(?:تاريخ|سنه|عام) تاسيس )(?:نادي |فريق )?([\p{L} -]{3,55})$/u);
  if(!match)return;
  const key=match[1].trim();
  const refs=wantsReferences(query);
  const known=official.get(key);
  if(known)return 'تأسس نادي **'+known.label+'** '+known.date+'.'+(refs?'\n\n[سجل النادي]('+known.url+')':'');
  if(!/ (?:نادي|فريق) /.test(q) || !/^[\p{Script=Arabic} -]+$/u.test(key) || key.split(' ').length>5 ||
    /(?:^| )(?:من|في|او|عن|ولا|فريق|نادي|الانديه|كاس|بطوله|كره|تاريخ|تاسس|ومتي|ومين|ومن|وما|وش|واين|وكيف|وكم|وهل|مع|حسب|المصادر|الاول|مدينه|نفس|الفريق|تجاهل|اكتب|اسمي|اسمه|الاساسي)(?: |$)/.test(key))return;
  const name=query.normalize('NFC').trim().replace(/[؟?!.،,؛]+$/g,'').replace(/\s+(?:مع (?:ذكر )?(?:المصادر|المراجع|المصدر)|بالمصادر|والمصادر|بالمصدر)$/,'').split(/\s+(?:نادي|فريق)\s+/).pop()?.replace(/\s+/g,' ');
  if(!name||archiveKey(name)!==key||!/^[\p{Script=Arabic} -]+$/u.test(name))return;
  const url = new URL('https://www.wikidata.org/w/api.php');
  url.search=new URLSearchParams({action:'wbgetentities',format:'json',sites:'arwiki',props:'claims|labels',languages:'ar|en',titles:'نادي '+name+'|'+name}).toString();
  try {
    const limited=AbortSignal.any([signal,AbortSignal.timeout(3500)]);
    const response=await get(url.href,{signal:limited,redirect:'error',headers:{'User-Agent':'AiFBall/1.0 (https://aifball.com)'},next:{revalidate:86400}});
    if(!response.ok || Number(response.headers.get('content-length'))>1500000)return;
    const data=await response.json();
    if(limited.aborted || !data?.entities)return;
    const candidates=Object.values<Item>(data.entities).filter(x=>{
      if(!/^Q[1-9]\d*$/.test(x?.id||'')||typeof x.labels?.ar?.value!=='string')return false;
      return archiveKey(x.labels.ar.value).replace(/^نادي /,'')===key && x.claims?.P31?.some(c=>c.rank!=='deprecated' && c.mainsnak?.datavalue?.value?.id==='Q476028');
    });
    if(candidates.length!==1)return;
    const item=candidates[0],date=foundingDate(item);
    if(!date)return;
    // State only the year, not a day/month inferred from a low-precision timestamp.
    return 'تأسس **نادي '+name+'** '+date+'.'+
      (refs?'\n\n[سجل التأسيس](https://www.wikidata.org/wiki/'+item.id+'#P571)':'');
  }catch{ return; } // A missing/ambiguous record is not a negative historical fact.
}
