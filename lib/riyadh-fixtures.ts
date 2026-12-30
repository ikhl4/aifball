// A Riyadh calendar day starts at 21:00 UTC on the previous date.
// Fetch both provider buckets, then decide membership by kickoff, never by status.
const clock = new Intl.DateTimeFormat('sv-SE', { timeZone:'Asia/Riyadh', calendar:'gregory', numberingSystem:'latn' });
export function kickoffDay(start?: string): string | undefined {
  if (!start || typeof start !== 'string') return;
  const ms = Date.parse(start);
  return Number.isFinite(ms) ? clock.format(ms) : undefined;
}

export function precedingDay(day: string): string {
  const previous = new Date(day + 'T00:00:00Z');
  previous.setUTCDate(previous.getUTCDate() - 1);
  return previous.toISOString().slice(0,10);
}

export function providerDays(day: string): [string, string] {
  return [day.replace(/-/g,''), precedingDay(day).replace(/-/g,'')];
}

export function dayFixtures<T extends {id?:string; date?:string}>(
  events: T[], day: string, live?: (event:T)=>boolean,
): T[] {
  const yesterday = live && precedingDay(day);
  const seen = new Set<string>();
  return events.filter(event => {
    if (!event?.id || seen.has(String(event.id))) return false;
    const kickoff = kickoffDay(event.date);
    if (!kickoff || (kickoff !== day && kickoff !== yesterday)) return false;
    if (live && !live(event)) return false;
    seen.add(String(event.id));
    return true;
  });
}
