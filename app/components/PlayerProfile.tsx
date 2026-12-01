'use client';

import { useEffect, useState } from 'react';
import type { PlayerData } from '../../lib/player-profile-data';
import { footballNameInArabic } from '../../lib/football-names-ar';
import { COMPETITIONS } from '../../lib/competitions';
import SeasonText from './SeasonText';
import { fetchPlayerProfile } from '../../lib/player-profile-client';
import { playerProfileStatus } from '../../lib/player-profile-status';
import { qualifiedPlayerLookup, retiredNoorLookup } from '../../lib/player-identity';

interface PlayerProfileProps {
  playerName: string;
  requestQuery?: string;
  seasons?: string;
  selectedSeason?: string;
  details?: Record<string, string>;
  isDark?: boolean;
}

function safeSource(source?: string) {
  if (!source) return undefined;
  try {
    const url = new URL(source);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export default function PlayerProfile({ playerName, requestQuery, seasons, selectedSeason, details: suppliedDetails, isDark = true }: PlayerProfileProps) {
  const available = [...new Set((seasons ?? '').split(',').map(value => value.trim())
    .filter(value => /^\d{4}(?:-\d{4})?$/.test(value)))].sort().reverse();
  const [selection, setSelection] = useState(selectedSeason ?? '');
  const inferredSeason = suppliedDetails?.current_season && /^\d{4}(?:-\d{4})?$/.test(suppliedDetails.current_season) ? suppliedDetails.current_season : undefined;
  const season = available.includes(selection) ? selection : (available[0] || inferredSeason);
  const qualifier = qualifiedPlayerLookup(requestQuery || '');
  const lookupName = qualifier ? `${qualifier.name} (${qualifier.club})` : retiredNoorLookup(requestQuery || '') || suppliedDetails?.lookup_origin || suppliedDetails?.lookup_name || playerName;
  const [provider, setProvider] = useState<{ key: string; data?: PlayerData }>();
  const [lookupRetry, setLookupRetry] = useState(0);
  const lookupKey = lookupName + ':' + (season || '');
  const fetched = provider?.key === lookupKey ? provider.data : undefined;
  const lookupStatus = playerProfileStatus(provider?.key === lookupKey, fetched?.status);
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ name: lookupName });
    if (season) params.set('season', season);
    setProvider(undefined);
    fetchPlayerProfile(params, controller.signal)
      .then(data => { if (!controller.signal.aborted) setProvider({ key: lookupKey, data: data || undefined }); })
      .catch(() => { if (!controller.signal.aborted) setProvider({ key: lookupKey }); });
    return () => controller.abort();
  }, [lookupName, lookupKey, season, lookupRetry]);
  const verifiedRows = fetched?.status === 'found' ? fetched.rows : [];
  const providerFields: Record<string, string> = {};
  if (season && verifiedRows.length) {
    providerFields['season_' + season.replace('-', '_') + '_competitions'] = verifiedRows.map(row =>
      [footballNameInArabic(row.team) || row.team, COMPETITIONS[row.league]?.ar || ({ 'ger.dfb_pokal': 'كأس ألمانيا', 'eng.league_cup': 'كأس الرابطة الإنجليزية', 'esp.copa_del_rey': 'كأس ملك إسبانيا', 'ita.coppa_italia': 'كأس إيطاليا', 'eng.fa': 'كأس الاتحاد الإنجليزي' } as Record<string, string>)[row.league] || row.competition, row.source, row.matches, row.starts,
        row.substitutes, row.minutes, row.goals, row.assists, row.yellows, row.reds]
        .map(value => value === null ? '' : String(value)).join('|')).join(';');
  }
  const details = { ...suppliedDetails, ...providerFields };

  const seasonKey = season ? 'season_' + season.replace('-', '_') : '';
  const seasonSummary = seasonKey ? details?.[seasonKey] : undefined;
  const seasonSource = seasonKey ? details?.[seasonKey + '_source'] : undefined;
  // Provider schema: matches | starts | substitute appearances | minutes | goals | assists | yellow | red.
  // Never shift fields when a value is blank, and never promote minutes/subs to appearances.
  const competitionLabels = ['المباريات', 'أساسي', 'دخل بديلاً', 'الدقائق', 'الأهداف', 'الصناعات', 'الإنذارات', 'الطرد'];
  const primaryLabels = ['المباريات', 'الأهداف', 'الصناعات', 'الدقائق', 'أساسي', 'دخل بديلاً'];
  const competitions = (details?.[seasonKey + '_competitions'] ?? '').split(';').flatMap(line => {
    const [team, competition, source, ...values] = line.split('|').map(value => value.trim());
    const href = safeSource(source);
    if (!team || !competition || !href || values.length !== competitionLabels.length) return [];

    // Fixed-position schema: GP | GS | SUB | MIN | G | A | YC | RC.
    // Blank means unknown, not zero. Reject malformed or impossible records.
    const parsed = values.map(value => /^\d+$/.test(value) ? Number(value) : null);
    if (values.some((value, index) => value !== '' && parsed[index] === null)) return [];
    const [matches, starts, substitutes, minutes, goals, assists, yellows, reds] = parsed;
    if (parsed.some(value => value !== null && (!Number.isSafeInteger(value) || value > 100000))) return [];
    if (matches !== null && (matches > 100 || (starts !== null && starts > matches) ||
      (substitutes !== null && substitutes > matches) ||
      (starts !== null && substitutes !== null && starts + substitutes > matches) ||
      (minutes !== null && minutes > matches * 130) ||
      (goals !== null && goals > matches * 8) ||
      (assists !== null && assists > matches * 8))) return [];
    if (minutes !== null && matches === null && minutes > 12000) return [];
    if (yellows !== null && yellows > 100 || reds !== null && reds > 100) return [];
    if (matches === null && goals === null && assists === null) return [];
    const numbers = parsed.flatMap((value, index) =>
      value === null ? [] : [{ label: competitionLabels[index], value: String(value) }]);
    return [{ team, competition, href, numbers }];
  });
  // Only a provider-verified all-competitions row may be used as the headline total.
  // League-only rows must never be presented as the entire club season.
  const allCompetitionRows = competitions.filter(item => /(?:جميع المسابقات|كل البطولات|all competitions|all comps|overall)/i.test(item.competition));
  const verifiedSeasonTotal = allCompetitionRows.length === 1 ? allCompetitionRows[0] : undefined;
  const hasSeasonSummary = competitions.length > 0 || Boolean(seasonSummary?.trim() && safeSource(seasonSource));

  // Career totals come only from the explicitly sourced career summary.
  // Do not combine them with single-season figures or invent missing values.
  const careerSource = safeSource(details?.career_source);
  const retired = ['retired', 'معتزل', 'اعتزل'].includes((details?.status || details?.career_status || '').trim().toLowerCase());
  // Superstar cards emphasize career totals; other active players lead with their season.
  const careerFirst = retired || /(?:cristiano|ronaldo|رونالدو|messi|ميسي|neymar|نيمار)/i.test(playerName) || details?.default_view === 'career';
  const [view, setView] = useState<'career' | 'season' | 'history' | 'profile' | null>(null);
  const careerText = careerSource ? (details?.career_summary ?? '') : '';
  // Accept verified numeric fields first, then extract totals from the sourced summary.
  // Both Arabic- and Latin-digit spellings and either word order are supported.
  const normalizeDigits = (value: string) => value.replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit))).replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)));
  const careerFields = [
    { label: 'المباريات', explicit: details?.career_matches, terms: '(?:مباراة|مباريات|المباريات|المشاركات)' },
    { label: 'الأهداف', explicit: details?.career_goals, terms: '(?:هدف(?:ًا|ا|اً)?|أهداف|الأهداف)' },
    { label: 'التمريرات الحاسمة', explicit: details?.career_assists, terms: '(?:صناعة|صناعات|الصناعات|تمريرة حاسمة|تمريرات حاسمة)' },
  ];
  const careerTotals = careerSource ? careerFields.flatMap(({ label, explicit, terms }) => {
    const cleanText = normalizeDigits(careerText);
    const before = new RegExp('([0-9][0-9,]*)\\s*' + terms, 'i');
    const after = new RegExp(terms + '\\s*[:：]?\\s*([0-9][0-9,]*)', 'i');
    const candidate = explicit || cleanText.match(before)?.[1] || cleanText.match(after)?.[1];
    const value = candidate && normalizeDigits(candidate).replace(/,/g, '');
    return value && /^\d+$/.test(value) ? [{ label, value: Number(value).toLocaleString('en-US') }] : [];
  }) : [];
  const careerHeadline = careerFields.map(({ label }) => ({
    label,
    value: careerTotals.find(item => item.label === label)?.value ?? '—',
  }));
  const trophySource = safeSource(details?.trophies_source || details?.honours_source);
  const trophyValue = details?.trophies_count || details?.honours_count;
  const trophyCount = trophySource && trophyValue && /^\\d+$/.test(normalizeDigits(trophyValue))
    ? normalizeDigits(trophyValue) : undefined;
  const contractDate = safeSource(details?.contract_source) && (/^\d{4}-\d{2}-\d{2}$/.test(details?.contract_end || '') || /^\d{4}$/.test(details?.contract_end || ''))
    ? details?.contract_end : undefined;
  const currentClub = details?.club || 'النادي الحالي غير متاح';

  const photo = [fetched?.photo?.url, details?.image_url, details?.photo_url, details?.portrait_url].map(safeSource).find(Boolean);
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const visiblePhoto = photo && photo !== failedPhoto ? photo : undefined;
  const individualHonours = details?.individual_awards || details?.individual_honours || details?.individual_achievements;
  const teamHonours = details?.trophies_detail || details?.team_honours || details?.honours;
  const honours = [
    ...(teamHonours ? [{ label: 'البطولات الجماعية', value: teamHonours }] : []),
    ...(individualHonours ? [{ label: 'الإنجازات الفردية', value: individualHonours }] : []),
  ];

  const facts = [
    { label: 'إجمالي المسيرة', value: details?.career_summary, source: details?.career_source },
    { label: 'الألقاب', value: trophyCount ? undefined : details?.honours, source: details?.honours_source },
    { label: 'أرقام الموسم المختار', value: competitions.length ? undefined : seasonSummary, source: seasonSource },
    { label: 'انتهاء العقد', value: undefined, source: details?.contract_source },
    { label: 'القيمة السوقية', value: details?.market_date && details?.market_value
      ? `${details.market_value} · ${details.market_date}` : undefined, source: details?.market_source },
    { label: 'الراتب المنشور', value: details?.salary, source: details?.salary_source },
  ].flatMap(({ label, value, source }) => {
    const href = safeSource(source);
    return value?.trim() && href ? [{ label, value, source: href }] : [];
  });
  if (!playerName.trim()) return null;

  // Never flash generated facts or season controls while a fresh identity lookup is pending.
  if (provider?.key !== lookupKey) return (
    <section dir="rtl" aria-label="التحقق من بيانات اللاعب" aria-busy="true" className="w-full min-w-0 space-y-2 rounded-2xl border border-emerald-700/20 p-3">
      <h2 className="text-base font-extrabold break-words">{playerName}</h2>
      <p role="status" className="text-sm opacity-80">{lookupStatus}</p>
    </section>
  );

  // A source ambiguity cannot be resolved by model-supplied facts or images.
  // Show the identity question before offering any season/statistics controls.
  if (fetched?.status === 'identified') return (
    <section dir="rtl" aria-label="هوية لاعب موثقة دون إحصاءات" className="w-full min-w-0 space-y-2 rounded-2xl border border-emerald-700/20 p-3">
      <h2 className="text-base font-extrabold break-words">{playerName}</h2>
      <p className="text-sm">الهوية موثقة من {fetched.sourceName || 'مصدر مستقل'}{fetched.careerStatus === 'retired' ? ' · لاعب معتزل' : ''}.</p>
      <p role="status" className="text-sm opacity-80">{fetched.careerStatus === 'retired'
        ? 'أرقام المسيرة الكاملة غير متاحة بنطاق موثق؛ لا نعرض له إحصاءات الموسم الحالي.'
        : 'لم تتوفر أرقام موثقة للموسم والبطولة المطلوبين. لن نستخدم أرقام لاعب آخر أو نستبدل المفقود بصفر.'}</p>
    </section>
  );
  if (fetched?.status === 'conflict' || fetched?.status === 'ambiguous' || (qualifier && provider?.key === lookupKey && fetched?.status !== 'found')) return (
    <section dir="rtl" aria-label={qualifier || fetched?.status === 'conflict' ? "حالة بيانات اللاعب" : "توضيح هوية اللاعب"} className="w-full min-w-0 max-w-full space-y-2 rounded-2xl border border-emerald-700/20 p-3">
      <h2 className="text-base font-extrabold break-words">{playerName}</h2>
      <p role="status" className="text-sm opacity-80">{fetched?.status === 'conflict' ? lookupStatus : qualifier
        ? (!fetched || fetched.status === 'unavailable'
          ? 'تم تحديد اللاعب والنادي، لكن تعذر الاتصال بمصدر بياناته مؤقتًا. حاول مجددًا لاحقًا.'
          : 'تم تحديد اللاعب والنادي، لكن المصدر لم يُرجع سجلًا مطابقًا يمكن التحقق منه. لن نعرض أرقام لاعب آخر.')
        : lookupStatus}</p>
    </section>
  );

  if (fetched?.status !== 'found') return (
    <section dir="rtl" aria-label="حالة بيانات اللاعب" className="w-full min-w-0 space-y-2 rounded-2xl border border-emerald-700/20 p-3">
      <h2 className="text-base font-extrabold break-words">{playerName}</h2>
      <p role="status" className="text-sm opacity-80">{lookupStatus}</p>
      <button type="button" className="text-sm underline" onClick={() => setLookupRetry(value => value + 1)}>إعادة جلب بيانات اللاعب</button>
    </section>
  );

  const showCareer = view === 'career' || (view === null && (retired || !season));
  const showSeason = view === 'season' || view === 'history' || (view === null && !showCareer);
  const marketEuro = safeSource(details?.market_source) && details?.market_date && /€|EUR|يورو/i.test(details?.market_value || '') ? details.market_value : undefined;
  const surface = isDark ? 'bg-[#183b2b] border-emerald-700/40 text-white' : 'bg-[#f0f7f2] border-emerald-800/15 text-[#153c29]';
  const metric = (label: string, value: string | number | undefined) => (
    <div key={label} className={`min-w-0 rounded-xl border px-1 py-1 sm:p-3 text-center ${surface}`}>
      <dd className="text-sm sm:text-xl font-extrabold tabular-nums">{value ?? '—'}</dd>
      <dt className="text-[10px] sm:text-[11px] leading-3 sm:leading-5 opacity-80 break-words">{label}</dt>
    </div>
  );
  return (
    <section dir="rtl" className="w-full min-w-0 max-w-full overflow-hidden space-y-2 sm:space-y-4 text-inherit">
      <div className="flex items-center gap-3 sm:gap-4 rounded-2xl bg-gradient-to-br from-[#06452e] to-[#102b21] text-white p-4 sm:p-5">
        {visiblePhoto ? (
          <img src={visiblePhoto} alt={`صورة ${playerName}`} loading="lazy" referrerPolicy="no-referrer"
            onError={() => setFailedPhoto(photo)}
            className="h-20 w-20 sm:h-28 sm:w-28 shrink-0 rounded-full bg-black/10 object-cover object-top" />
        ) : null}
        <div className="min-w-0 flex-1">
          <h2 className="text-base sm:text-xl font-extrabold leading-snug break-words">{fetched?.arabicName || playerName}</h2>
          <p className="text-xs text-emerald-200">{details?.position || details?.primary_position || 'المركز غير متاح'}</p>
          <p className="mt-1 text-xs sm:text-sm opacity-80 break-words">{[fetched?.club ? (footballNameInArabic(fetched.club) || fetched.club) : details?.club, details?.nationality || (fetched?.nationality ? (footballNameInArabic(fetched.nationality) || fetched.nationality) : '')].filter(Boolean).join(' · ')}</p>
        </div>
      </div>

      {suppliedDetails?.lookup_pending === 'true' && fetched?.status !== 'found' && (
        <p role="status" className="text-xs opacity-65">{lookupStatus}</p>
      )}

      {visiblePhoto && fetched?.photo?.url === visiblePhoto && (
        <p className="text-[10px] leading-4 opacity-65">
          تصوير: <a href={fetched.photo.source} target="_blank" rel="noopener noreferrer" className="underline">{fetched.photo.artist}</a> · <a href={fetched.photo.licenseUrl || fetched.photo.source} target="_blank" rel="noopener noreferrer" className="underline">{fetched.photo.license}</a>
        </p>
      )}

      <dl className="grid grid-cols-2 gap-2">
        {metric('القيمة السوقية (€)', marketEuro)}
        {metric('نهاية العقد', contractDate)}
      </dl>
      <div className="grid grid-cols-4 gap-1 rounded-xl border border-emerald-700/20 p-1" role="group" aria-label="ملف اللاعب">
        {([['season','الموسم'],['history','المواسم السابقة'],['career','المسيرة'],['profile','الملف']] as const).map(([id,label]) => <button key={id} type="button" aria-pressed={view === id || (view === null && (id === 'season' ? showSeason : id === 'career' && showCareer))} onClick={() => setView(id)} className={`rounded-lg px-1 py-2 text-[10px] sm:text-sm font-bold ${view === id || (view === null && (id === 'season' ? showSeason : id === 'career' && showCareer)) ? 'bg-emerald-700 text-white' : 'hover:bg-emerald-700/10'}`}>{label}</button>)}
      </div>
      {view === 'profile' && <dl className="grid grid-cols-2 gap-2">
        {metric('المركز', details?.position || details?.primary_position)}
        {metric('المراكز الثانوية', details?.secondary_positions)}
        {metric('العمر', details?.age)}
        {metric('الطول', details?.height)}
        {metric('القدم المفضلة', details?.preferred_foot || details?.foot)}
        {metric('رقم القميص', details?.shirt_number)}
      </dl>}
      {view === 'history' && <p className="text-xs opacity-75">اختر الموسم لعرض إحصائياته حسب البطولة.</p>}
      {showCareer && (
        <div className="space-y-2">
          <h3 className="font-bold">إحصائيات المسيرة</h3>
          <dl className="grid grid-cols-3 gap-1.5 sm:gap-2">
            {careerHeadline.map(({ label, value }) => metric(label, value))}
          </dl>
          <p className="text-[11px] leading-5 opacity-75">حسب نطاق المصدر الموثق، ولا تُجمع إحصائيات الدوريات مع جميع المسابقات.</p>
        </div>
      )}

      {showSeason && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold">إحصائيات موسم <bdi dir="ltr" className="inline-block">{season}</bdi></h3>
            <label className="flex items-center gap-2 text-xs">الموسم
              <select disabled={available.length < 2} className="max-w-28 rounded-lg border border-gray-500 bg-transparent p-1 sm:p-2" value={season}
                onChange={event => setSelection(event.target.value)}>
                {(available.length ? available : [season]).map(value => <option className="text-gray-900" key={value} value={value}>{value}</option>)}
              </select>
            </label>
          </div>
          {verifiedSeasonTotal && (
            <div className="space-y-2">
              <p className="text-xs font-semibold opacity-80">{verifiedSeasonTotal.team} · جميع البطولات الرسمية هذا الموسم</p>
              <dl className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {primaryLabels.map(label => metric(label, verifiedSeasonTotal.numbers.find(item => item.label === label)?.value))}
              </dl>
            </div>
          )}
          {!verifiedSeasonTotal && competitions.length > 0 && <p className="text-[11px] opacity-75">إجمالي الموسم بجميع البطولات غير متاح بعد. التفاصيل أدناه تخص كل بطولة منفردة، وليست إجمالي الموسم.</p>}
          {competitions.length ? competitions.filter(item => item !== verifiedSeasonTotal).map(({ team, competition, numbers }, index) => (
            <div key={index} className="space-y-2">
              <p className="text-xs opacity-70">{team} · {competition} (هذه البطولة فقط)</p>
              <dl className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {primaryLabels.map(label => metric(label, numbers.find(item => item.label === label)?.value))}
              </dl>
            </div>
          )) : verifiedSeasonTotal ? null : (
            <div className="space-y-2">
              <dl className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {primaryLabels.map(label => metric(label, undefined))}
              </dl>
              {hasSeasonSummary || !(suppliedDetails?.lookup_pending === 'true' && fetched?.status !== 'found') ? (
                <p role="status" className="text-xs opacity-65">{hasSeasonSummary ? seasonSummary : lookupStatus}</p>
              ) : null}
              {provider?.key === lookupKey && !hasSeasonSummary && (
                <button type="button" onClick={() => setLookupRetry(value => value + 1)} className="text-xs underline" title="جلب بيانات البطاقة فقط دون إرسال السؤال مجددًا">إعادة جلب بيانات اللاعب</button>
              )}
            </div>
          )}
        </div>
      )}

      {(trophyCount || contractDate) && (
        <div className="grid grid-cols-2 gap-2">
          {trophyCount && metric('البطولات الجماعية', trophyCount)}
          {contractDate && metric(`نهاية عقد ${currentClub}`, contractDate)}
        </div>
      )}

      {honours.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-bold">البطولات والإنجازات</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {honours.map(({ label, value }) => (
              <div key={label} className={`rounded-xl border p-3 ${surface}`}>
                <h4 className="mb-1 text-sm font-bold">{label}</h4>
                <p className="whitespace-pre-line break-words text-sm leading-6 opacity-85"><SeasonText text={value} /></p>
              </div>
            ))}
          </div>
        </div>
      )}

      {facts.filter(fact => !['إجمالي المسيرة', 'أرقام الموسم المختار', 'الألقاب', 'القيمة السوقية'].includes(fact.label)).length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {facts.filter(fact => !['إجمالي المسيرة', 'أرقام الموسم المختار', 'الألقاب', 'القيمة السوقية'].includes(fact.label)).map(({ label, value }) => (
            <div key={label} className={`rounded-xl border p-3 ${surface}`}>
              <h4 className="text-xs opacity-65">{label}</h4>
              <p className="mt-2 break-words text-sm font-semibold leading-6">{value}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
