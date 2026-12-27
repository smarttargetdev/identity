/**
 * File: EdgeAuditConfig.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Componente de configuração de Edge Cache TTL, lote e retenção de auditoria, mascaramento PII e stream SSE.
 * Version: 1.0.0
 * Created: 2026-12-17
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { Database } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip, TooltipAlign } from '../InfoTooltip';

interface EdgeAuditConfigProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const EdgeAuditConfig: React.FC<EdgeAuditConfigProps> = ({
  draft,
  onChangeDraft,
}) => {
  const { t } = useLocale();

  return (
    <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <Database className="w-4 h-4 text-[#F6821F]" />
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-white">{t('settings.edgeAuditTitle')}</h2>
          <InfoTooltip text={t('settings.edgeAuditTooltip')} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <label htmlFor="edge-default-ttl" className="block text-xs font-medium text-slate-300">
              {t('settings.defaultEdgeTtl')}
            </label>
            <InfoTooltip text={t('settings.defaultEdgeTtlTooltip')} />
          </div>
          <input
            id="edge-default-ttl"
            type="number"
            min={0}
            max={3600}
            required
            value={draft.defaultEdgeCacheTtl}
            onChange={(e) => onChangeDraft({ ...draft, defaultEdgeCacheTtl: Number(e.target.value) })}
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
          />
        </div>
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <label htmlFor="edge-audit-batch" className="block text-xs font-medium text-slate-300">
              {t('settings.auditFlushBatch')}
            </label>
            <InfoTooltip text={t('settings.auditFlushBatchTooltip')} />
          </div>
          <input
            id="edge-audit-batch"
            type="number"
            min={1}
            max={100}
            required
            value={draft.auditFlushBatchSize}
            onChange={(e) => onChangeDraft({ ...draft, auditFlushBatchSize: Number(e.target.value) })}
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
          />
        </div>
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <label htmlFor="edge-audit-retention" className="block text-xs font-medium text-slate-300">
              {t('settings.auditRetention')}
            </label>
            <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.auditRetentionTooltip')} />
          </div>
          <input
            id="edge-audit-retention"
            type="number"
            min={7}
            max={3650}
            required
            value={draft.auditRetentionDays}
            onChange={(e) => onChangeDraft({ ...draft, auditRetentionDays: Number(e.target.value) })}
            className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80">
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.edgeCacheEnabled}
              onChange={(e) => onChangeDraft({ ...draft, edgeCacheEnabled: e.target.checked })}
              className="rounded border-slate-700 bg-[#090D16]"
            />
            <span>{t('settings.edgeCacheEnabled')}</span>
          </label>
          <InfoTooltip text={t('settings.edgeCacheEnabledTooltip')} />
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.piiMaskingEnabled}
              onChange={(e) => onChangeDraft({ ...draft, piiMaskingEnabled: e.target.checked })}
              className="rounded border-slate-700 bg-[#090D16]"
            />
            <span>{t('settings.piiMaskingEnabled')}</span>
          </label>
          <InfoTooltip text={t('settings.piiMaskingEnabledTooltip')} />
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.telemetryStreamEnabled}
              onChange={(e) => onChangeDraft({ ...draft, telemetryStreamEnabled: e.target.checked })}
              className="rounded border-slate-700 bg-[#090D16]"
            />
            <span>{t('settings.telemetryStreamEnabled')}</span>
          </label>
          <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.telemetryStreamEnabledTooltip')} />
        </div>
      </div>
    </section>
  );
};
