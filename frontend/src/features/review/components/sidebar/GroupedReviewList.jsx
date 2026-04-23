import React, { useState, useEffect, useCallback, useRef } from 'react';
import { formatDate, safeGet, safeSet } from '../../../../shared/utils';
import { useAppContext } from '../../../../shared/context';

function buildFolders(reviews) {
  const groups = {};
  for (const r of reviews) {
    const lang = r.language || 'other';
    if (!groups[lang]) groups[lang] = [];
    groups[lang].push(r);
  }
  const topLang = reviews[0]?.language || 'other';
  const sorted = Object.entries(groups).sort(([aLang, aItems], [bLang, bItems]) => {
    if (aLang === topLang) return -1;
    if (bLang === topLang) return 1;
    return bItems.length - aItems.length;
  });
  return sorted.map(([lang, items]) => ({ lang, items }));
}

function findLangForReview(folders, reviewId) {
  if (!reviewId) return null;
  for (const { lang, items } of folders) {
    if (items.some(r => r.id === reviewId)) return lang;
  }
  return null;
}

function loadSavedFolders(foldersKey, userId) {
  try {
    const raw = safeGet(foldersKey, userId);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function persistFolders(foldersKey, userId, openFolders) {
  safeSet(foldersKey, JSON.stringify(openFolders), userId);
}

function FolderHeader({ lang, count, isOpen, onToggle }) {
  return (
    <button className="review-folder-header" onClick={onToggle}>
      <span className="review-folder-arrow">{isOpen ? '▾' : '▸'}</span>
      <span className="review-folder-lang">{lang}</span>
      <span className="review-folder-count">{count}</span>
    </button>
  );
}

function GroupedReviewList({ reviews, currentReviewId, hasMore, loadingMore, sentinelRef, grouped, onToggleView, userId, foldersKey }) {
  const { navigateToReview } = useAppContext();
  const folders = buildFolders(reviews);

  // Default: all closed. Restore whatever this user last had open.
  const [openFolders, setOpenFolders] = useState(() =>
    loadSavedFolders(foldersKey, userId)
  );

  // When a brand-new review appears (its ID wasn't tracked before),
  // open its folder without disturbing anything else the user has open.
  const knownReviewIds = useRef(new Set(reviews.map(r => r.id)));
  useEffect(() => {
    if (!currentReviewId) return;

    const isNewReview = !knownReviewIds.current.has(currentReviewId);
    if (!isNewReview) return;

    knownReviewIds.current = new Set(reviews.map(r => r.id));

    const activeLang = findLangForReview(folders, currentReviewId);
    if (!activeLang) return;

    setOpenFolders(prev => {
      const next = { ...prev, [activeLang]: true };
      persistFolders(foldersKey, userId, next);
      return next;
    });
  }, [currentReviewId, folders, reviews, foldersKey, userId]);

  const toggleFolder = useCallback((lang) => {
    setOpenFolders(prev => {
      const next = { ...prev, [lang]: !prev[lang] };
      persistFolders(foldersKey, userId, next);
      return next;
    });
  }, [foldersKey, userId]);

  const label = (
    <span className="sidebar-label">
      Reviews
      <button
        className={`sidebar-view-toggle${grouped ? ' active' : ''}`}
        onClick={onToggleView}
        title="Switch to flat list"
      >
        ⊟
      </button>
    </span>
  );

  if (reviews.length === 0) {
    return (
      <>
        {label}
        <div className="review-list">
          <p className="empty-state" id="emptyState">No reviews yet.<br />Paste code to get started.</p>
        </div>
      </>
    );
  }

  return (
    <>
      {label}
      <div className="review-list review-list--grouped">
        {folders.map(({ lang, items }) => (
          <div key={lang} className="review-folder">
            <FolderHeader
              lang={lang}
              count={items.length}
              isOpen={!!openFolders[lang]}
              onToggle={() => toggleFolder(lang)}
            />
            {openFolders[lang] && (
              <div className="review-folder-items">
                {items.map(r => (
                  <button
                    key={r.id}
                    className={`review-item review-item--indented${currentReviewId === r.id ? ' active' : ''}`}
                    id={`sidebar-item-${r.id}`}
                    onClick={() => navigateToReview(r.id)}
                  >
                    <span className="review-item-title">{r.title}</span>
                    <span className="review-item-meta">
                      <span className="review-item-date">{formatDate(r.created_at)}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        <div ref={sentinelRef} className="scroll-sentinel" />
        {loadingMore && <div className="loading-more">Loading...</div>}
        {hasMore && !loadingMore && (
          <p className="grouped-load-hint">Scroll down to load more</p>
        )}
      </div>
    </>
  );
}

export default React.memo(GroupedReviewList);