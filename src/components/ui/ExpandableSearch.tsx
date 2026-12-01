'use client';

/**
 * ============================================================================
 * ManStat: ExpandableSearch (Phase 14.6)
 * ============================================================================
 * - Collapsed (default when value === ''): crisp square icon-only button (h-9/h-10)
 * - Expanded: inline smooth input with auto-focus, left Search icon, right X clear/collapse
 * - UX Safeguards:
 *   1. Clicking X clears query and collapses to icon.
 *   2. Blur auto-collapses ONLY when value is empty; stays open if active query exists.
 *   3. Escape stops propagation (never closes parent Close-Locked modals), clears & collapses.
 * - Zero emojis, Lucide SVG icons only, Dual Theme, accessible title & aria-label.
 * ============================================================================
 */

import React, { useState, useRef, useEffect } from 'react';
import { Search, X } from 'lucide-react';

export interface ExpandableSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  size?: 'sm' | 'md';
  expandedWidthClass?: string;
  className?: string;
}

export const ExpandableSearch: React.FC<ExpandableSearchProps> = ({
  value,
  onChange,
  placeholder = 'ค้นหา...',
  ariaLabel,
  size = 'sm',
  expandedWidthClass = 'w-full sm:w-64',
  className = '',
}) => {
  const effectiveLabel = ariaLabel || placeholder || 'ค้นหา';
  const [isExpanded, setIsExpanded] = useState<boolean>(() => value.trim().length > 0);
  const inputRef = useRef<HTMLInputElement>(null);

  const hasValue = value.trim().length > 0;
  const effectivelyOpen = isExpanded || hasValue;

  useEffect(() => {
    if (isExpanded && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isExpanded]);

  const heightClass = size === 'md' ? 'h-10' : 'h-10 sm:h-9';
  const squareClass = size === 'md' ? 'h-10 w-10' : 'h-10 w-10 sm:h-9 sm:w-9';

  const handleExpand = () => {
    setIsExpanded(true);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const handleClearAndCollapse = () => {
    onChange('');
    setIsExpanded(false);
  };

  const handleBlur = () => {
    if (value.trim() === '') {
      setIsExpanded(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onChange('');
      setIsExpanded(false);
      inputRef.current?.blur();
    }
  };

  if (!effectivelyOpen) {
    return (
      <button
        type="button"
        onClick={handleExpand}
        title={effectiveLabel}
        aria-label={effectiveLabel}
        className={`relative inline-flex items-center justify-center ${squareClass} rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-600 hover:text-slate-900 border border-slate-200/90 dark:bg-[#101822] dark:hover:bg-slate-800 dark:text-slate-300 dark:hover:text-white dark:border-slate-700/80 transition-all duration-200 shrink-0 cursor-pointer ${className}`}
      >
        <Search className="w-4 h-4 shrink-0" />
        {hasValue && (
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-sky-500 ring-2 ring-white dark:ring-[#141b24]" />
        )}
      </button>
    );
  }

  return (
    <div
      className={`relative inline-flex items-center ${heightClass} ${expandedWidthClass} min-w-0 max-w-full bg-slate-50 dark:bg-[#101822] border border-sky-500/70 dark:border-sky-500/60 rounded-lg transition-all duration-200 shadow-xs sm:shrink-0 ${className}`}
    >
      <Search className="w-3.5 h-3.5 absolute left-3 text-sky-500 dark:text-sky-400 pointer-events-none shrink-0" />
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label={effectiveLabel}
        className="w-full h-full bg-transparent pl-8 pr-9 sm:pr-8 text-base sm:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
      />
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={handleClearAndCollapse}
        title="ล้างคำค้นและพับเก็บ"
        aria-label="ล้างคำค้นและพับเก็บ"
        className="absolute right-1 inline-flex items-center justify-center h-8 w-8 sm:h-6 sm:w-6 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
      >
        <X className="w-3.5 h-3.5 shrink-0" />
      </button>
    </div>
  );
};
