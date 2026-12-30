import type { ArchiveTurn } from './football-archive';

// Men's European Cup/UCL final match sheets (UEFA statistics handbook, "Finals results
// and line-ups"). Keys are the calendar year of the final, not the start of the season.
// Winner first. Each side: club, coach, starting goalkeeper, starting captain. Unknown fields stay empty.
const source='https://www.uefa.com/MultimediaFiles/Download/competitions/Statistics/01/85/99/80/1859980_DOWNLOAD.pdf#page=70';
type Side = [string,string,string,string];
const finals:Record<string,[Side,Side]>={
  1993:[['مارسيليا','ريمون غوتالس','فابيان بارتيز','ديدييه ديشامب'],['ميلان','فابيو كابيلو','سيباستيانو روسي','فرانكو باريزي']],
  1994:[['ميلان','فابيو كابيلو','سيباستيانو روسي','ماورو تاسوتي'],['برشلونه','يوهان كرويف','أندوني زوبيزاريتا','خوسيه ماري باكيرو']],
  1995:[['اياكس','لويس فان خال','إدوين فان دير سار','داني بليند'],['ميلان','فابيو كابيلو','سيباستيانو روسي','فرانكو باريزي']],
  1996:[['يوفنتوس','مارتشيلو ليبي','أنجلو بيروتزي','جانلوكا فيالي'],['اياكس','لويس فان خال','إدوين فان دير سار','داني بليند']],
  1997:[['دورتموند','أوتمار هيتسفيلد','شتيفان كلوس','ماتياس زامر'],['يوفنتوس','مارتشيلو ليبي','أنجلو بيروتزي','أنجلو بيروتزي']],
  1998:[['ريال مدريد','يوب هاينكس','بودو إيلغنر','فرناندو هييرو'],['يوفنتوس','مارتشيلو ليبي','أنجلو بيروتزي','أنجلو بيروتزي']],
  1999:[['مانشستر يونايتد','أليكس فيرغسون','بيتر شمايكل','بيتر شمايكل'],['بايرن ميونخ','أوتمار هيتسفيلد','أوليفر كان','أوليفر كان']],
  2000:[['ريال مدريد','فيسنتي ديل بوسكي','إيكر كاسياس','فرناندو ريدوندو'],['فالنسيا','هيكتور كوبر','سانتياغو كانيزاريس','']],
  2001:[['بايرن ميونخ','أوتمار هيتسفيلد','أوليفر كان','شتيفان إيفنبرغ'],['فالنسيا','هيكتور كوبر','سانتياغو كانيزاريس','غايزكا مندييتا']],
  2002:[['ريال مدريد','فيسنتي ديل بوسكي','سيزار سانشيز','فرناندو هييرو'],['باير ليفركوزن','كلاوس توبمولر','هانس يورغ بوت','كارستن راميلو']],
  2003:[['ميلان','كارلو أنشيلوتي','ديدا','باولو مالديني'],['يوفنتوس','مارتشيلو ليبي','جانلويجي بوفون','أليساندرو ديل بييرو']],
  2004:[['بورتو','جوزيه مورينيو','فيتور بايا','خورخي كوستا'],['موناكو','ديدييه ديشامب','فلافيو روما','لودوفيك جيولي']],
  2005:[['ليفربول','رافاييل بينيتيز','يرزي دوديك','ستيفن جيرارد'],['ميلان','كارلو أنشيلوتي','ديدا','باولو مالديني']],
  2006:[['برشلونه','فرانك ريكارد','فيكتور فالديس','كارليس بويول'],['ارسنال','أرسين فينغر','ينس ليمان','تييري هنري']],
  2007:[['ميلان','كارلو أنشيلوتي','ديدا','باولو مالديني'],['ليفربول','رافاييل بينيتيز','بيبي رينا','ستيفن جيرارد']],
  2008:[['مانشستر يونايتد','أليكس فيرغسون','إدوين فان دير سار','ريو فرديناند'],['تشيلسي','أفرام غرانت','بيتر تشيك','جون تيري']],
  2009:[['برشلونه','بيب غوارديولا','فيكتور فالديس','كارليس بويول'],['مانشستر يونايتد','أليكس فيرغسون','إدوين فان دير سار','']],
  2010:[['انتر ميلان','جوزيه مورينيو','جوليو سيزار','خافيير زانيتي'],['بايرن ميونخ','لويس فان خال','هانس يورغ بوت','مارك فان بومل']],
  2011:[['برشلونه','بيب غوارديولا','فيكتور فالديس','تشافي هيرنانديز'],['مانشستر يونايتد','أليكس فيرغسون','إدوين فان دير سار','نيمانيا فيديتش']],
  2012:[['تشيلسي','روبرتو دي ماتيو','بيتر تشيك','فرانك لامبارد'],['بايرن ميونخ','يوب هاينكس','مانويل نوير','فيليب لام']],
};
const variants:Record<string,string>={
  'برشلونه':'برشلونة','ارسنال':'أرسنال','اياكس':'أياكس','انتر ميلان':'إنتر ميلان',
};
const label=(team:string)=>variants[team]||team;

