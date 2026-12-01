'use client';

/**
 * ============================================================================
 * ManStat: ResetPasswordModal (ตั้งค่า / รีเซ็ตรหัสผ่านบุคลากร — Phase 14.1)
 * ============================================================================
 * - Close-Locked: close ONLY via top-right X or ยกเลิก (no backdrop / Escape)
 * - Displays staff full name, current password status badge, and usable login IDs
 * - CSPRNG temp password generator (10 chars, unambiguous) + 1-click Copy
 * - Zero emojis, pure Lucide SVG icons with 8px gap, Dual Theme, Arabic numerals
 * ============================================================================
 */

import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  X,
  Eye,
  EyeOff,
  RefreshCw,
  Copy,
  Check,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import {
  generateSecureTempPassword,
  MIN_PASSWORD_LENGTH,
} from '@/lib/auth/passwordPolicy';
import { formatStaffName } from '@/lib/regulations/staff-formatting';
import { useUserSettings } from '@/context/UserSettingsContext';

export interface ResetPasswordTargetStaff {
  id: string;
  name: string;
  prefix?: string;
  firstName?: string;
  lastName?: string;
  employeeCode?: string;
  email?: string;
  accessLevel?: string;
  hasPassword?: boolean;
}

export interface ResetPasswordModalProps {
  isOpen: boolean;
  staff: ResetPasswordTargetStaff | null;
  onClose: () => void;
  onSuccess: (staffId: string) => void;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({
  isOpen,
  staff,
  onClose,
  onSuccess,
}) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setNewPassword('');
      setConfirmPassword('');
      setShowNew(false);
      setShowConfirm(false);
      setCopied(false);
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [isOpen, staff?.id]);

  if (!isOpen || !staff) return null;

  const displayName = formatStaffName(staff);
  const loginIdentifiers = [
    staff.email?.trim() ? { label: 'อีเมล', value: staff.email.trim() } : null,
    staff.employeeCode?.trim() ? { label: 'รหัสประจำตัวบุคลากร', value: staff.employeeCode.trim() } : null,
  ].filter((x): x is { label: string; value: string } => Boolean(x));

  const { systemConfig } = useUserSettings();
  const requiredMinPwdLen = systemConfig.minPasswordLength || MIN_PASSWORD_LENGTH;

  const handleGenerate = () => {
    const generated = generateSecureTempPassword(Math.max(10, requiredMinPwdLen));
    setNewPassword(generated);
    setConfirmPassword(generated);
    setShowNew(true);
    setShowConfirm(true);
    setCopied(false);
    setErrorMsg(null);
  };

  const handleCopy = async () => {
    if (!newPassword) return;
    try {
      await navigator.clipboard.writeText(newPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setErrorMsg('ไม่สามารถคัดลอกไปยังคลิปบอร์ดได้ กรุณาคัดลอกด้วยตนเอง');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const pwd = newPassword.trim();
    const confirm = confirmPassword.trim();

    if (pwd.length < requiredMinPwdLen) {
      setErrorMsg(`รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย ${requiredMinPwdLen} ตัวอักษร`);
      return;
    }
    if (pwd !== confirm) {
      setErrorMsg('รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/admin/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: staff.id,
          employeeCode: staff.employeeCode,
          newPassword: pwd,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || `ไม่สามารถบันทึกรหัสผ่านได้ (HTTP ${res.status})`);
        return;
      }

      setSuccessMsg('ตั้งค่ารหัสผ่านเรียบร้อยแล้ว กรุณาแจ้งรหัสผ่านให้บุคลากรทราบอย่างปลอดภัย');
      onSuccess(staff.id);
    } catch {
      setErrorMsg('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-password-modal-title"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/65 dark:bg-black/80 backdrop-blur-xs p-4"
    >
      <div className="bg-white dark:bg-[#121822] border border-slate-200/90 dark:border-slate-700 rounded-2xl max-w-md w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl text-slate-800 dark:text-slate-200 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/90 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <KeyRound className="w-4 h-4 shrink-0" />
            </div>
            <div>
              <h3
                id="reset-password-modal-title"
                className="text-sm font-bold text-slate-900 dark:text-white"
              >
                ตั้งค่า / รีเซ็ตรหัสผ่านบุคลากร
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                เข้ารหัสด้วย Salted Scrypt บนเซิร์ฟเวอร์
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="inline-flex items-center justify-center h-9 w-9 sm:h-8 sm:w-8 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            title="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
          {/* Target Staff Info Summary */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0d141d] border border-slate-200/90 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {displayName}
              </span>
              {staff.hasPassword ? (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/70 shrink-0">
                  <ShieldCheck className="w-3 h-3 shrink-0" />
                  <span>ตั้งรหัสผ่านแล้ว</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/70 shrink-0">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>ยังไม่ตั้งรหัสผ่าน</span>
                </span>
              )}
            </div>

            {loginIdentifiers.length > 0 && (
              <div className="pt-1.5 border-t border-slate-200/70 dark:border-slate-800/80 space-y-1">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  ชื่อผู้ใช้ที่ใช้เข้าสู่ระบบได้:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {loginIdentifiers.map((ident) => (
                    <span
                      key={ident.label}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-[#16212e] border border-slate-200/90 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300"
                    >
                      <span className="text-slate-400">{ident.label}:</span>
                      <span className="font-mono font-medium">{ident.value}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Alerts */}
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-xs"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 text-xs"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Generator + Copy Utility Bar */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span>สุ่มรหัสผ่าน</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              disabled={!newPassword || isSubmitting}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/50 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800/70 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                  <span>คัดลอกรหัสผ่าน</span>
                </>
              )}
            </button>
          </div>

          {/* New Password Input */}
          <div>
            <label
              htmlFor="reset-new-password"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              รหัสผ่านใหม่ (อย่างน้อย {MIN_PASSWORD_LENGTH} ตัวอักษร)
            </label>
            <div className="flex items-center bg-white dark:bg-[#16212e] border border-slate-200/90 dark:border-slate-700 rounded-lg focus-within:border-sky-500 overflow-hidden">
              <input
                id="reset-new-password"
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                placeholder="กรอกรหัสผ่านใหม่อย่างน้อย 8 ตัวอักษร"
                autoComplete="new-password"
                className="flex-1 h-10 bg-transparent px-3 text-base sm:text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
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

          {/* Confirm Password Input */}
          <div>
            <label
              htmlFor="reset-confirm-password"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              ยืนยันรหัสผ่านใหม่
            </label>
            <div className="flex items-center bg-white dark:bg-[#16212e] border border-slate-200/90 dark:border-slate-700 rounded-lg focus-within:border-sky-500 overflow-hidden">
              <input
                id="reset-confirm-password"
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                autoComplete="new-password"
                className="flex-1 h-10 bg-transparent px-3 text-base sm:text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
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

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200/90 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              {successMsg ? 'ปิดหน้าต่าง' : 'ยกเลิก'}
            </button>
            {!successMsg && (
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>กำลังบันทึก...</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-3.5 h-3.5 shrink-0" />
                    <span>บันทึกรหัสผ่าน</span>
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
