const BASE = import.meta.env.VITE_API_URL || '';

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
  if (res.status === 204) return null;
  return res.json();
}

// ── Public ────────────────────────────────────────────────────────────────

/** List all published tutorials (no content field). */
export async function fetchTutorials() {
  return apiFetch('/api/tutorials');
}

/** Get a single tutorial with full content by slug. */
export async function fetchTutorial(slug) {
  return apiFetch(`/api/tutorials/slug/${slug}`);
}

/** Get slug+title list for AI context. */
export async function fetchTutorialSlugs() {
  return apiFetch('/api/tutorials/slugs');
}

// ── Admin ─────────────────────────────────────────────────────────────────

/** Admin: list all tutorials including unpublished. */
export async function fetchAllTutorials() {
  return apiFetch('/api/tutorials/all');
}

/** Admin: create a tutorial. */
export async function createTutorial(data) {
  return apiFetch('/api/tutorials', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

/** Admin: update a tutorial. */
export async function updateTutorial(id, data) {
  return apiFetch(`/api/tutorials/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

/** Admin: delete a tutorial. */
export async function deleteTutorial(id) {
  return apiFetch(`/api/tutorials/${id}`, { method: 'DELETE' });
}