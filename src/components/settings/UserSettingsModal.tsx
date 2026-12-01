'use client';

/**
 * ============================================================================
 * ManStat: UserSettingsModal (Phase 14.1 — 2-Tab UI + Security / Password)
 * ============================================================================
 * - Tab 1: การแสดงผล (UI) — Theme, table density, PDPA masking
 * - Tab 2: ความปลอดภัย / รหัสผ่าน — Self-service change password via POST /api/auth/change-password
 * - Close-Locked: close ONLY via top-right X or เสร็จสิ้น (no backdrop / Escape)
 * - Zero emojis, pure Lucide SVG icons with 8px gap, Dual Theme, Arabic numerals
 * ============================================================================
 */

import React, { useState, useEffect } from 'react';
import {
  Sliders,
  KeyRound,
  ShieldCheck,
  RotateCcw,
  X,
  Cloud,
  CheckCircle2,
  HardDrive,
  Loader2,
  Check,
  Eye,
  EyeOff,
  AlertCircle,
  Info,
} from 'lucide-react';
import { useUserSettings } from '@/context/UserSettingsContext';
import { PreferencesFormBody } from './PreferencesFormBody';
import {
  MIN_PASSWORD_LENGTH,
  validateChangePasswordInput,
} from '@/lib/auth/passwordPolicy';

interface UserSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type SettingsModalTab = 'display' | 'security';

