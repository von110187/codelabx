/**
 * Safe localStorage wrappers with per-user key scoping.
 *
 * localStorage can throw in private-browsing mode, when storage quota is
 * exceeded, or in sandboxed environments. All functions here absorb those
 * errors silently so calling code never needs to try/catch.
 *
 * Keys are scoped by user ID so different accounts on the same browser
 * never share drafts, language preferences, or review history.
 * Pass the current user's ID as the second argument. If omitted, the
 * key is stored under "guest" — suitable for unauthenticated state only.
 */

function scopedKey(key, userId) {
  return `u:${userId ?? 'guest'}:${key}`;
}

export function safeGet(key, userId) {
  try {
    return localStorage.getItem(scopedKey(key, userId));
  } catch {
    return null;
  }
}

export function safeSet(key, value, userId) {
  try {
    localStorage.setItem(scopedKey(key, userId), value);
  } catch {
    // Quota exceeded or storage unavailable — fail silently.
  }
}

export function safeRemove(key, userId) {
  try {
    localStorage.removeItem(scopedKey(key, userId));
  } catch {
    // Storage unavailable — fail silently.
  }
}

/**
 * Remove all localStorage entries that belong to a specific user.
 * Called on logout so stale drafts and preferences don't persist into
 * the next session or leak to another user on the same device.
 */
export function clearUserStorage(userId) {
  if (userId == null) return;
  const prefix = `u:${userId}:`;
  try {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) keysToRemove.push(k);
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
  } catch {
    // Storage unavailable — fail silently.
  }
}
