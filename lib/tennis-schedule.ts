import { tennisPortrait } from './live-sports-media';
import { exhibitionMatches } from './tennis-exhibitions';
import { appleSchedule } from './apple-sports';
import { appleCompetitionNames, appleCompetitions, type AppleMatch, type AppleSchedule, type AppleSide } from './apple-sports-types';

type Tour = 'ATP' | 'WTA';
type Athlete = { id?: string; displayName?: string; links?: { href?: string }[] };
type Side = {
  id?: string; athlete?: Athlete; roster?: { displayName?: string; athletes?: Athlete[] };
  winner?: boolean; linescores?: { value?: number }[];
};
type Contest = {
  id?: string; date?: string; timeValid?: boolean; competitors?: Side[];
  status?: { period?: number; type?: { state?: string; name?: string; completed?: boolean } };
  round?: { displayName?: string }; venue?: { fullName?: string; court?: string };
};
type Board = {
  events?: { name?: string; groupings?: { grouping?: { slug?: string; displayName?: string }; competitions?: Contest[] }[] }[];
  leagues?: { calendar?: string[] }[];
};

const names: Record<string, string> = {
  'Carlos Alcaraz': 'كارلوس ألكاراز', 'Jannik Sinner': 'يانيك سينر', 'Novak Djokovic': 'نوفاك ديوكوفيتش',
  'Alexander Zverev': 'ألكسندر زفيريف', 'Iga Swiatek': 'إيغا شفيونتيك', 'Aryna Sabalenka': 'أرينا سابالينكا',
  'Coco Gauff': 'كوكو غوف', 'Elena Rybakina': 'إيلينا ريباكينا', 'Ben Shelton': 'بن شيلتون',
  'Darwin Blanch': 'داروين بلانش', 'Martin Landaluce': 'مارتن لاندالوسه',
  'Joanna Garland': 'جوانا غارلاند', 'Ekaterina Alexandrova': 'إيكاترينا ألكساندروفا',
  'Madeleine Brooks': 'مادلين بروكس', 'Lara Salden': 'لارا سالدن',
  'Aneta Kucmova': 'أنيتا كوتشموفا', 'Aneta Laboutkova': 'أنيتا لابوتكوفا',
  'Next Gen ATP Finals': 'نهائيات الجيل القادم', 'Open BLS de Limoges': 'بطولة ليموج المفتوحة',
  'Australian Open': 'أستراليا المفتوحة', 'French Open': 'رولان غاروس', Wimbledon: 'ويمبلدون',
  'US Open': 'أمريكا المفتوحة', Final: 'النهائي', Semifinal: 'نصف النهائي', Quarterfinal: 'ربع النهائي',
  'Group Stage': 'دور المجموعات', 'Qualifying Final': 'نهائي التصفيات',
  'Qualifying 1st Round': 'الدور التأهيلي الأول', 'Qualifying 2nd Round': 'الدور التأهيلي الثاني',
};
const draws: Record<string, string> = {
  'mens-singles': 'فردي الرجال', 'womens-singles': 'فردي السيدات',
  'mens-doubles': 'زوجي الرجال', 'womens-doubles': 'زوجي السيدات', 'mixed-doubles': 'زوجي مختلط',
};
const local = (value: string) => names[value] || value.replace(/^Round (\d+)$/, 'الدور $1');
const day = (ms: number) => new Date(ms + 3 * 3600000).toISOString().slice(0, 10); // Riyadh UTC+3
const dayMs = 86400000;

function rosterPortrait(athlete: Athlete) {
  const href = athlete.links?.find(link => link.href?.startsWith('https://www.espn.com/tennis/player/_/id/'))?.href;
  return tennisPortrait(athlete.id ?? href?.split('/')[7]);
}

function player(side: Side, scheduled: boolean): AppleSide | null {
  const englishName = (side?.roster?.displayName || side?.athlete?.displayName)?.trim();
  if (!englishName || /^(TBD|TBA|BYE)$/i.test(englishName)) return null;
  const periods = scheduled ? [] : (side.linescores ?? []).flatMap(({ value }, i) =>
    typeof value === 'number' && Number.isFinite(value) ? [{ index: i + 1, score: value }] : []);
  const photo = side.athlete && !side.roster ? tennisPortrait(side.athlete.id ?? side.id) : undefined;
  const pair = side.roster?.athletes;
  const partners = pair?.length === 2 ? pair.map(athlete => ({
    name: local(athlete.displayName || ''), photo: rosterPortrait(athlete),
  })) : undefined;
  return { photo, partners, name: englishName.split(' / ').map(local).join(' / '), englishName, winner: side.winner,
    score: null, periods, stats: [], players: [] };
}

