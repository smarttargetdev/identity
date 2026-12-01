/**
 * File: UseLocale.ts
 * Kind: TypeScript React Hook
 * Container: /manager/hooks
 * Summary: Hook de gerenciamento de idioma (pt-BR, en-US, fr-FR, it-IT, es-ES, de-DE) sincronizado com document.documentElement.lang e localStorage.
 * Version: 1.1.0
 * Created: 2026-11-28
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import { useCallback, useEffect, useState } from 'react';
import {
  AppLocale,
  formatDurationHuman,
  isValidLocale,
  translate,
  translateEnvironment,
  type I18nKey,
} from '../libraries/I18n';
import type { ExecutionEnvironment } from '../domains/Identity';

export const LOCALE_STORAGE_KEY = 'idp_locale_v1';
const LEGACY_LOCALE_STORAGE_KEY = 'isg_locale_v1';
const LOCALE_EVENT_NAME = 'idp-locale-change';

export function getStoredLocale(): AppLocale {
  if (typeof window === 'undefined') return AppLocale.PT_BR;
  try {
    const saved =
      localStorage.getItem(LOCALE_STORAGE_KEY) ?? localStorage.getItem(LEGACY_LOCALE_STORAGE_KEY);
    if (isValidLocale(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }
  const htmlLang = document.documentElement.lang;
  return isValidLocale(htmlLang) ? htmlLang : AppLocale.PT_BR;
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
      if (isValidLocale(customEv.detail)) {
        setLocaleState(customEv.detail);
      }
    };

    const handleStorage = (ev: StorageEvent) => {
      if (
        (ev.key === LOCALE_STORAGE_KEY || ev.key === LEGACY_LOCALE_STORAGE_KEY) &&
        isValidLocale(ev.newValue)
      ) {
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
    setLocale(locale === AppLocale.PT_BR ? AppLocale.EN_US : AppLocale.PT_BR);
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
    (env: ExecutionEnvironment | number | string | null | undefined) => translateEnvironment(env, locale),
    [locale]
  );

  return {
    locale,
    isPortuguese: locale === AppLocale.PT_BR,
    isEnglish: locale === AppLocale.EN_US,
    setLocale,
    toggleLocale,
    t,
    formatDuration,
    formatEnvironment,
  };
}
