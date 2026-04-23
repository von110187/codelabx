import { useState, useEffect } from 'react';
import { fetchPageData } from '../../features/review/api/reviewApi';

export function usePageData() {
  const [pageData,      setPageData]      = useState(window.__PAGE_DATA__ || null);
  const [loading,       setLoading]       = useState(!window.__PAGE_DATA__);
  const [authenticated, setAuthenticated] = useState(!!window.__PAGE_DATA__);

  useEffect(() => {
    if (!loading) return;

    let cancelled = false;

    // Determine which review (if any) the URL is pointing at so we can
    // fetch the right data on the initial page load.
    const match    = window.location.pathname.match(/\/review\/(\d+)/);
    const reviewId = match ? parseInt(match[1]) : null;

    // Pick up ?toast= query params injected by hard redirects (e.g. after
    // registration). Strip the param immediately so a manual refresh doesn't
    // re-show the same toast.
    const params = new URLSearchParams(window.location.search);
    const toast  = params.get('toast');
    if (toast) {
      params.delete('toast');
      const newSearch = params.toString();
      window.history.replaceState(
        {},
        '',
        window.location.pathname + (newSearch ? `?${newSearch}` : '')
      );
    }

    fetchPageData(reviewId, { toast })
      .then(data => {
        if (cancelled) return;
        if (data) {
          setPageData(data);
          setAuthenticated(true);
        } else {
          setAuthenticated(false);
        }
        // Batch setLoading into the same microtask as the state updates above
        // so bootstrapping and authenticated flip in a single render. Without
        // this, the app flickers through a Loader → EditorPage transition that
        // can unmount EditorPage mid-request.
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setAuthenticated(false);
          setLoading(false);
        }
      });

    return () => { cancelled = true; };
  }, []);

  return { pageData, loading, authenticated };
}
