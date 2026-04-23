import { useState, useCallback, useMemo, useRef, useEffect, lazy, Suspense } from 'react';
import Topbar from '../components/Topbar';
import Sidebar from '../../review/components/Sidebar';
import CodeEditor from '../components/CodeEditor';
import OutputPanel from '../components/OutputPanel';
import ResultPanel from '../components/ResultPanel';
import { Toast } from '../../../shared/components';
import TutorialModal from '../../tutorials/components/TutorialModal';
import { useHDrag, useOutputDrag, useAiDrag, useChangesDrag } from '../../../shared/hooks';

import { useAppContext } from '../../../shared/context';
import { submitReview } from '../../review/api/reviewApi';
import { executeCode } from '../api/executeApi';
import { BROWSER_LANGS, wrapForBrowser, LANG_VALUE_MAP, normalizeReview, safeGet, safeSet, safeRemove } from '../../../shared/utils';

// Lazy-load AiAssistant so it doesn't block the initial paint. The panel
// starts collapsed so users never see a loading flash.
const AiAssistant = lazy(() => import('../components/AiAssistant'));

export default function EditorPage() {
  // ── Global state (shared across the app via context) ───────────────────
  const {
    bootstrapping,
    code,         setCode,
    reviews,      setReviews,
    reviewResult, setReviewResult,
    reviewId,     setReviewId,
    chatHistory,  setChatHistory,
    aiKey,        setAiKey,
    readonly,
    user,
    toast,
    logout,
  } = useAppContext();

  // ── Local UI state (editor-only, not shared) ───────────────────────────
  const [uiState,             setUiState]             = useState({ loading: false, error: null });
  const [language,            setLanguage]            = useState('auto');
  const [sidebarCollapsed,    setSidebarCollapsed]    = useState(false);
  const [outputState,         setOutputState]         = useState({
    output: '', outputType: 'placeholder', outputLang: '',
  });
  const [runLoading,          setRunLoading]          = useState(false);
  // Ref mirrors runLoading so closures inside runCode always see the current
  // value without needing to be in their dependency arrays.
  const runLoadingRef         = useRef(false);
  const [aiCollapsed,         setAiCollapsed]         = useState(true);
  const [tutorialsOpen,       setTutorialsOpen]       = useState(false);
  const [tutorialInitialSlug, setTutorialInitialSlug] = useState(null);

  // ── Request lifecycle refs ─────────────────────────────────────────────
  // Monotonically increasing IDs let stale responses from superseded requests
  // be identified and discarded before touching state.
  const runRequestIdRef          = useRef(0);
  const reviewRequestIdRef       = useRef(0);
  // Separate AbortControllers so cancelling a run doesn't abort a review
  // that happens to be in-flight at the same time.
  const runAbortControllerRef    = useRef(null);
  const reviewAbortControllerRef = useRef(null);
  const isMounted                = useRef(true);
  // Stores the last user action so it can be replayed by the Retry button
  const retryLastActionRef       = useRef(null);

  useEffect(() => {
    // Re-affirm on every effect run to guard against React StrictMode's
    // double-invoke (cleanup → re-run) leaving isMounted permanently false.
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      runAbortControllerRef.current?.abort();
      reviewAbortControllerRef.current?.abort();
    };
  }, []);

  // Restore the user's last-chosen language from localStorage once the user
  // is known. We wait for user.id because keys are scoped per-user.
  useEffect(() => {
    if (!user?.id) return;
    const saved = safeGet('editor_language', user.id);
    if (saved) setLanguage(saved);
  }, [user?.id]);

  // Panel resize hooks
  useHDrag('sidebarDrag',  'sidebar',      false);
  useHDrag('rightDrag',    'rightColumn',  true);
  useOutputDrag('outputDrag',  'outputPanel');
  useAiDrag('aiDrag',          'aiAssistant');
  useChangesDrag('changesDrag', 'changesSection');

  // ── Derived state ──────────────────────────────────────────────────────
  const isLoading = uiState.loading;
  const hasError  = !!uiState.error;

  // ── Handlers ───────────────────────────────────────────────────────────

  const handleLangChange = useCallback((lang) => {
    setLanguage(lang);
    // Only persist explicit user selections. Auto-detected values from a
    // review result should not overwrite the user's chosen preference.
    if (user?.id) safeSet('editor_language', lang, user.id);
  }, [user?.id]);

  const applyDetectedLang = useCallback((detectedName) => {
    const key = LANG_VALUE_MAP[(detectedName || '').toLowerCase()];
    // Update the display language without touching localStorage — this is
    // the review's detected language, not the user's manual preference.
    if (key) setLanguage(key);
  }, []);

  const runCode = useCallback(async () => {
    if (runLoadingRef.current) return;
    const trimmed = code.trim();
    if (!trimmed) return;

    // HTML, CSS, and JS are rendered in the browser iframe — no server call needed
    if (BROWSER_LANGS.has(language)) {
      setOutputState({ output: wrapForBrowser(trimmed, language), outputType: 'preview', outputLang: '' });
      return;
    }

    // In auto mode, try to infer the language from the code itself so we
    // can decide whether to use the browser preview path or Piston.
    if (language === 'auto') {
      const looksPhp  = /<\?php/i.test(trimmed);
      const looksHtml = !looksPhp && (/<!DOCTYPE|<html[\s>]/i.test(trimmed) || /<(div|script|body|head)[\s>]/i.test(trimmed));
      const looksTs   = /:\s*(string|number|boolean|any|void|never)\b|:\s*\w+\[\]|<\w+\[\]>|\binterface\s+\w+|\btype\s+\w+\s*=/.test(trimmed);
      const looksJs   = !looksTs && /\balert\s*\(|console\.log\s*\(|document\.\w|window\.\w|fetch\s*\(/.test(trimmed);
      if (looksHtml) { setOutputState({ output: wrapForBrowser(trimmed, 'html'),       outputType: 'preview', outputLang: '' }); return; }
      if (looksJs)   { setOutputState({ output: wrapForBrowser(trimmed, 'javascript'), outputType: 'preview', outputLang: '' }); return; }
    }

    const id = ++runRequestIdRef.current;
    runAbortControllerRef.current?.abort();
    const controller = new AbortController();
    runAbortControllerRef.current = controller;

    runLoadingRef.current = true;
    setRunLoading(true);
    setOutputState({ output: 'Running\u2026', outputType: 'running', outputLang: '' });

    let data;
    try {
      data = await executeCode({ code: trimmed, language }, controller.signal);
    } finally {
      runLoadingRef.current = false;
      if (isMounted.current) setRunLoading(false);
    }

    // Guard against stale responses and unmounted component before updating state
    if (!isMounted.current || id !== runRequestIdRef.current) return;
    if (data.aborted) {
      setOutputState({ output: '', outputType: 'placeholder', outputLang: '' });
      return;
    }

    if (data.error) {
      setOutputState({ output: data.error, outputType: 'error', outputLang: '' });
    } else {
      const result = data.data;
      if (result.error) {
        setOutputState({ output: result.error, outputType: 'error', outputLang: '' });
      } else if (result.returncode !== 0 && result.stderr) {
        setOutputState({ output: result.stderr, outputType: 'error', outputLang: '' });
      } else {
        setOutputState({ output: result.stdout || '(no output)', outputType: 'text', outputLang: '' });
      }
    }
  }, [code, language]);

  const handleSubmitReview = useCallback(async () => {
    if (uiState.loading) return;
    const trimmed = code.trim();
    if (!trimmed) { alert('Please paste some code first.'); return; }

    const id = ++reviewRequestIdRef.current;
    reviewAbortControllerRef.current?.abort();
    const controller = new AbortController();
    reviewAbortControllerRef.current = controller;

    // Store the action so the Retry button can replay it without re-reading
    // potentially changed state
    retryLastActionRef.current = () => handleSubmitReview();
    setUiState({ loading: true, error: null });
    setReviewResult(null);

    let data;
    try {
      data = await submitReview(trimmed, controller.signal, reviewId ?? null);
    } finally {
      // Reset loading state even if submitReview throws unexpectedly,
      // but only for the request that is still current (not a superseded one).
      if (isMounted.current && id === reviewRequestIdRef.current && !data?.aborted) {
        if (!data || data.error) {
          setUiState({ loading: false, error: data?.error || 'Request failed' });
        }
      }
    }

    // Discard stale/aborted/unmounted results before touching state
    if (!data || data.aborted || id !== reviewRequestIdRef.current || !isMounted.current) return;
    if (data.error) return;

    const result       = data.data;
    const isRegenerate = reviewId != null && result.review_id === reviewId;

    setReviewId(result.review_id);
    setReviewResult(normalizeReview(result, result.changes));
    setChatHistory([]);                           // fresh chat thread for each new review
    setAiKey(`${result.review_id}-0`);            // remount AiAssistant with empty state
    window.history.pushState({}, '', `/review/${result.review_id}`);

    // Update the sidebar: replace in-place on regeneration (language may have
    // changed), or prepend a new entry for a brand-new review.
    setReviews(prev => {
      if (isRegenerate) {
        return prev.map(r => r.id === result.review_id
          ? { ...r, language: result.language }
          : r
        );
      }
      return [{
        id:         result.review_id,
        title:      result.title,
        language:   result.language,
        created_at: new Date().toISOString(),
      }, ...prev];
    });

    // The code is now persisted as original_code on the server — clear the
    // local draft so it doesn't surface on the next fresh-editor session.
    safeRemove('editor_code', user?.id);
    setLanguage('auto');
    setUiState({ loading: false, error: null });
  }, [code, reviewId, setReviewResult, setReviewId, setReviews, setChatHistory, setAiKey, user?.id]);

  // Persist the last opened review ID so deep-link navigation can restore it
  useEffect(() => {
    if (reviewId != null && user?.id) safeSet('last_review_id', String(reviewId), user.id);
  }, [reviewId, user?.id]);

  const handleRetry = useCallback(() => {
    setUiState({ loading: false, error: null });
    retryLastActionRef.current?.();
  }, []);

  const handleTitleSave = useCallback((newTitle) => {
    setReviewResult(prev => prev ? { ...prev, title: newTitle } : prev);
    // Also update the sidebar label in-place without a full re-fetch
    const item = document.getElementById(`sidebar-item-${reviewId}`);
    if (item) {
      const el = item.querySelector('.review-item-title');
      if (el) el.textContent = newTitle;
    }
  }, [reviewId, setReviewResult]);

  const handleSidebarToggle = useCallback(() => setSidebarCollapsed(c => !c), []);
  const handleSidebarOpen   = useCallback(() => setSidebarCollapsed(false), []);
  const handleOutputClear   = useCallback(() =>
    setOutputState({ output: '', outputType: 'placeholder', outputLang: '' }), []);

  const handleOpenTutorials = useCallback((slug = null) => {
    setTutorialInitialSlug(slug);
    setTutorialsOpen(true);
  }, []);

  const handleCloseTutorials = useCallback(() => {
    setTutorialsOpen(false);
    setTutorialInitialSlug(null);
  }, []);

  // Memoised to prevent unnecessary re-renders of Sidebar and AiAssistant
  const memoizedReviews     = useMemo(() => reviews,     [reviews]);
  const memoizedChatHistory = useMemo(() => chatHistory, [chatHistory]);

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <>
      <Topbar
        language={language}
        onLangChange={handleLangChange}
        onRun={runCode}
        onReview={handleSubmitReview}
        loading={isLoading}
        runLoading={runLoading}
      />

      <div className="workspace">
        <Sidebar
          user={user}
          reviews={memoizedReviews}
          currentReviewId={reviewId}
          collapsed={sidebarCollapsed}
          onToggle={handleSidebarToggle}
          onTutorials={handleOpenTutorials}
        />

        <div className="drag-handle" id="sidebarDrag" />

        <main className="main-area">
          <div className="panel-header">
            <button
              className={`sidebar-open-btn${sidebarCollapsed ? ' visible' : ''}`}
              onClick={handleSidebarOpen}
              title="Open sidebar"
            >&#x203A;</button>
            <button
              className="tutorials-panel-btn"
              onClick={() => handleOpenTutorials()}
              title="Browse tutorials"
            >
              <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
              Tutorials
            </button>
          </div>

          <div className="editor-area">
            <CodeEditor
              value={code}
              onChange={setCode}
              readOnly={readonly}
              language={language}
            />
          </div>

          <div className="drag-handle-v" id="outputDrag" />

          <OutputPanel
            output={outputState.output}
            outputType={outputState.outputType}
            outputLang={outputState.outputLang}
            onClear={handleOutputClear}
          />
        </main>

        <div className="drag-handle" id="rightDrag" />

        {/* Right column: ResultPanel scrolls freely; AiAssistant is pinned to the bottom */}
        <div id="rightColumn" className="right-column">
          <ResultPanel
            reviewData={reviewResult}
            loading={isLoading}
            reviewId={reviewId}
            onTitleSave={handleTitleSave}
          />

          <div className="drag-handle-ai" id="aiDrag" style={{ display: aiCollapsed ? 'none' : undefined }} />
          <Suspense fallback={null}>
            <AiAssistant
              key={aiKey}
              reviewId={reviewId}
              getCode={() => code}
              chatHistory={memoizedChatHistory}
              onCollapsedChange={setAiCollapsed}
              onOpenTutorial={handleOpenTutorials}
            />
          </Suspense>
        </div>
      </div>

      {tutorialsOpen && (
        <TutorialModal
          onClose={handleCloseTutorials}
          getCode={() => code}
          initialSlug={tutorialInitialSlug}
        />
      )}

      {toast    && <Toast message={toast} />}
      {hasError && (
        <Toast message={`Error: ${uiState.error}`}>
          <button
            onClick={handleRetry}
            style={{ marginLeft: '8px', padding: '2px 8px', cursor: 'pointer' }}
          >
            Retry
          </button>
        </Toast>
      )}
    </>
  );
}
