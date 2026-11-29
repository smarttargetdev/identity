/**
 * File: UseLocale.ts
 * Kind: TypeScript React Hook
 * Container: /manager/hooks
 * Summary: Hook de gerenciamento de idioma (pt-BR / en-US) sincronizado com document.documentElement.lang e localStorage.
 * Version: 1.0.0
 * Created: 2026-11-28
 * Modified: 2026-11-28
 * Developer: Osvandir Júnior
 */

import { useCallback, useEffect, useState } from 'react';
import {
  formatDurationHuman,
  translate,
  translateEnvironment,
  type AppLocale,
  type I18nKey,
} from '../libraries/I18n';

export const LOCALE_STORAGE_KEY = 'idp_locale_v1';
const LEGACY_LOCALE_STORAGE_KEY = 'isg_locale_v1';
const LOCALE_EVENT_NAME = 'idp-locale-change';

export function getStoredLocale(): AppLocale {
  if (typeof window === 'undefined') return 'pt-BR';
  try {
    const saved =
      localStorage.getItem(LOCALE_STORAGE_KEY) ?? localStorage.getItem(LEGACY_LOCALE_STORAGE_KEY);
    if (saved === 'pt-BR' || saved === 'en-US') {
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }
  return document.documentElement.lang === 'en-US' ? 'en-US' : 'pt-BR';
}

export function applyLocaleToRoot(locale: AppLocale): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale;
}

export function initLocale(): AppLocale {
  const initial = getStoredLocale();
  applyLocaleToRoot(initial);
  return initial;
}

export function useLocale() {
  const [locale, setLocaleState] = useState<AppLocale>(() => getStoredLocale());

  useEffect(() => {
    applyLocaleToRoot(locale);
  }, [locale]);

  useEffect(() => {
    const handleLocaleEvent = (ev: Event) => {
      const customEv = ev as CustomEvent<AppLocale>;
      if (customEv.detail === 'pt-BR' || customEv.detail === 'en-US') {
        setLocaleState(customEv.detail);
      }
    };

    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === LOCALE_STORAGE_KEY && (ev.newValue === 'pt-BR' || ev.newValue === 'en-US')) {
        setLocaleState(ev.newValue);
        applyLocaleToRoot(ev.newValue);
      }
    };

    window.addEventListener(LOCALE_EVENT_NAME, handleLocaleEvent);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(LOCALE_EVENT_NAME, handleLocaleEvent);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setLocale = useCallback((nextLocale: AppLocale) => {
    setLocaleState(nextLocale);
    applyLocaleToRoot(nextLocale);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale);
    } catch {
      // Ignore storage write errors
    }
    window.dispatchEvent(new CustomEvent<AppLocale>(LOCALE_EVENT_NAME, { detail: nextLocale }));
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === 'pt-BR' ? 'en-US' : 'pt-BR');
  }, [locale, setLocale]);

  const t = useCallback(
    (key: I18nKey, params?: Record<string, string | number>) => translate(locale, key, params),
    [locale]
  );

  const formatDuration = useCallback(
    (seconds: number) => formatDurationHuman(seconds, locale),
    [locale]
  );

  const formatEnvironment = useCallback(
    (env: string | null | undefined) => translateEnvironment(env, locale),
    [locale]
  );

  return {
    locale,
    isPortuguese: locale === 'pt-BR',
    isEnglish: locale === 'en-US',
    setLocale,
    toggleLocale,
    t,
    formatDuration,
    formatEnvironment,
  };
}
