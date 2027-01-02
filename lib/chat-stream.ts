export type ChatEvent = Record<string, unknown>;

export function parseSSEFrame(frame: string): ChatEvent | null {
  const data = frame.split(/\r?\n/).filter(line => line.startsWith('data:'))
    .map(line => line.slice(5).trimStart()).join('\n');
  if (!data || data === '[DONE]') return null;
  try {
    const value: unknown = JSON.parse(data);
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as ChatEvent : null;
  } catch { return null; }
}

/** Dify Agent's closing message is the full answer, after agent_message deltas.
 * https://docs.dify.ai/en/api-reference/guides/streaming
 */
export function createChatAnswer() {
  let answer = '', seed = '', card = '', agent = false;
  return {
    retiredTag() {
      const tags = answer.match(/<aifball-player\b[^>]*>/gi) || [];
      return tags.length === 1 && isRetiredPlayerTag(tags[0]) ? tags[0] : undefined;
    },
    apply(event: ChatEvent): string | null {
      if (typeof event.answer !== 'string') return null;
      if (event.event === 'aifball_player_seed') { seed = event.answer; card = seed; }
      else if (event.event === 'message_replace') { card = seed; answer = event.answer; }
      else if (event.event === 'agent_message') { agent = true; answer += event.answer; }
      else if (event.event === 'message') answer = agent ? event.answer : answer + event.answer;
      else return null;
      if (!seed || /<aifball-documentary\b[^>]*verified="true"/i.test(answer)) return hideRetiredPlayerCard(answer);
      // Render one independent card on its own line, even when the Agent wraps
      // its tag in prose/fences or omits it from a final message. Moderation still
      // replaces all model prose; the app-owned lookup widget remains separate.
      const tag = answer.match(/<aifball-player\b[^>]*\/?\s*>/i)?.[0];
      if (tag) {
        card = tag.replace(/[\r\n]+/g, ' ');
        const origin = seed.match(/\bname="([^"]*)"/)?.[1];
        const season = seed.match(/\bcurrent_season="([^"]*)"/)?.[1];
        // Model transliterations are hints, never a reason to discard an already
        // source-matched profile. Keep this request's lookup identity stable.
        if (origin) card = card.replace(/\slookup_origin="[^"]*"/g, '').replace(/\s*\/?>$/, ` lookup_origin="${origin}" />`);
        if (season && !/\bcurrent_season=/.test(card)) card = card.replace(/\s*\/?>$/, ` current_season="${season}" />`);
      }
      const prose = answer.replace(/<aifball-player\b[^>]*\/?\s*>/gi, '').trimStart();
      return isRetiredPlayerTag(card) ? prose : card + '\n\n' + prose;
    },
  };
}

