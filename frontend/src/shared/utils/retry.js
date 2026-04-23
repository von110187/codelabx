/**
 * Retry a fetch factory on network failures only.
 *
 * Retries on TypeError (offline, DNS failure, connection refused).
 * Does NOT retry on:
 *   - AbortError  — the request was intentionally cancelled
 *   - HTTP errors — a response was received; retrying won't change the status
 *   - Parse errors — the response was malformed; retrying won't fix it
 */
export async function retry(fn, retries = 2) {
  try {
    return await fn();
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    if (!(err instanceof TypeError)) throw err;
    if (retries === 0) throw err;
    return retry(fn, retries - 1);
  }
}
