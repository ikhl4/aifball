import { COMPETITIONS } from './competitions';
import { domestic, seasonFor } from './league-fixtures';

// Keep the text shown in the conversation unchanged. Reconstruct just the scope
// of a short follow-up from the immediately preceding structured answer.
export function leagueFollowup(query:string, previous:string, now=new Date()):string {
  if (!previous || query.length>95) return query;
  const q=query.normalize('NFKC').replace(/[٠-٩]/g,x=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(x)))
    .replace(/[\u064b-\u065fـ؟?!.،]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه')
    .trim().replace(/^(?:طيب\s+)?و?\s*/,'').replace(/\s+/g,' ');
  const rows=previous.trim().split('\n');
  const heading=rows[0].startsWith('حسب الجدول المحفوظ')?rows[2]:rows[0];
  const fixture=heading?.match(/^\*\*(الجولة (\d+)|مباريات \d{4}-\d{2}-\d{2}|أقرب مباراة مجدولة في الدوري حسب البيانات المتاحة) \| (.+) · (\d{4}(?:\/\d{2})?)\*\*$/);
  const ranking=rows.at(-1)?.match(/^(.+) · (\d{4}(?:\/\d{2})?) · المصدر (?:FotMob|ESPN|SAFF|API-Football)$/);
  if(fixture && !rows.some(line=>line.startsWith('بتوقيت الرياض · المصدر ')))return query;
  if(!fixture && (!ranking||!/^\*\*.+\*\*(?: يتصدر|$)/.test(heading||'')))return query;
  const name=fixture?.[3]??ranking?.[1];
  const season=fixture?.[4]??ranking?.[2];
  const code=Object.keys(domestic).find(id=>COMPETITIONS[id].ar===name);
  if(!code||!season||!name)return query;
  const scope=name+(Number(season.slice(0,4))===seasonFor(code,now)?'':' موسم '+season);
  const relative=q.match(/^(?:مباريات )?(?:الجوله )?(?:اللي |الي |التي )?(بعدها|قبلها|التاليه|السابقه)$/);
  if(relative && fixture?.[2]){
    const n=Number(fixture[2])+(/قبلها|السابقه/.test(relative[1])?-1:1);
    if(n<1)return query;
    return 'مباريات الجولة '+n+' في '+scope;
  }
  const round=q.match(/^(?:مباريات )?(?:الجوله|جوله) (?:رقم )?([1-9]\d?|القادمه|الجايه)$/);
  if(round)return 'مباريات الجولة '+round[1]+' في '+scope;
  const day=q.match(/^(?:مباريات )?(اليوم|امس|بكره|بكرا|غدا|بعد بكره|قبل امس)$/);
  if(day)return 'مباريات '+day[1]+' في '+name;
  if(/^(?:من |مين )?(?:الهداف|هدافه|الهدافين|هدافين|هداف الدوري)$/.test(q))return 'ترتيب الهدافين في '+scope;
  if(/^(?:ترتيب )?صناع (?:اللعب|الاهداف)$/.test(q))return 'ترتيب صناع اللعب في '+scope;
  if(/^(?:مين |من )?(?:متصدر|المتصدر|يتصدر)$/.test(q))return 'من متصدر '+scope;
  return query;
}
