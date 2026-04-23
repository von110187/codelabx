/**
 * Retries only on true network failures (TypeError).
 * Does NOT retry on:
 *   - AbortError (user-cancelled)
 *   - HTTP errors (response received but not ok)
 */
export async function retry(fn, retries = 2) {
  try {
    return await fn();
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    if (!(err instanceof TypeError)) throw err; // HTTP errors, parse errors, etc.
    if (retries === 0) throw err;
    return retry(fn, retries - 1);
  }
}
