/**
 * File: SecurityPoliciesConfig.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Componente de configuração de políticas de senha, tentativas de login, segundo fator 2FA e provisionamento JIT/auto-registro.
 * Version: 1.0.0
 * Created: 2026-12-17
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { Lock } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip, TooltipAlign } from '../InfoTooltip';

interface SecurityPoliciesConfigProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const SecurityPoliciesConfig: React.FC<SecurityPoliciesConfigProps> = ({
  draft,
  onChangeDraft,
}) => {
  const { t } = useLocale();

  return (
    <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <Lock className="w-4 h-4 text-[#F6821F]" />
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-white">{t('settings.security2faTitle')}</h2>
          <InfoTooltip text={t('settings.security2faTooltip')} />
        </div>
      </div>

      <div className="bg-[#090D16]/60 border border-slate-800/80 rounded-md p-4 space-y-3">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-white">{t('settings.authPolicyTitle')}</span>
          <InfoTooltip text={t('settings.authPolicyTooltip')} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <label htmlFor="global-password-min-length" className="block text-xs font-medium text-slate-300">
                {t('settings.passwordSize')}
              </label>
              <InfoTooltip text={t('settings.passwordSizeTooltip')} />
            </div>
            <input
              id="global-password-min-length"
              type="number"
              min={6}
              max={64}
              required
              value={draft.globalPasswordMinLength}
              onChange={(e) => onChangeDraft({ ...draft, globalPasswordMinLength: Number(e.target.value) })}
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <label htmlFor="max-login-attempts" className="block text-xs font-medium text-slate-300">
                {t('settings.maxFailures')}
              </label>
              <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.maxFailuresTooltip')} />
            </div>
            <input
              id="max-login-attempts"
              type="number"
              min={3}
              max={50}
              required
              value={draft.maxLoginAttempts}
              onChange={(e) => onChangeDraft({ ...draft, maxLoginAttempts: Number(e.target.value) })}
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-[#090D16]/60 border border-slate-800/80 rounded-md p-4 space-y-3">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-white">{t('settings.secondFactorTitle')}</span>
            <InfoTooltip text={t('settings.secondFactorTooltip')} />
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.globalRequireMfa}
                  onChange={(e) => onChangeDraft({ ...draft, globalRequireMfa: e.target.checked })}
                  className="rounded border-slate-700 bg-[#090D16]"
                />
                <span>{t('settings.globalMfaCheck')}</span>
              </label>
              <InfoTooltip text={t('settings.globalMfaTooltip')} />
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.smsSandboxPreview}
                  onChange={(e) => onChangeDraft({ ...draft, smsSandboxPreview: e.target.checked })}
                  className="rounded border-slate-700 bg-[#090D16]"
                />
                <span>{t('settings.smsSandboxCheck')}</span>
              </label>
              <InfoTooltip text={t('settings.smsSandboxTooltip')} />
            </div>
          </div>
        </div>

        <div className="bg-[#090D16]/60 border border-slate-800/80 rounded-md p-4 space-y-3">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-white">{t('settings.userProvTitle')}</span>
            <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.userProvTooltip')} />
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.jitProvisioningEnabled}
                  onChange={(e) => onChangeDraft({ ...draft, jitProvisioningEnabled: e.target.checked })}
                  className="rounded border-slate-700 bg-[#090D16]"
                />
                <span>{t('settings.jitCheck')}</span>
              </label>
              <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.jitTooltip')} />
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.allowSelfRegistration}
                  onChange={(e) => onChangeDraft({ ...draft, allowSelfRegistration: e.target.checked })}
                  className="rounded border-slate-700 bg-[#090D16]"
                />
                <span>{t('settings.selfRegCheck')}</span>
              </label>
              <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.selfRegTooltip')} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
