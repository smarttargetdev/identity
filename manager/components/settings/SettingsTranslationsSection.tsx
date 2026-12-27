/**
 * File: SettingsTranslationsSection.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Tela de configuração das traduções do JSON unificado (/locales/Translations.json) agrupada por contexto de menu, Compartilhado e Geral.
 * Version: 3.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  FolderOpen,
  Languages,
  Layers,
  Menu,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
} from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import {
  AppLocale,
  PRIMARY_LOCALE,
  SUPPORTED_LOCALES,
  applyRuntimeEntries,
  applyRuntimeTranslations,
  getAllRuntimeDictionaries,
  getAllRuntimeKeyLocales,
  isValidLocale,
  type I18nKey,
} from '../../libraries/I18n';
import {
  addLanguageRowToKey,
  changeLanguageRowLocale,
  computeTranslationDiff,
  removeLanguageRowFromKey,
} from '../../libraries/TranslationsEditorLogic';
import { TranslationKeyGroup } from './TranslationKeyGroup';
import { InfoTooltip, TooltipAlign } from '../InfoTooltip';

interface SettingsTranslationsSectionProps {
  token: string;
  onNotify: (msg: string) => void;
}

interface I18nApiResponse {
  primaryLocale: string;
  locales: string[];
  entries?: Record<string, Partial<Record<string, string>>>;
  translations: Record<AppLocale, Record<string, string>>;
  keyContexts?: Record<string, string>;
  updatedCount?: number;
  error?: string;
}

const CONTEXT_ORDER: readonly string[] = [
  'shared',
  'general',
  'shell',
  'login',
  'token',
  'overview',
  'systems',
  'users',
  'devices',
  'services',
  'rbac',
  'audit',
  'settings',
  'settings_env',
  'settings_authority',
  'settings_infra',
  'settings_auth',
  'settings_edge',
  'settings_compliance',
  'settings_errors',
  'settings_translations',
  'pki',
  'idps',
  'graphql',
  'workspace',
  'calendar',
  'gmail',
  'forms',
  'contacts',
  'picker',
  'sheets',
  'tasks',
  'chat',
  'keep',
  'profile_compliance',
];

const CONTEXT_LABEL_KEYS: Record<string, I18nKey> = {
  shared: 'translations.contextShared',
  general: 'translations.contextGeneral',
  shell: 'translations.ctx.shell',
  login: 'translations.ctx.login',
  token: 'translations.ctx.token',
  overview: 'translations.ctx.overview',
  systems: 'translations.ctx.systems',
  users: 'translations.ctx.users',
  devices: 'translations.ctx.devices',
  services: 'translations.ctx.services',
  rbac: 'translations.ctx.rbac',
  audit: 'translations.ctx.audit',
  settings: 'translations.ctx.settings',
  settings_env: 'translations.ctx.settingsEnv',
  settings_authority: 'translations.ctx.settingsAuthority',
  settings_infra: 'translations.ctx.settingsInfra',
  settings_auth: 'translations.ctx.settingsAuth',
  settings_edge: 'translations.ctx.settingsEdge',
  settings_compliance: 'translations.ctx.settingsCompliance',
  settings_errors: 'translations.ctx.settingsErrors',
  settings_translations: 'translations.ctx.settingsTranslations',
  pki: 'translations.ctx.pki',
  idps: 'translations.ctx.idps',
  graphql: 'translations.ctx.graphql',
  workspace: 'translations.ctx.workspace',
  calendar: 'translations.ctx.calendar',
  gmail: 'translations.ctx.gmail',
  forms: 'translations.ctx.forms',
  contacts: 'translations.ctx.contacts',
  picker: 'translations.ctx.picker',
  sheets: 'translations.ctx.sheets',
  tasks: 'translations.ctx.tasks',
  chat: 'translations.ctx.chat',
  keep: 'translations.ctx.keep',
  profile_compliance: 'translations.ctx.profileCompliance',
};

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

function entriesToDictionaries(
  entries: Record<string, Partial<Record<string, string>>>
): {
  dicts: Record<AppLocale, Record<string, string>>;
  keyLocales: Record<string, AppLocale[]>;
  orderedKeys: string[];
} {
  const dicts: Record<AppLocale, Record<string, string>> = {
    [AppLocale.EN_US]: {},
    [AppLocale.PT_BR]: {},
    [AppLocale.FR_FR]: {},
    [AppLocale.IT_IT]: {},
    [AppLocale.ES_ES]: {},
    [AppLocale.DE_DE]: {},
  };
  const keyLocales: Record<string, AppLocale[]> = {};
  const orderedKeys = Object.keys(entries);

  for (const key of orderedKeys) {
    const locMap = entries[key];
    if (!locMap || typeof locMap !== 'object') continue;
    const presentLocales: AppLocale[] = [];
    for (const loc of Object.keys(locMap)) {
      if (isValidLocale(loc) && typeof locMap[loc] === 'string') {
        dicts[loc][key] = locMap[loc] as string;
        presentLocales.push(loc);
      }
    }
    keyLocales[key] = presentLocales.length > 0 ? presentLocales : [...SUPPORTED_LOCALES];
  }

  return { dicts, keyLocales, orderedKeys };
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
  const [savedKeyLocales, setSavedKeyLocales] = useState<Record<string, AppLocale[]>>(() =>
    getAllRuntimeKeyLocales()
  );
  const [draftKeyLocales, setDraftKeyLocales] = useState<Record<string, AppLocale[]>>(() =>
    getAllRuntimeKeyLocales()
  );
  const [orderedKeys, setOrderedKeys] = useState<string[]>(() =>
    Object.keys(getAllRuntimeDictionaries()[PRIMARY_LOCALE] || {})
  );
  const [keyContexts, setKeyContexts] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedContext, setSelectedContext] = useState<string>('all');
  const [expandedContexts, setExpandedContexts] = useState<Set<string>>(() => new Set(['shared']));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadTranslations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/i18n', { cache: 'no-store' });
      const data = (await res.json()) as I18nApiResponse;
      if (!res.ok || (!data.entries && !data.translations)) {
        throw new Error(data.error || t('translations.errLoad'));
      }

      if (data.keyContexts && typeof data.keyContexts === 'object') {
        setKeyContexts(data.keyContexts);
      }

      if (data.entries) {
        const parsed = entriesToDictionaries(data.entries);
        setSavedDicts(parsed.dicts);
        setDraftDicts(cloneDictionaries(parsed.dicts));
        setSavedKeyLocales(parsed.keyLocales);
        setDraftKeyLocales(parsed.keyLocales);
        setOrderedKeys(parsed.orderedKeys);
        applyRuntimeEntries(data.entries);
      } else {
        const nextSaved = cloneDictionaries(data.translations);
        const keys = Object.keys(nextSaved[PRIMARY_LOCALE] || {});
        const nextKeyLocales: Record<string, AppLocale[]> = {};
        for (const key of keys) {
          const present = SUPPORTED_LOCALES.filter(
            (loc) => typeof nextSaved[loc]?.[key] === 'string'
          );
          nextKeyLocales[key] = present.length > 0 ? present : [...SUPPORTED_LOCALES];
        }
        setSavedDicts(nextSaved);
        setDraftDicts(cloneDictionaries(nextSaved));
        setSavedKeyLocales(nextKeyLocales);
        setDraftKeyLocales(nextKeyLocales);
        setOrderedKeys(keys);
        applyRuntimeTranslations(nextSaved);
      }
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
    return orderedKeys.length > 0 ? orderedKeys : Object.keys(savedDicts[PRIMARY_LOCALE] || {});
  }, [orderedKeys, savedDicts]);

  const resolveContextId = useCallback(
    (key: string): string => {
      return keyContexts[key] || 'general';
    },
    [keyContexts]
  );

  const getContextLabel = useCallback(
    (contextId: string): string => {
      const labelKey = CONTEXT_LABEL_KEYS[contextId];
      return labelKey ? t(labelKey) : contextId;
    },
    [t]
  );

  const availableContexts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const key of allKeys) {
      const ctx = resolveContextId(key);
      counts.set(ctx, (counts.get(ctx) || 0) + 1);
    }
    const orderedIds = Array.from(counts.keys()).sort((a, b) => {
      const idxA = CONTEXT_ORDER.indexOf(a);
      const idxB = CONTEXT_ORDER.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });
    return orderedIds.map((id) => ({
      id,
      label: getContextLabel(id),
      count: counts.get(id) || 0,
    }));
  }, [allKeys, getContextLabel, resolveContextId]);

  const filteredKeys = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allKeys.filter((key) => {
      if (selectedContext !== 'all' && resolveContextId(key) !== selectedContext) {
        return false;
      }
      if (!q) return true;
      if (key.toLowerCase().includes(q)) return true;
      if (getContextLabel(resolveContextId(key)).toLowerCase().includes(q)) return true;
      const locs = draftKeyLocales[key] || SUPPORTED_LOCALES;
      for (const loc of locs) {
        const val = draftDicts[loc]?.[key] ?? '';
        if (val.toLowerCase().includes(q)) return true;
      }
      return false;
    });
  }, [allKeys, draftDicts, draftKeyLocales, getContextLabel, resolveContextId, searchQuery, selectedContext]);

  const groupedSections = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const key of filteredKeys) {
      const ctx = resolveContextId(key);
      const bucket = groups.get(ctx);
      if (bucket) {
        bucket.push(key);
      } else {
        groups.set(ctx, [key]);
      }
    }

    const sortedContextIds = Array.from(groups.keys()).sort((a, b) => {
      const idxA = CONTEXT_ORDER.indexOf(a);
      const idxB = CONTEXT_ORDER.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });

    return sortedContextIds.map((contextId) => {
      const keys = groups.get(contextId) || [];
      let dirtyCount = 0;
      for (const key of keys) {
        const sLocs = savedKeyLocales[key] || [...SUPPORTED_LOCALES];
        const dLocs = draftKeyLocales[key] || sLocs;
        for (const loc of dLocs) {
          if (!sLocs.includes(loc) || (draftDicts[loc]?.[key] ?? '') !== (savedDicts[loc]?.[key] ?? '')) {
            dirtyCount += 1;
          }
        }
        for (const loc of sLocs) {
          if (loc !== PRIMARY_LOCALE && !dLocs.includes(loc)) {
            dirtyCount += 1;
          }
        }
      }
      return {
        contextId,
        label: getContextLabel(contextId),
        keys,
        dirtyCount,
      };
    });
  }, [draftDicts, draftKeyLocales, filteredKeys, getContextLabel, resolveContextId, savedDicts, savedKeyLocales]);

  const isAutoExpanded = Boolean(searchQuery.trim()) || selectedContext !== 'all';

  const diffPayload = useMemo(
    () =>
      computeTranslationDiff({
        allKeys,
        savedKeyLocales,
        draftKeyLocales,
        savedDicts,
        draftDicts,
      }),
    [allKeys, draftDicts, draftKeyLocales, savedDicts, savedKeyLocales]
  );

  const totalDirtyChanges = diffPayload.updates.length + diffPayload.removals.length;

  const handlePhraseChange = (key: string, loc: AppLocale, value: string) => {
    setDraftDicts((prev) => ({
      ...prev,
      [loc]: {
        ...prev[loc],
        [key]: value,
      },
    }));
  };

  const handleAddLanguageRow = (key: string) => {
    const current = draftKeyLocales[key] || savedKeyLocales[key] || [...SUPPORTED_LOCALES];
    const { nextRowLocales, nextDraftDicts } = addLanguageRowToKey(current, key, draftDicts);
    setDraftKeyLocales((prev) => ({ ...prev, [key]: nextRowLocales }));
    setDraftDicts(nextDraftDicts);
  };

  const handleChangeRowLocale = (key: string, oldLoc: AppLocale, newLoc: AppLocale) => {
    const current = draftKeyLocales[key] || savedKeyLocales[key] || [...SUPPORTED_LOCALES];
    const { nextRowLocales, nextDraftDicts } = changeLanguageRowLocale(
      current,
      key,
      oldLoc,
      newLoc,
      draftDicts
    );
    setDraftKeyLocales((prev) => ({ ...prev, [key]: nextRowLocales }));
    setDraftDicts(nextDraftDicts);
  };

  const handleRemoveLanguageRow = (key: string, loc: AppLocale) => {
    const current = draftKeyLocales[key] || savedKeyLocales[key] || [...SUPPORTED_LOCALES];
    const { nextRowLocales, nextDraftDicts } = removeLanguageRowFromKey(
      current,
      key,
      loc,
      draftDicts
    );
    setDraftKeyLocales((prev) => ({ ...prev, [key]: nextRowLocales }));
    setDraftDicts(nextDraftDicts);
  };

  const handleDiscard = () => {
    setDraftDicts(cloneDictionaries(savedDicts));
    setDraftKeyLocales(savedKeyLocales);
  };

  const toggleGroup = (contextId: string) => {
    setExpandedContexts((prev) => {
      const next = new Set(prev);
      if (next.has(contextId)) {
        next.delete(contextId);
      } else {
        next.add(contextId);
      }
      return next;
    });
  };

  const expandAllGroups = () => {
    setExpandedContexts(new Set(groupedSections.map((g) => g.contextId)));
  };

  const collapseAllGroups = () => {
    setExpandedContexts(new Set());
  };

  const handleSave = async () => {
    if (totalDirtyChanges === 0) {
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
        body: JSON.stringify({
          updates: diffPayload.updates,
          removals: diffPayload.removals,
        }),
      });
      const data = (await res.json()) as I18nApiResponse;
      if (!res.ok || (!data.entries && !data.translations)) {
        throw new Error(data.error || t('translations.errSave'));
      }
      if (data.keyContexts && typeof data.keyContexts === 'object') {
        setKeyContexts(data.keyContexts);
      }
      if (data.entries) {
        const parsed = entriesToDictionaries(data.entries);
        setSavedDicts(parsed.dicts);
        setDraftDicts(cloneDictionaries(parsed.dicts));
        setSavedKeyLocales(parsed.keyLocales);
        setDraftKeyLocales(parsed.keyLocales);
        setOrderedKeys(parsed.orderedKeys);
        applyRuntimeEntries(data.entries);
      } else {
        const nextSaved = cloneDictionaries(data.translations);
        setSavedDicts(nextSaved);
        setDraftDicts(cloneDictionaries(nextSaved));
        applyRuntimeTranslations(nextSaved);
      }
      onNotify(t('translations.notifySaved', { count: data.updatedCount ?? totalDirtyChanges }));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('translations.errSave'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex-1 min-w-[240px] space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <Languages className="w-4 h-4 text-[#F6821F] shrink-0" />
              <h2 className="font-display text-sm font-semibold text-white">
                {t('translations.title')}
              </h2>
              <span className="px-2 py-0.5 text-[11px] font-mono rounded bg-[#F6821F]/15 text-[#F6821F] border border-[#F6821F]/30">
                {t('translations.primaryBadge')}
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {t('translations.description')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {totalDirtyChanges > 0 && (
              <>
                <span className="px-2.5 py-1 text-[11px] font-mono tabular-nums rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  {t('translations.modifiedCount', { count: totalDirtyChanges })}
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
              disabled={loading || saving || totalDirtyChanges === 0}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] disabled:opacity-50 text-slate-950 rounded-md transition-colors cursor-pointer"
            >
              <Save className={`w-3.5 h-3.5 ${saving ? 'animate-pulse' : ''}`} />
              <span>{saving ? t('translations.savingBtn') : t('translations.saveBtn')}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
            <div className="flex items-center gap-1.5 flex-1 min-w-[220px]">
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('translations.searchPlaceholder')}
                  className="w-full bg-[#090D16] border border-slate-700/80 rounded-md pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>
              <InfoTooltip text={t('translations.searchTooltip')} />
            </div>

            <div className="flex items-center gap-1.5">
              <select
                value={selectedContext}
                onChange={(e) => setSelectedContext(e.target.value)}
                aria-label={t('translations.allContexts')}
                className="bg-[#090D16] border border-slate-700/80 rounded-md px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#F6821F]"
              >
                <option value="all">{t('translations.allContexts')}</option>
                {availableContexts.map((ctx) => (
                  <option key={ctx.id} value={ctx.id}>
                    {ctx.label} ({ctx.count})
                  </option>
                ))}
              </select>
              <InfoTooltip align={TooltipAlign.RIGHT} text={t('translations.contextFilterTooltip')} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isAutoExpanded && groupedSections.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={expandAllGroups}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] text-slate-300 hover:text-white bg-[#090D16] border border-slate-700/80 rounded-md cursor-pointer"
                >
                  <ChevronsUpDown className="w-3.5 h-3.5" />
                  <span>{t('translations.expandAll')}</span>
                </button>
                <button
                  type="button"
                  onClick={collapseAllGroups}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] text-slate-300 hover:text-white bg-[#090D16] border border-slate-700/80 rounded-md cursor-pointer"
                >
                  <ChevronsDownUp className="w-3.5 h-3.5" />
                  <span>{t('translations.collapseAll')}</span>
                </button>
              </>
            )}

            <span className="text-xs font-mono tabular-nums text-slate-400">
              {t('translations.countShown', { shown: filteredKeys.length, total: allKeys.length })}
            </span>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-8 text-center text-xs text-slate-500">
          {t('translations.loading')}
        </div>
      ) : groupedSections.length === 0 ? (
        <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-8 text-center text-xs text-slate-500">
          {t('translations.emptySearch')}
        </div>
      ) : (
        <div className="space-y-3">
          {groupedSections.map((group) => {
            const isExpanded = isAutoExpanded || expandedContexts.has(group.contextId);
            const GroupIcon =
              group.contextId === 'shared'
                ? Layers
                : group.contextId === 'general'
                  ? FolderOpen
                  : Menu;

            return (
              <div
                key={group.contextId}
                className="bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleGroup(group.contextId)}
                  aria-expanded={isExpanded}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 bg-[#0D131F] hover:bg-[#131C2E] transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-[#F6821F] shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <GroupIcon
                      className={`w-4 h-4 shrink-0 ${
                        group.contextId === 'shared'
                          ? 'text-sky-400'
                          : group.contextId === 'general'
                            ? 'text-slate-400'
                            : 'text-[#F6821F]'
                      }`}
                    />
                    <span className="font-display text-xs font-semibold text-white truncate">
                      {group.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {group.dirtyCount > 0 && (
                      <span className="px-2 py-0.5 text-[10px] font-mono tabular-nums rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        {t('translations.modifiedCount', { count: group.dirtyCount })}
                      </span>
                    )}
                    <span className="px-2 py-0.5 text-[11px] font-mono tabular-nums rounded bg-[#090D16] text-slate-400 border border-slate-800">
                      {t('translations.keysCountBadge', { count: group.keys.length })}
                    </span>
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-slate-800/90 overflow-x-auto">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-slate-800/90 bg-[#090D16]/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          <th className="py-3 px-4 w-[32%] min-w-[240px]">
                            {t('translations.keyColumn')}
                          </th>
                          <th className="py-3 px-4 w-[68%] min-w-[420px]">
                            {t('translations.valueColumn')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {group.keys.map((key) => (
                          <TranslationKeyGroup
                            key={key}
                            translationKey={key}
                            rowLocales={draftKeyLocales[key] || savedKeyLocales[key] || [...SUPPORTED_LOCALES]}
                            savedRowLocales={savedKeyLocales[key] || [...SUPPORTED_LOCALES]}
                            draftDicts={draftDicts}
                            savedDicts={savedDicts}
                            onChangePhrase={handlePhraseChange}
                            onAddLanguageRow={handleAddLanguageRow}
                            onChangeRowLocale={handleChangeRowLocale}
                            onRemoveLanguageRow={handleRemoveLanguageRow}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
