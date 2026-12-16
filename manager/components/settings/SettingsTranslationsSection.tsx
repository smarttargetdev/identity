/**
 * File: SettingsTranslationsSection.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Tela de configuração das traduções JSON com chave somente leitura, combo de idioma com bandeira e edição da frase traduzida.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Languages, RefreshCw, RotateCcw, Save, Search } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import {
  AppLocale,
  PRIMARY_LOCALE,
  SUPPORTED_LOCALES,
  applyRuntimeTranslations,
  getAllRuntimeDictionaries,
} from '../../libraries/I18n';
import { LanguageCombo } from '../LanguageCombo';

interface SettingsTranslationsSectionProps {
  token: string;
  onNotify: (msg: string) => void;
}

interface I18nApiResponse {
  primaryLocale: string;
  locales: string[];
  translations: Record<AppLocale, Record<string, string>>;
  updatedCount?: number;
  error?: string;
}

const PAGE_SIZE = 50;

function cloneDictionaries(
  source: Record<AppLocale, Record<string, string>>
): Record<AppLocale, Record<string, string>> {
  return {
    [AppLocale.EN_US]: { ...(source[AppLocale.EN_US] || {}) },
    [AppLocale.PT_BR]: { ...(source[AppLocale.PT_BR] || {}) },
    [AppLocale.FR_FR]: { ...(source[AppLocale.FR_FR] || {}) },
    [AppLocale.IT_IT]: { ...(source[AppLocale.IT_IT] || {}) },
    [AppLocale.ES_ES]: { ...(source[AppLocale.ES_ES] || {}) },
    [AppLocale.DE_DE]: { ...(source[AppLocale.DE_DE] || {}) },
  };
}

export const SettingsTranslationsSection: React.FC<SettingsTranslationsSectionProps> = ({
  token,
  onNotify,
}) => {
  const { t } = useLocale();
  const [savedDicts, setSavedDicts] = useState<Record<AppLocale, Record<string, string>>>(() =>
    cloneDictionaries(getAllRuntimeDictionaries())
  );
  const [draftDicts, setDraftDicts] = useState<Record<AppLocale, Record<string, string>>>(() =>
    cloneDictionaries(getAllRuntimeDictionaries())
  );
  const [rowLocales, setRowLocales] = useState<Record<string, AppLocale>>({});
  const [bulkLocale, setBulkLocale] = useState<AppLocale>(PRIMARY_LOCALE);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadTranslations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/i18n', { cache: 'no-store' });
      const data = (await res.json()) as I18nApiResponse;
      if (!res.ok || !data.translations) {
        throw new Error(data.error || t('translations.errLoad'));
      }
      const nextSaved = cloneDictionaries(data.translations);
      setSavedDicts(nextSaved);
      setDraftDicts(cloneDictionaries(nextSaved));
      applyRuntimeTranslations(nextSaved);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('translations.errLoad'));
    } finally {
      setLoading(false);
    }
  }, [onNotify, t]);

  useEffect(() => {
    void loadTranslations();
  }, [loadTranslations]);

  const allKeys = useMemo(() => {
    return Object.keys(savedDicts[PRIMARY_LOCALE] || {});
  }, [savedDicts]);

  const filteredKeys = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allKeys;
    return allKeys.filter((key) => {
      if (key.toLowerCase().includes(q)) return true;
      for (const loc of SUPPORTED_LOCALES) {
        const val = draftDicts[loc]?.[key] ?? '';
        if (val.toLowerCase().includes(q)) return true;
      }
      return false;
    });
  }, [allKeys, draftDicts, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredKeys.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);

  useEffect(() => {
    setPage(0);
  }, [searchQuery]);

  const visibleKeys = useMemo(() => {
    const start = safePage * PAGE_SIZE;
    return filteredKeys.slice(start, start + PAGE_SIZE);
  }, [filteredKeys, safePage]);

  const dirtyUpdates = useMemo(() => {
    const updates: Array<{ key: string; locale: AppLocale; value: string }> = [];
    for (const loc of SUPPORTED_LOCALES) {
      const savedMap = savedDicts[loc] || {};
      const draftMap = draftDicts[loc] || {};
      for (const key of allKeys) {
        const savedVal = savedMap[key] ?? '';
        const draftVal = draftMap[key] ?? '';
        if (draftVal !== savedVal) {
          updates.push({ key, locale: loc, value: draftVal });
        }
      }
    }
    return updates;
  }, [allKeys, draftDicts, savedDicts]);

  const handleBulkLocaleChange = (nextLocale: AppLocale) => {
    setBulkLocale(nextLocale);
    setRowLocales({});
  };

  const handleRowLocaleChange = (key: string, nextLocale: AppLocale) => {
    setRowLocales((prev) => ({
      ...prev,
      [key]: nextLocale,
    }));
  };

  const handlePhraseChange = (key: string, loc: AppLocale, value: string) => {
    setDraftDicts((prev) => ({
      ...prev,
      [loc]: {
        ...prev[loc],
        [key]: value,
      },
    }));
  };

  const handleDiscard = () => {
    setDraftDicts(cloneDictionaries(savedDicts));
  };

  const handleSave = async () => {
    if (dirtyUpdates.length === 0) {
      onNotify(t('translations.notifyNoChanges'));
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/i18n', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ updates: dirtyUpdates }),
      });
      const data = (await res.json()) as I18nApiResponse;
      if (!res.ok || !data.translations) {
        throw new Error(data.error || t('translations.errSave'));
      }
      const nextSaved = cloneDictionaries(data.translations);
      setSavedDicts(nextSaved);
      setDraftDicts(cloneDictionaries(nextSaved));
      applyRuntimeTranslations(nextSaved);
      onNotify(t('translations.notifySaved', { count: data.updatedCount ?? dirtyUpdates.length }));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('translations.errSave'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <Languages className="w-4 h-4 text-[#F6821F] shrink-0" />
              <h2 className="font-display text-sm font-semibold text-white">
                {t('translations.title')}
              </h2>
              <span className="px-2 py-0.5 text-[11px] font-mono rounded bg-[#F6821F]/15 text-[#F6821F] border border-[#F6821F]/30">
                {t('translations.primaryBadge')}
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-3xl">
              {t('translations.description')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {dirtyUpdates.length > 0 && (
              <>
                <span className="px-2.5 py-1 text-[11px] font-mono tabular-nums rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  {t('translations.modifiedCount', { count: dirtyUpdates.length })}
                </span>
                <button
                  type="button"
                  onClick={handleDiscard}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs text-slate-300 hover:text-white border border-slate-700 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('translations.discardBtn')}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void loadTranslations()}
              disabled={loading || saving}
              className="flex items-center gap-1.5 px-3 py-2 text-xs text-slate-200 hover:text-white bg-[#090D16] border border-slate-700/80 rounded-md transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{t('translations.reloadBtn')}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={loading || saving || dirtyUpdates.length === 0}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] disabled:opacity-50 text-slate-950 rounded-md transition-colors cursor-pointer"
            >
              <Save className={`w-3.5 h-3.5 ${saving ? 'animate-pulse' : ''}`} />
              <span>{saving ? t('translations.savingBtn') : t('translations.saveBtn')}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('translations.searchPlaceholder')}
              className="w-full bg-[#090D16] border border-slate-700/80 rounded-md pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {t('translations.countShown', { shown: filteredKeys.length, total: allKeys.length })}
            </span>
            <div className="flex items-center gap-2 pl-3 border-l border-slate-800">
              <span className="text-xs text-slate-400">{t('translations.bulkLangLabel')}:</span>
              <LanguageCombo
                value={bulkLocale}
                onChange={handleBulkLocaleChange}
                align="right"
                ariaLabel={t('translations.bulkLangLabel')}
              />
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-8 text-center text-xs text-slate-500">
          {t('translations.loading')}
        </div>
      ) : filteredKeys.length === 0 ? (
        <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-8 text-center text-xs text-slate-500">
          {t('translations.emptySearch')}
        </div>
      ) : (
        <div className="bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-800/90 bg-[#090D16]/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4 w-[36%] min-w-[240px]">
                    {t('translations.keyColumn')}
                  </th>
                  <th className="py-3 px-4 w-[64%] min-w-[360px]">
                    {t('translations.valueColumn')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {visibleKeys.map((key) => {
                  const rowLocale = rowLocales[key] ?? bulkLocale;
                  const draftValue = draftDicts[rowLocale]?.[key] ?? '';
                  const savedValue = savedDicts[rowLocale]?.[key] ?? '';
                  const primaryNeutralPhrase = draftDicts[PRIMARY_LOCALE]?.[key] ?? '';
                  const isRowDirty = draftValue !== savedValue;

                  return (
                    <tr
                      key={key}
                      className="hover:bg-slate-800/20 transition-colors align-top"
                    >
                      <td className="py-2.5 px-4">
                        <div className="space-y-1">
                          <input
                            type="text"
                            readOnly
                            value={key}
                            aria-label={key}
                            className="w-full bg-[#090D16]/70 border border-slate-800/90 rounded-md px-3 py-2 text-xs font-mono text-slate-300 cursor-default select-all focus:outline-none"
                          />
                          {rowLocale !== PRIMARY_LOCALE && primaryNeutralPhrase && (
                            <p className="text-[11px] text-slate-500 px-1 truncate" title={primaryNeutralPhrase}>
                              <span className="font-mono text-slate-400">{t('translations.neutralRefLabel')}:</span>{' '}
                              {primaryNeutralPhrase}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <LanguageCombo
                            value={rowLocale}
                            onChange={(nextLoc) => handleRowLocaleChange(key, nextLoc)}
                            align="left"
                            ariaLabel={t('translations.rowLanguageAria', { key })}
                          />
                          <input
                            type="text"
                            value={draftValue}
                            onChange={(e) => handlePhraseChange(key, rowLocale, e.target.value)}
                            placeholder={t('translations.phrasePlaceholder')}
                            className={`flex-1 min-w-0 bg-[#090D16] border rounded-md px-3 py-2 text-xs text-white focus:outline-none transition-colors ${
                              isRowDirty
                                ? 'border-amber-500/80 focus:border-amber-400'
                                : 'border-slate-700/80 focus:border-[#F6821F]'
                            }`}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-800/90 bg-[#090D16]/50 text-xs text-slate-400">
              <span className="font-mono tabular-nums">
                {safePage * PAGE_SIZE + 1}–{Math.min((safePage + 1) * PAGE_SIZE, filteredKeys.length)} /{' '}
                {filteredKeys.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  aria-label="Previous page"
                  className="p-1.5 rounded border border-slate-700/80 bg-[#111827] text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 font-mono tabular-nums">
                  {safePage + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  aria-label="Next page"
                  className="p-1.5 rounded border border-slate-700/80 bg-[#111827] text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
