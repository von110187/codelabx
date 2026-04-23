/**
 * Safe localStorage wrappers.
 * localStorage can throw in private-browsing mode, when storage quota is exceeded,
 * or in environments where it is not available.
 *
 * All keys are scoped by user ID so different accounts on the same browser
 * never share drafts, language preferences, or history.
 * Pass the current user's ID (a number or string) as the second argument.
 * If no userId is provided the key is stored under "guest".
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
    // storage unavailable — fail silently
  }
}

export function safeRemove(key, userId) {
  try {
    localStorage.removeItem(scopedKey(key, userId));
  } catch {
    // storage unavailable — fail silently
  }
}

/**
 * Remove all localStorage entries that belong to a specific user.
 * Call this on logout so stale data does not linger.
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
    // storage unavailable — fail silently
  }
}
