'use client';

/**
 * ============================================================================
 * ManStat: SystemSettingsTab (Phase 15.4 — High-Density Grouped Settings List)
 * ============================================================================
 * - Replaces bulky 2x2 card grid with a crisp 4-section Grouped Settings List
 * - Single-row h-9 Top Action Bar: ExpandableSearch, category pills, Save CTA
 * - Persists global display defaults + typed `config_json` policies via
 *   POST /api/admin/settings (with Superuser-only lock on Maintenance Mode)
 * - Close-Locked ConfirmModal for Reset System Defaults (zero native dialogs)
 * - Zero emojis, Lucide SVG icons only, Dual Theme, Arabic numerals (0-9)
 * ============================================================================
 */

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Sliders,
  ShieldCheck,
  CalendarClock,
  Wrench,
  Cloud,
  CheckCircle2,
  HardDrive,
  Loader2,
  Save,
  RotateCcw,
  Lock,
  Unlock,
  ExternalLink,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';
import {
  useUserSettings,
  DEFAULT_GLOBAL_DISPLAY,
  type GlobalDisplayDefaults,
} from '@/context/UserSettingsContext';
import {
  DEFAULT_SYSTEM_CONFIG,
  normalizeSystemConfig,
  type DefaultLandingView,
  type SystemConfig,
} from '@/lib/settings/systemConfig';
import { getCurrentThaiAcademicTerm } from '@/lib/regulations/timetable-utils';
import { ExpandableSearch } from '@/components/ui/ExpandableSearch';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

type CategoryKey = 'all' | 'display' | 'security' | 'hr_leave' | 'system';

const CATEGORY_PILLS: Array<{ key: CategoryKey; label: string }> = [
  { key: 'all', label: 'ทั้งหมด' },
  { key: 'display', label: 'การแสดงผล' },
  { key: 'security', label: 'ความปลอดภัย' },
  { key: 'hr_leave', label: 'วันลาและทะเบียน' },
  { key: 'system', label: 'ระบบ' },
];

interface SettingToggleProps {
  checked: boolean;
  disabled?: boolean;
  title?: string;
  ariaLabel: string;
  activeColor?: string;
  onChange: (next: boolean) => void;
}

