/**
 * File: SettingsComplianceSection.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Seção de configurações de conformidade LGPD/GDPR (versão de política, consentimento, portabilidade e eliminação).
 * Version: 1.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip } from '../InfoTooltip';

interface SettingsComplianceSectionProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const SettingsComplianceSection: React.FC<SettingsComplianceSectionProps> = ({
  draft,
  onChangeDraft,
}) => {
  const { t } = useLocale();

  return (
    <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <ShieldCheck className="w-4 h-4 text-[#F6821F]" />
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-white">{t('settings.lgpdTitle')}</h2>
          <InfoTooltip text={t('settings.lgpdTooltip')} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('settings.defaultPrivacyVer')}
          </label>
          <input
            type="text"
            required
            value={draft.defaultPrivacyPolicyVersion}
            onChange={(e) => onChangeDraft({ ...draft, defaultPrivacyPolicyVersion: e.target.value })}
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80">
        <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.requireExplicitConsent}
            onChange={(e) => onChangeDraft({ ...draft, requireExplicitConsent: e.target.checked })}
            className="rounded border-slate-700 bg-[#090D16]"
          />
          <span>{t('settings.requireConsentCheck')}</span>
        </label>
        <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.allowDataPortabilityExport}
            onChange={(e) => onChangeDraft({ ...draft, allowDataPortabilityExport: e.target.checked })}
            className="rounded border-slate-700 bg-[#090D16]"
          />
          <span>{t('settings.allowExportCheck')}</span>
        </label>
        <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.allowSelfErasure}
            onChange={(e) => onChangeDraft({ ...draft, allowSelfErasure: e.target.checked })}
            className="rounded border-slate-700 bg-[#090D16]"
          />
          <span>{t('settings.allowErasureCheck')}</span>
        </label>
      </div>
    </section>
  );
};
