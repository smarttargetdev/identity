/**
 * File: SettingsPlatformSection.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Seção de configurações da plataforma (identidade, namespace, versão semântica e copyright).
 * Version: 1.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { Copyright, Globe, Link2, Tag } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip } from '../InfoTooltip';

interface SettingsPlatformSectionProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
  onNavigateToSystems?: () => void;
}

export const SettingsPlatformSection: React.FC<SettingsPlatformSectionProps> = ({
  draft,
  onChangeDraft,
  onNavigateToSystems,
}) => {
  const { t } = useLocale();

  return (
    <>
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
            <label htmlFor="settings-platform-name" className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('settings.platformName')}
            </label>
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
            <label htmlFor="settings-platform-namespace" className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('settings.platformNamespace')}
            </label>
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
            <label htmlFor="settings-jwt-issuer" className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('settings.tokenIssuer')}
            </label>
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
            <label htmlFor="settings-app-base-url" className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('settings.authServerCallback')}
            </label>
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
            <label htmlFor="settings-platform-description" className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('settings.descriptionLabel')}
            </label>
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

      <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <Tag className="w-4 h-4 text-[#F6821F]" />
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-white">{t('settings.versionTitle')}</h2>
            <InfoTooltip text={t('settings.versionTooltip')} />
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="settings-version-release" className="block text-xs font-medium text-slate-300 mb-1.5">
                {t('settings.versionRelease')}
              </label>
              <input
                id="settings-version-release"
                type="number"
                min={0}
                required
                value={draft.versionRelease}
                onChange={(e) => onChangeDraft({ ...draft, versionRelease: Number(e.target.value) })}
                className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
              />
            </div>
            <div>
              <label htmlFor="settings-version-revision" className="block text-xs font-medium text-slate-300 mb-1.5">
                {t('settings.versionRevision')}
              </label>
              <input
                id="settings-version-revision"
                type="number"
                min={0}
                required
                value={draft.versionRevision}
                onChange={(e) => onChangeDraft({ ...draft, versionRevision: Number(e.target.value) })}
                className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
              />
            </div>
            <div>
              <label htmlFor="settings-version-build" className="block text-xs font-medium text-slate-300 mb-1.5">
                {t('settings.versionBuild')}
              </label>
              <input
                id="settings-version-build"
                type="number"
                min={0}
                required
                value={draft.versionBuild}
                onChange={(e) => onChangeDraft({ ...draft, versionBuild: Number(e.target.value) })}
                className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label htmlFor="settings-version-code" className="block text-xs font-medium text-slate-300 mb-1.5">
                {t('settings.versionCode')}
              </label>
              <input
                id="settings-version-code"
                type="number"
                min={0}
                required
                value={draft.versionCode}
                onChange={(e) => onChangeDraft({ ...draft, versionCode: Number(e.target.value) })}
                className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="settings-version-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                {t('settings.versionName')}
              </label>
              <input
                id="settings-version-name"
                type="text"
                required
                value={draft.versionName}
                onChange={(e) => onChangeDraft({ ...draft, versionName: e.target.value })}
                placeholder="genesis"
                className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
              />
            </div>
          </div>
        </div>
      </section>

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
            <label htmlFor="settings-company-name" className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('settings.company')}
            </label>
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
            <label htmlFor="settings-copyright-year" className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('settings.year')}
            </label>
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
    </>
  );
};
