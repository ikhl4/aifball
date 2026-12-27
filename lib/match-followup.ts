export type SummaryFixture = {
  home: string; away: string; date?: string; competition?: string;
  event?: string; league?: string;
};

const label = (value: unknown) => typeof value === 'string' && value.length <= 90 &&
  /^[\p{L}\p{M}\p{N} .()'’&-]+$/u.test(value) ? value.trim() : '';

/** Only copy fixture identity. Never send the previous answer, media URLs or model instructions. */
export function summaryFixture(input: unknown): SummaryFixture | undefined {
  if (!input || typeof input !== 'object') return;
  const row = input as Record<string, unknown>;
  const home = label(row.home), away = label(row.away);
  if (!home || !away || home === away) return;
  const date = typeof row.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.date) ? row.date : undefined;
  if (date && (!Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)) return;
  const fixture: SummaryFixture = { home, away, date, competition: label(row.competition) || undefined };
  if (typeof row.event === 'string' && /^\d{1,12}$/.test(row.event) &&
      typeof row.league === 'string' && /^[a-z][a-z0-9._-]{1,42}$/.test(row.league)) {
    fixture.event = row.event;
    fixture.league = row.league;
  }
  return fixture;
}

export function statsFollowup(query: string, previous: string, videoFixture?: SummaryFixture): SummaryFixture | 'multiple' | undefined {
  const q = query.normalize('NFKC').replace(/[\u064b-\u065fـ]/g, '').replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه').replace(/[؟?!.،]+$/g, '').trim().replace(/\s+/g, ' ');
  // Anchoring matters: a new opponent, date, competition or player wins over the old card.
  const statsOnly = /^(?:طيب )?و?(?:(?:عطني|اعطني|هات|اعرض|ابي|ابغى|وش|ما هي) )?(?:ال)?(?:احصا(?:ء|ءات|يات|ئيات|ئيه|يه)|ارقام)(?: (?:ال)?(?:مباراه|لقاء|مواجهه))?(?: بالتفصيل| كامله| لو سمحت)?$/;
  if (!statsOnly.test(q)) return;
  const cards = [...previous.matchAll(/<aifball-(summary|match-report)\b([^>]*)>/gi)];
  if (!cards.length) return summaryFixture(videoFixture);
  if (cards.length > 1) return 'multiple';
  const attrs: Record<string, string> = {};
  for (const m of cards[0][2].matchAll(/\b(home|away|competition|league|event|date|match)\s*=\s*(["'])(.*?)\2/gi))
    attrs[m[1].toLowerCase()] = m[3].replace(/&amp;/g, '&').replace(/&#39;/g, "'");
  if (!attrs.home || !attrs.away) {
    const teams = (attrs.match || '').split(' · ')[0].split(/\s+(?:ضد|أمام|vs\.?)\s+/i);
    if (teams.length !== 2) return;
    [attrs.home, attrs.away] = teams;
  }
  if (cards[0][1].toLowerCase() === 'match-report') attrs.date ||= attrs.match?.match(/\d{4}-\d{2}-\d{2}/)?.[0] || '';
  return summaryFixture(attrs);
}

export function statsQuestion(f: SummaryFixture) {
  return 'إحصائيات مباراة ' + f.home + ' ضد ' + f.away + (f.competition ? ' في ' + f.competition : '') +
    (f.date ? ' بتاريخ ' + f.date : '');
}
