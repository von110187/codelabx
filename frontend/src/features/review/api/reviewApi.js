import { getCache, setCache, deleteCache, clearCacheByPrefix, CACHE_KEYS, dedupeRequest, retry } from '../../../shared/utils';

const BASE = import.meta.env.VITE_API_URL || '';

// ── Standardised return shape ─────────────────────────────────────────────
// Every exported function resolves to one of these three shapes so callers
// always have a consistent { data, error, aborted, fromCache } to destructure.
const ok    = (data, fromCache = false) => ({ data, error: null,  aborted: false, fromCache });
const fail  = (msg)                     => ({ data: null, error: msg || 'Request failed', aborted: false, fromCache: false });
const abort =                            () => ({ data: null, error: null,  aborted: true,  fromCache: false });


// ── fetchPageData ─────────────────────────────────────────────────────────
// Primary bootstrap fetch. If a cached result exists it is returned
// immediately while a background refresh updates the cache silently.
// Concurrent callers with the same key share a single in-flight Promise.

export function fetchPageData(reviewId, { activeKeyRef, onRefreshStart, onRefreshEnd } = {}) {
  const key    = CACHE_KEYS.PAGE_DATA(reviewId);
  const cached = getCache(key);

  if (cached) {
    // Return the cached value immediately, then refresh in the background
    // so the next navigation gets fresh data without blocking the current one.
    onRefreshStart?.();
    dedupeRequest(`bg:${key}`, () =>
      _fetchPageDataRemote(reviewId).then(result => {
        if (activeKeyRef && activeKeyRef.current !== key) return;
        if (result.data) setCache(key, result.data);
      }).finally(() => onRefreshEnd?.())
    );
    return Promise.resolve(cached.data);
  }

  return dedupeRequest(key, () =>
    _fetchPageDataRemote(reviewId).then(result => {
      if (result.data) setCache(key, result.data);
      return result.data;
    })
  );
}

async function _fetchPageDataRemote(reviewId) {
  const url = reviewId ? `/review/${reviewId}/data` : '/api/page-data';
  try {
    const res = await fetch(`${BASE}${url}`, { credentials: 'include' });
    // Treat 401/403 as "not authenticated" rather than an error — the
    // app will redirect to login based on the null data response.
    if (res.status === 401 || res.status === 403) return ok(null);
    if (!res.ok) return fail(`Server error (${res.status})`);
    const data = await res.json();

    if (import.meta.env.DEV && data !== null) {
      if (typeof data !== 'object') console.error('[reviewApi] fetchPageData: unexpected response shape', data);
    }

    return ok(data);
  } catch (err) {
    if (err.name === 'AbortError') return abort();
    return fail(err.message || 'Request failed');
  }
}


// ── submitReview ──────────────────────────────────────────────────────────
// Wraps the fetch in retry() to recover from transient network failures.
// On success, clears sidebar and page-data caches so the next navigation
// fetches fresh data rather than showing stale review lists.

export async function submitReview(code, signal, reviewId = null) {
  try {
    const res = await retry(() =>
      fetch(`${BASE}/review/submit`, {
        method:      'POST',
        headers:     { 'Content-Type': 'application/json' },
        body:        JSON.stringify({ code, review_id: reviewId ?? undefined }),
        credentials: 'include',
        signal,
      })
    );

    if (!res.ok) {
      let errData;
      try { errData = await res.json(); } catch { errData = {}; }
      // Surface the server's .detail message if present; never expose raw stack traces.
      return fail(errData.detail || 'Review failed');
    }

    let result;
    try {
      result = await res.json();
    } catch {
      return fail('Invalid server response');
    }

    if (import.meta.env.DEV) {
      if (!result?.review_id) console.error('[reviewApi] submitReview: missing review_id in response', result);
    }

    // Invalidate caches that are now stale after a new review is created
    clearCacheByPrefix('sidebar:');
    deleteCache(CACHE_KEYS.PAGE_DATA(null));

    return ok(result);
  } catch (err) {
    if (err.name === 'AbortError') return abort();
    return fail(err.message || 'Request failed');
  }
}


// ── fetchSidebar ──────────────────────────────────────────────────────────
// Same cache-then-background-refresh pattern as fetchPageData.

export function fetchSidebar(offset, limit = 20, { activeKeyRef, onRefreshStart, onRefreshEnd } = {}) {
  const key    = CACHE_KEYS.SIDEBAR(offset, limit);
  const cached = getCache(key);

  if (cached) {
    onRefreshStart?.();
    dedupeRequest(`bg:${key}`, () =>
      _fetchSidebarRemote(offset, limit).then(result => {
        if (activeKeyRef && activeKeyRef.current !== key) return;
        if (!result.error) setCache(key, result.data ?? result);
      }).finally(() => onRefreshEnd?.())
    );
    return Promise.resolve(cached.data);
  }

  return dedupeRequest(key, () =>
    _fetchSidebarRemote(offset, limit).then(result => {
      if (!result.error) setCache(key, result.data ?? result);
      return result.data ?? result;
    })
  );
}

async function _fetchSidebarRemote(offset, limit) {
  try {
    const res = await fetch(`${BASE}/review/sidebar?offset=${offset}&limit=${limit}`, {
      credentials: 'include',
    });
    if (!res.ok) return { error: `Server error (${res.status})`, reviews: [], has_more: false };
    const data = await res.json();

    if (import.meta.env.DEV) {
      if (!Array.isArray(data?.reviews)) console.error('[reviewApi] fetchSidebar: invalid reviews shape', data);
    }

    return data;
  } catch (err) {
    return { error: err.message || 'Request failed', reviews: [], has_more: false };
  }
}


// ── searchReviews ─────────────────────────────────────────────────────────

export async function searchReviews(query, month) {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (month) params.set('month', month);
  try {
    const res = await fetch(`${BASE}/review/search?${params}`, { credentials: 'include' });
    if (!res.ok) return { error: `Server error (${res.status})` };
    return await res.json();
  } catch (err) {
    return { error: err.message || 'Request failed' };
  }
}
