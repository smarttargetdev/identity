/**
 * File: SettingsAuthSection.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Seção de configurações de autorização, tokens JWT, políticas de senha, 2FA e provisionamento.
 * Version: 1.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import React, { useMemo } from 'react';
import { KeyRound, Lock } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import type { I18nKey } from '../../libraries/I18n';
import { SigningAlgorithm, type PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip, TooltipAlign } from '../InfoTooltip';
import { ComboMenuAlign, CompactCombo } from './SettingsCombo';

interface SettingsAuthSectionProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

const SIGNING_ALG_OPTION_KEYS: Array<{ value: SigningAlgorithm; labelKey: I18nKey }> = [
  { value: SigningAlgorithm.RS256, labelKey: 'settings.algRs256' },
  { value: SigningAlgorithm.HS256, labelKey: 'settings.algHs256' },
];

export const SettingsAuthSection: React.FC<SettingsAuthSectionProps> = ({
  draft,
  onChangeDraft,
}) => {
  const { t } = useLocale();

  const signingAlgOptions = useMemo(
    () => SIGNING_ALG_OPTION_KEYS.map((opt) => ({ value: opt.value, label: t(opt.labelKey) })),
    [t]
  );

  return (
    <>
      <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <KeyRound className="w-4 h-4 text-[#F6821F]" />
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-white">{t('settings.tokensSessionTitle')}</h2>
            <InfoTooltip text={t('settings.tokensSessionTooltip')} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <label htmlFor="default-signing-alg" className="block text-xs font-medium text-slate-300">
                {t('settings.signingAlgLabel')}
              </label>
              <InfoTooltip text={t('settings.signingAlgTooltip')} />
            </div>
            <CompactCombo
              id="default-signing-alg"
              value={draft.defaultSigningAlg}
              options={signingAlgOptions}
              menuAlign={ComboMenuAlign.LEFT}
              menuMinWidthClass="min-w-[230px]"
              onChange={(val) => onChangeDraft({ ...draft, defaultSigningAlg: val })}
            />
          </div>
          <div className="flex items-center gap-2 h-[34px]">
            <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.pkceRequired}
                onChange={(e) => onChangeDraft({ ...draft, pkceRequired: e.target.checked })}
                className="rounded border-slate-700 bg-[#090D16]"
              />
              <span>{t('settings.requirePkce')}</span>
            </label>
            <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.requirePkceTooltip')} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-800/80">
          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <label htmlFor="default-jwt-ttl" className="block text-xs font-medium text-slate-300">
                {t('settings.tokenExpiration')}
              </label>
              <InfoTooltip text={t('settings.tokenExpirationTooltip')} />
            </div>
            <input
              id="default-jwt-ttl"
              type="number"
              min={60}
              max={86400}
              required
              value={draft.defaultJwtTtlSeconds}
              onChange={(e) => onChangeDraft({ ...draft, defaultJwtTtlSeconds: Number(e.target.value) })}
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <label htmlFor="session-warning-seconds" className="block text-xs font-medium text-slate-300">
                {t('settings.sessionExpiration')}
              </label>
              <InfoTooltip text={t('settings.sessionExpirationTooltip')} />
            </div>
            <input
              id="session-warning-seconds"
              type="number"
              min={30}
              max={1800}
              required
              value={draft.sessionWarningSeconds}
              onChange={(e) => onChangeDraft({ ...draft, sessionWarningSeconds: Number(e.target.value) })}
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <label htmlFor="oauth-code-ttl" className="block text-xs font-medium text-slate-300">
                {t('settings.validationExpiration')}
              </label>
              <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.validationExpirationTooltip')} />
            </div>
            <input
              id="oauth-code-ttl"
              type="number"
              min={60}
              max={1800}
              required
              value={draft.oauthCodeTtlSeconds}
              onChange={(e) => {
                const val = Number(e.target.value);
                onChangeDraft({ ...draft, oauthCodeTtlSeconds: val, smsOtpTtlSeconds: val });
              }}
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
            />
          </div>
        </div>
      </section>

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
    </>
  );
};
