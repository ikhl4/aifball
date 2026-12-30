export const games = {
  eng: ['الإنجليزي','الدوري الإنجليزي','https://fantasy.premierleague.com/ar'],
  ksa: ['السعودي','دوري روشن','https://fantasy.spl.com.sa'],
  esp: ['الإسباني','الدوري الإسباني','https://www.laliga.com/en-GB/apps/laligafantasy'],
} as const;
export type Game = keyof typeof games;
export const states = { ok:'متاح', injured:'مصاب', doubtful:'مشاركته محل شك', suspended:'موقوف', out:'غير متاح', unknown:'غير محدد' };
export const positions = ['كل المراكز','حارس','دفاع','وسط','هجوم'];
export type Player = {
  id:string; photo:string|null; name:string; original:string; team:string; pos:number; status:keyof typeof states;
  total:number; round:number|null; form:number|null; news:string; date:string;
  chance:number|null; yellow:number|null; red:number|null; minutes:number|null;
  eligible:boolean;
};
export type Board = { league:Game; players:Player[]; week:number|null; next:number|null; deadline:string; updated:string };
export function suggestions(players:Player[]) {
  return players.filter(p=>p.status==='ok' && p.eligible && (p.chance===null || p.chance===100)
    && p.total>0 && p.form!==null && p.form>0 && (p.minutes===null || p.minutes>=90))
    .sort((a,b)=>Number(b.form)-Number(a.form)||b.total-a.total);
}

export const shapes=['3-4-3','3-5-2','4-3-3','4-4-2','4-5-1','5-2-3','5-3-2','5-4-1'];
export function lineup(players:Player[],future:boolean,shape=''){
  const score=(p:Player)=>Number(future?p.form:p.round);
  const pool=future?suggestions(players):players.filter(p=>p.round!==null)
    .sort((a,b)=>score(b)-score(a)||b.total-a.total);
  if(!pool.some(p=>score(p)>0))return null;
  const groups=[1,2,3,4].map(pos=>pool.filter(p=>p.pos===pos));
  return shapes.filter(code=>!shape||shape===code).flatMap(code=>{
    const sizes=[1,...code.split('-').map(Number)];
    const lines=groups.map((group,i)=>group.slice(0,sizes[i]));
    if(lines.some((line,i)=>line.length!==sizes[i]))return [];
    const xi=lines.flat();
    return [{code,lines,points:xi.reduce((v,p)=>v+score(p),0),
      star:xi.reduce((a,b)=>score(a)>=score(b)?a:b)}];
  }).sort((a,b)=>b.points-a.points)[0]??null;
}
