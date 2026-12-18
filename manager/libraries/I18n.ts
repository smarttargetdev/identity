/**
 * File: I18n.ts
 * Kind: TypeScript
 * Container: /manager/libraries
 * Summary: Carregamento do dicionário JSON unificado /locales/Translations.json (en-US primário/neutro, pt-BR, fr-FR, it-IT, es-ES, de-DE) com hidratação e atualização dinâmica.
 * Version: 4.0.0
 * Created: 2026-11-28
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import translationsJson from '../../locales/Translations.json';
import {
  ExecutionEnvironment,
  parseExecutionEnvironment,
} from '../domains/Identity';

export enum AppLocale {
  EN_US = 'en-US',
  PT_BR = 'pt-BR',
  FR_FR = 'fr-FR',
  IT_IT = 'it-IT',
  ES_ES = 'es-ES',
  DE_DE = 'de-DE',
}

export const PRIMARY_LOCALE = AppLocale.EN_US;

export const SUPPORTED_LOCALES: readonly AppLocale[] = [
  AppLocale.EN_US,
  AppLocale.PT_BR,
  AppLocale.FR_FR,
  AppLocale.IT_IT,
  AppLocale.ES_ES,
  AppLocale.DE_DE,
];

export function isValidLocale(value: unknown): value is AppLocale {
  return (
    value === AppLocale.EN_US ||
    value === AppLocale.PT_BR ||
    value === AppLocale.FR_FR ||
    value === AppLocale.IT_IT ||
    value === AppLocale.ES_ES ||
    value === AppLocale.DE_DE
  );
}

export type I18nKey = keyof typeof translationsJson;

const runtimeDictionaries: Record<AppLocale, Record<string, string>> = {
  [AppLocale.EN_US]: {},
  [AppLocale.PT_BR]: {},
  [AppLocale.FR_FR]: {},
  [AppLocale.IT_IT]: {},
  [AppLocale.ES_ES]: {},
  [AppLocale.DE_DE]: {},
};

const runtimeKeyLocales: Record<string, AppLocale[]> = {};

for (const [key, entry] of Object.entries(translationsJson as Record<string, Record<string, unknown>>)) {
  if (!entry || typeof entry !== 'object') continue;
  const localesForKey: AppLocale[] = [];
  for (const loc of SUPPORTED_LOCALES) {
    const val = entry[loc];
    if (typeof val === 'string') {
      runtimeDictionaries[loc][key] = val;
      localesForKey.push(loc);
    }
  }
  runtimeKeyLocales[key] = localesForKey.length > 0 ? localesForKey : [...SUPPORTED_LOCALES];
}

export const I18N_DICTIONARIES: Record<AppLocale, Record<string, string>> = runtimeDictionaries;

const i18nListeners = new Set<() => void>();
let i18nRevision = 0;

export function getI18nRevision(): number {
  return i18nRevision;
}

export function subscribeI18n(listener: () => void): () => void {
  i18nListeners.add(listener);
  return () => {
    i18nListeners.delete(listener);
  };
}

function notifyI18nChanged(): void {
  i18nRevision += 1;
  for (const listener of i18nListeners) {
    listener();
  }
}

export function applyRuntimeEntries(
  entries: Record<string, Partial<Record<string, string>>>
): void {
  let changed = false;
  for (const [key, entry] of Object.entries(entries)) {
    if (!entry || typeof entry !== 'object') continue;
    const localesForKey: AppLocale[] = [];
    for (const loc of SUPPORTED_LOCALES) {
      const val = entry[loc];
      if (typeof val === 'string') {
        localesForKey.push(loc);
        if (runtimeDictionaries[loc][key] !== val) {
          runtimeDictionaries[loc][key] = val;
          changed = true;
        }
      }
    }
    if (localesForKey.length > 0) {
      runtimeKeyLocales[key] = localesForKey;
    }
  }
  if (changed) {
    notifyI18nChanged();
  }
}

export function applyRuntimeTranslations(
  translations: Partial<Record<string, Record<string, string>>>
): void {
  let changed = false;
  for (const loc of SUPPORTED_LOCALES) {
    const incoming = translations[loc];
    if (!incoming || typeof incoming !== 'object') continue;
    const current = runtimeDictionaries[loc];
    for (const [key, val] of Object.entries(incoming)) {
      if (typeof val === 'string' && current[key] !== val) {
        current[key] = val;
        changed = true;
      }
    }
  }
  if (changed) {
    notifyI18nChanged();
  }
}

export function getAllRuntimeDictionaries(): Record<AppLocale, Record<string, string>> {
  return {
    [AppLocale.EN_US]: { ...runtimeDictionaries[AppLocale.EN_US] },
    [AppLocale.PT_BR]: { ...runtimeDictionaries[AppLocale.PT_BR] },
    [AppLocale.FR_FR]: { ...runtimeDictionaries[AppLocale.FR_FR] },
    [AppLocale.IT_IT]: { ...runtimeDictionaries[AppLocale.IT_IT] },
    [AppLocale.ES_ES]: { ...runtimeDictionaries[AppLocale.ES_ES] },
    [AppLocale.DE_DE]: { ...runtimeDictionaries[AppLocale.DE_DE] },
  };
}

export function getAllRuntimeKeyLocales(): Record<string, AppLocale[]> {
  const result: Record<string, AppLocale[]> = {};
  for (const [key, locs] of Object.entries(runtimeKeyLocales)) {
    result[key] = [...locs];
  }
  return result;
}

let serverSyncInFlight: Promise<void> | null = null;

export async function refreshTranslationsFromServer(): Promise<Record<AppLocale, Record<string, string>>> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return getAllRuntimeDictionaries();
  }
  if (!serverSyncInFlight) {
    serverSyncInFlight = fetch('/api/i18n', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return;
        const payload = (await res.json()) as {
          entries?: Record<string, Partial<Record<string, string>>>;
          translations?: Partial<Record<string, Record<string, string>>>;
        };
        if (payload?.entries) {
          applyRuntimeEntries(payload.entries);
        } else if (payload?.translations) {
          applyRuntimeTranslations(payload.translations);
        }
      })
      .catch(() => {
        // Fallback silently to bundled JSON dictionary
      })
      .finally(() => {
        serverSyncInFlight = null;
      });
  }
  await serverSyncInFlight;
  return getAllRuntimeDictionaries();
}

if (typeof window !== 'undefined') {
  void refreshTranslationsFromServer();
}

export function translate(
  locale: AppLocale,
  key: I18nKey,
  params?: Record<string, string | number>
): string {
  const dict = runtimeDictionaries[locale] ?? runtimeDictionaries[PRIMARY_LOCALE];
  const primaryDict = runtimeDictionaries[PRIMARY_LOCALE];
  const bundledFallback = (translationsJson as Record<string, Record<string, string>>)[key]?.[PRIMARY_LOCALE];
  let template = dict[key] ?? primaryDict[key] ?? bundledFallback ?? key;
  if (params) {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      template = template.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), String(paramValue));
    }
  }
  return template;
}

const ENVIRONMENT_LOCALE_KEYS: Record<ExecutionEnvironment, I18nKey> = {
  [ExecutionEnvironment.DEVELOPMENT]: 'env.development',
  [ExecutionEnvironment.STAGING]: 'env.staging',
  [ExecutionEnvironment.PRODUCTION]: 'env.production',
};

export function translateEnvironment(
  env: ExecutionEnvironment | number | string | null | undefined,
  locale: AppLocale
): string {
  if (env === null || env === undefined || env === '') return '';
  const parsed = parseExecutionEnvironment(env);
  const envKey = ENVIRONMENT_LOCALE_KEYS[parsed];
  return envKey ? translate(locale, envKey) : String(env);
}

export function formatDurationHuman(seconds: number, locale: AppLocale): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return translate(locale, 'duration.disabled');
  }
  if (seconds < 60) {
    return `${seconds}s`;
  }
  if (seconds < 3600) {
    const mins = Math.floor(seconds / 60);
    const rem = seconds % 60;
    const human = rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
    return `${human} · ${seconds}s`;
  }
  if (seconds < 86400) {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const human = mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
    return `${human} · ${seconds}s`;
  }
  const days = Math.floor(seconds / 86400);
  const hrs = Math.floor((seconds % 86400) / 3600);
  const human = hrs > 0 ? `${days}d ${hrs}h` : `${days}d`;
  return `${human} · ${seconds}s`;
}
