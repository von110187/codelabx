import React from 'react';
import { formatDate } from '../../../../shared/utils';
import { useAppContext } from '../../../../shared/context';

function ReviewList({ reviews, currentReviewId, hasMore, loadingMore, sentinelRef, grouped, onToggleView }) {
  const { navigateToReview } = useAppContext();

  return (
    <>
      <span className="sidebar-label">
        Reviews
        <button
          className={`sidebar-view-toggle${grouped ? ' active' : ''}`}
          onClick={onToggleView}
          title="Switch to grouped by language"
        >
          ⊞
        </button>
      </span>
      <div className="review-list">
        {reviews.length === 0 ? (
          <p className="empty-state" id="emptyState">No reviews yet.<br />Paste code to get started.</p>
        ) : reviews.map(r => (
          <button
            key={r.id}
            className={`review-item${currentReviewId === r.id ? ' active' : ''}`}
            id={`sidebar-item-${r.id}`}
            onClick={() => navigateToReview(r.id)}
          >
            <span className="review-item-title">{r.title}</span>
            <span className="review-item-meta">
              <span className="review-item-lang">{r.language || ''}</span>
              <span className="review-item-date">{formatDate(r.created_at)}</span>
            </span>
          </button>
        ))}
        <div ref={sentinelRef} className="scroll-sentinel" />
        {loadingMore && <div className="loading-more">Loading...</div>}
      </div>
    </>
  );
}

export default React.memo(ReviewList);