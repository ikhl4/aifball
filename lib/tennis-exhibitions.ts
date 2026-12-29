import { tennisPortrait } from './live-sports-media';
import type { AppleMatch, AppleSide } from './apple-sports-types';

// Manually verified supplementary draw, not a live scoring feed. Update the
// scheduled rows only after a result is published. Never infer live/final.
const players = {
  musetti: ['لورينزو موزيتي', 'Lorenzo Musetti', '3764'], medvedev: ['دانييل ميدفيديف', 'Daniil Medvedev', '2383'],
  zverev: ['ألكسندر زفيريف', 'Alexander Zverev', '2375'], ruud: ['كاسبر رود', 'Casper Ruud', '2989'],
  alcaraz: ['كارلوس ألكاراز', 'Carlos Alcaraz', '3782'], djokovic: ['نوفاك ديوكوفيتش', 'Novak Djokovic', '296'],
};
type Player = keyof typeof players;
type Fixture = {
  round: [string, string]; start: string; pair: [Player, Player];
  sets?: [number, number][]; source: string;
};

const opening = 'https://www.spa.gov.sa/en/N2766316';
const semis = 'https://www.spa.gov.sa/en/N2767084';
const schedule = 'https://www.netflix.com/tudum/articles/six-kings-slam-tennis-riyadh-season-2026';
const quarter: Fixture['round'] = ['ربع النهائي', 'Quarterfinal'];
const semi: Fixture['round'] = ['نصف النهائي', 'Semifinal'];
const fixtures: Fixture[] = [
  { round: quarter, start: '2026-12-27T19:30:00+03:00', pair: ['musetti', 'medvedev'], sets: [[7, 5], [6, 3]], source: opening },
  { round: quarter, start: '2026-12-27T21:00:00+03:00', pair: ['zverev', 'ruud'], sets: [[7, 6], [6, 3]], source: opening },
  { round: semi, start: '2026-12-28T19:30:00+03:00', pair: ['musetti', 'alcaraz'], sets: [[6, 4], [7, 5]], source: semis },
  { round: semi, start: '2026-12-28T21:00:00+03:00', pair: ['djokovic', 'zverev'], sets: [[6, 3], [6, 4]], source: semis },
  { round: ['المركز الثالث', 'Third place'], start: '2026-12-30T19:30:00+03:00', pair: ['alcaraz', 'zverev'], source: schedule },
  { round: ['النهائي', 'Final'], start: '2026-12-30T21:00:00+03:00', pair: ['djokovic', 'musetti'], source: schedule },
];

export function exhibitionMatches(date: string, recent: boolean, now: number): AppleMatch[] {
  const finals = fixtures.filter(row => row.sets && Date.parse(row.start) <= now);
  const last = finals.at(-1);
  // A historical draw must not stay pinned to Latest results after the event.
  if (recent && (!last || now - Date.parse(last.start) > 30 * 86400000)) return [];
  const rows = recent ? finals : fixtures;
  const selected = recent && last ? last.start.slice(0, 10) : date;
  return rows.filter(row => row.start.startsWith(selected)).map(({ pair, start, sets, round, source }) => {
    const status = sets ? 'final' : Date.parse(start) > now ? 'scheduled' : 'other';
    const sides = pair.map((key, side): AppleSide => ({
      name: players[key][0], englishName: players[key][1], photo: tennisPortrait(players[key][2]), stats: [], players: [], score: null,
      winner: sets ? sets.filter(set => set[side] > set[1 - side]).length > sets.length / 2 : undefined,
      periods: (sets ?? []).map((set, i) => ({ index: i + 1, score: set[side] })),
    }));
    return {
      id: 'six-kings-2026-' + pair.join('-'), format: 'tennis', competition: 'SIX_KINGS',
      name: 'الرياض · ' + round[0], englishName: 'Riyadh · ' + round[1],
      venue: 'ذا فينيو · الرياض', englishVenue: 'The Venue · Riyadh',
      start: new Date(start).toISOString(), timeTbd: !!sets, status, sides, source,
    };
  });
}
