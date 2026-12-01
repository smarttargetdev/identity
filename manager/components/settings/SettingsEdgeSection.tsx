/**
 * File: SettingsEdgeSection.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Seção de configurações de Edge Cache, auditoria em lote, retenção, telemetria SSE e alertas sonoros.
 * Version: 1.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { Database, Volume2, VolumeX } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import { HealthAlertLevel, playHealthAlertSound } from '../../libraries/HealthAlertAudio';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip } from '../InfoTooltip';

interface SettingsEdgeSectionProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const SettingsEdgeSection: React.FC<SettingsEdgeSectionProps> = ({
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
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('settings.defaultEdgeTtl')}
          </label>
          <input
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
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('settings.auditFlushBatch')}
          </label>
          <input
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
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('settings.auditRetention')}
          </label>
          <input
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
        <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.edgeCacheEnabled}
            onChange={(e) => onChangeDraft({ ...draft, edgeCacheEnabled: e.target.checked })}
            className="rounded border-slate-700 bg-[#090D16]"
          />
          <span>{t('settings.edgeCacheEnabled')}</span>
        </label>
        <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.piiMaskingEnabled}
            onChange={(e) => onChangeDraft({ ...draft, piiMaskingEnabled: e.target.checked })}
            className="rounded border-slate-700 bg-[#090D16]"
          />
          <span>{t('settings.piiMaskingEnabled')}</span>
        </label>
        <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.telemetryStreamEnabled}
            onChange={(e) => onChangeDraft({ ...draft, telemetryStreamEnabled: e.target.checked })}
            className="rounded border-slate-700 bg-[#090D16]"
          />
          <span>{t('settings.telemetryStreamEnabled')}</span>
        </label>
      </div>

      <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-2.5 min-w-0">
          {draft.healthAlertSoundEnabled ? (
            <Volume2 className="w-4 h-4 text-[#F6821F] mt-0.5 shrink-0" />
          ) : (
            <VolumeX className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
          )}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-white">{t('settings.healthSoundTitle')}</span>
            <InfoTooltip text={t('settings.healthSoundTooltip')} />
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void playHealthAlertSound(HealthAlertLevel.DEGRADED)}
            disabled={!draft.healthAlertSoundEnabled}
            className="px-2.5 py-1 text-[11px] font-medium bg-[#090D16] hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-slate-200 rounded-md transition-colors"
          >
            {t('settings.testSound')}
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={draft.healthAlertSoundEnabled}
            aria-label={t('settings.healthSoundAria')}
            onClick={() =>
              onChangeDraft({ ...draft, healthAlertSoundEnabled: !draft.healthAlertSoundEnabled })
            }
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
              draft.healthAlertSoundEnabled
                ? 'bg-[#F6821F] border-[#F6821F]'
                : 'bg-[#090D16] border-slate-700'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                draft.healthAlertSoundEnabled ? 'translate-x-4' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </div>
    </section>
  );
};
