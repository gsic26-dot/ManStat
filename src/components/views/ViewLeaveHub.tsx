'use client';

/**
 * ============================================================================
 * ManStat: ViewLeaveHub (ติดตามและประวัติการลา)
 * ============================================================================
 * - Consolidates "รายการคำร้อง" (Leave Requests) & "ติดตามสถานะ" (Workflow Tracking)
 * - Minimalist top segmented tab switcher
 * - Zero emojis, pure Lucide SVG icons, strict 8px gap.
 * ============================================================================
 */

import React, { useState, useEffect, useCallback } from 'react';
import { FileText, Clock, PlusCircle } from 'lucide-react';
import { ViewLeaveRequests } from './ViewLeaveRequests';
import { ViewLeaveTracking } from './ViewLeaveTracking';

interface ViewLeaveHubProps {
  initialTab?: 'requests' | 'tracking';
  onOpenSubmitModal?: () => void;
  onLeaveMutated?: () => void;
  currentUser?: any;
}

export const ViewLeaveHub: React.FC<ViewLeaveHubProps> = ({
  initialTab = 'requests',
  onOpenSubmitModal,
  onLeaveMutated,
}) => {
  const [activeTab, setActiveTab] = useState<'requests' | 'tracking'>(initialTab);
  const [pendingCount, setPendingCount] = useState<number>(0);

  const loadPendingCount = useCallback(() => {
    fetch('/api/admin/leave', { cache: 'no-store' })
      .then((r) => r.json())
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          const pending = res.data.filter((r: any) => r.status === 'pending').length;
          setPendingCount(pending);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadPendingCount();
  }, [loadPendingCount]);

  const handleLeaveMutated = useCallback(() => {
    loadPendingCount();
    if (onLeaveMutated) onLeaveMutated();
  }, [loadPendingCount, onLeaveMutated]);

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div className="flex items-center gap-2.5">
        <FileText className="w-5 h-5 text-amber-500 dark:text-amber-400 shrink-0" />
        <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
          ติดตามและประวัติการลา
        </h1>
      </div>

      {/* Top Segmented Tab Switcher (Material 3 Floating Pill Bar) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="มุมมองคำร้องและติดตามการลา"
          className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex p-1.5 bg-slate-100/90 dark:bg-[#13151a] border border-slate-200/80 dark:border-white/[0.08] rounded-full gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'requests'}
            onClick={() => setActiveTab('requests')}
            className={`inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-2 min-h-[40px] sm:min-h-[38px] rounded-full text-xs sm:text-sm transition-all duration-200 min-w-0 cursor-pointer ${
              activeTab === 'requests'
                ? 'bg-[#d3e3fd] text-[#041e49] dark:bg-[#004a77] dark:text-[#c2e7ff] font-semibold'
                : 'bg-transparent text-slate-600 dark:text-slate-300 font-medium hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.06]'
            }`}
            title="รายการคำร้องขอลา"
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span className="truncate">รายการคำร้องขอลา</span>
            {pendingCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums shrink-0 ${
                  activeTab === 'requests'
                    ? 'bg-[#041e49]/10 text-[#041e49] dark:bg-[#c2e7ff]/20 dark:text-[#c2e7ff]'
                    : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                }`}
              >
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tracking'}
            onClick={() => setActiveTab('tracking')}
            className={`inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-2 min-h-[40px] sm:min-h-[38px] rounded-full text-xs sm:text-sm transition-all duration-200 min-w-0 cursor-pointer ${
              activeTab === 'tracking'
                ? 'bg-[#d3e3fd] text-[#041e49] dark:bg-[#004a77] dark:text-[#c2e7ff] font-semibold'
                : 'bg-transparent text-slate-600 dark:text-slate-300 font-medium hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.06]'
            }`}
            title="ติดตามสถานะคำร้อง"
          >
            <Clock className="w-4 h-4 shrink-0" />
            <span className="truncate">ติดตามสถานะคำร้อง</span>
          </button>
        </div>

        {onOpenSubmitModal && (
          <button
            type="button"
            onClick={onOpenSubmitModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] sm:min-h-0 rounded-full bg-sky-600 hover:bg-sky-500 text-white text-xs sm:text-sm font-medium border border-transparent transition-colors duration-200 w-full sm:w-auto cursor-pointer"
          >
            <PlusCircle className="w-4 h-4 shrink-0" />
            <span>ยื่นคำร้องขอลาใหม่</span>
          </button>
        )}
      </div>

      {/* Tab Contents */}
      {activeTab === 'requests' ? (
        <ViewLeaveRequests onOpenSubmitModal={onOpenSubmitModal} onLeaveMutated={handleLeaveMutated} />
      ) : (
        <ViewLeaveTracking onLeaveMutated={handleLeaveMutated} />
      )}
    </div>
  );
};
