const cache = new Map();
const DEFAULT_TTL_MS  = 30_000;
const MAX_CACHE_SIZE  = 50;
const MAX_PAYLOAD_BYTES = 100_000;

export function getCache(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiry) {
    cache.delete(key);
    return null;
  }
  // Task 8: freeze in DEV to catch accidental mutations early
  const value = import.meta.env.DEV ? Object.freeze(entry.value) : entry.value;
  return { data: value, fromCache: true };
}

export function setCache(key, value, ttl = DEFAULT_TTL_MS) {
  // Task 6: guard against large payloads — warn in DEV (Task 4)
  try {
    if (JSON.stringify(value).length > MAX_PAYLOAD_BYTES) return;
  } catch (_) {
    return;
  }

  // Evict oldest entry when at capacity (Map preserves insertion order)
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