const SettingToggle: React.FC<SettingToggleProps> = ({
  checked,
  disabled = false,
  title,
  ariaLabel,
  activeColor = 'bg-sky-600',
  onChange,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    title={title || ariaLabel}
    disabled={disabled}
    onClick={() => !disabled && onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-sky-500/40 ${
      checked ? activeColor : 'bg-slate-300 dark:bg-slate-700'
    } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
  >
    <span
      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
        checked ? 'translate-x-6' : 'translate-x-1'
      }`}
    />
  </button>
);

export const SystemSettingsTab: React.FC = () => {
  const {
    systemConfig,
    globalDefaults,
    saveSystemSettings,
    resetPreferences,
    syncStatus,
  } = useUserSettings();

  const [draftDisplay, setDraftDisplay] = useState<GlobalDisplayDefaults>(globalDefaults);
  const [draftConfig, setDraftConfig] = useState<SystemConfig>(systemConfig);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<CategoryKey>('all');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isResetModalOpen, setIsResetModalOpen] = useState<boolean>(false);
  const [isResetting, setIsResetting] = useState<boolean>(false);

  const [isSuperuser, setIsSuperuser] = useState<boolean>(false);
  const [timetableLockState, setTimetableLockState] = useState<{
    loading: boolean;
    isLocked: boolean;
    termLabel: string;
  }>(() => {
    const term = getCurrentThaiAcademicTerm();
    return {
      loading: true,
      isLocked: false,
      termLabel: `ปีการศึกษา ${term.academicYear} ภาคเรียนที่ ${term.semester}`,
    };
  });

  // Sync local draft whenever server settings finish loading
  useEffect(() => {
    setDraftDisplay(globalDefaults);
  }, [globalDefaults]);

  useEffect(() => {
    setDraftConfig(systemConfig);
  }, [systemConfig]);

  // Fetch current role & timetable lock status (read-only indicator)
  useEffect(() => {
    let mounted = true;
    const term = getCurrentThaiAcademicTerm();

    fetch('/api/auth/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (mounted && json?.success && json.user?.role) {
          setIsSuperuser(json.user.role === 'superuser');
        }
      })
      .catch(() => {});

    fetch(
      `/api/timetable?academicYear=${encodeURIComponent(term.academicYear)}&semester=${encodeURIComponent(term.semester)}`,
      { cache: 'no-store' }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (mounted) {
          setTimetableLockState({
            loading: false,
            isLocked: Boolean(json?.data?.settings?.isLocked),
            termLabel: `ปีการศึกษา ${term.academicYear} ภาคเรียนที่ ${term.semester}`,
          });
        }
      })
      .catch(() => {
        if (mounted) {
          setTimetableLockState((prev) => ({ ...prev, loading: false }));
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  const hasUnsavedChanges = useMemo(() => {
    if (
      draftDisplay.themeMode !== globalDefaults.themeMode ||
      draftDisplay.preferredView !== globalDefaults.preferredView ||
      draftDisplay.compactMode !== globalDefaults.compactMode
    ) {
      return true;
    }
    return JSON.stringify(normalizeSystemConfig(draftConfig)) !== JSON.stringify(systemConfig);
  }, [draftDisplay, globalDefaults, draftConfig, systemConfig]);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  const handleSaveAll = async () => {
    setIsSaving(true);
    setNotice(null);
    const normalized = normalizeSystemConfig(draftConfig);
    setDraftConfig(normalized);

    const res = await saveSystemSettings({
      themeMode: draftDisplay.themeMode,
      preferredView: draftDisplay.preferredView,
      compactMode: draftDisplay.compactMode,
      config: normalized,
    });

    setIsSaving(false);
    if (res.ok) {
      showNotice('success', 'บันทึกการตั้งค่าระบบลงฐานข้อมูลเรียบร้อยแล้ว');
    } else {
      showNotice('error', res.error || 'ไม่สามารถบันทึกการตั้งค่าระบบได้');
    }
  };

  const handleConfirmResetAll = async () => {
    setIsResetting(true);
    try {
      const nextConfig: SystemConfig = {
        ...DEFAULT_SYSTEM_CONFIG,
        // Non-superuser cannot toggle maintenance mode if it was enabled by Superuser
        maintenanceReadOnlyMode: isSuperuser
          ? DEFAULT_SYSTEM_CONFIG.maintenanceReadOnlyMode
          : systemConfig.maintenanceReadOnlyMode,
      };
      const res = await saveSystemSettings({
        themeMode: DEFAULT_GLOBAL_DISPLAY.themeMode,
        preferredView: DEFAULT_GLOBAL_DISPLAY.preferredView,
        compactMode: DEFAULT_GLOBAL_DISPLAY.compactMode,
        config: nextConfig,
      });
      await resetPreferences();
      setDraftDisplay(DEFAULT_GLOBAL_DISPLAY);
      setDraftConfig(nextConfig);
      setIsResetModalOpen(false);
      if (res.ok) {
        showNotice('success', 'คืนค่าเริ่มต้นของระบบและล้างแคชอุปกรณ์เรียบร้อยแล้ว');
      } else {
        showNotice('error', res.error || 'ล้างแคชอุปกรณ์แล้ว แต่ไม่สามารถบันทึกค่าเริ่มต้นลงเซิร์ฟเวอร์ได้');
      }
    } finally {
      setIsResetting(false);
    }
  };

  const matchesFilter = (category: Exclude<CategoryKey, 'all'>, keywords: string): boolean => {
    if (activeCategory !== 'all' && activeCategory !== category) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return keywords.toLowerCase().includes(q);
  };

  const renderModifiedBadge = (isModified: boolean) =>
    isModified ? (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/70 shrink-0">
        ปรับจากค่ามาตรฐาน
      </span>
    ) : null;

  // Row visibility flags for each section
  const displayRows = {
    theme: matchesFilter('display', 'ธีมเริ่มต้นของระบบ theme light dark auto สว่าง มืด อัตโนมัติ'),
    view: matchesFilter('display', 'มุมมองทะเบียนเริ่มต้น preferred view table grid ตาราง การ์ด'),
    compact: matchesFilter('display', 'โหมดแถวตารางกะทัดรัดเริ่มต้น compact table rows padding'),
    landing: matchesFilter('display', 'หน้าเริ่มต้นหลังเข้าสู่ระบบ default landing view dashboard leave staff timetable'),
  };
  const showDisplaySection = Object.values(displayRows).some(Boolean);

  const securityRows = {
    pdpa: matchesFilter('security', 'ระยะเวลาแสดงข้อมูล pdpa ก่อนซ่อนอัตโนมัติ reveal seconds บัตรประชาชน เบอร์โทร'),
    timeout: matchesFilter('security', 'เวลาออกจากระบบอัตโนมัติเมื่อไม่ใช้งาน session timeout inactivity minutes'),
    minPwd: matchesFilter('security', 'ความยาวรหัสผ่านขั้นต่ำ min password length ตัวอักษร'),
    exportContact: matchesFilter('security', 'อนุญาตส่งออกเบอร์โทรเต็มในไฟล์ csv สำหรับผู้ดูแลระบบ export full contact pdpa'),
  };
  const showSecuritySection = Object.values(securityRows).some(Boolean);

  const hrRows = {
    licenseWarn: matchesFilter('hr_leave', 'เกณฑ์แจ้งเตือนใบอนุญาต ใกล้หมดอายุ license warning days คุรุสภา 90 วัน'),
    retireYears: matchesFilter('hr_leave', 'ช่วงปีแจ้งเตือนบุคลากรใกล้เกษียณอายุราชการ retirement forecast years'),
    retroLeave: matchesFilter('hr_leave', 'อนุญาตให้บุคลากรทั่วไปบันทึกใบลาย้อนหลังด้วยตนเอง allow self retro leave'),
  };
  const showHrSection = Object.values(hrRows).some(Boolean);

  const systemRows = {
    timetableLock: matchesFilter('system', 'สถานะการล็อกตารางสอนภาคเรียนปัจจุบัน timetable lock'),
    maintenance: matchesFilter('system', 'โหมดปิดปรับปรุงระบบแบบอ่านอย่างเดียว maintenance read only mode superuser'),
    reset: matchesFilter('system', 'คืนค่าเริ่มต้นของระบบทั้งหมด reset system defaults ล้างแคช'),
  };
  const showSystemSection = Object.values(systemRows).some(Boolean);

  const anyVisible = showDisplaySection || showSecuritySection || showHrSection || showSystemSection;

  return (
    <div className="space-y-4">
      {/* Top Action Bar (Single Row, h-9 Uniform Controls) */}
      <div className="bg-white dark:bg-[#141b24] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <Sliders className="w-5 h-5 text-sky-500 dark:text-sky-400 shrink-0" />
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white whitespace-nowrap">
              ตั้งค่าระบบ
            </h2>
            {hasUnsavedChanges ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/70">
                <AlertTriangle className="w-3 h-3 shrink-0" />
                <span>มีการเปลี่ยนแปลงที่ยังไม่บันทึก</span>
              </span>
            ) : syncStatus === 'synced' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/70">
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                <span>ซิงค์ทั้งระบบแล้ว</span>
              </span>
            ) : syncStatus === 'syncing' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/70">
                <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                <span>กำลังซิงค์...</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                <HardDrive className="w-3 h-3 shrink-0" />
                <span>Local</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <ExpandableSearch
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="ค้นหาการตั้งค่า..."
              ariaLabel="ค้นหาการตั้งค่าระบบ"
              size="sm"
              expandedWidthClass="w-52 sm:w-64"
            />

            <div
              role="tablist"
              aria-label="หมวดหมู่การตั้งค่าระบบ"
              className="h-9 p-1 rounded-full inline-flex items-center gap-0.5 bg-slate-100/90 dark:bg-[#13151a] border border-slate-200/80 dark:border-white/[0.08] overflow-x-auto max-w-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {CATEGORY_PILLS.map((pill) => {
                const active = activeCategory === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveCategory(pill.key)}
                    className={`h-7 px-3 rounded-full text-xs inline-flex items-center justify-center whitespace-nowrap transition-all duration-200 cursor-pointer shrink-0 ${
                      active
                        ? 'bg-[#d3e3fd] text-[#041e49] dark:bg-[#004a77] dark:text-[#c2e7ff] font-semibold'
                        : 'bg-transparent text-slate-600 dark:text-slate-300 font-medium hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={!hasUnsavedChanges || isSaving}
              onClick={handleSaveAll}
              className="h-9 px-3.5 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap bg-sky-600 hover:bg-sky-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 text-white transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed shadow-xs"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Save className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>บันทึกการตั้งค่า</span>
            </button>
          </div>
        </div>
      </div>

      {/* Inline Feedback Notice */}
      {notice && (
        <div
          role="status"
          className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
            notice.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {!anyVisible ? (
        <div className="bg-white dark:bg-[#141b24] p-10 rounded-2xl border border-slate-200/90 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
          ไม่พบรายการตั้งค่าที่ตรงกับคำค้นหา &ldquo;{searchQuery}&rdquo;
        </div>
      ) : (
        <div className="space-y-4">
          {/* =============================================================== */}
          {/* หมวด 1: การแสดงผลและค่าเริ่มต้นของระบบ                             */}
          {/* =============================================================== */}
          {showDisplaySection && (
            <section className="bg-white dark:bg-[#141b24] rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-xs">
              <div className="px-5 py-3 bg-slate-50/90 dark:bg-[#101822] border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-2">
                <Cloud className="w-4 h-4 text-sky-500 shrink-0" />
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  หมวด 1: การแสดงผลและค่าเริ่มต้นของระบบ
                </h3>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {displayRows.theme && (
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-900 dark:text-white">
                          ธีมเริ่มต้นของระบบ
                        </span>
                        {renderModifiedBadge(draftDisplay.themeMode !== DEFAULT_GLOBAL_DISPLAY.themeMode)}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        กำหนดธีมสีเริ่มต้นสำหรับผู้ใช้ที่ยังไม่ได้เลือกธีมส่วนตัวบนอุปกรณ์
                      </p>
                    </div>
                    <select
                      aria-label="ธีมเริ่มต้นของระบบ"
                      value={draftDisplay.themeMode}
                      onChange={(e) =>
                        setDraftDisplay((prev) => ({
                          ...prev,
                          themeMode: e.target.value as 'light' | 'dark' | 'auto',
                        }))
                      }
                      className="h-9 w-full sm:w-52 bg-slate-50 dark:bg-[#101822] border border-slate-200/90 dark:border-slate-700 rounded-lg px-3 text-base sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 cursor-pointer shrink-0"
                    >
                      <option value="auto">ปรับตามเวลา (อัตโนมัติ)</option>
                      <option value="light">โหมดสว่าง (Light)</option>
                      <option value="dark">โหมดมืด (Dark)</option>
                    </select>
                  </div>
                )}

                {displayRows.view && (
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-900 dark:text-white">
                          มุมมองทะเบียนเริ่มต้น
                        </span>
                        {renderModifiedBadge(
                          draftDisplay.preferredView !== DEFAULT_GLOBAL_DISPLAY.preferredView
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        รูปแบบเริ่มต้นของทะเบียนบุคลากร วิทยฐานะ ใบอนุญาตฯ วุฒิลูกเสือ และคณะกรรมการฯ
                      </p>
                    </div>
                    <select
                      aria-label="มุมมองทะเบียนเริ่มต้น"
                      value={draftDisplay.preferredView}
                      onChange={(e) =>
                        setDraftDisplay((prev) => ({
                          ...prev,
                          preferredView: e.target.value as 'table' | 'grid',
                        }))
                      }
                      className="h-9 w-full sm:w-52 bg-slate-50 dark:bg-[#101822] border border-slate-200/90 dark:border-slate-700 rounded-lg px-3 text-base sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 cursor-pointer shrink-0"
                    >
                      <option value="table">มุมมองตาราง</option>
                      <option value="grid">มุมมองการ์ด</option>
                    </select>
                  </div>
                )}

                {displayRows.compact && (
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-900 dark:text-white">
                          โหมดแถวตารางกะทัดรัดเริ่มต้น
                        </span>
                        {renderModifiedBadge(
                          draftDisplay.compactMode !== DEFAULT_GLOBAL_DISPLAY.compactMode
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        ลดระยะห่างแนวตั้งของแถวข้อมูลในตารางทุกโมดูลเพื่อแสดงรายการได้มากขึ้นต่อหน้าจอ
                      </p>
                    </div>
                    <SettingToggle
                      checked={draftDisplay.compactMode}
                      ariaLabel="โหมดแถวตารางกะทัดรัดเริ่มต้น"
                      onChange={(next) =>
                        setDraftDisplay((prev) => ({ ...prev, compactMode: next }))
                      }
                    />
                  </div>
                )}

                {displayRows.landing && (
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-900 dark:text-white">
                          หน้าเริ่มต้นหลังเข้าสู่ระบบ
                        </span>
                        {renderModifiedBadge(
                          draftConfig.defaultLandingView !== DEFAULT_SYSTEM_CONFIG.defaultLandingView
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        หน้าจอแรกที่เปิดแสดงอัตโนมัติเมื่อเปิดระบบโดยไม่มีลิงก์ปลายทางเฉพาะ
                      </p>
                    </div>
                    <select
                      aria-label="หน้าเริ่มต้นหลังเข้าสู่ระบบ"
                      value={draftConfig.defaultLandingView}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          defaultLandingView: e.target.value as DefaultLandingView,
                        }))
                      }
                      className="h-9 w-full sm:w-52 bg-slate-50 dark:bg-[#101822] border border-slate-200/90 dark:border-slate-700 rounded-lg px-3 text-base sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 cursor-pointer shrink-0"
                    >
                      <option value="dashboard">ภาพรวมระบบ</option>
                      <option value="leave">ติดตามและประวัติการลา</option>
                      <option value="staff_dir">ทะเบียนประวัติบุคลากร</option>
                      <option value="timetable">ตารางสอนและหลักสูตร</option>
                    </select>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* =============================================================== */}
          {/* หมวด 2: ความปลอดภัย บัญชี และ PDPA                               */}
          {/* =============================================================== */}
          {showSecuritySection && (
            <section className="bg-white dark:bg-[#141b24] rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-xs">
              <div className="px-5 py-3 bg-slate-50/90 dark:bg-[#101822] border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  หมวด 2: ความปลอดภัย บัญชี และ PDPA
                </h3>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {securityRows.pdpa && (
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-900 dark:text-white">
                          ระยะเวลาแสดงข้อมูล PDPA ก่อนซ่อนอัตโนมัติ
                        </span>
                        {renderModifiedBadge(
                          draftConfig.pdpaRevealSeconds !== DEFAULT_SYSTEM_CONFIG.pdpaRevealSeconds
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        ระยะเวลานับถอยหลังเมื่อกดเปิดดูเลขบัตรประชาชนหรือเบอร์โทรศัพท์ (15–120 วินาที)
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={15}
                        max={120}
                        aria-label="ระยะเวลาแสดงข้อมูล PDPA ก่อนซ่อนอัตโนมัติ"
                        value={draftConfig.pdpaRevealSeconds}
                        onChange={(e) =>
                          setDraftConfig((prev) => ({
                            ...prev,
                            pdpaRevealSeconds: Number(e.target.value),
                          }))
                        }
                        className="h-9 w-24 bg-slate-50 dark:bg-[#101822] border border-slate-200/90 dark:border-slate-700 rounded-lg px-3 text-base sm:text-xs font-mono text-right text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                      />
                      <span className="text-xs text-slate-500 dark:text-slate-400 w-12">วินาที</span>
                    </div>
                  </div>
                )}

                {securityRows.timeout && (
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-900 dark:text-white">
                          เวลาออกจากระบบอัตโนมัติเมื่อไม่ใช้งาน
                        </span>
                        {renderModifiedBadge(
                          draftConfig.sessionTimeoutMinutes !==
                            DEFAULT_SYSTEM_CONFIG.sessionTimeoutMinutes
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        แจ้งเตือนก่อนหมดเวลา 1 นาที และออกจากระบบอัตโนมัติเมื่อไม่มีการใช้งาน (15–120 นาที)
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={15}
                        max={120}
                        aria-label="เวลาออกจากระบบอัตโนมัติเมื่อไม่ใช้งาน"
                        value={draftConfig.sessionTimeoutMinutes}
                        onChange={(e) =>
                          setDraftConfig((prev) => ({
                            ...prev,
                            sessionTimeoutMinutes: Number(e.target.value),
                          }))
                        }
                        className="h-9 w-24 bg-slate-50 dark:bg-[#101822] border border-slate-200/90 dark:border-slate-700 rounded-lg px-3 text-base sm:text-xs font-mono text-right text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                      />
                      <span className="text-xs text-slate-500 dark:text-slate-400 w-12">นาที</span>
                    </div>
                  </div>
                )}

                {securityRows.minPwd && (
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-900 dark:text-white">
                          ความยาวรหัสผ่านขั้นต่ำ
                        </span>
                        {renderModifiedBadge(
                          draftConfig.minPasswordLength !== DEFAULT_SYSTEM_CONFIG.minPasswordLength
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        บังคับใช้ทั้งการเปลี่ยนรหัสผ่านด้วยตนเองและการรีเซ็ตรหัสผ่านโดยผู้ดูแลระบบ (8–16 ตัวอักษร)
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={8}
                        max={16}
                        aria-label="ความยาวรหัสผ่านขั้นต่ำ"
                        value={draftConfig.minPasswordLength}
                        onChange={(e) =>
                          setDraftConfig((prev) => ({
                            ...prev,
                            minPasswordLength: Number(e.target.value),
                          }))
                        }
                        className="h-9 w-24 bg-slate-50 dark:bg-[#101822] border border-slate-200/90 dark:border-slate-700 rounded-lg px-3 text-base sm:text-xs font-mono text-right text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                      />
                      <span className="text-xs text-slate-500 dark:text-slate-400 w-12">ตัวอักษร</span>
                    </div>
                  </div>
                )}

                {securityRows.exportContact && (
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-900 dark:text-white">
                          อนุญาตส่งออกเบอร์โทรเต็มในไฟล์ CSV สำหรับผู้ดูแลระบบ
                        </span>
                        {renderModifiedBadge(
                          draftConfig.exportFullContactForAdmin !==
                            DEFAULT_SYSTEM_CONFIG.exportFullContactForAdmin
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        หากปิดไว้ เบอร์โทรศัพท์ในไฟล์ CSV ส่งออกจะถูกปิดบังตาม PDPA สำหรับทุกสิทธิ์รวมถึงผู้ดูแลระบบ
                      </p>
                    </div>
                    <SettingToggle
                      checked={draftConfig.exportFullContactForAdmin}
                      activeColor="bg-emerald-600"
                      ariaLabel="อนุญาตส่งออกเบอร์โทรเต็มในไฟล์ CSV สำหรับผู้ดูแลระบบ"
                      onChange={(next) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          exportFullContactForAdmin: next,
                        }))
                      }
                    />
                  </div>
                )}
              </div>
            </section>
          )}

          {/* =============================================================== */}
          {/* หมวด 3: งานวันลาและทะเบียนบุคลากร                                  */}
          {/* =============================================================== */}
          {showHrSection && (
            <section className="bg-white dark:bg-[#141b24] rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-xs">
              <div className="px-5 py-3 bg-slate-50/90 dark:bg-[#101822] border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-amber-500 shrink-0" />
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  หมวด 3: งานวันลาและทะเบียนบุคลากร
                </h3>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {hrRows.licenseWarn && (
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-900 dark:text-white">
                          เกณฑ์แจ้งเตือนใบอนุญาตฯ ใกล้หมดอายุ
                        </span>
                        {renderModifiedBadge(
                          draftConfig.licenseWarningDays !== DEFAULT_SYSTEM_CONFIG.licenseWarningDays
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        จำนวนวันล่วงหน้าก่อนใบอนุญาตประกอบวิชาชีพหมดอายุที่จะแสดงสถานะสีเหลือง (30–180 วัน)
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={30}
                        max={180}
                        aria-label="เกณฑ์แจ้งเตือนใบอนุญาตใกล้หมดอายุ"
                        value={draftConfig.licenseWarningDays}
                        onChange={(e) =>
                          setDraftConfig((prev) => ({
                            ...prev,
                            licenseWarningDays: Number(e.target.value),
                          }))
                        }
                        className="h-9 w-24 bg-slate-50 dark:bg-[#101822] border border-slate-200/90 dark:border-slate-700 rounded-lg px-3 text-base sm:text-xs font-mono text-right text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                      />
                      <span className="text-xs text-slate-500 dark:text-slate-400 w-12">วัน</span>
                    </div>
                  </div>
                )}

                {hrRows.retireYears && (
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-900 dark:text-white">
                          ช่วงปีแจ้งเตือนบุคลากรใกล้เกษียณอายุราชการ
                        </span>
                        {renderModifiedBadge(
                          draftConfig.retirementForecastYears !==
                            DEFAULT_SYSTEM_CONFIG.retirementForecastYears
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        ช่วงปีงบประมาณล่วงหน้าสำหรับตัวกรองคาดการณ์ผู้เกษียณอายุราชการในทะเบียนบุคลากร (1–10 ปี)
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={1}
                        max={10}
                        aria-label="ช่วงปีแจ้งเตือนบุคลากรใกล้เกษียณอายุราชการ"
                        value={draftConfig.retirementForecastYears}
                        onChange={(e) =>
                          setDraftConfig((prev) => ({
                            ...prev,
                            retirementForecastYears: Number(e.target.value),
                          }))
                        }
                        className="h-9 w-24 bg-slate-50 dark:bg-[#101822] border border-slate-200/90 dark:border-slate-700 rounded-lg px-3 text-base sm:text-xs font-mono text-right text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                      />
                      <span className="text-xs text-slate-500 dark:text-slate-400 w-12">ปี</span>
                    </div>
                  </div>
                )}

                {hrRows.retroLeave && (
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-900 dark:text-white">
                          อนุญาตให้บุคลากรทั่วไปบันทึกใบลาย้อนหลังด้วยตนเอง
                        </span>
                        {renderModifiedBadge(
                          draftConfig.allowSelfRetroLeave !==
                            DEFAULT_SYSTEM_CONFIG.allowSelfRetroLeave
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        หากปิดไว้ เฉพาะผู้ดูแลระบบและฝ่ายบุคคลเท่านั้นที่สามารถบันทึกข้อมูลการลาย้อนหลังได้
                      </p>
                    </div>
                    <SettingToggle
                      checked={draftConfig.allowSelfRetroLeave}
                      ariaLabel="อนุญาตให้บุคลากรทั่วไปบันทึกใบลาย้อนหลังด้วยตนเอง"
                      onChange={(next) =>
                        setDraftConfig((prev) => ({ ...prev, allowSelfRetroLeave: next }))
                      }
                    />
                  </div>
                )}
              </div>
            </section>
          )}

          {/* =============================================================== */}
          {/* หมวด 4: วิชาการและการบำรุงรักษาระบบ                                */}
          {/* =============================================================== */}
          {showSystemSection && (
            <section className="bg-white dark:bg-[#141b24] rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-xs">
              <div className="px-5 py-3 bg-slate-50/90 dark:bg-[#101822] border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-2">
                <Wrench className="w-4 h-4 text-indigo-500 shrink-0" />
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  หมวด 4: วิชาการและการบำรุงรักษาระบบ
                </h3>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {systemRows.timetableLock && (
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-900 dark:text-white">
                          สถานะการล็อกตารางสอนภาคเรียนปัจจุบัน
                        </span>
                        {timetableLockState.loading ? (
                          <span className="text-[11px] text-slate-400">กำลังตรวจสอบ...</span>
                        ) : timetableLockState.isLocked ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/70">
                            <Lock className="w-3 h-3 shrink-0" />
                            <span>ล็อกแล้ว</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/70">
                            <Unlock className="w-3 h-3 shrink-0" />
                            <span>เปิดแก้ไขได้</span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {timetableLockState.termLabel} (ควบคุมโดยฝ่ายบริหารวิชาการในหน้าตารางสอน)
                      </p>
                    </div>
                    <Link
                      href="/?view=timetable"
                      className="h-9 min-w-[144px] px-3.5 rounded-xl inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200/80 text-slate-700 border border-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>ไปที่ตารางสอน</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </Link>
                  </div>
                )}

                {systemRows.maintenance && (
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-900 dark:text-white">
                          โหมดปิดปรับปรุงระบบแบบอ่านอย่างเดียว
                        </span>
                        {renderModifiedBadge(
                          draftConfig.maintenanceReadOnlyMode !==
                            DEFAULT_SYSTEM_CONFIG.maintenanceReadOnlyMode
                        )}
                        {!isSuperuser && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-500 border border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700">
                            <Lock className="w-2.5 h-2.5 shrink-0" />
                            <span>เฉพาะ Superuser</span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        แสดงแถบแจ้งเตือนปิดปรับปรุงด้านบนและระงับการบันทึกข้อมูลของผู้ใช้ทั่วไปชั่วคราว (ผู้ดูแลยังใช้งานได้)
                      </p>
                    </div>
                    <SettingToggle
                      checked={draftConfig.maintenanceReadOnlyMode}
                      disabled={!isSuperuser}
                      activeColor="bg-amber-500"
                      title={
                        isSuperuser
                          ? 'เปิด-ปิดโหมดปิดปรับปรุงระบบแบบอ่านอย่างเดียว'
                          : 'เฉพาะผู้ดูแลระบบสูงสุด (Superuser) เท่านั้นที่ปรับค่านี้ได้'
                      }
                      ariaLabel="โหมดปิดปรับปรุงระบบแบบอ่านอย่างเดียว"
                      onChange={(next) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          maintenanceReadOnlyMode: next,
                        }))
                      }
                    />
                  </div>
                )}

                {systemRows.reset && (
                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-sm font-medium text-slate-900 dark:text-white block">
                        คืนค่าเริ่มต้นของระบบทั้งหมด
                      </span>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        รีเซ็ตค่าเริ่มต้นการแสดงผล เกณฑ์แจ้งเตือน และล้างแคชตั้งค่าบนอุปกรณ์กลับเป็นค่ามาตรฐาน
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsResetModalOpen(true)}
                      className="h-9 min-w-[144px] px-3.5 rounded-xl inline-flex items-center justify-center gap-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/90 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 dark:text-rose-300 dark:border-rose-800/70 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>คืนค่าเริ่มต้น</span>
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Close-Locked Reset Confirmation Modal */}
      <ConfirmModal
        isOpen={isResetModalOpen}
        variant="danger"
        title="ยืนยันการคืนค่าเริ่มต้นของระบบ"
        description="คุณต้องการรีเซ็ตการตั้งค่าการแสดงผล เกณฑ์แจ้งเตือน และนโยบายระบบทั้งหมดกลับเป็นค่ามาตรฐานใช่หรือไม่?"
        confirmLabel="ยืนยันคืนค่าเริ่มต้น"
        cancelLabel="ยกเลิก"
        isLoading={isResetting}
        onConfirm={handleConfirmResetAll}
        onCancel={() => !isResetting && setIsResetModalOpen(false)}
      />
    </div>
  );
};
