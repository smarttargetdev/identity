/**
 * File: PlatformIdentityConfig.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Componente de configuração da identidade da plataforma, namespace, emissor JWT, callback e descrição.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { Globe, Link2 } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip, TooltipAlign } from '../InfoTooltip';

interface PlatformIdentityConfigProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
  onNavigateToSystems?: () => void;
}

export const PlatformIdentityConfig: React.FC<PlatformIdentityConfigProps> = ({
  draft,
  onChangeDraft,
  onNavigateToSystems,
}) => {
  const { t } = useLocale();

  return (
    <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#F6821F]" />
          <h2 className="text-sm font-semibold text-white">{t('settings.platformIdentityTitle')}</h2>
          <InfoTooltip text={t('settings.platformIdentityTooltip')} />
        </div>
        {onNavigateToSystems ? (
          <button
            type="button"
            onClick={onNavigateToSystems}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
          >
            <Link2 className="w-3.5 h-3.5 text-[#F6821F]" />
            <span>
              {t('settings.primarySystemLabel')}{' '}
              <span className="font-mono text-slate-300">secure-identity</span>
            </span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <Link2 className="w-3.5 h-3.5 text-[#F6821F]" />
            <span>
              {t('settings.primarySystemLabel')}{' '}
              <span className="font-mono text-slate-300">secure-identity</span>
            </span>
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <label htmlFor="settings-platform-name" className="block text-xs font-medium text-slate-300">
              {t('settings.platformName')}
            </label>
            <InfoTooltip text={t('settings.platformNameTooltip')} />
          </div>
          <input
            id="settings-platform-name"
            type="text"
            required
            value={draft.platformName}
            onChange={(e) => onChangeDraft({ ...draft, platformName: e.target.value })}
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white"
          />
        </div>
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <label htmlFor="settings-platform-namespace" className="block text-xs font-medium text-slate-300">
              {t('settings.platformNamespace')}
            </label>
            <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.platformNamespaceTooltip')} />
          </div>
          <input
            id="settings-platform-namespace"
            type="text"
            required
            value={draft.platformNamespace}
            onChange={(e) =>
              onChangeDraft({
                ...draft,
                platformNamespace: e.target.value.replace(/[^a-zA-Z0-9._-]/g, ''),
              })
            }
            placeholder="br.com.smarttarget.identity"
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
          />
        </div>
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <label htmlFor="settings-jwt-issuer" className="block text-xs font-medium text-slate-300">
              {t('settings.tokenIssuer')}
            </label>
            <InfoTooltip text={t('settings.tokenIssuerTooltip')} />
          </div>
          <input
            id="settings-jwt-issuer"
            type="text"
            required
            value={draft.jwtIssuer}
            onChange={(e) => onChangeDraft({ ...draft, jwtIssuer: e.target.value })}
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
          />
        </div>
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <label htmlFor="settings-app-base-url" className="block text-xs font-medium text-slate-300">
              {t('settings.authServerCallback')}
            </label>
            <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.authServerCallbackTooltip')} />
          </div>
          <input
            id="settings-app-base-url"
            type="text"
            value={draft.appBaseUrl}
            onChange={(e) => onChangeDraft({ ...draft, appBaseUrl: e.target.value })}
            placeholder={t('settings.autoDetectHost')}
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
          />
        </div>
        <div className="md:col-span-2">
          <div className="flex items-center gap-1.5 mb-1.5">
            <label htmlFor="settings-platform-description" className="block text-xs font-medium text-slate-300">
              {t('settings.descriptionLabel')}
            </label>
            <InfoTooltip text={t('settings.descriptionLabelTooltip')} />
          </div>
          <textarea
            id="settings-platform-description"
            rows={3}
            required
            value={draft.platformDescription}
            onChange={(e) => onChangeDraft({ ...draft, platformDescription: e.target.value })}
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white leading-relaxed"
          />
        </div>
      </div>
    </section>
  );
};
