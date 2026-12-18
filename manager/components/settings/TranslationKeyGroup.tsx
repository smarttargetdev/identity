/**
 * File: TranslationKeyGroup.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Grupo de edição de tradução por chave exibindo todos os idiomas carregados do JSON unificado para cada chave.
 * Version: 2.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { useLocale } from '../../hooks/UseLocale';
import { AppLocale, SUPPORTED_LOCALES } from '../../libraries/I18n';
import { LANGUAGE_OPTIONS } from '../LanguageCombo';

interface TranslationKeyGroupProps {
  translationKey: string;
  rowLocales: AppLocale[];
  draftDicts: Record<AppLocale, Record<string, string>>;
  savedDicts: Record<AppLocale, Record<string, string>>;
  onChangePhrase: (key: string, loc: AppLocale, value: string) => void;
}

const LANGUAGE_OPTION_BY_LOCALE = new Map(
  LANGUAGE_OPTIONS.map((opt) => [opt.locale, opt])
);

export const TranslationKeyGroup: React.FC<TranslationKeyGroupProps> = ({
  translationKey,
  rowLocales,
  draftDicts,
  savedDicts,
  onChangePhrase,
}) => {
  const { t } = useLocale();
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
            const isRowDirty = draftValue !== savedValue;
            const langMeta = LANGUAGE_OPTION_BY_LOCALE.get(rowLoc);

            return (
              <div key={`${translationKey}:${rowLoc}`} className="flex items-center gap-2">
                <div
                  className="w-32 shrink-0 flex items-center gap-2 px-2.5 py-2 rounded-md border border-slate-800/90 bg-[#090D16]/70 text-xs text-slate-200"
                  title={rowLoc}
                >
                  {langMeta?.flagSrc && (
                    <img
                      src={langMeta.flagSrc}
                      alt=""
                      aria-hidden="true"
                      className="w-4 h-3 rounded-[2px] shadow-xs ring-1 ring-black/10 dark:ring-white/10 shrink-0 object-cover"
                    />
                  )}
                  <span className="truncate font-medium">
                    {langMeta?.nativeLabel ?? rowLoc}
                  </span>
                </div>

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
              </div>
            );
          })}
        </div>
      </td>
    </tr>
  );
};
