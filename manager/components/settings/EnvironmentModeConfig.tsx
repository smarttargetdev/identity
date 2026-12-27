/**
 * File: EnvironmentModeConfig.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Componente de configuração do ambiente de execução (Desenvolvimento, Homologação e Produção).
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { Server } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import type { I18nKey } from '../../libraries/I18n';
import {
  EXECUTION_ENVIRONMENTS_META,
  ExecutionEnvironment,
  type PlatformSystemSettings,
} from '../../domains/Identity';
import { InfoTooltip, TooltipAlign } from '../InfoTooltip';

interface EnvironmentModeConfigProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

const ENVIRONMENT_DESC_KEYS: Record<ExecutionEnvironment, I18nKey> = {
  [ExecutionEnvironment.DEVELOPMENT]: 'settings.envDevDesc',
  [ExecutionEnvironment.STAGING]: 'settings.envHomologDesc',
  [ExecutionEnvironment.PRODUCTION]: 'settings.envProdDesc',
};

const ENVIRONMENT_TOOLTIP_KEYS: Record<ExecutionEnvironment, I18nKey> = {
  [ExecutionEnvironment.DEVELOPMENT]: 'settings.envDevTooltip',
  [ExecutionEnvironment.STAGING]: 'settings.envHomologTooltip',
  [ExecutionEnvironment.PRODUCTION]: 'settings.envProdTooltip',
};

export const EnvironmentModeConfig: React.FC<EnvironmentModeConfigProps> = ({
  draft,
  onChangeDraft,
}) => {
  const { t, formatEnvironment } = useLocale();

  return (
    <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <Server className="w-4 h-4 text-[#F6821F]" />
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-white">{t('settings.envSectionTitle')}</h2>
          <InfoTooltip text={t('settings.envSectionTooltip')} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {EXECUTION_ENVIRONMENTS_META.map((envOpt) => {
          const selected = draft.executionEnvironment === envOpt.value;
          const isProd = envOpt.value === ExecutionEnvironment.PRODUCTION;
          return (
            <div key={envOpt.value} className="relative">
              <button
                type="button"
                onClick={() =>
                  onChangeDraft({
                    ...draft,
                    executionEnvironment: envOpt.value,
                    executionEnvironmentLabel: envOpt.label,
                  })
                }
                className={`w-full h-full text-left p-3.5 pr-9 rounded-md border transition-colors ${
                  selected
                    ? 'bg-[#F6821F]/15 border-[#F6821F] text-white'
                    : 'bg-[#090D16] border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{formatEnvironment(envOpt.value)}</span>
                  <span className="text-[10px] font-mono tabular-nums text-slate-400">
                    #{envOpt.value} · {envOpt.code}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  {t(ENVIRONMENT_DESC_KEYS[envOpt.value])}
                </div>
              </button>
              <div className="absolute top-3 right-2.5">
                <InfoTooltip
                  align={isProd ? TooltipAlign.RIGHT : TooltipAlign.LEFT}
                  text={t(ENVIRONMENT_TOOLTIP_KEYS[envOpt.value])}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
