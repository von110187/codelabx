import { retry } from '../../../shared/utils';

const BASE = import.meta.env.VITE_API_URL || '';

export async function executeCode(payload, signal) {
  try {
    const res = await retry(() =>
      fetch(`${BASE}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'include',
        signal,
      })
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    let result;
    try {
      result = await res.json();
    } catch {
      return { data: null, error: 'Invalid server response', aborted: false };
    }
    return { data: result, error: null, aborted: false };
  } catch (err) {
    if (err.name === 'AbortError') return { data: null, error: null, aborted: true };
    return { data: null, error: err.message, aborted: false };
  }
}
