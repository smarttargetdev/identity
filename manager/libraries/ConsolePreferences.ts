/**
 * File: ConsolePreferences.ts
 * Kind: TypeScript
 * Container: /manager/libraries
 * Summary: Persistência local de preferências do console (seção inicial e barra lateral recolhida) sincronizada via eventos de janela.
 * Version: 1.0.0
 * Created: 2026-12-17
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import { NavTab } from '../domains/Identity';

export const CONSOLE_PREFS_STORAGE_KEY = 'secure_identity_console_prefs_v1';
export const CONSOLE_PREFS_EVENT_NAME = 'idp-console-prefs-change';

export interface ConsolePreferences {
  defaultTab: NavTab;
  sidebarCollapsed: boolean;
}

export const ALLOWED_DEFAULT_TABS: readonly NavTab[] = [
  NavTab.OVERVIEW,
  NavTab.SYSTEMS,
  NavTab.USERS,
  NavTab.DEVICES,
  NavTab.SERVICES,
  NavTab.RBAC,
  NavTab.PKI,
  NavTab.AUDIT_LOGS,
  NavTab.PROFILE,
  NavTab.COMPLIANCE,
];

export const DEFAULT_CONSOLE_PREFERENCES: ConsolePreferences = {
  defaultTab: NavTab.OVERVIEW,
  sidebarCollapsed: false,
};

export function sanitizeConsolePreferences(
  raw?: Partial<{ defaultTab: unknown; sidebarCollapsed: unknown }> | null
): ConsolePreferences {
  const candidateTab = typeof raw?.defaultTab === 'string' ? (raw.defaultTab.trim() as NavTab) : NavTab.OVERVIEW;
  const defaultTab = ALLOWED_DEFAULT_TABS.includes(candidateTab)
    ? candidateTab
    : DEFAULT_CONSOLE_PREFERENCES.defaultTab;
  return {
    defaultTab,
    sidebarCollapsed: Boolean(raw?.sidebarCollapsed),
  };
}

export function loadConsolePreferences(storage: Pick<Storage, 'getItem'> | undefined = typeof window !== 'undefined' ? window.localStorage : undefined): ConsolePreferences {
  if (!storage) return { ...DEFAULT_CONSOLE_PREFERENCES };
  try {
    const raw = storage.getItem(CONSOLE_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONSOLE_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<{ defaultTab: unknown; sidebarCollapsed: unknown }>;
    return sanitizeConsolePreferences(parsed);
  } catch {
    return { ...DEFAULT_CONSOLE_PREFERENCES };
  }
}

export function saveConsolePreferences(
  input: Partial<{ defaultTab: unknown; sidebarCollapsed: unknown }>,
  storage: Pick<Storage, 'setItem'> | undefined = typeof window !== 'undefined' ? window.localStorage : undefined
): ConsolePreferences {
  const next = sanitizeConsolePreferences(input);
  if (storage) {
    storage.setItem(CONSOLE_PREFS_STORAGE_KEY, JSON.stringify(next));
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<ConsolePreferences>(CONSOLE_PREFS_EVENT_NAME, { detail: next }));
  }
  return next;
}

export function resetConsolePreferences(
  storage: Pick<Storage, 'removeItem'> | undefined = typeof window !== 'undefined' ? window.localStorage : undefined
): ConsolePreferences {
  const next = { ...DEFAULT_CONSOLE_PREFERENCES };
  if (storage) {
    storage.removeItem(CONSOLE_PREFS_STORAGE_KEY);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<ConsolePreferences>(CONSOLE_PREFS_EVENT_NAME, { detail: next }));
  }
  return next;
}

export function subscribeConsolePreferences(
  listener: (prefs: ConsolePreferences) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleCustom = (ev: Event) => {
    const customEv = ev as CustomEvent<ConsolePreferences>;
    if (customEv.detail) {
      listener(sanitizeConsolePreferences(customEv.detail));
    }
  };
  const handleStorage = (ev: StorageEvent) => {
    if (ev.key === CONSOLE_PREFS_STORAGE_KEY) {
      listener(loadConsolePreferences());
    }
  };
  window.addEventListener(CONSOLE_PREFS_EVENT_NAME, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(CONSOLE_PREFS_EVENT_NAME, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}
