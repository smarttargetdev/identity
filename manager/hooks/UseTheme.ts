/**
 * File: UseTheme.ts
 * Kind: TypeScript React Hook
 * Container: /manager/hooks
 * Summary: Hook de gerenciamento de tema claro/escuro/sistema sincronizado com a classe raiz do documento e localStorage.
 * Version: 1.0.0
 * Created: 2026-11-28
 * Modified: 2026-11-28
 * Developer: Osvandir Júnior
 */

import { useCallback, useEffect, useState } from 'react';

export enum ThemeMode {
  LIGHT = 'light',
  DARK = 'dark',
  SYSTEM = 'system',
}

export enum ResolvedThemeMode {
  LIGHT = 'light',
  DARK = 'dark',
}

export const THEME_STORAGE_KEY = 'idp_theme_mode_v1';
const LEGACY_THEME_STORAGE_KEY = 'isg_theme_mode_v1';
const THEME_EVENT_NAME = 'idp-theme-change';

function isValidThemeMode(val: string | null): val is ThemeMode {
  return val === ThemeMode.LIGHT || val === ThemeMode.DARK || val === ThemeMode.SYSTEM;
}

export function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function resolveThemeMode(theme: ThemeMode): ResolvedThemeMode {
  if (theme === ThemeMode.SYSTEM) {
    return getSystemPrefersDark() ? ResolvedThemeMode.DARK : ResolvedThemeMode.LIGHT;
  }
  return theme === ThemeMode.LIGHT ? ResolvedThemeMode.LIGHT : ResolvedThemeMode.DARK;
}

export function getStoredTheme(): ThemeMode {
  if (typeof window === 'undefined') return ThemeMode.DARK;
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY) ?? localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
    if (isValidThemeMode(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }
  return document.documentElement.classList.contains('light') ? ThemeMode.LIGHT : ThemeMode.DARK;
}

export function applyThemeToRoot(theme: ThemeMode): ResolvedThemeMode {
  const resolved = resolveThemeMode(theme);
  if (typeof document === 'undefined') return resolved;
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === ResolvedThemeMode.DARK);
  root.classList.toggle('light', resolved === ResolvedThemeMode.LIGHT);
  root.style.colorScheme = resolved;
  return resolved;
}

export function initTheme(): ThemeMode {
  const initial = getStoredTheme();
  applyThemeToRoot(initial);
  return initial;
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(() => getStoredTheme());
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedThemeMode>(() => resolveThemeMode(getStoredTheme()));

  useEffect(() => {
    setResolvedTheme(applyThemeToRoot(theme));

    if (theme !== ThemeMode.SYSTEM || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = () => {
      setResolvedTheme(applyThemeToRoot(ThemeMode.SYSTEM));
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleSystemChange);
      return () => mediaQuery.removeEventListener('change', handleSystemChange);
    }
    mediaQuery.addListener(handleSystemChange);
    return () => mediaQuery.removeListener(handleSystemChange);
  }, [theme]);

  useEffect(() => {
    const handleThemeEvent = (ev: Event) => {
      const customEv = ev as CustomEvent<ThemeMode>;
      if (isValidThemeMode(customEv.detail)) {
        setThemeState(customEv.detail);
      }
    };

    const handleStorage = (ev: StorageEvent) => {
      if (
        (ev.key === THEME_STORAGE_KEY || ev.key === LEGACY_THEME_STORAGE_KEY) &&
        isValidThemeMode(ev.newValue)
      ) {
        setThemeState(ev.newValue);
        setResolvedTheme(applyThemeToRoot(ev.newValue));
      }
    };

    window.addEventListener(THEME_EVENT_NAME, handleThemeEvent);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(THEME_EVENT_NAME, handleThemeEvent);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    setThemeState(nextTheme);
    setResolvedTheme(applyThemeToRoot(nextTheme));
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage write errors
    }
    window.dispatchEvent(new CustomEvent<ThemeMode>(THEME_EVENT_NAME, { detail: nextTheme }));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === ResolvedThemeMode.DARK ? ThemeMode.LIGHT : ThemeMode.DARK);
  }, [resolvedTheme, setTheme]);

  return {
    theme,
    resolvedTheme,
    isDark: resolvedTheme === ResolvedThemeMode.DARK,
    setTheme,
    toggleTheme,
  };
}
