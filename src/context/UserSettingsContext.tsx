'use client';

/**
 * ============================================================================
 * ManStat: UserSettingsContext & useUserSettings
 * ============================================================================
 * Per-User UI/UX Preferences Persistence (Server DB + Supabase + LocalStorage)
 *
 * Supported Preferences:
 * - theme_mode: 'light' | 'dark' | 'auto'
 * - preferred_view: 'table' | 'grid'
 * - compact_mode: boolean (Tighter table rows padding)
 * - mask_citizen_id: boolean (PDPA Masking default)
 *
 * Synchronization Guarantees:
 * 1. Zero-latency instant hydration from localStorage upon render.
 * 2. Background sync with Server DB (/api/admin/settings) and Supabase Auth.
 * 3. Bidirectional integration with ThemeContext for seamless dark/light toggle.
 * 4. Graceful offline / local fallback when connection is unreachable.
 * ============================================================================
 */

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useTheme } from '@/context/ThemeContext';
import type { UserPreferences } from '@/types/database.types';
import {
  DEFAULT_SYSTEM_CONFIG,
  normalizeSystemConfig,
  type SystemConfig,
} from '@/lib/settings/systemConfig';

export type SyncStatus = 'synced' | 'syncing' | 'local_only';

export interface GlobalDisplayDefaults {
  themeMode: 'light' | 'dark' | 'auto';
  preferredView: 'table' | 'grid';
  compactMode: boolean;
}

export const DEFAULT_GLOBAL_DISPLAY: GlobalDisplayDefaults = {
  themeMode: 'auto',
  preferredView: 'table',
  compactMode: false,
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme_mode: 'auto',
  preferred_view: 'table',
  compact_mode: false,
  mask_citizen_id: true,
};

interface UserSettingsContextType {
  preferences: UserPreferences;
  systemConfig: SystemConfig;
  globalDefaults: GlobalDisplayDefaults;
  updatePreferences: (
    partial: Partial<UserPreferences>,
    options?: { persistGlobal?: boolean }
  ) => Promise<void>;
  saveGlobalSettings: () => Promise<boolean>;
  saveSystemSettings: (payload: {
    themeMode: 'light' | 'dark' | 'auto';
    preferredView: 'table' | 'grid';
    compactMode: boolean;
    config: SystemConfig;
  }) => Promise<{ ok: boolean; error?: string }>;
  resetPreferences: () => Promise<void>;
  syncStatus: SyncStatus;
  userId: string | null;
  isLoaded: boolean;
}

const STORAGE_GLOBAL_KEY = 'manstat-user-preferences';

function getStorageKey(userId?: string | null): string {
  return userId ? `manstat-settings-${userId}` : STORAGE_GLOBAL_KEY;
}

const UserSettingsContext = createContext<UserSettingsContextType | undefined>(undefined);

