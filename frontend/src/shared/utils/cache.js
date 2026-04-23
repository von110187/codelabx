// In-memory TTL cache for API responses.
// Avoids redundant network requests on rapid navigation while keeping
// data fresh. Not shared across tabs — each page load starts with an
// empty cache.

const cache = new Map();
const DEFAULT_TTL_MS    = 30_000;   // entries expire after 30 seconds
const MAX_CACHE_SIZE    = 50;       // evict oldest entry when full
const MAX_PAYLOAD_BYTES = 100_000;  // skip caching very large payloads

export function getCache(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiry) {
    cache.delete(key);
    return null;
  }
  // Freeze cached objects in development to surface accidental mutations early.
  const value = import.meta.env.DEV ? Object.freeze(entry.value) : entry.value;
  return { data: value, fromCache: true };
}

export function setCache(key, value, ttl = DEFAULT_TTL_MS) {
  // Skip caching payloads that exceed the size limit to avoid bloating memory.
  try {
    if (JSON.stringify(value).length > MAX_PAYLOAD_BYTES) return;
  } catch (_) {
    return;
  }

  // Map preserves insertion order, so the first key is always the oldest.
  if (cache.size >= MAX_CACHE_SIZE) {
    cache.delete(cache.keys().next().value);
  }

  cache.set(key, { value, expiry: Date.now() + ttl });
}

export function deleteCache(key) {
  cache.delete(key);
}

export function clearCacheByPrefix(prefix) {
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) {
      cache.delete(key);
    }
  }
}
