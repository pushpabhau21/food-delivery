// SearchBar — "Looking for something delicious?" live filter + square filter
// button with a green active-filter count badge (section 4.3.5).

import { forwardRef } from 'react';
import { IconSearch, IconFilter } from './icons.jsx';

const SearchBar = forwardRef(function SearchBar({ value, onChange, filterCount, onFilterClick }, ref) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative flex-1">
        <label htmlFor="menu-search" className="sr-only">
          Search dishes
        </label>
        <IconSearch className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
        <input
          id="menu-search"
          ref={ref}
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Looking for something delicious?"
          className="w-full h-13 min-h-[52px] rounded-2xl bg-white border border-hairline pl-12 pr-4 text-sm font-medium text-ink placeholder:text-muted shadow-card focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>
      <button
        type="button"
        onClick={onFilterClick}
        aria-label={filterCount > 0 ? `Filters, ${filterCount} active` : 'Filters'}
        className="relative w-13 h-13 min-w-[52px] min-h-[52px] rounded-2xl bg-white border border-hairline text-deep grid place-items-center shadow-card hover:bg-mint transition-colors"
      >
        <IconFilter />
        {filterCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-primary text-white text-[11px] font-extrabold grid place-items-center border-2 border-cream">
            {filterCount}
          </span>
        )}
      </button>
    </div>
  );
});

export default SearchBar;