export const UserSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const { mode: themeMode, setMode: setThemeMode } = useTheme();
  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    // Initial sync with themeMode from ThemeContext
    return {
      ...DEFAULT_PREFERENCES,
      theme_mode: themeMode || 'auto',
    };
  });
  const [userId, setUserId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local_only');
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [systemConfig, setSystemConfig] = useState<SystemConfig>(DEFAULT_SYSTEM_CONFIG);
  const [globalDefaults, setGlobalDefaults] = useState<GlobalDisplayDefaults>(DEFAULT_GLOBAL_DISPLAY);

  // Reflect compact_mode globally via <html data-compact="true"> so every data table responds
  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (preferences.compact_mode) {
        document.documentElement.setAttribute('data-compact', 'true');
      } else {
        document.documentElement.removeAttribute('data-compact');
      }
    }
  }, [preferences.compact_mode]);

  // 1. Initial hydration: Read localStorage first for 0ms latency
  useEffect(() => {
    let localPrefs: Partial<UserPreferences> = {};
    try {
      const stored = localStorage.getItem(STORAGE_GLOBAL_KEY);
      if (stored) {
        localPrefs = JSON.parse(stored);
      }
    } catch (e) {
      console.warn('[UserSettings] Could not read localStorage:', e);
    }

    setPreferences((prev) => ({
      ...prev,
      ...localPrefs,
      theme_mode: themeMode || localPrefs.theme_mode || 'auto',
    }));
    setIsLoaded(true);
  }, []);

  // Synchronize preferences.theme_mode when themeMode changes from ThemeContext
  useEffect(() => {
    setPreferences((prev) => {
      if (prev.theme_mode === themeMode) return prev;
      return { ...prev, theme_mode: themeMode };
    });
  }, [themeMode]);

  // 2. Fetch authenticated user from Supabase and synchronize remote preferences from server DB ON PROTECTED ROUTES ONLY
  useEffect(() => {
    // Do NOT trigger authenticated settings fetch on public routes (/login, /verify)
    if (pathname === '/login' || pathname?.startsWith('/verify')) {
      return;
    }

    const supabase = createClient();
    let isMounted = true;

    async function loadRemoteSettings() {
      // Check if user already has an explicit preference in localStorage
      let hasExplicitLocalTheme = false;
      try {
        const storedTheme = localStorage.getItem('manstat-theme-mode');
        if (storedTheme === 'light' || storedTheme === 'dark' || storedTheme === 'auto') {
          hasExplicitLocalTheme = true;
        }
      } catch {}

      // Fetch global school defaults from Server DB API (never override user's explicit local theme)
      try {
        const res = await fetch('/api/admin/settings', { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json().catch(() => null);
          if (json?.success && json.data && isMounted) {
            const s = json.data;
            const nextConfig = normalizeSystemConfig(s.config);
            setSystemConfig(nextConfig);
            setGlobalDefaults({
              themeMode: s.themeMode || 'auto',
              preferredView: s.preferredView || 'table',
              compactMode: Boolean(s.compactMode),
            });
            setPreferences((prev) => {
              const next: UserPreferences = {
                ...prev,
                preferred_view: prev.preferred_view || s.preferredView || 'table',
                compact_mode: s.compactMode !== undefined ? s.compactMode : prev.compact_mode,
                mask_citizen_id: s.maskCitizenId !== undefined ? s.maskCitizenId : prev.mask_citizen_id,
              };
              if (!hasExplicitLocalTheme && s.themeMode) {
                next.theme_mode = s.themeMode;
                setThemeMode(s.themeMode);
              }
              return next;
            });
            setSyncStatus('synced');
          }
        }
      } catch (err) {
        console.warn('[UserSettings] Could not fetch /api/admin/settings, using local defaults:', err);
      }

      // Check Supabase Auth
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
          return;
        }

        if (isMounted) {
          setUserId(user.id);
          const userKey = getStorageKey(user.id);
          const metaPrefs = user.user_metadata?.preferences as Partial<UserPreferences> | undefined;

          if (metaPrefs) {
            setPreferences((prev) => {
              const merged: UserPreferences = {
                ...prev,
                ...metaPrefs,
              };
              if (!hasExplicitLocalTheme && metaPrefs.theme_mode) {
                setThemeMode(metaPrefs.theme_mode);
              }
              return merged;
            });
            setSyncStatus('synced');

            try {
              localStorage.setItem(userKey, JSON.stringify(metaPrefs));
              localStorage.setItem(STORAGE_GLOBAL_KEY, JSON.stringify(metaPrefs));
            } catch {
              // ignore
            }
          }
        }
      } catch (err) {
        console.warn('[UserSettings] Supabase sync error, operating in local mode:', err);
      }
    }

    loadRemoteSettings();

    // Listen to Supabase auth state changes
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        setUserId(session.user.id);
        loadRemoteSettings();
      } else {
        setUserId(null);
      }
    });

    return () => {
      isMounted = false;
      authListener?.subscription.unsubscribe();
    };
  }, [pathname, setThemeMode]);

  // 3. Update personal UI preferences (localStorage + ThemeContext; only POST global settings when explicitly requested)
  const updatePreferences = useCallback(
    async (partial: Partial<UserPreferences>, options?: { persistGlobal?: boolean }) => {
      const updated: UserPreferences = {
        ...preferences,
        ...partial,
      };

      // A. Update local React state immediately
      setPreferences(updated);

      // B. If theme_mode changed, notify ThemeContext (local-only, zero POST)
      if (partial.theme_mode && partial.theme_mode !== themeMode) {
        setThemeMode(partial.theme_mode);
      }

      // C. Save personal preferences to localStorage immediately
      try {
        const userKey = getStorageKey(userId);
        localStorage.setItem(userKey, JSON.stringify(updated));
        localStorage.setItem(STORAGE_GLOBAL_KEY, JSON.stringify(updated));
      } catch (e) {
        console.warn('[UserSettings] Failed saving to localStorage:', e);
      }

      // D. Only persist global school-wide admin settings when explicitly requested by an admin
      if (options?.persistGlobal) {
        setSyncStatus('syncing');
        try {
          const res = await fetch('/api/admin/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              themeMode: updated.theme_mode,
              preferredView: updated.preferred_view,
              compactMode: updated.compact_mode,
              maskCitizenId: updated.mask_citizen_id,
            }),
          });
          const json = await res.json().catch(() => null);
          if (res.ok && json?.success) {
            setSyncStatus('synced');
          } else {
            setSyncStatus('local_only');
            console.warn('[UserSettings] Server settings rejected or unauthorized:', json?.error);
          }
        } catch (e) {
          setSyncStatus('local_only');
          console.warn('[UserSettings] Failed saving to /api/admin/settings:', e);
        }
      } else {
        setSyncStatus('local_only');
      }

      // E. Sync personal preferences to Supabase user metadata if authenticated
      if (userId) {
        try {
          const supabase = createClient();
          await supabase.auth.updateUser({
            data: { preferences: updated },
          });
        } catch {
          // ignore
        }
      }
    },
    [preferences, themeMode, userId, setThemeMode]
  );

  // Explicit global system settings save (Admin Center SystemSettingsTab)
  const saveGlobalSettings = useCallback(async (): Promise<boolean> => {
    setSyncStatus('syncing');
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          themeMode: preferences.theme_mode,
          preferredView: preferences.preferred_view,
          compactMode: preferences.compact_mode,
          maskCitizenId: preferences.mask_citizen_id,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setSyncStatus('synced');
        return true;
      }
      setSyncStatus('local_only');
      return false;
    } catch {
      setSyncStatus('local_only');
      return false;
    }
  }, [preferences]);

  // Explicit school-wide system settings save (Admin Center SystemSettingsTab)
  const saveSystemSettings = useCallback(
    async (payload: {
      themeMode: 'light' | 'dark' | 'auto';
      preferredView: 'table' | 'grid';
      compactMode: boolean;
      config: SystemConfig;
    }): Promise<{ ok: boolean; error?: string }> => {
      setSyncStatus('syncing');
      try {
        const res = await fetch('/api/admin/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            themeMode: payload.themeMode,
            preferredView: payload.preferredView,
            compactMode: payload.compactMode,
            maskCitizenId: true,
            config: payload.config,
          }),
        });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.success && json.data) {
          const saved = json.data;
          setSystemConfig(normalizeSystemConfig(saved.config));
          setGlobalDefaults({
            themeMode: saved.themeMode || 'auto',
            preferredView: saved.preferredView || 'table',
            compactMode: Boolean(saved.compactMode),
          });
          setSyncStatus('synced');
          return { ok: true };
        }
        setSyncStatus('local_only');
        return { ok: false, error: json?.error || `บันทึกไม่สำเร็จ (HTTP ${res.status})` };
      } catch {
        setSyncStatus('local_only');
        return { ok: false, error: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้' };
      }
    },
    []
  );

  // 4. Reset personal preferences to defaults
  const resetPreferences = useCallback(async () => {
    await updatePreferences(DEFAULT_PREFERENCES, { persistGlobal: false });
  }, [updatePreferences]);

  return (
    <UserSettingsContext.Provider
      value={{
        preferences,
        systemConfig,
        globalDefaults,
        updatePreferences,
        saveGlobalSettings,
        saveSystemSettings,
        resetPreferences,
        syncStatus,
        userId,
        isLoaded,
      }}
    >
      {children}
    </UserSettingsContext.Provider>
  );
};

export function useUserSettings(): UserSettingsContextType {
  const context = useContext(UserSettingsContext);
  if (!context) {
    throw new Error('useUserSettings must be used within a UserSettingsProvider');
  }
  return context;
}