function isRetiredPlayerTag(tag:string):boolean { return /\bstatus\s*=\s*["']retired["']/i.test(tag); }
export function hideRetiredPlayerCard(text:string):string { return text.replace(/<aifball-player\b[^>]*\/?\s*>/gi,tag=>isRetiredPlayerTag(tag)?'':tag).trimStart(); }

/** Normalize existing/saved and background-worker replies as well as live streams. */
export function normalizePlayerMarkup(text: string): string {
  return hideRetiredPlayerCard(text.replace(/```(?:html|xml)?\s*\n\s*(<aifball-player\b[^>]*\/?\s*>)\s*\n```/gi, '$1')
    .replace(/<aifball-player\b[^>]*\/?\s*>/gi, (tag: string, offset: number, input: string) => {
      const before = offset > 0 && input[offset - 1] !== '\n' ? '\n' : '';
      const after = input[offset + tag.length] !== '\n' ? '\n' : '';
      return before + tag.replace(/[\r\n]+/g, ' ') + after;
    }));
}

/** Decode UTF-8 across arbitrary network boundaries and release/cancel on exit. */
export async function consumeChatStream(stream: ReadableStream<Uint8Array>, onEvent: (event: ChatEvent) => boolean | void,
  onChunk?: () => void, options: { idleTimeoutMs?: number; signal?: AbortSignal } = {}) {
  const reader = stream.getReader(), decoder = new TextDecoder();
  let buffer = '', exhausted = false;
  const abort = () => { void reader.cancel().catch(() => {}); };
  options.signal?.addEventListener('abort', abort, { once: true });
  const frame = (raw: string) => { const event = parseSSEFrame(raw); return event ? onEvent(event) !== false : true; };
  try {
    while (true) {
      if (options.signal?.aborted) return;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let result: ReadableStreamReadResult<Uint8Array>;
      try {
        result = await Promise.race([
          reader.read(),
          new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('CHAT_STREAM_IDLE')), options.idleTimeoutMs ?? 90000); }),
        ]);
      } finally { clearTimeout(timer); }
      if (options.signal?.aborted) return;
      const { done, value } = result;
      if (done) { exhausted = true; buffer += decoder.decode(); break; }
      onChunk?.();
      buffer += decoder.decode(value, { stream: true });
      let boundary: RegExpExecArray | null;
      while ((boundary = /\r?\n\r?\n/.exec(buffer))) {
        const raw = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        if (!frame(raw)) return;
      }
    }
    if (buffer.trim()) frame(buffer);
  } finally {
    options.signal?.removeEventListener('abort', abort);
    if (!exhausted) await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export function withoutVideoHint(text:string) {
  const start=text.lastIndexOf('<');
  if(start<0) return text;
  const tail=text.slice(start).toLowerCase();
  return '<aifball-story-topic'.startsWith(tail) || tail.startsWith('<aifball-story-topic')
    ? text.slice(0,start).trimEnd() : text;
}

/** The page stops reading on workflow_finished. Hold both completion events
 * until the verified answer is ready, but let progress and media pass through.
 * Direct chat and moderation replies can end without ever starting a workflow.
 */
export function verifiedChatStream(upstream: ReadableStream<Uint8Array>, signal: AbortSignal | undefined,
  verify: (answer: string, signal: AbortSignal, conversationId?: string, progress?: (value: string) => void, onRetry?: () => void, retiredTag?: string) => Promise<string>, failure: string,
  allowPreview?: (value:string) => boolean) {
  const lifetime = new AbortController();
  const abort = () => lifetime.abort();
  return new ReadableStream<Uint8Array>({
    async start(out) {
      signal?.addEventListener('abort', abort, { once: true });
      if (signal?.aborted) abort();
      const encoder = new TextEncoder(), accumulated = createChatAnswer();
      const send = (e: ChatEvent) => out.enqueue(encoder.encode('data: ' + JSON.stringify(e) + '\n\n'));
      let answer = '', meta: ChatEvent = {}, started = false;
      // Only ordinary prose opts in. Summary/report verifiers continue to buffer.
      // Emit deltas for append-only answers and reset on Agent finals or moderation.
      let visible = '';
      const publish = (value:string) => {
        if (lifetime.signal.aborted || visible === value) return;
        const append = value.startsWith(visible);
        send({event:append?'message':'message_replace', answer:append?value.slice(visible.length):value,
          conversation_id:meta.conversation_id||end?.conversation_id, message_id:meta.message_id});
        visible=value;
      };
      let end: ChatEvent | undefined, finish: ChatEvent | undefined;
      try {
        await consumeChatStream(upstream, event => {
          if (event.event === 'error') throw Error('CHAT_FAILED');
          if (event.event === 'workflow_started') started = true;
          if (event.event === 'workflow_finished') {
            if ((event.data as ChatEvent | undefined)?.status !== 'succeeded') throw Error('WORKFLOW_FAILED');
            finish = event;
            return false;
          }
          if (event.event === 'message_end') {
            end = event;
            return started;
          }
          const next = accumulated.apply(event);
          if (next !== null) {
            answer = next; meta = event;
            if (allowPreview) {
              const preview = withoutVideoHint(answer);
              if (event.event === 'message_replace') {
                publish(allowPreview(preview) ? preview : '');
              } else if (allowPreview(preview)) {
                if (!visible || !preview.startsWith(visible) || preview.length-visible.length>=8 || /[.!؟?\n]$/.test(preview)) publish(preview);
              } else if (visible) publish('');
            }
          }
          else if (event.event === 'agent_thought') {
            // Only an allowlisted phase leaves the verification wrapper, not
            // the agent's reasoning, observations or query.
            if (typeof event.tool === 'string' && /search|ddg|duckduckgo|web.?scrap|fetch.?page|read.?url/i.test(event.tool))
              send({event:'agent_thought',tool:/search|ddg|duckduckgo/i.test(event.tool)?'search':'webscraper'});
          } else send(event);
        }, undefined, { signal: lifetime.signal });

        if (!end || (started && !finish)) throw Error('INCOMPLETE_STREAM');
        const conversation=meta.conversation_id||end.conversation_id;
        const verified = await verify(answer, lifetime.signal, typeof conversation==='string'?conversation:undefined, allowPreview ? publish : undefined,
          () => { if (!lifetime.signal.aborted) send({event:'aifball_lookup_retry'}); }, accumulated.retiredTag());
        if (lifetime.signal.aborted) throw Error('ABORTED');
        if (allowPreview && visible) publish(verified);
        else send({ ...meta, event: 'message', answer: verified });
        send(end);
        if (finish) send(finish);
        out.close();
      } catch {
        if (lifetime.signal.aborted) out.error(new Error('ABORTED'));
        else { send({ event: 'error', message: failure }); out.close(); }
      } finally {
        signal?.removeEventListener('abort', abort);
      }
    },
    cancel: abort,
  });
}
