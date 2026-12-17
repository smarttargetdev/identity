/**
 * File: TranslationKeyGroup.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Grupo de edição de tradução por chave, permitindo adicionar/remover linhas de idioma com seleção de idioma e frase traduzida.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { Plus, X } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import { AppLocale, PRIMARY_LOCALE, SUPPORTED_LOCALES } from '../../libraries/I18n';
import { LanguageCombo } from '../LanguageCombo';

interface TranslationKeyGroupProps {
  translationKey: string;
  rowLocales: AppLocale[];
  draftDicts: Record<AppLocale, Record<string, string>>;
  savedDicts: Record<AppLocale, Record<string, string>>;
  onChangeRowLocale: (key: string, rowIndex: number, nextLocale: AppLocale) => void;
  onChangePhrase: (key: string, loc: AppLocale, value: string) => void;
  onAddLanguageRow: (key: string) => void;
  onRemoveLanguageRow: (key: string, rowIndex: number) => void;
}

export const TranslationKeyGroup: React.FC<TranslationKeyGroupProps> = ({
  translationKey,
  rowLocales,
  draftDicts,
  savedDicts,
  onChangeRowLocale,
  onChangePhrase,
  onAddLanguageRow,
  onRemoveLanguageRow,
}) => {
  const { t } = useLocale();
  const primaryNeutralPhrase = draftDicts[PRIMARY_LOCALE]?.[translationKey] ?? '';
  const canAddMore = rowLocales.length < SUPPORTED_LOCALES.length;
  const hasAnyDirtyRow = rowLocales.some(
    (loc) => (draftDicts[loc]?.[translationKey] ?? '') !== (savedDicts[loc]?.[translationKey] ?? '')
  );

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

          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            {!rowLocales.includes(PRIMARY_LOCALE) && primaryNeutralPhrase ? (
              <p className="text-[11px] text-slate-500 truncate min-w-0 flex-1" title={primaryNeutralPhrase}>
                <span className="font-mono text-slate-400">{t('translations.neutralRefLabel')}:</span>{' '}
                {primaryNeutralPhrase}
              </p>
            ) : (
              <span />
            )}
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
          {rowLocales.map((rowLoc, rowIdx) => {
            const draftValue = draftDicts[rowLoc]?.[translationKey] ?? '';
            const savedValue = savedDicts[rowLoc]?.[translationKey] ?? '';
            const isRowDirty = draftValue !== savedValue;
            const siblingLocales = rowLocales.filter((_, idx) => idx !== rowIdx);

            return (
              <div key={`${translationKey}:${rowLoc}:${rowIdx}`} className="flex items-center gap-2">
                <LanguageCombo
                  value={rowLoc}
                  disabledLocales={siblingLocales}
                  onChange={(nextLoc) => onChangeRowLocale(translationKey, rowIdx, nextLoc)}
                  align="left"
                  ariaLabel={t('translations.rowLanguageAria', { key: translationKey })}
                />
                <input
                  type="text"
                  value={draftValue}
                  onChange={(e) => onChangePhrase(translationKey, rowLoc, e.target.value)}
                  placeholder={t('translations.phrasePlaceholder')}
                  className={`flex-1 min-w-0 bg-[#090D16] border rounded-md px-3 py-2 text-xs text-white focus:outline-none transition-colors ${
                    isRowDirty
                      ? 'border-amber-500/80 focus:border-amber-400'
                      : 'border-slate-700/80 focus:border-[#F6821F]'
                  }`}
                />
                {rowLocales.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveLanguageRow(translationKey, rowIdx)}
                    aria-label={t('translations.removeLangRowAria')}
                    title={t('translations.removeLangRowAria')}
                    className="p-2 rounded-md border border-slate-800 bg-[#090D16] text-slate-400 hover:text-red-400 hover:border-red-500/40 transition-colors shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}

          <div>
            <button
              type="button"
              disabled={!canAddMore}
              onClick={() => onAddLanguageRow(translationKey)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-700/80 bg-[#090D16]/80 text-slate-300 hover:text-white hover:border-[#F6821F]/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3 text-[#F6821F]" />
              <span>{t('translations.addLangBtn')}</span>
            </button>
          </div>
        </div>
      </td>
    </tr>
  );
};
