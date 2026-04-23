const pendingRequests = new Map();

/**
 * Deduplicates in-flight requests by key.
 * If a request with the same key is already in-flight, returns the existing Promise.
 * Cleans up the map entry in a finally block to prevent memory leaks (Task 7).
 */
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
