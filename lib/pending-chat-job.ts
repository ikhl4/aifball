/** A saved handle is a pointer, never authorization. The server still checks ownership. */
export type PendingChatJob = { jobId: string; sessionId: string; ownerId: string };
export function pendingChatJob(value: unknown, ownerId: string | undefined): PendingChatJob | null {
  if (!ownerId || !value || typeof value !== 'object' || Array.isArray(value)) return null;
  const item = value as Record<string, unknown>;
  if (item.ownerId !== ownerId || typeof item.jobId !== 'string' ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(item.jobId) ||
    typeof item.sessionId !== 'string' || !item.sessionId.trim() || item.sessionId.length > 160) return null;
  return { jobId: item.jobId, sessionId: item.sessionId, ownerId };
}
