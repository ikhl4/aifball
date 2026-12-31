import { clubMentions } from './football-names-ar';

export function liveStatsTeams(text:string){
  const q=text.normalize('NFD').replace(/[\p{M}ـ]/gu,'').replace(/ة/g,'ه');
  if(!/احصا[ءئي]?يات|احصاءات|ارقام|استحواذ|تسديدات/.test(q) ||
     !/حاليا|الان|مباشر|الجاريه|المقامه الان/.test(q) ||
     /امس|سابق|الماضي|تاريخ|موسم|نهائي عام|[0-9٠-٩]{4}|مقارنه|سيدات|نسائي|ناشئ|ناشي|للشباب|رديف|تحت *[0-9٠-٩]|women|youth|reserves|u-?[0-9]/i.test(q))return;
  const teams=clubMentions(text);
  if(teams.length===2)return teams.map(t=>t.ar);
}
