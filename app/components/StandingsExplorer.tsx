'use client';
import { rankingNumber, footballDisplayName, matchNameInArabic } from '../../lib/match-display-ar';

import { useEffect, useState } from 'react';
import { COMPETITIONS } from '../../lib/competitions';
import type { AppLanguage } from '../../lib/app-language';
import RankingMedia from './RankingMedia';
import { espnAlternate } from '../../lib/standing-crests';
import { officialStatsUrl, readLeaders, type LeaderBoard, type LeaderKind } from '../../lib/leaderboard';
import { officialClubBadge } from '../../lib/official-club-badges';
import LeagueFixtures from './LeagueFixtures';
import { domestic } from '../../lib/league-fixtures';
import LeagueDashboard from './LeagueDashboard';
import OtherSportsRankings from './OtherSportsRankings';
import { footballNameInArabic } from '../../lib/football-names-ar';

const featured = ['ksa.1', 'ksa.2', 'eng.1', 'esp.1', 'ita.1', 'fra.1', 'ger.1'];
const remaining = Object.entries(COMPETITIONS).filter(([code]) => !featured.includes(code));
const sections = [
  ['senior','السعودية · الفريق الأول','Saudi Arabia · Men'],
  ['women','السعودية · السيدات','Saudi Arabia · Women'],
  ['youth','السعودية · الفئات السنية','Saudi Arabia · Youth'],
  ['girls','السعودية · الفتيات','Saudi Arabia · Girls'],
  ['academy','السعودية · الواعدين والبراعم','Saudi Arabia · Grassroots'],
  ['club','بطولات الأندية','Club competitions'],
  ['national','بطولات المنتخبات','International competitions'],
] as const;
const hasMatches = (code:string) => Boolean(domestic[code] || COMPETITIONS[code]?.saffFixtures);

