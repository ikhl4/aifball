import { officialClubBadge, standingsBadge } from './official-club-badges';
import { espnSoccerBadge } from './sports-media';

// IDs belong to a provider, not a sport-wide namespace. Only derive an ESPN
// alternate from a trusted ESPN team id or the exact club URL on a ranking.
export function espnAlternate(url: string | null | undefined): string | undefined {
  if (!url || !/^https:\/\/a\.espncdn\.com\/i\/teamlogos\/soccer\/500\/[1-9]\d{0,8}\.png$/.test(url)) return;
  return url.replace('/500/', '/500-dark/');
}

export function standingCrests(source: string | null, id: string, name: string,
  logo: string | null, alternate?: string | null): string[] {
  const espn = source === 'ESPN' ? espnSoccerBadge(id) : undefined;
  const urls = [officialClubBadge(name), standingsBadge(source, id), logo, alternate, espn, espnAlternate(espn)];
  return [...new Set(urls.filter((url): url is string => Boolean(url)))];
}
