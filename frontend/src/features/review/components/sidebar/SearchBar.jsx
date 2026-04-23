import React from 'react';

function SearchBar({ searchQuery, monthFilter, onChange, onMonthChange, onClear }) {
  return (
    <div className="sidebar-search">
      <div className="search-row">
        <input
          type="text"
          placeholder="Search reviews…"
          autoComplete="off"
          value={searchQuery}
          onChange={e => onChange(e.target.value)}
        />
        {(searchQuery || monthFilter) && (
          <button className="search-clear" onClick={onClear}>✕</button>
        )}
      </div>
      <input
        type="month"
        className="month-input"
        title="Filter by month"
        value={monthFilter}
        onChange={e => onMonthChange(e.target.value)}
      />
    </div>
  );
}

export default React.memo(SearchBar);