export default function StandingsExplorer({ isDark = true, language = 'ar', showAttribution = true }: { isDark?: boolean; language?: AppLanguage; showAttribution?: boolean }) {
  const t = (ar: string, en: string) => language === 'ar' ? ar : en;
  const [league, setLeague] = useState('ksa.1');
  const [otherSports, setOtherSports] = useState(false);
  const [tab, setTab] = useState<'standings' | 'fixtures' | 'goals' | 'assists'>('standings');
  const selectedCompetition = COMPETITIONS[league];
  return (
    <div className="p-2 sm:p-5 space-y-2 sm:space-y-3" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <div role="group" aria-label={t('نوع الرياضة','Sport')} className="grid grid-cols-2 gap-2">
        <button type="button" aria-pressed={!otherSports} onClick={()=>setOtherSports(false)}
          className={`rounded-xl border px-2 py-1.5 sm:py-2.5 text-xs font-bold sm:text-sm ${!otherSports?'border-emerald-600 bg-emerald-700 text-white':'border-emerald-700/30'}`}>{t('⚽ كرة القدم','⚽ Football')}</button>
        <button type="button" aria-pressed={otherSports} onClick={()=>setOtherSports(true)}
          className={`rounded-xl border px-2 py-1.5 sm:py-2.5 text-xs font-bold sm:text-sm ${otherSports?'border-emerald-600 bg-emerald-700 text-white':'border-emerald-700/30'}`}>{t('🏀 الرياضات الأخرى','🏀 Other sports')}</button>
      </div>
      {otherSports ? <OtherSportsRankings language={language}/> : <>
      <div role="tablist" aria-label={t('إحصائيات كرة القدم','Football statistics')} className={selectedCompetition?.saffId?"grid grid-cols-2 gap-2":hasMatches(league)?"grid grid-cols-4 gap-1":"grid grid-cols-3 gap-1.5"}>
        {([
          ['standings','الترتيب','Standings'],
          ['fixtures','المباريات','Matches'],
          ['goals','الهدافين','Top scorers'],
          ['assists','صناع اللعب','Top assists']
        ] as const).filter(([id])=>id==='standings'||(id==='fixtures'?hasMatches(league):!selectedCompetition?.saffId)).map(([id,ar,en]) =>
          <button key={id} role="tab" type="button" aria-selected={tab===id} onClick={()=>{setTab(id);}}
            className={`min-h-8 sm:min-h-10 rounded-lg border px-1 py-1 sm:py-2 text-xs font-bold ${tab===id?'border-emerald-600 bg-emerald-700 text-white':'border-emerald-700/30'}`}>{t(ar,en)}</button>)}
      </div>
      <label className="block text-sm font-bold">
        {t('اختر البطولة', 'Choose a competition')}
        <select value={league} onChange={event => {setLeague(event.target.value); if((tab==='fixtures'&&!hasMatches(event.target.value)) || (COMPETITIONS[event.target.value]?.saffId && tab!=='fixtures'))setTab('standings')}}
          className={`mt-1 block w-full p-2 sm:p-3 rounded-xl border ${isDark ? 'bg-[#1a1c1e] text-white border-gray-700' : 'bg-white text-gray-900 border-gray-300'}`}>
          <optgroup label={t('الدوريات الرئيسية', 'Featured leagues')}>
            {featured.map(code => <option key={code} value={code}>{COMPETITIONS[code][language]}</option>)}
          </optgroup>
          {sections.map(([section,ar,en]) => (
            <optgroup key={section} label={t(ar,en)}>
              {remaining.filter(([, competition]) => (competition.saudiSection ?? competition.kind) === section).map(([code, competition]) => (
                <option key={code} value={code}>{competition[language]}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {hasMatches(league) && (tab==='fixtures'||tab==='standings') &&
        <LeagueFixtures key={league+tab} league={league} ar={language==='ar'} dark={isDark} compact={tab==='standings'} open={()=>setTab('fixtures')}/>}
      {tab === 'fixtures' ? null : tab === 'standings' ? <>
        {!selectedCompetition?.saffId && <p className="text-xs text-gray-500 leading-relaxed">{t('الترتيب حسب آخر موسم متاح، ويعرض مجموعات بطولات المنتخبات والتصفيات.', 'Standings use the latest available season and show competition groups.')}</p>}
        {selectedCompetition?.searchOnly && !selectedCompetition.standingsSource ? (
          <section className={`rounded-xl border p-3 space-y-2 ${isDark?'border-emerald-900 bg-[#111b16]':'border-emerald-200 bg-emerald-50'}`}>
            <h2 className="text-sm font-bold">{selectedCompetition[language]}</h2>
            <p className="text-xs text-gray-500">{t('ترتيب هذه البطولة غير متاح حاليًا.', 'Standings are currently unavailable.')}</p>
            {showAttribution && selectedCompetition.officialUrl && <a href={selectedCompetition.officialUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-500">{t('صفحة البطولة الرسمية','Official competition page')}</a>}
          </section>
        ) : <LeagueDashboard key={league} leagueCode={league} season="" isDark={isDark} lang={language} showAttribution={showAttribution}/>}
      </> : <PlayerRanking key={league + tab} league={league} kind={tab} language={language} isDark={isDark} showAttribution={showAttribution}/>}
      </>}
    </div>
  );
}

function RetryLeaders({seconds, ar, onRetry}:{seconds:number; ar:boolean; onRetry:()=>void}) {
  const [remaining, setRemaining] = useState(seconds);
  useEffect(() => {
    if (!seconds) return;
    const until = Date.now() + seconds * 1000;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setRemaining(left);
      if (!left) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [seconds]);
  return <button type="button" disabled={remaining > 0} onClick={onRetry}
    className="min-h-11 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-70">
    {remaining ? (ar ? `أعد المحاولة بعد ${rankingNumber(remaining, ar)} ث` : `Retry in ${remaining}s`) : (ar ? 'إعادة المحاولة' : 'Try again')}
  </button>;
}

// A keyed board prevents a previous competition or metric from flashing while a new one loads.
function PlayerRanking({league, kind, language, isDark, showAttribution}: {
  league:string; kind:LeaderKind; language:AppLanguage; isDark:boolean; showAttribution:boolean;
}) {
  const t = (ar:string, en:string) => language === 'ar' ? ar : en;
  const [board, setBoard] = useState<LeaderBoard>({status:'loading'});
  const [showAll, setShowAll] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const leaders = board.status === 'ready' ? board.players : [];
  const official = officialStatsUrl(league, kind, language === 'ar') ?? COMPETITIONS[league]?.officialUrl;
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setBoard({status:'error', retryAfter:0});
    }, 45000);
    fetch('/api/football-leaders?league=' + encodeURIComponent(league) + '&kind=' + kind, {signal:controller.signal})
      .then(response => readLeaders(response,league,kind))
      .then(result => { if (!controller.signal.aborted) setBoard(result); })
      .catch(() => { if (!controller.signal.aborted) setBoard({status:'error',retryAfter:0}); })
      .finally(() => window.clearTimeout(timeout));
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [league, kind, attempt]);
  return (
    <section className={`overflow-hidden rounded-xl border ${isDark?'border-emerald-800 bg-[#11251b]':'border-emerald-200 bg-white'}`}>
      <header className="flex items-center justify-between gap-2 p-3">
        <h2 className="text-sm font-extrabold">{kind==='goals'?t('ترتيب الهدافين','Top scorers'):t('ترتيب صناع اللعب','Top assists')}</h2>
        {showAttribution && <span className="text-xs opacity-60">{board.status === 'ready' && board.source + ' · ' + rankingNumber(board.season, language === 'ar')}</span>}
      </header>
      {board.status==='loading' && <p role="status" className="p-3 text-sm">{t('جارٍ جلب الأرقام الموثقة…','Loading verified statistics…')}</p>}
      {board.status !== 'ready' && board.status !== 'loading' && (
        <div className="space-y-2 p-3 text-sm">
          <p role="status">
            {board.status === 'unsupported'
              ? t('لا نغطي إحصائيات اللاعبين في هذه البطولة حاليًا.', 'Player rankings are not supported for this competition.')
              : board.status === 'empty'
                ? t('لم تُسجّل أسماء في قائمة هذا الموسم حتى الآن.', 'No players are listed for this season yet.')
                : t('تعذّر تحميل الإحصائيات. حاول مرة أخرى.', 'Could not load the rankings. Please try again.')}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {board.status !== 'unsupported' &&
              <RetryLeaders seconds={board.status === 'error' ? board.retryAfter : 0} ar={language === 'ar'}
                onRetry={() => { setBoard({status:'loading'}); setAttempt(n => n+1); }} />}
            {official && <a href={official} target="_blank" rel="noopener noreferrer"
              className="py-2 text-xs font-bold underline underline-offset-4">
              {t('إحصائيات البطولة الرسمية','Official competition statistics')}
            </a>}
          </div>
        </div>
      )}
      {board.status==='ready' && <>
        {(showAll?leaders:leaders.slice(0,5)).map((player,index) => <div key={player.id} className="flex items-center gap-2 border-t border-emerald-700/15 px-2 py-2">
          <bdi className="w-5 shrink-0 text-center text-xs font-extrabold text-emerald-500">{rankingNumber(index+1, language === 'ar')}</bdi>
          <RankingMedia key={[player.id,player.photo,player.logo].join(':')} name={player.name} photo={player.photo} logo={officialClubBadge(player.team) ?? player.logo}
            alternateLogo={officialClubBadge(player.team) ? player.logo : espnAlternate(player.logo)}/>
          <div className="min-w-0 flex-1"><bdi dir="auto" className="block truncate text-xs font-bold">{language === 'ar' ? matchNameInArabic(player.name) : player.name}</bdi><bdi dir="auto" className="block truncate text-[11px] opacity-60">{language === 'ar' ? footballDisplayName(player.team,'ar') : player.team}</bdi></div>
          <bdi className="min-w-7 text-center text-sm font-extrabold">{rankingNumber(player.value, language === 'ar')}</bdi>
        </div>)}
        {leaders.length>5 && <button type="button" onClick={()=>setShowAll(!showAll)} className="w-full border-t border-emerald-700/15 px-3 py-2 text-xs font-bold text-emerald-500">
          {showAll?t('عرض أقل','Show fewer'):t('عرض الترتيب كامل','Show full ranking')}
        </button>}
      </>}
    </section>
  );
}
