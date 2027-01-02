export const maxDuration=100;
const reply = (data: object, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(req: Request) {
  if (req.headers.get('origin') !== new URL(req.url).origin ||
      req.headers.get('content-type')?.split(';')[0] !== 'application/json')
    return reply({}, 403);
  const raw = await req.text();
  if (raw.length > 8192) return reply({}, 413);
  let data;
  try { data = JSON.parse(raw); } catch { return reply({}, 400); }
  if (!['key','status','save','remove'].includes(data?.action)) return reply({}, 400);
  const token = process.env.CHAT_JOBS_TOKEN;
  try {
    const base = new URL(process.env.AIFBALL_RENDER_API_URL || '');
    if (!token || base.protocol !== 'https:' || base.href !== base.origin + '/') return reply({}, 503);
    const result = await fetch(base.origin + '/match-push/device', {
      method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.any([req.signal,AbortSignal.timeout(85000)]),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: raw,
    });
    if (!result.ok) return reply({}, result.status === 400 ? 400 : 503);
    const value = await result.json();
    if (data.action === 'key' && /^[A-Za-z0-9_-]{87}$/.test(value.key)) return reply({key:value.key});
    if (data.action === 'status' && typeof value.active === 'boolean') return reply({active:value.active});
    if (['save','remove'].includes(data.action) && value.ok === true) return reply({ok:true});
  } catch {}
  return reply({}, 503);
}
