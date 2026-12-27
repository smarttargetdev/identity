/**
 * File: WorkerWranglerConfig.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Componente de configuração do Cloudflare Worker e parâmetros Wrangler (nome, conta, compatibilidade, rota e workers.dev).
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { Terminal } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip, TooltipAlign } from '../InfoTooltip';

interface WorkerWranglerConfigProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const WorkerWranglerConfig: React.FC<WorkerWranglerConfigProps> = ({
  draft,
  onChangeDraft,
}) => {
  const { t } = useLocale();

  return (
    <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <Terminal className="w-4 h-4 text-[#F6821F]" />
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-white">{t('settings.workerWranglerTitle')}</h2>
          <InfoTooltip text={t('settings.workerWranglerTooltip')} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <label className="block text-xs font-medium text-slate-300">
              {t('settings.workerName')}
            </label>
            <InfoTooltip text={t('settings.workerNameTooltip')} />
          </div>
          <input
            type="text"
            required
            value={draft.infraWorkerName}
            onChange={(e) =>
              onChangeDraft({
                ...draft,
                infraWorkerName: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
              })
            }
            placeholder="idp-edge-worker"
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
          />
        </div>
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <label className="block text-xs font-medium text-slate-300">
              {t('settings.cfAccountId')}
            </label>
            <InfoTooltip text={t('settings.cfAccountIdTooltip')} />
          </div>
          <input
            type="text"
            value={draft.infraAccountId}
            onChange={(e) =>
              onChangeDraft({
                ...draft,
                infraAccountId: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
              })
            }
            placeholder={t('settings.cfAccountPlaceholder')}
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
          />
        </div>
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <label className="block text-xs font-medium text-slate-300">
              {t('settings.compatDate')}
            </label>
            <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.compatDateTooltip')} />
          </div>
          <input
            type="date"
            required
            value={draft.infraCompatibilityDate}
            onChange={(e) => onChangeDraft({ ...draft, infraCompatibilityDate: e.target.value })}
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
          />
        </div>
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <label className="block text-xs font-medium text-slate-300">
              {t('settings.compatFlags')}
            </label>
            <InfoTooltip text={t('settings.compatFlagsTooltip')} />
          </div>
          <input
            type="text"
            required
            value={draft.infraCompatibilityFlags}
            onChange={(e) => onChangeDraft({ ...draft, infraCompatibilityFlags: e.target.value })}
            placeholder="nodejs_compat"
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
          />
        </div>
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <label className="block text-xs font-medium text-slate-300">
              {t('settings.workerJwtIssuer')}
            </label>
            <InfoTooltip text={t('settings.workerJwtIssuerTooltip')} />
          </div>
          <input
            type="text"
            value={draft.infraWorkerJwtIssuer}
            onChange={(e) => onChangeDraft({ ...draft, infraWorkerJwtIssuer: e.target.value })}
            placeholder={t('settings.globalDefaultPlaceholder', { issuer: draft.jwtIssuer })}
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
          />
        </div>
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <label className="block text-xs font-medium text-slate-300">
              {t('settings.customRoute')}
            </label>
            <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.customRouteTooltip')} />
          </div>
          <input
            type="text"
            value={draft.infraCustomRoute}
            onChange={(e) => onChangeDraft({ ...draft, infraCustomRoute: e.target.value })}
            placeholder="iam.sua-empresa.com"
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
          />
        </div>
      </div>

      <div className="pt-2 border-t border-slate-800/80 flex items-center gap-2">
        <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.infraWorkersDev}
            onChange={(e) => onChangeDraft({ ...draft, infraWorkersDev: e.target.checked })}
            className="rounded border-slate-700 bg-[#090D16]"
          />
          <span>{t('settings.enableWorkersDev')}</span>
        </label>
        <InfoTooltip text={t('settings.enableWorkersDevTooltip')} />
      </div>
    </section>
  );
};
