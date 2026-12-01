'use client';

/**
 * ============================================================================
 * ManStat: FilterToggleButton (Phase 14.6)
 * ============================================================================
 * - Uniform square icon-only toggle button (h-9/h-10) using Lucide SlidersHorizontal
 * - Shows active highlight tint when isOpen || activeCount > 0
 * - Displays compact circular Arabic numeral count badge when activeCount > 0
 * - Zero emojis, Dual Theme, accessible title, aria-label & aria-expanded
 * ============================================================================
 */

import React from 'react';
import { SlidersHorizontal } from 'lucide-react';

export interface FilterToggleButtonProps {
  isOpen: boolean;
  activeCount: number;
  onToggle: () => void;
  size?: 'sm' | 'md';
  title?: string;
  className?: string;
}

export const FilterToggleButton: React.FC<FilterToggleButtonProps> = ({
  isOpen,
  activeCount,
  onToggle,
  size = 'sm',
  title = 'ตัวกรองข้อมูล',
  className = '',
}) => {
  const squareClass = size === 'md' ? 'h-10 w-10' : 'h-10 w-10 sm:h-9 sm:w-9';
  const isActive = isOpen || activeCount > 0;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={isOpen}
      title={activeCount > 0 ? `${title} (ใช้งานอยู่ ${activeCount} รายการ)` : title}
      aria-label={activeCount > 0 ? `${title} (ใช้งานอยู่ ${activeCount} รายการ)` : title}
      className={`relative inline-flex items-center justify-center ${squareClass} rounded-lg border transition-colors duration-200 shrink-0 cursor-pointer ${
        isActive
          ? 'bg-sky-50 hover:bg-sky-100 text-sky-600 border-sky-300 dark:bg-sky-950/50 dark:hover:bg-sky-900/60 dark:text-sky-400 dark:border-sky-700/80'
          : 'bg-slate-100 hover:bg-slate-200/80 text-slate-600 hover:text-slate-900 border-slate-200/90 dark:bg-[#101822] dark:hover:bg-slate-800 dark:text-slate-300 dark:hover:text-white dark:border-slate-700/80'
      } ${className}`}
    >
      <SlidersHorizontal className="w-4 h-4 shrink-0" />
      {activeCount > 0 && (
        <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-sky-600 text-white text-[10px] font-mono font-bold inline-flex items-center justify-center ring-2 ring-white dark:ring-[#141b24] tabular-nums">
          {activeCount}
        </span>
      )}
    </button>
  );
};