export const UserSettingsModal: React.FC<UserSettingsModalProps> = ({ isOpen, onClose }) => {
  const { preferences, systemConfig, updatePreferences, resetPreferences, syncStatus } = useUserSettings();
  const requiredMinPwdLen = systemConfig.minPasswordLength || MIN_PASSWORD_LENGTH;

  const [activeTab, setActiveTab] = useState<SettingsModalTab>('display');
  const [isBootstrapAdmin, setIsBootstrapAdmin] = useState<boolean>(false);
  const [accountHasPassword, setAccountHasPassword] = useState<boolean>(true);
  const [isLoadingSession, setIsLoadingSession] = useState<boolean>(false);

  // Self-service password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('display');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    setPasswordError(null);
    setPasswordSuccess(null);

    let isMounted = true;
    setIsLoadingSession(true);
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!isMounted || !json?.success || !json.user) return;
        setIsBootstrapAdmin(
          Boolean(json.user.isBootstrapAdmin || json.user.id === 'BOOTSTRAP_SUPERUSER')
        );
        setAccountHasPassword(json.user.hasPassword !== false);
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setIsLoadingSession(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    const validation = validateChangePasswordInput({
      currentPassword,
      newPassword,
      confirmPassword,
      minLength: requiredMinPwdLen,
    });
    if (!validation.valid) {
      setPasswordError(validation.error || 'ข้อมูลรหัสผ่านไม่ถูกต้อง');
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: currentPassword.trim(),
          newPassword: newPassword.trim(),
          confirmPassword: confirmPassword.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setPasswordError(json.error || `ไม่สามารถเปลี่ยนรหัสผ่านได้ (HTTP ${res.status})`);
        return;
      }

      setPasswordSuccess(json.message || 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
    } catch {
      setPasswordError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="bg-white dark:bg-[#121822] border border-slate-200/90 dark:border-slate-800/80 rounded-2xl max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden p-4 sm:p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-150 text-slate-800 dark:text-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/90 dark:border-slate-800/80 pb-3.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              {activeTab === 'display' ? (
                <Sliders className="w-5 h-5 shrink-0" />
              ) : (
                <ShieldCheck className="w-5 h-5 shrink-0" />
              )}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                ตั้งค่าการใช้งานส่วนบุคคล
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {activeTab === 'display'
                  ? 'ปรับแต่งมุมมองและซิงค์การตั้งค่าลงโปรไฟล์อัตโนมัติ'
                  : 'เปลี่ยนรหัสผ่านบัญชีผู้ใช้งานของคุณอย่างปลอดภัย'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors duration-200 cursor-pointer"
            title="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Uniform 2-Tab Segmented Bar (Material 3 Pill Bar) */}
        <div
          role="tablist"
          aria-label="หมวดหมู่ตั้งค่าส่วนบุคคล"
          className="grid grid-cols-2 gap-1 p-1 rounded-full bg-slate-100/90 dark:bg-[#13151a] border border-slate-200/80 dark:border-white/[0.08] shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'display'}
            onClick={() => setActiveTab('display')}
            className={`inline-flex items-center justify-center gap-2 py-2 px-3 rounded-full text-xs transition-all duration-200 cursor-pointer min-w-0 ${
              activeTab === 'display'
                ? 'bg-[#d3e3fd] text-[#041e49] dark:bg-[#004a77] dark:text-[#c2e7ff] font-semibold'
                : 'bg-transparent text-slate-600 dark:text-slate-300 font-medium hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.06]'
            }`}
          >
            <Sliders className="w-4 h-4 shrink-0" />
            <span className="truncate">การแสดงผล (UI)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'security'}
            onClick={() => setActiveTab('security')}
            className={`inline-flex items-center justify-center gap-2 py-2 px-3 rounded-full text-xs transition-all duration-200 cursor-pointer min-w-0 ${
              activeTab === 'security'
                ? 'bg-[#d3e3fd] text-[#041e49] dark:bg-[#004a77] dark:text-[#c2e7ff] font-semibold'
                : 'bg-transparent text-slate-600 dark:text-slate-300 font-medium hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.06]'
            }`}
          >
            <KeyRound className="w-4 h-4 shrink-0" />
            <span className="truncate">ความปลอดภัย / รหัสผ่าน</span>
          </button>
        </div>

        {/* TAB 1: Display Preferences */}
        {activeTab === 'display' && (
          <>
            {/* Sync Status Badge */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#0b1016] border border-slate-200/80 dark:border-slate-800/80 text-xs">
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                <Cloud className="w-4 h-4 text-sky-500 shrink-0" />
                <span>สถานะการบันทึก:</span>
              </div>
              <div>
                {syncStatus === 'synced' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>ซิงค์กับ Supabase เรียบร้อย</span>
                  </span>
                )}
                {syncStatus === 'syncing' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/30">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>กำลังบันทึกข้อมูล...</span>
                  </span>
                )}
                {syncStatus === 'local_only' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                    <HardDrive className="w-3.5 h-3.5 shrink-0" />
                    <span>บันทึกในอุปกรณ์ (Local Storage)</span>
                  </span>
                )}
              </div>
            </div>

            {/* Shared Settings Form Body */}
            <PreferencesFormBody
              preferences={preferences}
              updatePreferences={updatePreferences}
              layout="modal"
            />

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-slate-200/90 dark:border-slate-800/80 pt-4">
              <button
                type="button"
                onClick={resetPreferences}
                className="inline-flex items-center gap-2 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>คืนค่าเริ่มต้น</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium border border-transparent shadow-sm transition-colors duration-200 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>เสร็จสิ้น</span>
              </button>
            </div>
          </>
        )}

        {/* TAB 2: Security / Self-Service Change Password */}
        {activeTab === 'security' && (
          <div className="space-y-4">
            {isLoadingSession ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>กำลังตรวจสอบข้อมูลบัญชี...</span>
              </div>
            ) : isBootstrapAdmin ? (
              <div className="p-4 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/70 space-y-2 text-xs text-sky-900 dark:text-sky-200">
                <div className="flex items-center gap-2 font-semibold">
                  <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>บัญชีผู้ดูแลระบบเริ่มต้น (Bootstrap Superuser)</span>
                </div>
                <p className="leading-relaxed text-sky-800/90 dark:text-sky-300/90">
                  รหัสผ่านของบัญชีผู้ดูแลระบบเริ่มต้นควบคุมผ่านตัวแปรสภาพแวดล้อมบนเซิร์ฟเวอร์ (
                  <code className="px-1.5 py-0.5 rounded bg-white/70 dark:bg-slate-900/70 font-mono text-[11px]">
                    ADMIN_BOOTSTRAP_PASSWORD
                  </code>
                  ) จึงไม่สามารถเปลี่ยนผ่านหน้านี้ได้ กรุณาปรับปรุงค่าที่การตั้งค่าเซิร์ฟเวอร์ (Vercel Environment Variables)
                </p>
              </div>
            ) : !accountHasPassword ? (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/70 space-y-2 text-xs text-amber-900 dark:text-amber-200">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>บัญชียังไม่ได้ตั้งรหัสผ่านในฐานข้อมูล</span>
                </div>
                <p className="leading-relaxed text-amber-800/90 dark:text-amber-300/90">
                  กรุณาให้ผู้ดูแลระบบตั้งค่ารหัสผ่านเริ่มต้นผ่านหน้า <strong>ศูนย์ผู้ดูแลระบบ → จัดการบุคลากร</strong> ก่อน จากนั้นจึงสามารถเปลี่ยนรหัสผ่านด้วยตนเองได้จากหน้านี้
                </p>
              </div>
            ) : (
              <form onSubmit={handleChangePasswordSubmit} className="space-y-3.5">
                {passwordError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-xs"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{passwordError}</span>
                  </div>
                )}

                {passwordSuccess && (
                  <div
                    role="status"
                    className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 text-xs"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{passwordSuccess}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="self-current-password"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                  >
                    รหัสผ่านปัจจุบัน
                  </label>
                  <div className="flex items-center bg-white dark:bg-[#16212e] border border-slate-200/90 dark:border-slate-700 rounded-lg focus-within:border-sky-500 overflow-hidden">
                    <input
                      id="self-current-password"
                      type={showCurrent ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => {
                        setCurrentPassword(e.target.value);
                        setPasswordError(null);
                      }}
                      autoComplete="current-password"
                      placeholder="กรอกรหัสผ่านปัจจุบัน"
                      className="flex-1 h-10 bg-transparent px-3 text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrent((v) => !v)}
                      className="px-3 h-10 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      title={showCurrent ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    >
                      {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="self-new-password"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                  >
                    รหัสผ่านใหม่ (อย่างน้อย {MIN_PASSWORD_LENGTH} ตัวอักษร)
                  </label>
                  <div className="flex items-center bg-white dark:bg-[#16212e] border border-slate-200/90 dark:border-slate-700 rounded-lg focus-within:border-sky-500 overflow-hidden">
                    <input
                      id="self-new-password"
                      type={showNew ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        setPasswordError(null);
                      }}
                      autoComplete="new-password"
                      placeholder="กรอกรหัสผ่านใหม่อย่างน้อย 8 ตัวอักษร"
                      className="flex-1 h-10 bg-transparent px-3 text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((v) => !v)}
                      className="px-3 h-10 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      title={showNew ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    >
                      {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="self-confirm-password"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                  >
                    ยืนยันรหัสผ่านใหม่
                  </label>
                  <div className="flex items-center bg-white dark:bg-[#16212e] border border-slate-200/90 dark:border-slate-700 rounded-lg focus-within:border-sky-500 overflow-hidden">
                    <input
                      id="self-confirm-password"
                      type={showConfirm ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setPasswordError(null);
                      }}
                      autoComplete="new-password"
                      placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                      className="flex-1 h-10 bg-transparent px-3 text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      className="px-3 h-10 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      title={showConfirm ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-slate-200/90 dark:border-slate-800/80 pt-4">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={isChangingPassword}
                    className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    ปิด
                  </button>
                  <button
                    type="submit"
                    disabled={isChangingPassword}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isChangingPassword ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        <span>กำลังเปลี่ยนรหัสผ่าน...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-3.5 h-3.5 shrink-0" />
                        <span>เปลี่ยนรหัสผ่าน</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {(isBootstrapAdmin || !accountHasPassword) && (
              <div className="flex justify-end border-t border-slate-200/90 dark:border-slate-800/80 pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium shadow-sm transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>เสร็จสิ้น</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
