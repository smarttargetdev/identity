/**
 * File: PlatformCopyrightConfig.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Componente de configuração de empresa detentora e ano de copyright exibido na console.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { Copyright } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip, TooltipAlign } from '../InfoTooltip';

interface PlatformCopyrightConfigProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const PlatformCopyrightConfig: React.FC<PlatformCopyrightConfigProps> = ({
  draft,
  onChangeDraft,
}) => {
  const { t } = useLocale();

  return (
    <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <Copyright className="w-4 h-4 text-[#F6821F]" />
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-white">{t('settings.copyrightTitle')}</h2>
          <InfoTooltip text={t('settings.copyrightTooltip')} />
        </div>
      </div>

      <div className="flex items-end gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1.5">
            <label htmlFor="settings-company-name" className="block text-xs font-medium text-slate-300">
              {t('settings.company')}
            </label>
            <InfoTooltip text={t('settings.companyTooltip')} />
          </div>
          <input
            id="settings-company-name"
            type="text"
            required
            value={draft.companyName}
            onChange={(e) => onChangeDraft({ ...draft, companyName: e.target.value })}
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white"
          />
        </div>
        <div className="w-28 shrink-0">
          <div className="flex items-center gap-1.5 mb-1.5">
            <label htmlFor="settings-copyright-year" className="block text-xs font-medium text-slate-300">
              {t('settings.year')}
            </label>
            <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.yearTooltip')} />
          </div>
          <input
            id="settings-copyright-year"
            type="text"
            required
            value={draft.copyrightYear}
            onChange={(e) => onChangeDraft({ ...draft, copyrightYear: e.target.value })}
            placeholder="2026"
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
          />
        </div>
      </div>
      <div className="text-[11px] text-slate-400">
        {t('settings.examplePrefix')} © {draft.companyName.trim() || 'Smart Target'},{' '}
        {draft.copyrightYear.trim() || '2026'}
      </div>
    </section>
  );
};
