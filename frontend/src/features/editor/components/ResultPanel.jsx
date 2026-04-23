import React, { useState, useRef, useMemo } from 'react';
import { escHtml, renderMarkdown } from '../../../shared/utils';

function DiffView({ diff }) {
  if (!diff) return null;

  // Task 5: Memoize expensive diff line splitting/rendering
  const lines = useMemo(() => diff.split('\n'), [diff]);

  return (
    <div className="diff-lines">
      {lines.map((line, i) => {
        if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('@@')) return null;
        if (line.startsWith('+'))
          return <div key={i} className="diff-line diff-add"><span className="diff-sign">+</span>{line.slice(1)}</div>;
        if (line.startsWith('-'))
          return <div key={i} className="diff-line diff-del"><span className="diff-sign">-</span>{line.slice(1)}</div>;
        return <div key={i} className="diff-line diff-ctx">{line}</div>;
      })}
    </div>
  );
}

function ChangesList({ changes, learnMode }) {
  // Task 4: Guard against null/undefined/non-array
  if (!changes || !Array.isArray(changes) || !changes.length) {
    return <p className="no-changes">No specific issues found — code looks good!</p>;
  }
  // Task 6: Use stable c.id key if available, fall back to index only as last resort
  return changes.map((c, i) => (
    <div key={c.id ?? i} className="change-item">
      <div className="change-header">
        <span className={`severity-badge severity-${c.severity}`}>{c.severity}</span>
        <span className="change-short">{c.short || ''}</span>
        <span className="change-line">line {c.line_original || '?'}</span>
      </div>
      <p className="change-explanation">{c.explanation || ''}</p>
      {learnMode && c.concept && (
        <div className="change-concept">
          <span className="concept-label">💡 Concept:</span> {c.concept}
        </div>
      )}
    </div>
  ));
}

function ResultPanel({
  reviewData,
  loading,
  reviewId,
  onTitleSave,
}) {
  const [activeTab, setActiveTab] = useState('diff');
  const [learnMode, setLearnMode] = useState(false);
  const [summaryDismissed, setSummaryDismissed] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState('');
  const [copyState, setCopyState] = useState('idle');
  const titleInputRef = useRef(null);

  const isEmpty = !reviewData && !loading;
  const hasReview = !!reviewData;

  function startEditTitle() {
    if (!reviewId) return;
    setTitleValue(reviewData?.title || '');
    setEditingTitle(true);
    setTimeout(() => titleInputRef.current?.focus(), 0);
  }

  async function saveTitle() {
    const title = titleValue.trim();
    if (!title || !reviewId) { setEditingTitle(false); return; }
    try {
      const res = await fetch(`/review/${reviewId}/title`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });
      if (res.ok) {
        const data = await res.json();
        if (onTitleSave) onTitleSave(data.title);
      }
    } catch (e) {
      console.error('Title save failed:', e);
    }
    setEditingTitle(false);
  }

  function copyRefactored() {
    const code = reviewData?.refactored_code || '';
    navigator.clipboard.writeText(code).then(() => {
      setCopyState('copied');
      setTimeout(() => setCopyState('idle'), 2000);
    });
  }

  // Reset summary dismiss when new review comes in
  const prevReviewId = useRef(null);
  if (reviewId !== prevReviewId.current) {
    prevReviewId.current = reviewId;
    if (summaryDismissed) setSummaryDismissed(false);
  }

  return (
    <section className="result-panel" id="resultPanel">
      <div className="result-header">
        <div className="rp-title">Code Review</div>
        <div className="result-title-row" id="resultTitleRow">
          {hasReview && !editingTitle && (
            <span
              className="result-title"
              onClick={startEditTitle}
              title="Click to edit title"
            >
              {reviewData.title}
            </span>
          )}
          {hasReview && editingTitle && (
            <input
              ref={titleInputRef}
              className="result-title-input"
              type="text"
              value={titleValue}
              onChange={e => setTitleValue(e.target.value)}
              onBlur={saveTitle}
              onKeyDown={e => {
                if (e.key === 'Enter') saveTitle();
                if (e.key === 'Escape') setEditingTitle(false);
              }}
            />
          )}
        </div>
        <div className="result-tabs">
          <button
            className={`tab-btn${activeTab === 'diff' ? ' active' : ''}`}
            onClick={() => setActiveTab('diff')}
          >Diff</button>
          <button
            className={`tab-btn${activeTab === 'refactored' ? ' active' : ''}`}
            onClick={() => setActiveTab('refactored')}
          >Refactored</button>
        </div>
      </div>

      {isEmpty && (
        <div className="result-empty">
          <div className="empty-icon">⟨/⟩</div>
          <p>Submit code for review<br />to see results here.</p>
        </div>
      )}

      {loading && (
        <div className="result-loading">
          <div className="spinner" />
          <p>Reviewing your code…</p>
        </div>
      )}

      {hasReview && !loading && (
        <div id="resultContent" className="rp-section active">
          {reviewData.summary && !summaryDismissed && (
            <div className="summary-banner">
              <span>{reviewData.summary}</span>
              <button className="summary-close-btn floating-close" onClick={() => setSummaryDismissed(true)} title="Dismiss summary">✕</button>
            </div>
          )}

          <div id="tabDiff" className={`tab-content diff-scroll${activeTab !== 'diff' ? ' hidden' : ''}`}>
            <div className="diff-view">
              <DiffView diff={reviewData.diff} />
            </div>
          </div>

          <div id="tabRefactored" className={`tab-content${activeTab !== 'refactored' ? ' hidden' : ''}`}>
            <div className="refactored-wrapper">
              <button
                className={`msg-code-copy${copyState === 'copied' ? ' copied' : ''}`}
                onClick={copyRefactored}
                title="Copy refactored code"
                style={{ opacity: 1, pointerEvents: 'auto', position: 'absolute', top: 8, right: 8, zIndex: 10 }}
              >
                {copyState === 'copied' ? (
                  <>
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    Copied!
                  </>
                ) : (
                  <>
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <rect x="9" y="9" width="13" height="13" rx="2" />
                      <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                    </svg>
                    Copy
                  </>
                )}
              </button>
              <pre className="refactored-code">{reviewData.refactored_code || ''}</pre>
            </div>
          </div>

          <div className="drag-handle-changes" id="changesDrag" />
          <div className="changes-section" id="changesSection">
            <div className="changes-header">
              <span>Changes</span>
              <label className="learn-toggle">
                <input
                  type="checkbox"
                  checked={learnMode}
                  onChange={e => setLearnMode(e.target.checked)}
                />
                <span>Learn mode</span>
              </label>
            </div>
            <div className="changes-list">
              <ChangesList changes={reviewData.changes} learnMode={learnMode} />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default React.memo(ResultPanel);