const BASE = import.meta.env.VITE_API_URL || '';

export async function updateUsername(username) {
  try {
    const res = await fetch(`${BASE}/user/username`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ username }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Failed to save.');
    return data;
  } catch (err) {
    return { error: err.message };
  }
}

export async function sendSuggest(payload) {
  try {
    const res = await fetch(`${BASE}/suggest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Something went wrong.');
    return data;
  } catch (err) {
    return { error: err.message };
  }
}
