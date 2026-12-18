/**
 * File: TranslationsEditorLogic.ts
 * Kind: TypeScript
 * Container: /manager/libraries
 * Summary: Funções puras de manipulação de linhas por idioma e cálculo de alterações/remoções para o editor de traduções agrupado por chave.
 * Version: 1.0.0
 * Created: 2026-12-17
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import { AppLocale, PRIMARY_LOCALE, SUPPORTED_LOCALES } from './I18n';

export type LocaleDictionaries = Record<AppLocale, Record<string, string>>;

export function addLanguageRowToKey(
  currentRowLocales: readonly AppLocale[],
  key: string,
  draftDicts: LocaleDictionaries
): { nextRowLocales: AppLocale[]; addedLocale: AppLocale | null; nextDraftDicts: LocaleDictionaries } {
  const nextLocale = SUPPORTED_LOCALES.find((loc) => !currentRowLocales.includes(loc)) ?? null;
  if (!nextLocale) {
    return {
      nextRowLocales: [...currentRowLocales],
      addedLocale: null,
      nextDraftDicts: draftDicts,
    };
  }
  const existingVal = draftDicts[nextLocale]?.[key];
  const nextDraftDicts: LocaleDictionaries =
    typeof existingVal === 'string'
      ? draftDicts
      : {
          ...draftDicts,
          [nextLocale]: {
            ...draftDicts[nextLocale],
            [key]: '',
          },
        };
  return {
    nextRowLocales: [...currentRowLocales, nextLocale],
    addedLocale: nextLocale,
    nextDraftDicts,
  };
}

export function changeLanguageRowLocale(
  currentRowLocales: readonly AppLocale[],
  key: string,
  oldLoc: AppLocale,
  newLoc: AppLocale,
  draftDicts: LocaleDictionaries
): { nextRowLocales: AppLocale[]; nextDraftDicts: LocaleDictionaries } {
  if (oldLoc === newLoc || oldLoc === PRIMARY_LOCALE || currentRowLocales.includes(newLoc)) {
    return { nextRowLocales: [...currentRowLocales], nextDraftDicts: draftDicts };
  }
  const nextRowLocales = currentRowLocales.map((loc) => (loc === oldLoc ? newLoc : loc));
  const previousText = draftDicts[oldLoc]?.[key] ?? '';
  const targetHasValue = typeof draftDicts[newLoc]?.[key] === 'string' && draftDicts[newLoc][key] !== '';

  const nextOldDict = { ...draftDicts[oldLoc] };
  delete nextOldDict[key];

  const nextNewDict = {
    ...draftDicts[newLoc],
    [key]: targetHasValue ? draftDicts[newLoc][key] : previousText,
  };

  return {
    nextRowLocales,
    nextDraftDicts: {
      ...draftDicts,
      [oldLoc]: nextOldDict,
      [newLoc]: nextNewDict,
    },
  };
}

export function removeLanguageRowFromKey(
  currentRowLocales: readonly AppLocale[],
  key: string,
  targetLoc: AppLocale,
  draftDicts: LocaleDictionaries
): { nextRowLocales: AppLocale[]; nextDraftDicts: LocaleDictionaries } {
  if (targetLoc === PRIMARY_LOCALE || currentRowLocales.length <= 1) {
    return { nextRowLocales: [...currentRowLocales], nextDraftDicts: draftDicts };
  }
  const nextRowLocales = currentRowLocales.filter((loc) => loc !== targetLoc);
  const nextTargetDict = { ...draftDicts[targetLoc] };
  delete nextTargetDict[key];
  return {
    nextRowLocales,
    nextDraftDicts: {
      ...draftDicts,
      [targetLoc]: nextTargetDict,
    },
  };
}

export function computeTranslationDiff(params: {
  allKeys: readonly string[];
  savedKeyLocales: Record<string, AppLocale[]>;
  draftKeyLocales: Record<string, AppLocale[]>;
  savedDicts: LocaleDictionaries;
  draftDicts: LocaleDictionaries;
}): {
  updates: Array<{ key: string; locale: AppLocale; value: string }>;
  removals: Array<{ key: string; locale: AppLocale }>;
} {
  const { allKeys, savedKeyLocales, draftKeyLocales, savedDicts, draftDicts } = params;
  const updates: Array<{ key: string; locale: AppLocale; value: string }> = [];
  const removals: Array<{ key: string; locale: AppLocale }> = [];

  for (const key of allKeys) {
    const savedLocs = savedKeyLocales[key] || [...SUPPORTED_LOCALES];
    const draftLocs = draftKeyLocales[key] || savedLocs;

    for (const loc of draftLocs) {
      const wasSaved = savedLocs.includes(loc);
      const savedVal = savedDicts[loc]?.[key] ?? '';
      const draftVal = draftDicts[loc]?.[key] ?? '';
      if (!wasSaved || draftVal !== savedVal) {
        updates.push({ key, locale: loc, value: draftVal });
      }
    }

    for (const loc of savedLocs) {
      if (loc !== PRIMARY_LOCALE && !draftLocs.includes(loc)) {
        removals.push({ key, locale: loc });
      }
    }
  }

  return { updates, removals };
}
