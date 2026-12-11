import { Filter, RotateCcw, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { EventSearchParams } from '../types';

interface EventFiltersProps {
  initialFilters?: EventSearchParams;
  onSearch: (filters: EventSearchParams) => void;
  onReset: () => void;
  isLoading?: boolean;
}

const EMPTY_FILTERS: EventSearchParams = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

export function EventFilters({
  initialFilters = EMPTY_FILTERS,
  onSearch,
  onReset,
  isLoading = false,
}: EventFiltersProps) {
  const [filters, setFilters] = useState<EventSearchParams>({
    ...EMPTY_FILTERS,
    ...initialFilters,
  });
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const updateField = (field: keyof EventSearchParams, value: string) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
    if (validationError) {
      setValidationError(null);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (filters.startDate && filters.endDate && filters.startDate > filters.endDate) {
      setValidationError('Start date cannot be after end date.');
      return;
    }

    if (
      filters.minPrice &&
      filters.maxPrice &&
      Number(filters.minPrice) > Number(filters.maxPrice)
    ) {
      setValidationError('Minimum price cannot exceed maximum price.');
      return;
    }

    setValidationError(null);
    onSearch(filters);
  };

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    setValidationError(null);
    onReset();
  };

  const hasActiveFilters = Object.values(filters).some((v) => v !== undefined && v.trim() !== '');

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="md:col-span-4">
          <label htmlFor="filter-name" className="mb-1 block text-xs font-semibold text-slate-600">
            Event Name
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="filter-name"
              type="text"
              value={filters.name ?? ''}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="Search by event name..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="filter-venue" className="mb-1 block text-xs font-semibold text-slate-600">
            Venue
          </label>
          <input
            id="filter-venue"
            type="text"
            value={filters.venue ?? ''}
            onChange={(e) => updateField('venue', e.target.value)}
            placeholder="City or venue..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="md:col-span-2">
          <label
            htmlFor="filter-category"
            className="mb-1 block text-xs font-semibold text-slate-600"
          >
            Category
          </label>
          <select
            id="filter-category"
            value={filters.category ?? ''}
            onChange={(e) => updateField('category', e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">All Categories</option>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
        </div>

        <div className="flex items-end gap-2 md:col-span-3">
          <button
            type="submit"
            disabled={isLoading}
            className="flex-1 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            Search
          </button>
          <button
            type="button"
            onClick={() => setShowAdvanced((prev) => !prev)}
            aria-expanded={showAdvanced}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            title="Date & Price Filters"
          >
            <Filter className="h-4 w-4" />
            <span className="hidden sm:inline">Range</span>
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset filters"
              title="Reset filters"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {showAdvanced && (
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="filter-start-date"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              From Date
            </label>
            <input
              id="filter-start-date"
              type="date"
              value={filters.startDate ?? ''}
              onChange={(e) => updateField('startDate', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div>
            <label
              htmlFor="filter-end-date"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              To Date
            </label>
            <input
              id="filter-end-date"
              type="date"
              value={filters.endDate ?? ''}
              onChange={(e) => updateField('endDate', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div>
            <label
              htmlFor="filter-min-price"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              Min Price ($)
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              step="0.01"
              value={filters.minPrice ?? ''}
              onChange={(e) => updateField('minPrice', e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div>
            <label
              htmlFor="filter-max-price"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              Max Price ($)
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              step="0.01"
              value={filters.maxPrice ?? ''}
              onChange={(e) => updateField('maxPrice', e.target.value)}
              placeholder="500"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>
      )}

      {validationError && (
        <p role="alert" className="mt-3 text-xs font-medium text-rose-600">
          {validationError}
        </p>
      )}
    </form>
  );
}
