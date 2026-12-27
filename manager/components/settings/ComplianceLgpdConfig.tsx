/**
 * File: ComplianceLgpdConfig.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Componente de configuração de conformidade LGPD/GDPR (versão de política, consentimento explícito, portabilidade e eliminação).
 * Version: 1.0.0
 * Created: 2026-12-17
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip, TooltipAlign } from '../InfoTooltip';

interface ComplianceLgpdConfigProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const ComplianceLgpdConfig: React.FC<ComplianceLgpdConfigProps> = ({
  draft,
  onChangeDraft,
}) => {
  const { t } = useLocale();

  return (
    <section className="w-full bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <ShieldCheck className="w-4 h-4 text-[#F6821F]" />
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-white">{t('settings.lgpdTitle')}</h2>
          <InfoTooltip text={t('settings.lgpdTooltip')} />
        </div>
      </div>

      <div className="w-full">
        <div className="flex items-center gap-1.5 mb-1.5">
          <label htmlFor="compliance-privacy-version" className="block text-xs font-medium text-slate-300">
            {t('settings.defaultPrivacyVer')}
          </label>
          <InfoTooltip text={t('settings.defaultPrivacyVerTooltip')} />
        </div>
        <input
          id="compliance-privacy-version"
          type="text"
          required
          value={draft.defaultPrivacyPolicyVersion}
          onChange={(e) => onChangeDraft({ ...draft, defaultPrivacyPolicyVersion: e.target.value })}
          className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80">
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.requireExplicitConsent}
              onChange={(e) => onChangeDraft({ ...draft, requireExplicitConsent: e.target.checked })}
              className="rounded border-slate-700 bg-[#090D16]"
            />
            <span>{t('settings.requireConsentCheck')}</span>
          </label>
          <InfoTooltip text={t('settings.requireConsentCheckTooltip')} />
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.allowDataPortabilityExport}
              onChange={(e) => onChangeDraft({ ...draft, allowDataPortabilityExport: e.target.checked })}
              className="rounded border-slate-700 bg-[#090D16]"
            />
            <span>{t('settings.allowExportCheck')}</span>
          </label>
          <InfoTooltip text={t('settings.allowExportCheckTooltip')} />
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.allowSelfErasure}
              onChange={(e) => onChangeDraft({ ...draft, allowSelfErasure: e.target.checked })}
              className="rounded border-slate-700 bg-[#090D16]"
            />
            <span>{t('settings.allowErasureCheck')}</span>
          </label>
          <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.allowErasureCheckTooltip')} />
        </div>
      </div>
    </section>
  );
};
