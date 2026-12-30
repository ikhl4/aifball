// Shared between the public feed, search and the local reading list.
export const sections = ['الكل', 'السعودية', 'أوروبا', 'الانتقالات', 'المنتخبات', 'العالم'] as const;
export type Section = typeof sections[number];
export type Story = {
  id: string; text: string; url: string; publishedAt: string; author: string;
  images: string[]; topics: Section[]; classification: 'unverified_report';
};

export const dayMs = 86_400_000;
export const newsSources = {
  riyadh: { name:'الرياضية', host:'arriyadiyah.com', images:['arriyadiyah.com'] },
  saudi: { name:'سبورت السعودية', host:'www.sportksa.net', images:['sportksa.net','www.sportksa.net','s1.sportksa.net','s2.sportksa.net','s3.sportksa.net'] },
  europe: { name:'هاي كورة', host:'hihi2.com', images:['hihi2.com','sc1.hihi2.com','sc2.hihi2.com','sc3.hihi2.com'] },
  search: { name:'أخبار Google', host:'news.google.com', images:[] },
} as const;

export function safeNewsUrl(value:string, hosts:readonly string[]) {
  if (!value || !/^https:\/\//i.test(value) || /[\s\\<>]/.test(value)) return;
  try {
    const u = new URL(value);
    if (u.username || u.password || u.port || !hosts.includes(u.hostname) || u.pathname==='/') return;
    u.hash='';
    return u.href;
  } catch { return; }
}

export function cleanHeadline(title:string, author:string) {
  const headline=title.replace(/\s+/g,' ').trim();
  const parts=headline.split(/\s+[-|–—]\s+/);
  if(parts.length>1 && normalizeNews(parts[parts.length-1])===normalizeNews(author))parts.pop();
  return parts.join(' - ').trim();
}

export function normalizeNews(text:string) {
  return text.toLowerCase().replace(/[\u064B-\u065F\u0670ـ]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي')
    .replace(/ة/g,'ه').replace(/[٠-٩]/g,n=>String(n.charCodeAt(0)-1632))
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}

export function newsMatches(story:Story, query:string, section:Section) {
  if(section!=='الكل' && !story.topics.includes(section))return false;
  const haystack=normalizeNews(story.text+' '+story.author+' '+story.topics.join(' '));
  return normalizeNews(query).split(' ').every(word=>haystack.includes(word));
}

export function isRecent(date:string, now:number) {
  const age=now-Date.parse(date);
  return age>=-300_000 && age<=dayMs;
}

// Only rehydrate approved, plain-text fields. Never accept arbitrary localStorage links or pixels.
export function readBookmarks(raw:string | null):Story[] {
  try {
    const rows:unknown=JSON.parse(raw || '[]');
    if(!Array.isArray(rows))return [];
    return rows.slice(0,50).flatMap((s:Story)=>{
      if(!s || typeof s.url!=='string' || typeof s.text!=='string'||typeof s.author!=='string'||
        typeof s.publishedAt!=='string' || !Number.isFinite(Date.parse(s.publishedAt))||!Array.isArray(s.topics))return [];
      const source=Object.values(newsSources).find(p=>safeNewsUrl(s.url,[p.host]));
      if(!source)return [];
      const img=Array.isArray(s.images)&&typeof s.images[0]==='string'?safeNewsUrl(s.images[0],source.images):undefined;
      return [{id:s.url,url:s.url,author:s.author.slice(0,75),text:s.text.slice(0,300),publishedAt:s.publishedAt,
        images:img?[img]:[],topics:s.topics.filter(t=>sections.includes(t)),classification:'unverified_report' as const}];
    });
  } catch { return []; }
}