function parse(data: Board, tour: Tour, date: string, recent: boolean, today: boolean) {
  if (!Array.isArray(data.events)) throw Error('Invalid tennis scoreboard');
  const matches: AppleMatch[] = [];
  for (const event of data.events) {
    if (!Array.isArray(event.groupings)) throw Error('Missing tennis draws');
    for (const { grouping, competitions } of event.groupings) {
      const slug = grouping?.slug ?? '';
      // Majors are returned in both feeds, including the opposite tour's draw.
      if (!Object.hasOwn(draws, slug) || slug.startsWith(tour === 'ATP' ? 'womens-' : 'mens-')) continue;
      for (const match of competitions ?? []) {
        const ms = Date.parse(match.date ?? '');
        if (!match.id || !Number.isFinite(ms) || match.competitors?.length !== 2) continue;
        const type = match.status?.type;
        const status = type?.completed || type?.state === 'post' ? 'final' :
          type?.state === 'in' ? 'live' : type?.state === 'pre' ? 'scheduled' : 'other';
        if (/CANCELED|CANCELLED|POSTPONED/.test(type?.name ?? '')) continue;
        if (recent ? status !== 'final' || ms > Date.now() :
            day(ms) !== date && !(today && status === 'live')) continue;
        const sides = match.competitors.map(side => player(side, status === 'scheduled'));
        if (!sides[0] || !sides[1]) continue;
        const title = event.name || '';
        const round = match.round?.displayName || '';
        const draw = grouping?.displayName || slug.replace(/^(men|women)s-/, "$1’s ").replace(/-/g, " ");
        matches.push({
          id: 'espn-tennis-' + match.id, competition: tour, format: 'tennis',
          name: [local(title), draws[slug], local(round)].filter(Boolean).join(' · '),
          englishName: [title, draw, round].filter(Boolean).join(' · '), start: new Date(ms).toISOString(), timeTbd: match.timeValid === false,
          status, period: status === 'live' && match.status?.period ? { type: 'Set', index: match.status.period } : undefined,
          venue: [match.venue?.fullName, match.venue?.court].filter(Boolean).join(' · '),
          sides: [sides[0], sides[1]],
        });
      }
    }
  }
  return matches;
}

async function scoreboard(tour: Tour, date?: string): Promise<Board> {
  const url = 'https://site.api.espn.com/apis/site/v2/sports/tennis/' + tour.toLowerCase() + '/scoreboard';
  const response = await fetch(url + (date ? '?dates=' + date.replace(/-/g, '') : ''), {
    next: { revalidate: date ? 30 : 300 }, signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw Error('Tennis scoreboard unavailable');
  return response.json();
}

async function latest(tour: Tour, date: string) {
  const data = await scoreboard(tour);
  let results = parse(data, tour, date, true, false);
  if (!results.length) {
    // Before the first round the default board may only contain upcoming fixtures.
    const previous = data.leagues?.[0]?.calendar?.map(d => d.slice(0, 10))
      .filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && d < date).sort().pop();
    if (previous) results = parse(await scoreboard(tour, previous), tour, date, true, false);
  }
  const last = results.map(match => match.start).sort().pop();
  return last ? results.filter(match => day(Date.parse(match.start)) === day(Date.parse(last))) : [];
}

export async function tennisSchedule(offset: number | 'recent', english: boolean): Promise<AppleSchedule> {
  const recent = offset === 'recent';
  const current = Date.now();
  const now = current + (recent ? 0 : offset * dayMs);
  const date = day(now);
  const primary = recent ? null : await appleSchedule('tennis', offset, english).catch(() => null);
  const matches = new Map<string, AppleMatch>();
  const failed: string[] = [];
  const schedules = await Promise.all(appleCompetitions.tennis.map(async tour => {
    const existing = primary?.matches.filter(match => match.competition === tour && match.sides.length === 2);
    if (existing?.length) return { rows: existing, incomplete: false };
    if (recent) return latest(tour, date).then(rows => ({ rows, incomplete: false })).catch(() => null);
    // ESPN indexes tournaments by US date. Check the preceding date as well,
    // then keep only individual contests on the requested Riyadh day.
    const boards = await Promise.allSettled([date, day(now - dayMs)].map(async d =>
      parse(await scoreboard(tour, d), tour, date, false, offset === 0)));
    const rows = boards.flatMap(board => board.status === 'fulfilled' ? board.value : []);
    const incomplete = boards.some(board => board.status === 'rejected');
    const unavailable = !primary || primary.failed.includes(appleCompetitionNames[tour]);
    if (unavailable && boards.every(board => board.status === 'rejected')) return null;
    return { rows, incomplete: unavailable && incomplete };
  }));
  schedules.forEach((result, i) => {
    const tour = appleCompetitions.tennis[i];
    for (const match of result?.rows ?? []) if (!matches.has(match.id)) matches.set(match.id, match);
    if (!result || result.incomplete) failed.push(appleCompetitionNames[tour]);
  });
  // Independently include exhibitions even when both tours returned other matches.
  for (const row of exhibitionMatches(date, recent, current)) {
    const samePair = [...matches.values()].find(match => day(Date.parse(match.start)) === day(Date.parse(row.start))
      && row.sides.every(player => match.sides.some(side =>
        side.name === player.name || (side.englishName || side.name) === player.englishName)));
    if (samePair) {
      matches.delete(samePair.id);
      if (samePair.status === 'final' || (samePair.status === 'live' && row.status !== 'final')) {
        matches.set(samePair.id, { ...samePair, competition: row.competition });
        continue;
      }
    }
    matches.set(row.id, row);
  }
  if (!matches.size && schedules.every(result => !result)) throw Error('Tennis unavailable');
  return { matches: [...matches.values()].sort((a, b) => (recent ? -1 : 1) * a.start.localeCompare(b.start)), failed };
}
