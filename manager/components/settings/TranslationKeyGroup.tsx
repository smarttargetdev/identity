/**
 * File: TranslationKeyGroup.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Grupo de edição de tradução por chave permitindo incluir, selecionar via combo e remover linhas por idioma e frase traduzida.
 * Version: 3.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { Plus, X } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import { AppLocale, PRIMARY_LOCALE, SUPPORTED_LOCALES } from '../../libraries/I18n';
import { LANGUAGE_OPTIONS, LanguageCombo } from '../LanguageCombo';

interface TranslationKeyGroupProps {
  translationKey: string;
  rowLocales: AppLocale[];
  savedRowLocales: AppLocale[];
  draftDicts: Record<AppLocale, Record<string, string>>;
  savedDicts: Record<AppLocale, Record<string, string>>;
  onChangePhrase: (key: string, loc: AppLocale, value: string) => void;
  onAddLanguageRow: (key: string) => void;
  onChangeRowLocale: (key: string, oldLoc: AppLocale, newLoc: AppLocale) => void;
  onRemoveLanguageRow: (key: string, loc: AppLocale) => void;
}

const LANGUAGE_OPTION_BY_LOCALE = new Map(
  LANGUAGE_OPTIONS.map((opt) => [opt.locale, opt])
);

export const TranslationKeyGroup: React.FC<TranslationKeyGroupProps> = ({
  translationKey,
  rowLocales,
  savedRowLocales,
  draftDicts,
  savedDicts,
  onChangePhrase,
  onAddLanguageRow,
  onChangeRowLocale,
  onRemoveLanguageRow,
}) => {
  const { t } = useLocale();
  const hasAnyDirtyRow =
    rowLocales.some(
      (loc) =>
        !savedRowLocales.includes(loc) ||
        (draftDicts[loc]?.[translationKey] ?? '') !== (savedDicts[loc]?.[translationKey] ?? '')
    ) || savedRowLocales.some((loc) => loc !== PRIMARY_LOCALE && !rowLocales.includes(loc));

  const neutralReference =
    draftDicts[PRIMARY_LOCALE]?.[translationKey] ?? savedDicts[PRIMARY_LOCALE]?.[translationKey] ?? '';
  const canAddMoreLocales = rowLocales.length < SUPPORTED_LOCALES.length;

  return (
    <tr
      className={`hover:bg-slate-800/20 transition-colors align-top ${
        hasAnyDirtyRow ? 'bg-amber-500/[0.03]' : ''
      }`}
    >
      <td className="py-3 px-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={translationKey}
              aria-label={translationKey}
              className="w-full bg-[#090D16]/70 border border-slate-800/90 rounded-md px-3 py-2 text-xs font-mono text-slate-300 cursor-default select-all focus:outline-none"
            />
          </div>

          {neutralReference && (
            <div className="px-1 text-[11px] text-slate-400 leading-snug line-clamp-2">
              <span className="text-slate-500 font-medium">{t('translations.neutralRefLabel')} </span>
              <span>{neutralReference}</span>
            </div>
          )}

          <div className="flex items-center justify-end px-1">
            <span className="text-[10px] font-mono tabular-nums text-slate-500 shrink-0">
              {t('translations.langCountBadge', {
                count: rowLocales.length,
                total: SUPPORTED_LOCALES.length,
              })}
            </span>
          </div>
        </div>
      </td>

      <td className="py-3 px-4">
        <div className="space-y-2">
          {rowLocales.map((rowLoc) => {
            const draftValue = draftDicts[rowLoc]?.[translationKey] ?? '';
            const savedValue = savedDicts[rowLoc]?.[translationKey] ?? '';
            const isAddedRow = !savedRowLocales.includes(rowLoc);
            const isRowDirty = isAddedRow || draftValue !== savedValue;
            const isPrimary = rowLoc === PRIMARY_LOCALE;
            const langMeta = LANGUAGE_OPTION_BY_LOCALE.get(rowLoc);
            const disabledLocales = rowLocales.filter((loc) => loc !== rowLoc);

            return (
              <div key={`${translationKey}:${rowLoc}`} className="flex items-center gap-2">
                <LanguageCombo
                  value={rowLoc}
                  disabledLocales={disabledLocales}
                  disabled={isPrimary}
                  ariaLabel={t('translations.rowLanguageAria')}
                  onChange={(nextLoc) => onChangeRowLocale(translationKey, rowLoc, nextLoc)}
                />

                <input
                  type="text"
                  value={draftValue}
                  onChange={(e) => onChangePhrase(translationKey, rowLoc, e.target.value)}
                  placeholder={t('translations.phrasePlaceholder')}
                  aria-label={`${translationKey} (${langMeta?.nativeLabel ?? rowLoc})`}
                  className={`flex-1 min-w-0 bg-[#090D16] border rounded-md px-3 py-2 text-xs text-white focus:outline-none transition-colors ${
                    isRowDirty
                      ? 'border-amber-500/80 focus:border-amber-400'
                      : 'border-slate-700/80 focus:border-[#F6821F]'
                  }`}
                />

                {!isPrimary && rowLocales.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveLanguageRow(translationKey, rowLoc)}
                    title={t('translations.removeLangRowAria')}
                    aria-label={`${t('translations.removeLangRowAria')}: ${translationKey} (${
                      langMeta?.nativeLabel ?? rowLoc
                    })`}
                    className="p-2 rounded-md border border-slate-700/80 bg-[#090D16] text-slate-400 hover:text-red-400 hover:border-red-500/70 transition-colors shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}

          {canAddMoreLocales && (
            <button
              type="button"
              onClick={() => onAddLanguageRow(translationKey)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white bg-[#090D16] hover:bg-slate-800/80 border border-dashed border-slate-700 hover:border-[#F6821F]/60 rounded-md transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3 text-[#F6821F]" />
              <span>{t('translations.addLangBtn')}</span>
            </button>
          )}
        </div>
      </td>
    </tr>
  );
};
