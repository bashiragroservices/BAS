import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface SearchableSelectOption {
  value: string;
  label: string;
  description?: string;
  keywords?: string;
  disabled?: boolean;
}

interface SearchableSelectProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  minDropdownWidth?: number;
  className?: string;
}

interface DropdownCoords {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxListHeight: number;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  id,
  ariaLabel,
  value,
  onChange,
  options,
  placeholder = '-- Select --',
  searchPlaceholder = 'Type to search by name or code...',
  emptyMessage = 'No matching item found.',
  disabled = false,
  size = 'sm',
  minDropdownWidth = 300,
  className = '',
}) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [coords, setCoords] = useState<DropdownCoords | null>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value],
  );

  const filteredOptions = useMemo(() => {
    const raw = query.trim().toLowerCase();
    if (!raw) return options;

    const tokens = raw.split(/\s+/).filter(Boolean);
    const scored: Array<{ opt: SearchableSelectOption; score: number; index: number }> = [];

    options.forEach((opt, index) => {
      const labelLower = opt.label.toLowerCase();
      const valueLower = opt.value.toLowerCase();
      const haystack = `${labelLower} ${(opt.description ?? '').toLowerCase()} ${valueLower} ${(opt.keywords ?? '').toLowerCase()}`;

      if (!tokens.every((t) => haystack.includes(t))) return;

      let score = 3;
      if (labelLower.startsWith(raw)) {
        score = 0;
      } else if (
        labelLower
          .split(/[\s\-_(/]+/)
          .some((word) => word.startsWith(tokens[0]))
      ) {
        score = 1;
      } else if (valueLower.startsWith(raw)) {
        score = 2;
      }
      scored.push({ opt, score, index });
    });

    scored.sort((a, b) => a.score - b.score || a.index - b.index);
    return scored.map((entry) => entry.opt);
  }, [options, query]);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;

    const desiredWidth = Math.max(rect.width, minDropdownWidth);
    const width = Math.min(desiredWidth, vw - margin * 2);
    const left = Math.max(margin, Math.min(rect.left, vw - width - margin));

    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const searchHeaderHeight = 52;
    const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;

    if (openUpward) {
      const maxTotal = Math.min(340, Math.max(150, spaceAbove));
      setCoords({
        bottom: vh - rect.top + 4,
        left,
        width,
        maxListHeight: Math.max(96, maxTotal - searchHeaderHeight),
      });
    } else {
      const maxTotal = Math.min(340, Math.max(150, spaceBelow));
      setCoords({
        top: rect.bottom + 4,
        left,
        width,
        maxListHeight: Math.max(96, maxTotal - searchHeaderHeight),
      });
    }
  }, [minDropdownWidth]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition, filteredOptions.length]);

  useEffect(() => {
    if (!open) return;

    const handleScrollOrResize = (e: Event) => {
      if (e.type === 'scroll' && dropdownRef.current?.contains(e.target as Node)) {
        return;
      }
      updatePosition();
    };

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        dropdownRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
      setQuery('');
    };

    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);

    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const timer = window.requestAnimationFrame(() => {
      const input = searchInputRef.current;
      if (input) {
        input.focus();
        const len = input.value.length;
        input.setSelectionRange(len, len);
      }
    });
    return () => window.cancelAnimationFrame(timer);
  }, [open]);

  useEffect(() => {
    if (!open || highlightedIndex < 0) return;
    optionRefs.current[highlightedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [open, highlightedIndex]);

  const openDropdown = (initialQuery = '') => {
    if (disabled) return;
    setQuery(initialQuery);
    if (initialQuery) {
      setHighlightedIndex(0);
    } else {
      const selectedIdx = options.findIndex((o) => o.value === value && !o.disabled);
      setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : options.length > 0 ? 0 : -1);
    }
    setOpen(true);
  };

  const closeDropdown = (refocusTrigger = false) => {
    setOpen(false);
    setQuery('');
    if (refocusTrigger) {
      window.requestAnimationFrame(() => triggerRef.current?.focus());
    }
  };

  const selectOption = (opt: SearchableSelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    closeDropdown(true);
  };

  const findNextEnabledIndex = (start: number, delta: 1 | -1): number => {
    if (filteredOptions.length === 0) return -1;
    let idx = start;
    for (let i = 0; i < filteredOptions.length; i++) {
      idx = (idx + delta + filteredOptions.length) % filteredOptions.length;
      if (!filteredOptions[idx].disabled) return idx;
    }
    return -1;
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (open) {
        closeDropdown(false);
      } else {
        openDropdown('');
      }
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      openDropdown(e.key);
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => findNextEnabledIndex(prev, 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        findNextEnabledIndex(prev <= 0 ? 0 : prev, -1),
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && filteredOptions[highlightedIndex]) {
        selectOption(filteredOptions[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeDropdown(true);
    } else if (e.key === 'Tab') {
      closeDropdown(false);
    }
  };

  const sizeClasses =
    size === 'md'
      ? 'px-3.5 py-2.5 text-body-md min-h-[44px]'
      : 'px-2.5 py-1.5 text-body-sm min-h-[36px]';

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? closeDropdown(false) : openDropdown(''))}
        onKeyDown={handleTriggerKeyDown}
        className={`w-full rounded bg-light-surface-variant border text-left font-body flex items-center justify-between gap-2 transition-colors focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary disabled:opacity-60 disabled:cursor-not-allowed ${
          open ? 'border-light-primary ring-1 ring-light-primary bg-light-surface' : 'border-light-outline'
        } ${sizeClasses} ${className}`}
      >
        <span
          className={`truncate ${
            selectedOption ? 'text-light-on-surface' : 'text-light-on-surface-variant'
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <span
          className={`material-symbols-outlined text-[18px] text-light-on-surface-variant shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        >
          expand_more
        </span>
      </button>

      {open &&
        coords &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              width: coords.width,
            }}
            className="z-[70] bg-light-surface border border-light-outline rounded-md shadow-xl overflow-hidden flex flex-col"
          >
            <div className="p-2 border-b border-light-outline bg-light-surface-variant flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant shrink-0 pl-1">
                search
              </span>
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  const next = e.target.value;
                  setQuery(next);
                  setHighlightedIndex(0);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder={searchPlaceholder}
                aria-label="Filter options"
                className="flex-1 min-w-0 bg-transparent border-0 p-1 text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:ring-0"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setHighlightedIndex(0);
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="w-6 h-6 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface hover:text-light-on-surface cursor-pointer shrink-0"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              )}
              <span className="font-label text-[11px] text-light-on-surface-variant tabular-nums pr-1 shrink-0">
                {filteredOptions.length}
                {query.trim() ? `/${options.length}` : ''}
              </span>
            </div>

            <div
              role="listbox"
              aria-label={ariaLabel || 'Options'}
              style={{ maxHeight: coords.maxListHeight }}
              className="overflow-y-auto divide-y divide-light-outline/50"
            >
              {filteredOptions.length === 0 ? (
                <div className="px-3.5 py-4 text-center font-body text-body-sm text-light-on-surface-variant">
                  {emptyMessage}
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === highlightedIndex;
                  return (
                    <button
                      key={opt.value}
                      ref={(el) => {
                        optionRefs.current[idx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => selectOption(opt)}
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        isHighlighted
                          ? 'bg-primary-95/75 text-light-on-surface'
                          : isSelected
                            ? 'bg-secondary-95/45 text-light-on-surface'
                            : 'hover:bg-light-surface-variant/70 text-light-on-surface'
                      }`}
                    >
                      <div className="min-w-0 flex-1 flex flex-col">
                        <span
                          className={`font-body text-body-sm truncate ${
                            isSelected ? 'font-semibold text-light-primary' : 'font-medium'
                          }`}
                        >
                          {opt.label}
                        </span>
                        {opt.description && (
                          <span className="font-body text-[11px] text-light-on-surface-variant truncate">
                            {opt.description}
                          </span>
                        )}
                      </div>
                      {isSelected && (
                        <span className="material-symbols-outlined text-[17px] text-agriculture-green shrink-0">
                          check
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};
