// Display state only. Never interpolate raw tool names, thoughts, inputs or observations.
export type ReplyPhase = 'start' | 'search' | 'read' | 'alternate';
export function replyPhase(row: Record<string, unknown>): ReplyPhase | undefined {
  if (row.event === 'aifball_lookup_retry') return 'alternate';
  if (row.event !== 'agent_thought' || typeof row.tool !== 'string') return;
  if (/search|ddg|duckduckgo/i.test(row.tool)) return 'search';
  if (/web.?scrap|fetch.?page|read.?url/i.test(row.tool)) return 'read';
}

export function waitLabel(phase: ReplyPhase, en: boolean) {
  const labels = {
    start: ['أجهّز لك الرد…', 'Preparing your answer…'],
    search: ['أبحث في المصادر الرياضية…', 'Searching sports sources…'],
    read: ['أراجع المصدر…', 'Reading the source…'],
    alternate: ['أبحث بلغة ثانية…', 'Searching in another language…'],
  };
  return labels[phase][en ? 1 : 0];
}

// Native token streams pass through immediately. Only coalesced prose gets a
// short catch-up animation; never manufacture text or parse a partial widget.
export function nextProseFrame(shown: string, target: string, instant = false) {
  const pending = target.length - shown.length;
  if (instant || pending < 15 || !target.startsWith(shown) || target.length > 12000 ||
      /[<>`|]|https?:|\]\(|(?:^|\n)#{1,6}\s/i.test(target)) return target;
  // Catch up proportionally, breaking only between complete words (including
  // Arabic diacritics and multi-codepoint emoji). No per-letter delays.
  const cut = shown.length + Math.max(10, Math.ceil(pending / 4));
  const boundary = target.slice(cut,cut+36).search(/\s/u);
  if (boundary < 0) return target;
  const prefix = target.slice(0, cut + boundary + 1);
  // A bold first sentence is common. Reveal it as a unit, never as raw stars.
  if ((prefix.match(/\*\*/g)?.length ?? 0) % 2) {
    const close = target.indexOf('**', prefix.length);
    if (close < 0) return target;
    const space = target.slice(close + 2,close + 38).search(/\s/u);
    return space < 0 ? target : target.slice(0,close + 3 + space);
  }
  return prefix;
}
