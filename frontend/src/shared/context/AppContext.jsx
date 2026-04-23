import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { safeGet, safeSet, safeRemove, clearUserStorage, normalizeReview } from '../utils';
import { usePageData } from '../hooks';
import { fetchPageData } from '../../features/review/api/reviewApi';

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
  // aiKey is a stable string that changes only when both reviewId and
  // chatHistory update together. AiAssistant is keyed on this value so it
  // fully remounts with the correct history already in state, avoiding a
  // flash of empty chat followed by a late population effect.
  const [aiKey,        setAiKey]        = useState('init');
  const [readonly,     setReadonly]     = useState(false);
  const [code,         setCode]         = useState('');
  const [toast,        setToast]        = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // Tracks the "active navigation key" so stale background-fetch responses
  // can be discarded if the user navigated away before they completed.
  const activeKeyRef = useRef(null);

  // ── Bootstrap from server page-data ───────────────────────────────────
  useEffect(() => {
    if (!pageData) return;

    const serverCode = pageData.review?.original_code || '';
    // Restore the local draft only when there is no server review to display.
    // Never let editor_code overwrite a real review's original_code, and never
    // let original_code be written back into the draft slot on unmount.
    const savedCode = !serverCode ? (safeGet('editor_code', pageData.user?.id) || '') : '';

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

  // ── Persist editor draft to localStorage ──────────────────────────────
  // Only save when the user is on the blank editor (no review loaded).
  // Writing original_code back when a review is open would corrupt the
  // draft with review source and cause it to bleed into new sessions.
  useEffect(() => {
    if (user?.id && !reviewId) {
      if (code) safeSet('editor_code', code, user.id);
      else      safeRemove('editor_code', user.id);
    }
  }, [code, user?.id, reviewId]);

  // ── Client-side navigation to a review ────────────────────────────────
  // Loads review data without a full page reload, updates context state,
  // and pushes the new URL so browser history stays correct.
  // Pass pushHistory=false when called from the popstate handler since the
  // browser has already updated the URL by that point.
  const navigateToReview = useCallback(async (id, { pushHistory = true } = {}) => {
    const key = `page:${id || 'home'}`;
    activeKeyRef.current = key;

    if (pushHistory) {
      window.history.pushState({}, '', id ? `/review/${id}` : '/');
    }

    const data = await fetchPageData(id, {
      activeKeyRef,
      onRefreshStart: () => setIsRefreshing(true),
      onRefreshEnd:   () => setIsRefreshing(false),
    });

    if (!data) return;

    // Discard the result if the user navigated to a different review while
    // this fetch was in-flight.
    if (activeKeyRef.current !== key) return;

    const serverCode = data.review?.original_code || '';
    setCode(serverCode || (!id ? safeGet('editor_code', data.user?.id) || '' : ''));
    setReviewResult(normalizeReview(data.review, data.changes));

    const navReviewId = data.review?.id || null;
    const navHistory  = data.chat_history || [];
    setReviewId(navReviewId);
    setChatHistory(navHistory);
    setAiKey(`${navReviewId ?? 'new'}-${navHistory.length}`);
    setReadonly(data.readonly || false);
  }, []);

  // ── Browser back / forward button support ─────────────────────────────
  // React Router's BrowserRouter handles /auth/* routes; we intercept only
  // the main app routes (/review/:id and /) here.
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      if (path.startsWith('/auth/') || path.startsWith('/admin')) return;
      const match    = path.match(/\/review\/(\d+)/);
      const reviewId = match ? parseInt(match[1]) : null;
      navigateToReview(reviewId, { pushHistory: false });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [navigateToReview]);

  // ── Logout ────────────────────────────────────────────────────────────
  // Clear user-scoped localStorage first so no draft or preference data
  // lingers in the browser after the session ends.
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
      user,         setUser,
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
