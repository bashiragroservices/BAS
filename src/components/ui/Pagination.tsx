import React from 'react';
import { PageSizeOption } from '@/types/domain';

interface PaginationProps {
  totalItems: number;
  pageSize?: PageSizeOption;
  currentPage: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: PageSizeOption) => void;
  pageSizeOptions?: PageSizeOption[];
  itemLabel?: string;
}

function getVisiblePages(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);
  if (left > 2) pages.push('ellipsis');
  for (let p = left; p <= right; p += 1) pages.push(p);
  if (right < totalPages - 1) pages.push('ellipsis');
  pages.push(totalPages);
  return pages;
}

export const Pagination: React.FC<PaginationProps> = ({
  totalItems,
  pageSize = 10,
  currentPage,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100, 'all'],
  itemLabel = 'records',
}) => {
  const isAll = pageSize === 'all';
  const effectiveSize = isAll ? Math.max(1, totalItems) : Math.max(1, pageSize);
  const totalPages = isAll ? 1 : Math.max(1, Math.ceil(totalItems / effectiveSize));
  const safePage = isAll ? 1 : Math.min(Math.max(1, currentPage), totalPages);
  const start = totalItems === 0 ? 0 : isAll ? 1 : (safePage - 1) * effectiveSize + 1;
  const end = isAll ? totalItems : Math.min(totalItems, safePage * effectiveSize);
  const visiblePages = getVisiblePages(safePage, totalPages);

  return (
    <footer className="px-4 py-3 sm:px-5 sm:py-3.5 border-t border-light-outline bg-light-surface-variant flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
        <span className="font-body text-body-sm text-light-on-surface-variant">
          Showing {start}–{end} of {totalItems} {itemLabel}
        </span>
        {onPageSizeChange && (
          <>
            <label htmlFor="per-page" className="sr-only">
              Rows per page
            </label>
            <select
              id="per-page"
              value={String(pageSize)}
              onChange={(e) => {
                const raw = e.target.value;
                onPageSizeChange(raw === 'all' ? 'all' : Number(raw));
                onPageChange(1);
              }}
              className="pl-2.5 pr-8 py-1.5 sm:py-1 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-md"
            >
              {pageSizeOptions.map((opt) => (
                <option key={String(opt)} value={String(opt)}>
                  {opt === 'all' ? 'All' : `${opt} per page`}
                </option>
              ))}
            </select>
          </>
        )}
      </div>

      <nav aria-label="Pagination" className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          className="min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant disabled:bg-light-surface-variant disabled:text-light-on-surface-variant disabled:cursor-not-allowed font-label text-label-md cursor-pointer"
        >
          Previous
        </button>
        {visiblePages.map((entry, idx) =>
          entry === 'ellipsis' ? (
            <span
              key={`ellipsis-${idx}`}
              className="px-1.5 font-label text-label-md text-light-on-surface-variant"
            >
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              onClick={() => onPageChange(entry)}
              className={`min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 px-3 py-1 rounded font-label text-label-md cursor-pointer ${
                entry === safePage
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant'
              }`}
            >
              {entry}
            </button>
          ),
        )}
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          className="min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant disabled:bg-light-surface-variant disabled:text-light-on-surface-variant disabled:cursor-not-allowed font-label text-label-md cursor-pointer"
        >
          Next
        </button>
      </nav>
    </footer>
  );
};
