type FormulaRow = {rank:number; name:string; value:string; secondary?:string; logo?:string; photo?:string};
const plain = (html:string) => html.replace(/<[^>]+>/g,'').replace(/&nbsp;|\s+/g,' ').replace(/&#x27;|&#39;/g,"'").replace(/&amp;/g,'&').trim();

// Strict, read-only fallback. Never run embedded scripts, combine different
// tables or treat another year's page as the requested championship.
export function officialFormulaRows(html:string, year:number, drivers:boolean):FormulaRow[] {
  if (html.length>2_000_000) return [];
  const title = plain(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '').toLowerCase();
  if(title !== year+(drivers?" drivers' standings":" teams' standings"))return [];
  const table = html.match(/<table\b[^>]*>([\s\S]*?)<\/table>/i)?.[1] ?? '';
  const rows:FormulaRow[]=[];
  const links=new Set<string>();
  for(const [_,tr] of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
    const cells=Array.from(tr.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi),m=>m[1]);
    if (!cells.length)continue;
    if (cells.length!==(drivers?5:3) || rows.length>=60)return [];
    const rank=Number(plain(cells[0])), value=plain(cells[cells.length-1]);
    const href=cells[1].match(/\bhref="([^"]+)"/)?.[1];
    const prefix='/en/results/'+year+'/'+(drivers?'drivers':'team')+'/';
    if(!href?.startsWith(prefix)||links.has(href)||rank!==rows.length+1||!/^\d{1,4}(?:\.\d+)?$/.test(value))return [];
    links.add(href);
    const parts=Array.from(cells[1].matchAll(/<span\b[^>]*>([^<]+)<\/span>/gi),m=>plain(m[1])).filter(Boolean);
    const name=drivers ? parts.slice(0,2).join(' ') : plain(cells[1]);
    const secondary=drivers ? plain(cells[3]) : undefined;
    if(!name || (drivers && (parts.length<2 || !secondary)))return [];
    const image=(cell:string, suffix:string) => {
      const src=cell.match(/<img\b[^>]*\ssrc="([^"]+)"/i)?.[1];
      if (!src?.startsWith('https://media.formula1.com/image/upload/') ||
          !src.includes('/common/f1/'+year+'/') || !src.endsWith(suffix))return;
      return src;
    };
    const photo=drivers ? image(cells[1],'right.webp') : undefined;
    const logo=image(cells[drivers?3:1],'logowhite.webp');
    rows.push({rank,name,value,secondary,logo,photo});
  }
  return rows.length>=(drivers?10:5) ? rows : [];
}
