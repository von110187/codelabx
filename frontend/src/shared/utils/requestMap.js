// In-flight request deduplication.
// If two callers ask for the same key while a request is already in progress,
// they both receive the same Promise instead of firing a second network request.
// The map entry is removed in a finally block so a failed request is not
// permanently cached and can be retried on the next call.

const pendingRequests = new Map();

export function dedupeRequest(key, fn) {
  if (pendingRequests.has(key)) {
    return pendingRequests.get(key);
  }

  const promise = fn().finally(() => {
    pendingRequests.delete(key);
  });

  pendingRequests.set(key, promise);
  return promise;
}
