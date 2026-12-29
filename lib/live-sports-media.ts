import type { AppleMatch } from './apple-sports-types';

// The Apple feed uses team abbreviations, not ESPN IDs. Only map known
// competitions and team keys: the same abbreviation can mean different clubs.
const teamCodes = {
  NBA: 'ATL BKN BOS CHA CHI CLE DAL DEN DET GSW HOU IND LAC LAL MEM MIA MIL MIN NOP NYK OKC ORL PHI PHX POR SAC SAS TOR UTA WAS',
  WNBA: 'ATL CHI CON DAL GSV IND LAS LVA MIN NYL PHX POR SEA TOR WAS',
};
const aliases = new Map(Object.entries({
  GSW:'gs', GSV:'gs', NYK:'ny', NYL:'ny', LAS:'la', NOP:'no', SAS:'sa', UTA:'utah', WAS:'wsh', LVA:'lv',
}));

export function basketballCode(league: string, abbreviation?: string) {
  const key = abbreviation?.trim().toUpperCase();
  if (!key || (league !== 'NBA' && league !== 'WNBA') || !teamCodes[league].split(' ').includes(key)) return;
  return aliases.get(key) ?? key.toLowerCase();
}

const cdn = 'https://a.espncdn.com/i/';
export function basketballLogo(league: string, abbreviation?: string) {
  const code = basketballCode(league, abbreviation);
  if (code) return cdn + 'teamlogos/' + league.toLowerCase() + '/500/' + code + '.png';
}

// Only ESPN tennis singles IDs belong in the headshot path. Apple canonical
// IDs, doubles roster IDs and tournament IDs are not athlete identifiers.
export function tennisPortrait(id: unknown) {
  if (typeof id === 'string' && /^[1-9]\d{0,8}$/.test(id))
    return cdn + 'headshots/tennis/players/full/' + id + '.png';
}

type Athlete = { displayName?: string; headshot?: string | { href?: string } };
type Directory = { athletes?: Athlete[]; rankings?: { ranks?: { athlete?: Athlete }[] }[];
  sports?: { leagues?: { teams?: { team?: { displayName?: string; logos?: { href?: string }[] } }[] }[] }[] };

// Optional lookups must never make a score or lineup unavailable. Next caches
// directories by league/team; there is no per-player request to the data API.
async function directory(path: string): Promise<Directory> {
  try {
    const res = await fetch('https://site.api.espn.com/apis/site/v2/sports/' + path, {
      next: { revalidate: 21600 }, signal: AbortSignal.timeout(1800),
    });
    if (res.ok) return await res.json() ?? {};
  } catch { /* Scores still work when the directory is unavailable. */ }
  return {};
}
const normalize = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
function lookup<T>(rows: T[], label: (row:T)=>string|undefined, asset: (row:T)=>string|undefined, prefix: string) {
  const images = new Map<string, string | undefined>();
  if (!Array.isArray(rows)) return () => undefined;
  for (const row of rows) {
    if (!row) continue;
    const name = label(row);
    if (typeof name !== "string" || !name.trim()) continue;
    const src = asset(row);
    const key = normalize(name);
    // Ambiguous names must not inherit another person's portrait.
    images.set(key, images.has(key) || typeof src !== "string" || !src.startsWith(cdn + prefix) ? undefined : src);
  }
  return (name: string) => images.get(normalize(name));
}
const headshot = (row?: Athlete) => typeof row?.headshot === 'string' ? row.headshot : row?.headshot?.href;

export async function addScheduleMedia(matches: AppleMatch[]) {
  const groups = new Set(matches.map(m => m.competition));
  await Promise.all([...groups].map(async code => {
    if (!['ATP','WTA','CBK_NCAA_TOUR','WCBK_NCAA_TOUR'].includes(code)) return;
    const tennis = code === 'ATP' || code === 'WTA';
    const rows = matches.filter(m => m.competition === code).flatMap(m => m.sides)
      .filter(side => tennis ? !side.photo && !!side.englishName && !side.englishName.includes('/') : !side.logo);
    if (!rows.length) return;
    if (tennis) {
      const data = await directory('tennis/' + code.toLowerCase() + '/rankings');
      const photo = lookup(data.rankings?.[0]?.ranks ?? [], r => r.athlete?.displayName, r => headshot(r.athlete), 'headshots/tennis/');
      for (const side of rows) side.photo = photo(side.englishName || side.name);
    } else {
      const league = code === 'CBK_NCAA_TOUR' ? 'mens-college-basketball' : 'womens-college-basketball';
      const data = await directory('basketball/' + league + '/teams?limit=500');
      const logo = lookup(data.sports?.[0]?.leagues?.[0]?.teams ?? [], r => r.team?.displayName,
        r => r.team?.logos?.[0]?.href, 'teamlogos/ncaa/');
      for (const side of rows) side.logo = logo(side.englishName || side.name);
    }
  }));
}

export async function addBasketballRosterMedia(match: AppleMatch) {
  if (match.competition !== 'NBA' && match.competition !== 'WNBA') return;
  const league = match.competition.toLowerCase();
  await Promise.all(match.sides.map(async side => {
    if (!side.players.length || !side.logo) return;
    const team = side.logo.split('/').pop()?.split('.')[0];
    if (!team || !/^[a-z]{2,4}$/.test(team)) return;
    const data = await directory('basketball/' + league + '/teams/' + team + '/roster');
    const photo = lookup(data.athletes ?? [], p => p.displayName, headshot, 'headshots/' + league + '/');
    for (const player of side.players) player.photo = photo(player.englishName || player.name);
  }));
}
