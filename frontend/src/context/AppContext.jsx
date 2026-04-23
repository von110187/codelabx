import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { safeGet, safeSet, safeRemove, clearUserStorage } from '../shared/utils/storage';
import { usePageData } from '../shared/hooks/usePageData';
import { fetchPageData } from '../features/review/api/reviewApi';
import { normalizeReview } from '../shared/utils/helpers';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [theme, setTheme] = useState('dark');

  const { pageData, loading, authenticated } = usePageData();
  const bootstrapping = loading;

  const [user,         setUser]         = useState(null);
  const [reviews,      setReviews]      = useState([]);
  const [reviewResult, setReviewResult] = useState(null);
  const [reviewId,     setReviewId]     = useState(null);
  const [chatHistory,  setChatHistory]  = useState([]);
  // Stable key that only changes when BOTH reviewId and chatHistory update together.
  // AiAssistant keys on this so it remounts with correct history already available.
  const [aiKey, setAiKey] = useState('init');
  const [readonly,     setReadonly]     = useState(false);
  const [code,         setCode]         = useState('');
  const [toast,        setToast]        = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false); // Task 4: soft refresh indicator
  const activeKeyRef = useRef(null);                       // Task 1: stale-response guard

  // ── bootstrap from pageData ────────────────────────────────────────────
  useEffect(() => {
    if (!pageData) return;
    const serverCode = pageData.review?.original_code || '';
    // Only restore the local draft when there is no server review to show.
    // Never let editor_code overwrite a real review's original_code, and
    // never let original_code pollute the draft slot.
    const savedCode  = !serverCode ? (safeGet('editor_code', pageData.user?.id) || '') : '';
    setCode(serverCode || savedCode);
    setReviews(pageData.reviews || []);
    setReviewResult(normalizeReview(pageData.review, pageData.changes));
    const bootReviewId = pageData.review?.id || null;
    const bootHistory  = pageData.chat_history || [];
    setReviewId(bootReviewId);
    setUser(pageData.user || null);
    setToast(pageData.toast || null);
    setChatHistory(bootHistory);
    setAiKey(`${bootReviewId ?? 'new'}-${bootHistory.length}`);
    setReadonly(pageData.readonly || false);
  }, [pageData]);

  // ── localStorage sync ──────────────────────────────────────────────────
  // Only persist the draft when the user is on the blank editor (no review loaded).
  // Saving original_code back to editor_code would corrupt the draft with review
  // source code and cause it to bleed into new sessions.
  useEffect(() => {
    if (user?.id && !reviewId) {
      if (code) safeSet('editor_code', code, user.id);
      else safeRemove('editor_code', user.id);
    }
  }, [code, user?.id, reviewId]);

  // ── Client-side navigation to a review ────────────────────────────────
  // Fetches review data without a full page reload, updates context state,
  // and pushes the URL so the browser history is correct.
  // Pass pushHistory=false when called from the popstate handler (back/forward)
  // since the browser has already updated the URL.
  const navigateToReview = useCallback(async (id, { pushHistory = true } = {}) => {
    const key = `page:${id || 'home'}`;
    activeKeyRef.current = key;
    if (pushHistory) {
      window.history.pushState({}, '', id ? `/review/${id}` : '/');
    }
    const data = await fetchPageData(id, {
      activeKeyRef,
      onRefreshStart: () => setIsRefreshing(true),  // Task 4
      onRefreshEnd:   () => setIsRefreshing(false),  // Task 4
    });
    if (!data) return;
    // Task 1: discard result if the user has already navigated elsewhere
    if (activeKeyRef.current !== key) return;
    const serverCode = data.review?.original_code || '';
    // When navigating to a review always use its original_code.
    // When navigating to the home/new page restore the local draft instead.
    setCode(serverCode || (!id ? safeGet('editor_code', data.user?.id) || '' : ''));
    setReviewResult(normalizeReview(data.review, data.changes));
    const navReviewId = data.review?.id || null;
    const navHistory  = data.chat_history || [];
    setReviewId(navReviewId);
    setChatHistory(navHistory);
    setAiKey(`${navReviewId ?? 'new'}-${navHistory.length}`);
    setReadonly(data.readonly || false);
  }, []);

  // ── Browser back/forward button support ───────────────────────────────
  // When the user presses back/forward, the URL changes but React doesn't
  // know about it. We listen for the popstate event and re-fetch page data
  // to match the new URL, keeping app state in sync with browser history.
  // Auth routes (/auth/*) are handled by React Router's BrowserRouter, so
  // we skip them here and let the router handle the redirect.
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      // Let React Router handle auth pages; only intercept app routes
      if (path.startsWith('/auth/') || path.startsWith('/admin')) return;
      const match    = path.match(/\/review\/(\d+)/);
      const reviewId = match ? parseInt(match[1]) : null;
      navigateToReview(reviewId, { pushHistory: false });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [navigateToReview]);

  // ── Logout — clear user-scoped storage then wipe auth state ─────────────
  const logout = useCallback(() => {
    clearUserStorage(user?.id);
    setUser(null);
    setReviews([]);
    setReviewResult(null);
    setReviewId(null);
    setChatHistory([]);
    setCode('');
  }, [user?.id]);

  return (
    <AppContext.Provider value={{
      theme, setTheme,
      bootstrapping,
      authenticated,
      user, setUser,
      code,         setCode,
      reviews,      setReviews,
      reviewResult, setReviewResult,
      reviewId,     setReviewId,
      chatHistory,  setChatHistory,
      aiKey,        setAiKey,
      readonly,     setReadonly,
      toast,        setToast,
      isRefreshing,
      navigateToReview,
      logout,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used inside AppProvider');
  return ctx;
}