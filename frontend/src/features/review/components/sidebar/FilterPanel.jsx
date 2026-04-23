import React from 'react';
import { formatDate } from '../../../../shared/utils';
import { useAppContext } from '../../../../shared/context';

function FilterPanel({ searchResults, currentReviewId }) {
  const { navigateToReview } = useAppContext();

  return (
    <>
      <span className="sidebar-label">Search Results</span>
      <div className="review-list">
        {searchResults.length === 0 ? (
          <p className="empty-state">No reviews found.</p>
        ) : searchResults.map(r => (
          <button
            key={r.id}
            className={`review-item${currentReviewId === r.id ? ' active' : ''}`}
            onClick={() => navigateToReview(r.id)}
          >
            <span className="review-item-title">{r.title}</span>
            <span className="review-item-meta">
              <span className="review-item-lang">{r.language || ''}</span>
              <span className="review-item-date">{formatDate(r.created_at)}</span>
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

export default React.memo(FilterPanel);
