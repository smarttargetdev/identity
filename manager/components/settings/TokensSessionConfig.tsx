/**
 * File: TokensSessionConfig.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Componente de configuração de assinatura JWT, PKCE e tempos de expiração de tokens e sessões.
 * Version: 1.0.0
 * Created: 2026-12-17
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React, { useMemo } from 'react';
import { KeyRound } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import type { I18nKey } from '../../libraries/I18n';
import { SigningAlgorithm, type PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip, TooltipAlign } from '../InfoTooltip';
import { ComboMenuAlign, CompactCombo } from './SettingsCombo';

interface TokensSessionConfigProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

const SIGNING_ALG_OPTION_KEYS: Array<{ value: SigningAlgorithm; labelKey: I18nKey }> = [
  { value: SigningAlgorithm.RS256, labelKey: 'settings.algRs256' },
  { value: SigningAlgorithm.HS256, labelKey: 'settings.algHs256' },
];

export const TokensSessionConfig: React.FC<TokensSessionConfigProps> = ({
  draft,
  onChangeDraft,
}) => {
  const { t } = useLocale();

  const signingAlgOptions = useMemo(
    () => SIGNING_ALG_OPTION_KEYS.map((opt) => ({ value: opt.value, label: t(opt.labelKey) })),
    [t]
  );

  return (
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
  );
};
