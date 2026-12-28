// Per-runtime backoff. Never cache player totals or authentication headers here.
const blockedUntil = new Map<string, number>();

export async function fetchLeaderProvider(
  url: URL,
  init: RequestInit & { next?: { revalidate: number } },
): Promise<Response> {
  const host = url.hostname;
  if ((blockedUntil.get(host) ?? 0) > Date.now()) {
    throw new Error('Statistics provider cooling down');
  }
  blockedUntil.delete(host);
  const response = await fetch(url, init);
  if (response.status === 429 || response.status === 403) {
    const retry = response.headers.get('retry-after');
    const seconds = retry && /^\d+$/.test(retry.trim()) ? Number(retry) : null;
    const retryAt = seconds !== null ? Date.now() + seconds * 1000 : Date.parse(retry || '');
    const fallback = response.status === 403 ? 300_000 : 60_000;
    const duration = Number.isFinite(retryAt) ? Math.max(1000, Math.min(retryAt - Date.now(), 86_400_000)) : fallback;
    blockedUntil.set(host, Math.max(blockedUntil.get(host) ?? 0, Date.now() + duration));
  }
  return response;
}
