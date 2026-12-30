import { loadBoard } from '../../../lib/fantasy-feed';
import { parseNews } from '../../../lib/world-news-feed';

const queries={
  ksa:'("دوري روشن" OR "الدوري السعودي")',
  eng:'("الدوري الإنجليزي" OR "البريميرليج")',
  esp:'("الدوري الإسباني" OR "الليغا")',
};

export async function GET(req:Request) {
  const params=new URL(req.url).searchParams;
  const league=params.get('league');
  if(league!=='eng' && league!=='ksa' && league!=='esp') return Response.json({error:'league'},{status:400});
  const headers={'Cache-Control':'public, max-age=30, s-maxage=300, stale-while-revalidate=60'};
  try {
    if(params.get('news')==='1'){
      const q=queries[league]+' (إصابة OR غياب OR إيقاف OR جاهزية OR تدريبات OR فانتازي) when:1d';
      const rss=await fetch('https://news.google.com/rss/search?'+new URLSearchParams({q,hl:'ar',gl:'SA',ceid:'SA:ar'}),
        {cache:'no-store',signal:AbortSignal.timeout(6000)});
      if(!rss.ok) throw Error('News unavailable');
      const stories=parseNews(await rss.text(),'search',Date.now()).sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt));
      return Response.json(stories.slice(0,12),{headers});
    }
    return Response.json(await loadBoard(league),{headers});
  } catch {
    return Response.json({error:'unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
  }
}
