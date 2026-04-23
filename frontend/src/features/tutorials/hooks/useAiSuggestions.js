import { useState, useEffect, useRef } from 'react';

const BASE = import.meta.env.VITE_API_URL || '';

/**
 * Non-blocking AI tutorial suggestion.
 * Calls the backend /api/tutorials/suggest endpoint (which uses the local LLM)
 * with the current code and the list of available tutorial slugs+titles.
 * Returns { suggestions: string[], loading: bool }
 * where suggestions is an array of slugs (up to 3).
 */
export function useAiSuggestions(code, slugTitles) {
  const [suggestions, setSuggestions] = useState([]);
  const [loading,     setLoading]     = useState(false);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  useEffect(() => {
    if (!code?.trim() || !slugTitles?.length) return;

    const controller = new AbortController();
    setSuggestions([]);
    setLoading(true);

    fetch(`${BASE}/api/tutorials/suggest`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, slug_titles: slugTitles }),
      signal: controller.signal,
    })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        if (!isMounted.current) return;
        if (Array.isArray(data)) {
          const validSlugs = new Set(slugTitles.map(t => t.slug));
          setSuggestions(data.filter(s => validSlugs.has(s)).slice(0, 3));
        }
      })
      .catch(err => {
        // AbortError is expected when the panel is closed — ignore it silently
        if (err.name !== 'AbortError') console.error('Tutorial suggestion error:', err);
      })
      .finally(() => {
        if (isMounted.current) setLoading(false);
      });

    // Closing the panel unmounts this component → cleanup runs → fetch is aborted
    // FastAPI sees the client disconnect and cancels the LLM call on the backend
    return () => { controller.abort(); };
  }, [code, slugTitles]);

  return { suggestions, loading };
}