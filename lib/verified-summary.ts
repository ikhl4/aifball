import { verifiedChatStream } from './chat-stream';
import { findHighlightVideo } from './highlight-video';
import { youtubeVideoId } from './summary-presentation';

const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export async function verifySummaryAnswer(answer: string, signal?: AbortSignal, lookup = findHighlightVideo): Promise<string> {
  const tags = [...answer.matchAll(/<aifball-summary\b([^>]*?)\/?\s*>/gi)];
  // A structured match identity is required; never guess a fixture from free prose.
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 35000);
  const abort = () => controller.abort(); signal?.addEventListener('abort', abort, { once: true }); if (signal?.aborted) abort();
  const replacements: string[] = []; let next = 0;
  const worker = async () => { while (next < tags.length) {
    const index = next++, tag = tags[index];
    const attrs: Record<string, string> = {};
    for (const m of tag[1].matchAll(/([\w_]+)\s*=\s*"([^"]*)"/g)) attrs[m[1]] = decode(m[2]);
    let result: Awaited<ReturnType<typeof findHighlightVideo>> = { status: 'unavailable' };
    if (!controller.signal.aborted) {
      try { result = await lookup({ home: attrs.home || '', away: attrs.away || '', date: attrs.date || '', competition: attrs.competition }, attrs.video_url || '', controller.signal); } catch { /* Keep a usable card with an honest verification status. */ }
    }
    // Dify's supplied title/channel are untrusted hints, not publisher
    // verification. The lookup independently validates an actual YouTube
    // channel and the requested fixture before displaying a video.
    const candidateId = youtubeVideoId(attrs.video_url || '');
    const candidateTitle = attrs.video_title || '';
    const candidateChannel = attrs.video_channel || '';
    const candidateSource = attrs.video_source_url || '';
    delete attrs.video_url; delete attrs.video_embed; delete attrs.video_channel;
    delete attrs.video_title; delete attrs.video_source_url;
    const video = result.status === 'found' ? result.video : null;
    attrs.video_status = video ? 'found' : result.status;
    if (video) {
      attrs.video_url = video.url;
      attrs.video_embed = String(video.embeddable);
      attrs.video_channel = video.channel;
      if (video.publishedAt) attrs.video_published = video.publishedAt;
    }
    {
      console.info('[AIFBALL_VIDEO_HANDOFF_DEBUG]', JSON.stringify({
        date: attrs.date || '',
        difyProvidedVideo: Boolean(candidateId),
        difyProvidedTitle: Boolean(candidateTitle),
        difyProvidedChannel: Boolean(candidateChannel),
        difyProvidedSource: Boolean(candidateSource),
        lookupStatus: result.status,
        externalCandidateAccepted: false,
        finalStatus: attrs.video_status,
      }));
    }
    const replacement = '<aifball-summary ' + Object.entries(attrs).map(([key, value]) => `${key}="${esc(value)}"`).join(' ') + ' />';
    replacements[index] = replacement;
  } };
  try { await Promise.all(Array.from({ length: Math.min(4, tags.length) }, worker)); }
  finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
  for (let i = 0; i < tags.length; i++) answer = answer.replace(tags[i][0], replacements[i]);
  return answer;
}

export function verifiedSummaryStream(upstream: ReadableStream<Uint8Array>, signal?: AbortSignal, verify = verifySummaryAnswer) {
  return verifiedChatStream(upstream, signal, (answer, active) => verify(answer, active), 'لم يكتمل التحقق من الملخص. أعد المحاولة.');
}
