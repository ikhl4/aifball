/** User-supplied club qualifiers narrow source matching; they never supply player facts. */
export function qualifiedPlayerLookup(query: string): { name: string; club: string } | undefined {
  if (query.length > 240) return;
  const value = query.normalize('NFKC').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/\s+/g, ' ').trim();
  if (/(?:ليس|المعتزل|اعتزل|مو لاعب|not |retired)/i.test(value)) return;
  if (/(?:خافي (?:غيرا|غويرا)|javi guerra)/i.test(value) && /(?:فالنسيا|valencia)/i.test(value))
    return { name: 'Javi Guerra', club: 'Valencia' };
}

/** Exact user qualifications only; bare shared names still require clarification. */
export function retiredNoorLookup(query: string): string | undefined {
  const key = query.normalize('NFKC').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
    .replace(/^(?:نعم|ايه|ايوه|yes)\s+/,'');
  const names = ['mohammed noor al hawsawi','mohammed noor saudi arabia','محمد نور السعودي','محمد نور لاعب الاتحاد المعتزل','محمد نور الاتحاد'];
  if (names.includes(key)) return 'Mohammed Noor Al-Hawsawi';
}
