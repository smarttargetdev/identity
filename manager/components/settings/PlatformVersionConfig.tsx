/**
 * File: PlatformVersionConfig.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Componente de configuração de versionamento semântico, build e codinome da plataforma.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { Tag } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip, TooltipAlign } from '../InfoTooltip';

interface PlatformVersionConfigProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const PlatformVersionConfig: React.FC<PlatformVersionConfigProps> = ({
  draft,
  onChangeDraft,
}) => {
  const { t } = useLocale();

  return (
    <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <Tag className="w-4 h-4 text-[#F6821F]" />
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-white">{t('settings.versionTitle')}</h2>
          <InfoTooltip text={t('settings.versionTooltip')} />
        </div>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 mb-1.5">
              <label htmlFor="settings-version-release" className="block text-xs font-medium text-slate-300">
                {t('settings.versionRelease')}
              </label>
              <InfoTooltip text={t('settings.versionReleaseTooltip')} />
            </div>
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
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 mb-1.5">
              <label htmlFor="settings-version-revision" className="block text-xs font-medium text-slate-300">
                {t('settings.versionRevision')}
              </label>
              <InfoTooltip text={t('settings.versionRevisionTooltip')} />
            </div>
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
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 mb-1.5">
              <label htmlFor="settings-version-build" className="block text-xs font-medium text-slate-300">
                {t('settings.versionBuild')}
              </label>
              <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.versionBuildTooltip')} />
            </div>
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

        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <div className="col-span-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-1.5">
              <label htmlFor="settings-version-code" className="block text-xs font-medium text-slate-300">
                {t('settings.versionCode')}
              </label>
              <InfoTooltip text={t('settings.versionCodeTooltip')} />
            </div>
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
          <div className="col-span-2 min-w-0">
            <div className="flex items-center gap-1.5 mb-1.5">
              <label htmlFor="settings-version-name" className="block text-xs font-medium text-slate-300">
                {t('settings.versionName')}
              </label>
              <InfoTooltip text={t('settings.versionNameTooltip')} />
            </div>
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
  );
};
