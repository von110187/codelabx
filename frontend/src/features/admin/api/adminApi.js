const BASE = import.meta.env.VITE_API_URL || '';

// ── Helpers ───────────────────────────────────────────────────────────────

async function apiFetch(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    ...options,
  });

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch { /* ignore */ }
    throw new Error(detail);
  }

  // 204 No Content — nothing to parse
  if (res.status === 204) return null;
  return res.json();
}

// ── Dashboard ─────────────────────────────────────────────────────────────

/**
 * GET /admin
 * Returns: { stats, recent_users, recent_reviews }
 */
export async function getDashboard() {
  return apiFetch('/api/admin');
}

// ── Users ─────────────────────────────────────────────────────────────────

/**
 * GET /admin/users
 * Returns: User[]
 *   { id, username, email, is_admin, created_at, review_count, suggestion_count }
 */
export async function getUsers() {
  return apiFetch('/api/admin/users');
}

/**
 * PATCH /admin/users/:userId?is_admin=<bool>
 * Body: { username: string }
 * Returns: { id, username, is_admin }
 */
export async function updateUser(userId, { username, is_admin }) {
  const params = new URLSearchParams({ is_admin: String(is_admin) });
  return apiFetch(`/api/admin/users/${userId}?${params}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username }),
  });
}

/**
 * DELETE /admin/users/:userId
 * Returns: { deleted: true }
 */
export async function deleteUser(userId) {
  return apiFetch(`/api/admin/users/${userId}`, { method: 'DELETE' });
}

// ── Reviews ───────────────────────────────────────────────────────────────

/**
 * GET /admin/reviews
 * Returns: Review[]
 *   { id, title, language, user_id, created_at }
 */
export async function getReviews() {
  return apiFetch('/api/admin/reviews');
}

/**
 * GET /admin/reviews/:reviewId
 * Returns: { review: ReviewDetail, suggestions: Suggestion[] }
 *   review: { id, title, language, summary, original_code,
 *             refactored_code, diff, user_id, created_at }
 *   suggestions: { id, role, message, created_at }[]
 */
export async function getReviewDetails(reviewId) {
  return apiFetch(`/api/admin/reviews/${reviewId}`);
}

/**
 * DELETE /admin/reviews/:reviewId
 * Returns: { deleted: true }
 */
export async function deleteReview(reviewId) {
  return apiFetch(`/api/admin/reviews/${reviewId}`, { method: 'DELETE' });
}

// ── Suggestions ───────────────────────────────────────────────────────────

/**
 * GET /admin/suggestions
 * Returns: Suggestion[]
 *   { id, user_id, review_id, role, message, created_at }
 */
export async function getSuggestions() {
  return apiFetch('/api/admin/suggestions');
}

// ── Tutorials ─────────────────────────────────────────────────────────────

export async function getAllTutorials() {
  return apiFetch('/api/tutorials/all');
}

export async function createTutorial(data) {
  return apiFetch('/api/tutorials', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function updateTutorial(id, data) {
  return apiFetch(`/api/tutorials/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function deleteTutorial(id) {
  return apiFetch(`/api/tutorials/${id}`, { method: 'DELETE' });
}
