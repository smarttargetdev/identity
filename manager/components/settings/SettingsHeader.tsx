/**
 * File: SettingsHeader.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Cabeçalho padronizado das telas de configuração com título da aba ativa, contador de exceções e ações de descartar, restaurar e salvar.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import { InfoTooltip } from '../InfoTooltip';

interface SettingsHeaderProps {
  title: string;
  showErrorCount?: boolean;
  errorLogCount?: number | null;
  showFormActions: boolean;
  isDirty: boolean;
  loading: boolean;
  saving: boolean;
  hasDraft: boolean;
  onDiscard: () => void;
  onRequestReset: () => void;
}

export const SettingsHeader: React.FC<SettingsHeaderProps> = ({
  title,
  showErrorCount = false,
  errorLogCount = null,
  showFormActions,
  isDirty,
  loading,
  saving,
  hasDraft,
  onDiscard,
  onRequestReset,
}) => {
  const { t } = useLocale();

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-2">
        <h1 className="font-display text-xl font-semibold text-white">{title}</h1>
        <InfoTooltip text={t('settings.tooltip')} />
        {showErrorCount && errorLogCount !== null && errorLogCount > 0 && (
          <span className="text-xs font-mono tabular-nums text-red-300">
            · {t('settings.recordsCount', { count: errorLogCount })}
          </span>
        )}
      </div>

      {showFormActions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isDirty && (
            <button
              type="button"
              onClick={onDiscard}
              className="px-3 py-2 text-xs text-slate-300 hover:text-white border border-slate-700 rounded-md whitespace-nowrap"
            >
              {t('settings.discardChanges')}
            </button>
          )}
          <button
            type="button"
            onClick={onRequestReset}
            disabled={loading || saving}
            aria-label={t('settings.reset')}
            title={t('settings.reset')}
            className="relative group flex items-center justify-center p-2 text-xs text-slate-200 hover:text-white bg-[#111827] border border-slate-700/80 rounded-md transition-colors disabled:opacity-50 shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
            <span
              role="tooltip"
              className="absolute top-full right-0 mt-1.5 z-40 px-2 py-1 rounded-md bg-[#090D16] border border-slate-700/90 text-[11px] font-medium text-slate-200 shadow-xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
            >
              {t('settings.reset')}
            </span>
          </button>
          <button
            type="submit"
            form="system-settings-form"
            disabled={loading || saving || !hasDraft}
            aria-label={t('settings.save')}
            title={t('settings.save')}
            className="relative group flex items-center justify-center p-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] disabled:opacity-50 text-slate-950 rounded-md transition-colors shrink-0"
          >
            <Save className={`w-4 h-4 ${saving ? 'animate-pulse' : ''}`} />
            <span
              role="tooltip"
              className="absolute top-full right-0 mt-1.5 z-40 px-2 py-1 rounded-md bg-[#090D16] border border-slate-700/90 text-[11px] font-medium text-slate-200 shadow-xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
            >
              {t('settings.save')}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