export function finalRole(q:string,turn:ArchiveTurn):string|undefined {
  if (!['position','coach','history'].includes(turn.kind) || !turn.period) return;
  if (!/^(?:19|20)\d{2}(?:[/-](?:\d{4}|\d{2}))?$/.test(turn.period)) return;
  const [start,end]=turn.period.split(/[/-]/);
  const year=Number(start)+(end?1:0);
  if (end && ![String(year),String(year).slice(-2)].includes(end)) return;
  const sides=finals[year];
  if (!sides) return;

  // Consume the entire question. A different opponent, competition, category,
  // round, substitute or additional request must go to research, not this sheet.
  const normalized=q.replace(/^(?:من|مين|منو|منهو) (?:هو |اللي )?(?:كان )?/,'')
    .replace(/^(?:مدرب|درب|يدرب) /,'مدرب ')
    .replace(/^(?:حارس(?: مرمي)?|الحارس(?: الاساسي)?) /,'حارس ')
    .replace(/^(?:قايد|كابتن) /,'قائد ')
    .replace(/(?:^| )ايه سي ميلان(?= |$)/g,' ميلان')
    .replace(/دوري ابطال اوروبا|دوري الابطال|دوري ابطال اوربا/g,'الابطال')
    .replace(/بايرن ميونيخ/g,'بايرن ميونخ').replace(/اياكس امستردام/g,'اياكس')
    .replace(/(?:بوروسيا|بروسيا) دورتموند/g,'دورتموند').replace(/بورتو البرتغالي/g,'بورتو')
    .replace(/(?:^| )انتر(?= |$)(?! ميلان)/g,' انتر ميلان')
    .replace(/مان يونايتد/g,'مانشستر يونايتد').replace(/(?:^| )اليوفي(?= |$)/g,' يوفنتوس')
    .replace(/\s+/g,' ').trim();
  const request=normalized.match(/^(مدرب|حارس|قائد) (?:نادي )?(.+)$/);
  if (!request) return;
  const [,role,subject]=request;
  const yearToken=turn.period;
  for(const [i,side] of sides.entries()){
    const [team,coach,keeper,captain]=side;
    const opponent=sides[1-i][0];
    if (!subject.startsWith(team+' ')) continue;
    const rest=subject.slice(team.length+1).replace(/^(?:الاساسي |الاول )?/,'');
    const clean=rest.replace(' ضد '+opponent+' ',' ').replace(' امام '+opponent+' ',' ')
      .replace(new RegExp(' (?:ضد|امام) '+opponent+'$'),'');
    const scope=clean.replace(/^(?:في |ب)?(?:مباراه )?/,'');
    if (!scope.endsWith(' '+yearToken)) continue;
    const contextKey=scope.slice(0,-yearToken.length-1).replace(/ (?:سنه|عام|موسم)$/,'');
    const final=/^(?:نهايي الابطال|الابطال نهايي)$/.test(contextKey) || (contextKey==="نهايي" && clean!==rest);
    const title=role==='مدرب' && i===0 && /^(?:يوم|لما) (?:اخذ |حقق |فاز ب)الابطال$/.test(contextKey);
    if (!final && !title) continue;
    const name=role==='مدرب'?coach:role==='حارس'?keeper:captain;
    if (!name) return;
    const context='نهائي دوري أبطال أوروبا '+year+' أمام '+label(opponent);
    const extra=role==='حارس'&&team==='ريال مدريد'&&year===2002?' ودخل إيكر كاسياس بديلًا له في الدقيقة ٦٨.':'';
    return '**'+name+'** هو '+(role==='حارس'?'حارس '+label(team)+' الأساسي':role+' '+label(team))+' في '+context+'.'+extra+
      (turn.refs?'\n\n[سجل UEFA للنهائيات والتشكيلات]('+source+')':'');
  }
}
