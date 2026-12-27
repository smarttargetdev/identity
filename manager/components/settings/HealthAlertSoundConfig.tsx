/**
 * File: HealthAlertSoundConfig.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Componente de configuração de alerta sonoro de degradação e estado crítico da plataforma com teste de áudio.
 * Version: 1.0.0
 * Created: 2026-12-17
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import { HealthAlertLevel, playHealthAlertSound } from '../../libraries/HealthAlertAudio';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip, TooltipAlign } from '../InfoTooltip';

interface HealthAlertSoundConfigProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const HealthAlertSoundConfig: React.FC<HealthAlertSoundConfigProps> = ({
  draft,
  onChangeDraft,
}) => {
  const { t } = useLocale();

  return (
    <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-2.5 min-w-0">
          {draft.healthAlertSoundEnabled ? (
            <Volume2 className="w-4 h-4 text-[#F6821F] mt-0.5 shrink-0" />
          ) : (
            <VolumeX className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
          )}
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-white">{t('settings.healthSoundTitle')}</h2>
            <InfoTooltip text={t('settings.healthSoundTooltip')} />
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void playHealthAlertSound(HealthAlertLevel.DEGRADED)}
              disabled={!draft.healthAlertSoundEnabled}
              className="px-2.5 py-1 text-[11px] font-medium bg-[#090D16] hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-slate-200 rounded-md transition-colors cursor-pointer"
            >
              {t('settings.testSound')}
            </button>
            <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.testSoundTooltip')} />
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={draft.healthAlertSoundEnabled}
            aria-label={t('settings.healthSoundAria')}
            onClick={() =>
              onChangeDraft({ ...draft, healthAlertSoundEnabled: !draft.healthAlertSoundEnabled })
            }
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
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
