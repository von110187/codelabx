import React, { useState, useEffect, useRef, useCallback } from 'react';
import SearchBar from './sidebar/SearchBar';
import ReviewList from './sidebar/ReviewList';
import GroupedReviewList from './sidebar/GroupedReviewList';
import FilterPanel from './sidebar/FilterPanel';
import UserMenu from './sidebar/UserMenu';
import { fetchSidebar, searchReviews } from '../api/reviewApi';
import { CACHE_KEYS, safeGet, safeSet } from '../../../shared/utils';
import { useAppContext } from '../../../shared/context';
import { useDebounce } from '../../../shared/hooks';

const VIEW_KEY    = 'sidebar_view';
const FOLDERS_KEY = 'sidebar_open_folders';

function Sidebar({ user, reviews: initialReviews, currentReviewId, collapsed, onToggle, onTutorials }) {
  const { setReviewResult, setReviewId, setChatHistory, setAiKey, setReadonly, setCode, setReviews } = useAppContext();
  const userId = user?.id;

  function handleNewReview() {
    window.history.pushState({}, '', '/');
    setReviewResult(null);
    setReviewId(null);
    setChatHistory([]);
    setAiKey(`new-${Date.now()}`);
    setReadonly(false);
    setCode(safeGet('editor_code', userId) || '');
  }

  // ── View toggle (flat list vs grouped by language) ─────────────────────
  const [grouped, setGrouped] = useState(() => {
    return safeGet(VIEW_KEY, userId) === 'grouped';
  });

  const toggleView = useCallback(() => {
    setGrouped(prev => {
      const next = !prev;
      safeSet(VIEW_KEY, next ? 'grouped' : 'flat', userId);
      return next;
    });
  }, [userId]);

  // ── Search & filter ────────────────────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [searchResults, setSearchResults] = useState(null);

  // ── Infinite scroll state ──────────────────────────────────────────────
  const [hasMore, setHasMore] = useState((initialReviews?.length ?? 0) === 20);
  const [loadingMore, setLoadingMore] = useState(false);
  const [offset, setOffset] = useState(initialReviews?.length || 0);
  const sentinelRef = useRef(null);

  const bootstrapped = useRef(false);
  useEffect(() => {
    if (bootstrapped.current || !initialReviews?.length) return;
    bootstrapped.current = true;
    setOffset(initialReviews.length);
    setHasMore(initialReviews.length === 20);
  }, [initialReviews]);

  const debouncedQuery = useDebounce(searchQuery, 300);
  const debouncedMonth = useDebounce(monthFilter, 300);

  const [isRefreshing, setIsRefreshing] = useState(false);
  const activeKeyRef = useRef(null);

  // ── Infinite scroll load ───────────────────────────────────────────────
  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    const key = CACHE_KEYS.SIDEBAR(offset, 20);
    activeKeyRef.current = key;
    try {
      const data = await fetchSidebar(offset, 20, {
        activeKeyRef,
        onRefreshStart: () => setIsRefreshing(true),
        onRefreshEnd:   () => setIsRefreshing(false),
      });
      if (activeKeyRef.current !== key) return;
      if (!data || data.error) return;
      if (import.meta.env.DEV) {
        if (!Array.isArray(data.reviews)) console.error('[Sidebar] loadMore: invalid reviews shape', data);
      }
      setReviews(prev => [...prev, ...(data.reviews ?? [])]);
      setOffset(prev => prev + (data.reviews?.length ?? 0));
      setHasMore(data.has_more ?? false);
    } catch (_) {
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, offset, setReviews]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      entries => { if (entries[0].isIntersecting) loadMore(); },
      { threshold: 0.1 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loadMore]);

  // ── Search effect ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!debouncedQuery && !debouncedMonth) { setSearchResults(null); return; }
    if (!debouncedQuery.trim() && !debouncedMonth) { setSearchResults(null); return; }
    let cancelled = false;
    searchReviews(debouncedQuery, debouncedMonth)
      .then(data => { if (!cancelled) setSearchResults(data); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [debouncedQuery, debouncedMonth]);

  const isSearching = searchResults !== null;

  const listProps = {
    reviews: initialReviews || [],
    currentReviewId,
    hasMore,
    loadingMore,
    sentinelRef,
    grouped,
    onToggleView: toggleView,
    userId,
    foldersKey: FOLDERS_KEY,
  };

  return (
    <aside className={`sidebar${collapsed ? ' collapsed' : ''}`} id="sidebar">
      <div className="sidebar-header">
        <span className="sidebar-header-title">Reviews</span>
        <button className="sidebar-close-btn" onClick={onToggle} title="Close sidebar">&#x2039;</button>
      </div>

      <SearchBar
        searchQuery={searchQuery}
        monthFilter={monthFilter}
        onChange={setSearchQuery}
        onMonthChange={setMonthFilter}
        onClear={() => { setSearchQuery(''); setMonthFilter(''); }}
      />

      <div className="sidebar-action-btns">
        <button className="new-review-btn sidebar-action-btn" onClick={handleNewReview}>+ New Review</button>
      </div>

      <div className="sidebar-section">
        {isSearching ? (
          <FilterPanel searchResults={searchResults} currentReviewId={currentReviewId} />
        ) : grouped ? (
          <GroupedReviewList {...listProps} />
        ) : (
          <ReviewList {...listProps} />
        )}
      </div>

      <UserMenu user={user} />
    </aside>
  );
}

export default React.memo(Sidebar);