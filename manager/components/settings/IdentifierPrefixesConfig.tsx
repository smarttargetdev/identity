/**
 * File: IdentifierPrefixesConfig.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Componente de configuração de prefixos, separadores e normalização de identificadores de sistemas e clientes OAuth.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React, { useMemo } from 'react';
import { Layers } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import type { I18nKey } from '../../libraries/I18n';
import { IdentifierSeparator, type PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip, TooltipAlign } from '../InfoTooltip';
import { CompactCombo } from './SettingsCombo';

interface IdentifierPrefixesConfigProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

const SEPARATOR_OPTION_KEYS: Array<{ value: IdentifierSeparator; labelKey: I18nKey }> = [
  { value: IdentifierSeparator.UNDERSCORE, labelKey: 'settings.sepUnderscore' },
  { value: IdentifierSeparator.HYPHEN, labelKey: 'settings.sepHyphen' },
];

export const IdentifierPrefixesConfig: React.FC<IdentifierPrefixesConfigProps> = ({
  draft,
  onChangeDraft,
}) => {
  const { t } = useLocale();

  const separatorOptions = useMemo(
    () => SEPARATOR_OPTION_KEYS.map((opt) => ({ value: opt.value, label: t(opt.labelKey) })),
    [t]
  );

  return (
    <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <Layers className="w-4 h-4 text-[#F6821F]" />
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-white">{t('settings.prefixesTitle')}</h2>
          <InfoTooltip text={t('settings.prefixesTooltip')} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-[#090D16]/60 border border-slate-800/80 rounded-md p-4 space-y-3">
          <div className="text-xs font-semibold text-white">{t('settings.systemIdentifier')}</div>
          <div className="flex items-end gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-1.5">
                <label htmlFor="system-id-prefix" className="block text-xs font-medium text-slate-300">
                  {t('settings.prefix')}
                </label>
                <InfoTooltip text={t('settings.systemPrefixTooltip')} />
              </div>
              <input
                id="system-id-prefix"
                type="text"
                required
                value={draft.systemIdPrefix}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    systemIdPrefix: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                  })
                }
                placeholder="system"
                className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
              />
            </div>
            <div className="w-20 shrink-0">
              <div className="flex items-center gap-1.5 mb-1.5">
                <label htmlFor="system-id-separator" className="block text-xs font-medium text-slate-300">
                  {t('settings.separator')}
                </label>
                <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.systemSeparatorTooltip')} />
              </div>
              <CompactCombo
                id="system-id-separator"
                value={draft.systemIdSeparator}
                options={separatorOptions}
                centerValue
                onChange={(val) => onChangeDraft({ ...draft, systemIdSeparator: val })}
              />
            </div>
          </div>
          <div className="text-[11px] font-mono text-slate-400">
            {t('settings.examplePrefix')}{' '}
            <span className="text-slate-200">
              {(draft.systemIdPrefix || 'system').replace(/[-_]+$/g, '')}
              {draft.systemIdSeparator}
              {draft.normalizeIdentifiers
                ? `portal${draft.systemIdSeparator}parceiros`
                : 'portal-parceiros'}
            </span>
          </div>
        </div>

        <div className="bg-[#090D16]/60 border border-slate-800/80 rounded-md p-4 space-y-3">
          <div className="text-xs font-semibold text-white">{t('settings.clientIdentifier')}</div>
          <div className="flex items-end gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-1.5">
                <label htmlFor="client-id-prefix" className="block text-xs font-medium text-slate-300">
                  {t('settings.prefix')}
                </label>
                <InfoTooltip text={t('settings.clientPrefixTooltip')} />
              </div>
              <input
                id="client-id-prefix"
                type="text"
                required
                value={draft.clientIdPrefix}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    clientIdPrefix: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                  })
                }
                placeholder="client"
                className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
              />
            </div>
            <div className="w-20 shrink-0">
              <div className="flex items-center gap-1.5 mb-1.5">
                <label htmlFor="client-id-separator" className="block text-xs font-medium text-slate-300">
                  {t('settings.separator')}
                </label>
                <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.clientSeparatorTooltip')} />
              </div>
              <CompactCombo
                id="client-id-separator"
                value={draft.clientIdSeparator}
                options={separatorOptions}
                centerValue
                onChange={(val) => onChangeDraft({ ...draft, clientIdSeparator: val })}
              />
            </div>
          </div>
          <div className="text-[11px] font-mono text-slate-400">
            {t('settings.examplePrefix')}{' '}
            <span className="text-slate-200">
              {(draft.clientIdPrefix || 'client').replace(/[-_]+$/g, '')}
              {draft.clientIdSeparator}
              {draft.normalizeIdentifiers
                ? `portal${draft.clientIdSeparator}parceiros`
                : 'portal-parceiros'}
            </span>
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-800/80 flex items-center gap-2">
        <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.normalizeIdentifiers}
            onChange={(e) => onChangeDraft({ ...draft, normalizeIdentifiers: e.target.checked })}
            className="rounded border-slate-700 bg-[#090D16]"
          />
          <span>{t('settings.normalizeCheck')}</span>
        </label>
        <InfoTooltip text={t('settings.normalizeCheckTooltip')} />
      </div>
    </section>
  );
};
