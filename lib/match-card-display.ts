// Keep the original answer for copy, history, context and failed card requests.
// Only collapse the generated team-statistics template, never arbitrary analysis.
export function matchCardDisplay(text: string) {
  if (!text.includes('**إحصائيات المباراة من المصدر:**')) return;
  const answer = text.trim().replace(/\r\n/g, '\n');
  const split = answer.lastIndexOf('\n\n');
  const tag = answer.slice(split + 2);
  if (split < 0 || !/^<aifball-match-report match="[^"<>]+" (?:event="\d{1,12}" league="[a-z0-9._-]+"|match_url="https:\/\/[^"<>]+") \/>$/.test(tag)) return;
  const fallback = answer.slice(0, split);
  if (!/^\*\*[^\n]+\*\*\n\nالنتيجة \([^\n]+\): \*\*[^\n]+\*\*\./.test(fallback) ||
      !fallback.includes('\n\n**إحصائيات المباراة من المصدر:**\n\n') ||
      !/\n\n\[فتح مصدر المباراة\]\(https:\/\/[^\s]+\)$/.test(fallback) ||
      /<aifball-/i.test(fallback)) return;
  return { tag, fallback };
}
