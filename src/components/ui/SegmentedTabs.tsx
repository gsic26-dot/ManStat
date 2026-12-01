'use client';

/**
 * ============================================================================
 * ManStat: SegmentedTabs (Google Material 3 Floating Pill Navigation Bar)
 * ============================================================================
 * Phase 17.1:
 * - Single source of truth for Material 3 pill tab bars & compact filter strips
 * - Supports size="md" (primary navigation) and size="sm" (h-9 / h-7 toolbar pills)
 * - Dual Theme M3 Tonal Blue active state:
 *     Light: bg-[#d3e3fd] text-[#041e49]
 *     Dark:  bg-[#004a77] text-[#c2e7ff]
 * - Strict zero-emoji policy: Lucide SVG icons only (w-4 h-4 shrink-0, gap-2)
 * - Accessible ARIA roles (tablist / tab / aria-selected)
 * ============================================================================
 */

import React from 'react';
import type { LucideIcon } from 'lucide-react';

export interface SegmentedTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: LucideIcon;
  badge?: string | number;
  title?: string;
}

export interface SegmentedTabsProps<T extends string = string> {
  items: readonly SegmentedTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  size?: 'md' | 'sm';
  columnsClassName?: string;
  className?: string;
}

function getDefaultColumnsClass(count: number): string {
  switch (count) {
    case 2:
      return 'grid-cols-2';
    case 3:
      return 'grid-cols-1 sm:grid-cols-3';
    case 4:
      return 'grid-cols-2 lg:grid-cols-4';
    case 6:
      return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6';
    default:
      return 'grid-cols-1 sm:grid-cols-2';
  }
}

function getTrackRadiusClass(count: number, size: 'md' | 'sm'): string {
  if (size === 'sm') return 'rounded-full';
  if (count <= 2) return 'rounded-full';
  if (count === 3) return 'rounded-2xl sm:rounded-full';
  return 'rounded-2xl lg:rounded-full';
}

export function SegmentedTabs<T extends string = string>({
  items,
  activeId,
  onChange,
  ariaLabel,
  size = 'md',
  columnsClassName,
  className = 'w-full',
}: SegmentedTabsProps<T>) {
  const isCompact = size === 'sm';
  const colsClass = columnsClassName ?? getDefaultColumnsClass(items.length);
  const trackRadius = getTrackRadiusClass(items.length, size);

  const trackLayout = isCompact
    ? 'inline-flex items-center gap-0.5 h-9 p-1 max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
    : `grid ${colsClass} gap-1 p-1.5`;

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`${trackLayout} ${trackRadius} border bg-slate-100/90 border-slate-200/80 dark:bg-[#13151a] dark:border-white/[0.08] ${className}`}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = item.id === activeId;

        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            title={item.title ?? item.label}
            className={`${
              isCompact
                ? 'h-7 px-3 text-xs shrink-0'
                : 'w-full min-w-0 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm'
            } rounded-full inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/60 ${
              isActive
                ? 'bg-[#d3e3fd] text-[#041e49] font-semibold dark:bg-[#004a77] dark:text-[#c2e7ff]'
                : 'bg-transparent text-slate-600 font-medium hover:text-slate-900 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/[0.06]'
            }`}
          >
            {Icon && (
              <Icon
                className={`${isCompact ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0`}
              />
            )}
            <span className="truncate">{item.label}</span>
            {item.badge !== undefined && item.badge !== '' && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums shrink-0 ${
                  isActive
                    ? 'bg-[#041e49]/10 text-[#041e49] dark:bg-[#c2e7ff]/20 dark:text-[#c2e7ff]'
                    : 'bg-slate-200/80 text-slate-600 dark:bg-white/[0.08] dark:text-slate-300'
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
