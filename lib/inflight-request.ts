/** Coalesce pending public reads within one runtime. Nothing is cached after settlement. */
export function createInflightRequests<T>(limit = 256) {
  const pending = new Map<string, Promise<T>>();
  return (key: string, load: () => Promise<T>): Promise<T> => {
    const existing = pending.get(key);
    if (existing) return existing;
    const request = Promise.resolve().then(load);
    if (pending.size >= limit) return request;
    pending.set(key, request);
    const cleanup = () => {
      if (pending.get(key) === request) pending.delete(key);
    };
    void request.then(cleanup, cleanup);
    return request;
  };
}
