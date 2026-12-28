import { footballPortrait } from './football-photo-ids';
import { espnClubId, espnSoccerBadge } from './sports-media';
import { fetchLeaderProvider } from './leader-provider-backoff';

type Row = Record<string, unknown>;
type Leader = { id: number; name: string; team: string; value: number; photo: string | null; logo: string | null };
type Rankings = { goals: Leader[]; assists: Leader[] };
const record = (v: unknown): Row => v && typeof v === 'object' && !Array.isArray(v) ? v as Row : {};
const label = (v: unknown) => typeof v === 'string' ? v.trim() : '';

// ESPN publishes both leaderboards on the same season page. Read only JSON,
// never execute the page script. A changed format is not a zero score.
function readTable(stats: Row, league: string, kind: 'goals' | 'assists'): Leader[] {
  if (!Array.isArray(stats.tables) || !Array.isArray(stats.tableRows)) return [];
  const style = kind === 'goals' ? 'top-score-table' : 'top-assists-table';
  const metric = kind === 'goals' ? 'totalGoals' : 'goalAssists';
  const index = stats.tables.findIndex(t => record(t).style === style);
  if (index < 0) return [];
  const headers = record(stats.tables[index]).headers;
  const rows = stats.tableRows[index];
  if (!Array.isArray(headers) || !Array.isArray(rows)) return [];
  const fields = headers.map(h => record(h).type);
  const rank = fields.indexOf('rank'), athlete = fields.indexOf('athlete');
  const club = fields.indexOf('team'), column = fields.indexOf(metric);
  if ([rank, athlete, club, column].includes(-1) || fields.lastIndexOf(metric) !== column) return [];

  const players: Leader[] = [];
  const seen = new Set<number>();
  for (const row of rows.slice(0, 20)) {
    if (!Array.isArray(row) || row[rank] !== players.length + 1) return [];
    const person = record(row[athlete]);
    const id = Number(label(person.uid).match(/^s:600~a:([1-9]\d*)$/)?.[1]);
    const name = label(person.name);
    const team = label(record(row[club]).name);
    const cell = record(row[column]);
    const raw = label(cell.value);
    if (!Number.isSafeInteger(id) || seen.has(id) || !name || !team ||
        cell.isStats !== true || !/^\d{1,3}$/.test(raw)) return [];
    const value = Number(raw);
    if (value > (players.at(-1)?.value ?? Infinity)) return [];
    seen.add(id);
    // ESPN abbreviates the Saudi side; keep the alias scoped to this league.
    const clubName = league === 'ksa.1' && team === 'Al Ahli' ? 'Al Ahli Saudi' : team;
    const logo = espnSoccerBadge(espnClubId(record(row[club]).href)) ?? null;
    players.push({ id, name, team: clubName, value, photo: footballPortrait(id), logo });
  }
  return players[0]?.value ? players : [];
}

export function parseEspnLeaders(html: string, league: string, season: number): Rankings | undefined {
  const marker = "window['__espnfitt__']=";
  const start = html.indexOf(marker);
  if (start < 0 || html.length > 2_000_000) return;
  const end = html.indexOf('</script>', start);
  if (end < 0) return;
  let root: unknown;
  try { root = JSON.parse(html.slice(start + marker.length, end).trim().replace(/;$/, '')); }
  catch { return; }
  const { page } = record(root);
  const { content } = record(page);
  const stats = record(record(content).statistics);
  const expectedYear = league === 'usa.1' ? String(season) : season + '-' + String(season + 1).slice(-2);
  if (record(stats.league).slug !== league || stats.selectedView !== 'scoring' ||
      String(stats.dropdownYear) !== expectedYear || String(stats.currentSeason) !== String(season)) return;
  return { goals: readTable(stats, league, 'goals'), assists: readTable(stats, league, 'assists') };
}

// Caller checks the competition allowlist. Share concurrent tabs but never
// retain a rejected promise or keep last season's results in memory.
const pending = new Map<string, Promise<Rankings | undefined>>();
export function espnLeaders(league: string, season: number) {
  const url = new URL('https://www.espn.com/soccer/stats/_/league/' + encodeURIComponent(league) + '/season/' + season);
  const key = url.href;
  const running = pending.get(key);
  if (running) return running;
  const task = fetchLeaderProvider(url, {
    headers: { Accept: 'text/html' }, next: { revalidate: 1800 }, signal: AbortSignal.timeout(4000),
  }).then(async response => {
    if (!response.ok) throw new Error('ESPN HTTP ' + response.status);
    if (Number(response.headers.get('content-length')) > 2_000_000) return;
    return parseEspnLeaders(await response.text(), league, season);
  }).finally(() => pending.delete(key));
  pending.set(key, task);
  return task;
}
