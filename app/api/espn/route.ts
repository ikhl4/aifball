import { dayFixtures, providerDays } from '../../../lib/riyadh-fixtures';
import { NextResponse } from 'next/server';
import { matchFilterState } from '../../../lib/live-match-filters';
import { footballLeagues, type FootballEvent } from '../../../lib/football-scoreboard';

export const maxDuration = 20;

async function loadBoard(league: string, date: string) {
  const response = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/scoreboard?dates=${date}&limit=300`, {
    next: { revalidate: 25 }, signal: AbortSignal.timeout(8500),
  });
  if (!response.ok) throw new Error(`ESPN status ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data?.events)) throw new Error('Invalid scoreboard');
  return data;
}

// Share only identical public provider reads in this instance. Remove a read
// on settlement so a failure or score can never be pinned by this map.
const pending = new Map<string, ReturnType<typeof loadBoard>>();
function scoreboard(league: string, date: string) {
  const key = league + ':' + date;
  const current = pending.get(key);
  if (current) return current;
  if (pending.size >= 256) return loadBoard(league, date);
  const read = loadBoard(league, date).finally(() => pending.delete(key));
  pending.set(key, read);
  return read;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const league = searchParams.get('league') || 'ksa.1';
  const dateQuery = searchParams.get('date') || 'today';
  const combined = league === 'all' && searchParams.get('grouped') === '1';
  const offsets = new Map([['now',0], ['today',0], ['yesterday',-1], ['tomorrow',1],
    ['minus3',-3], ['minus2',-2], ['plus2',2], ['plus3',3]] as const);
  const offset = (offsets as ReadonlyMap<string,number>).get(dateQuery);
  if (league.length > 100 || !/^(?:all|[a-z]+(?:\.[a-z0-9_]+)+)$/i.test(league) ||
      offset === undefined) {
    return NextResponse.json({ error: 'الدوري أو التاريخ غير صالح' }, { status: 400 });
  }

  const riyadh = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' });
  const today = new Date(riyadh.format(new Date()) + 'T00:00:00Z');
  today.setUTCDate(today.getUTCDate() + offset);
  const day = today.toISOString().slice(0, 10);
  const dates = providerDays(day);
  const live = dateQuery === 'now' ? (event: FootballEvent) => matchFilterState(event) === 'live' : undefined;
  // Relative date URLs must not serve yesterday's cached response at midnight.
  const headers = { 'Cache-Control': 'no-store' };
  async function readLeague(code: string) {
    const responses = await Promise.allSettled(dates.map(key => scoreboard(code, key)));
    const boards = responses.flatMap(r => r.status === 'fulfilled' ? [r.value] : []);
    if (!boards.length) throw new Error('Scoreboard unavailable');
    const rows: FootballEvent[] = boards.flatMap(board => board.events);
    return { board: boards[0], events: dayFixtures(rows, day, live), partial: boards.length < dates.length };
  }
  if (combined) {
    const codes = footballLeagues.map(([id]) => id);
    const results = await Promise.allSettled(codes.map(readLeague));
    if (results.every(result => result.status === 'rejected')) return NextResponse.json({ error: 'تعذّر جلب النتائج' }, { status: 502 });
    const seen = new Set<string>();
    const matches: Record<string, FootballEvent[]> = {};
    results.forEach((result, index) => {
      if (result.status !== 'fulfilled') return;
      matches[codes[index]] = result.value.events.filter(event => {
        if (seen.has(event.id)) return false;
        seen.add(event.id);
        return true;
      });
    });
    return NextResponse.json({ matches, failed: results.filter(result => result.status === 'rejected' || result.value.partial).length }, { headers });
  }

  try {
    const { board, events, partial } = await readLeague(league);
    return NextResponse.json({ ...board, events, partial }, { headers });
  } catch {
    return NextResponse.json({ error: 'تعذّر جلب النتائج' }, { status: 502 });
  }
}
