/**
 * File: SettingsRuntimeBar.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Barra informativa do runtime exibindo ambiente ativo, SQLite, chave RSA, totais e última atualização.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { useLocale } from '../../hooks/UseLocale';
import { ExecutionEnvironment, type PlatformSystemSettings } from '../../domains/Identity';

interface SettingsRuntimeBarProps {
  settings: PlatformSystemSettings;
}

export const SettingsRuntimeBar: React.FC<SettingsRuntimeBarProps> = ({ settings }) => {
  const { locale, t, formatEnvironment } = useLocale();
  if (!settings.runtime) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 bg-[#111827] border border-slate-800/90 rounded-lg text-xs text-slate-400 font-mono tabular-nums">
      <span>
        {t('settings.activeEnvBar')}{' '}
        <strong
          className={
            settings.executionEnvironment === ExecutionEnvironment.PRODUCTION
              ? 'text-amber-400'
              : 'text-emerald-400'
          }
        >
          {formatEnvironment(settings.executionEnvironment)}
        </strong>
      </span>
      <span aria-hidden="true">·</span>
      <span>SQLite: {settings.runtime.sqliteJournalMode}</span>
      <span aria-hidden="true">·</span>
      <span>
        {t('settings.rsaKeyBar')} {settings.runtime.rsaKeyId}
      </span>
      <span aria-hidden="true">·</span>
      <span>
        {t('settings.activeSystemsBar')} {settings.runtime.activeSystemsCount}
      </span>
      <span aria-hidden="true">·</span>
      <span>
        {t('settings.activeUsersBar')} {settings.runtime.activeUsersCount}
      </span>
      <span aria-hidden="true">·</span>
      <span>
        {t('settings.updatedBar')} {new Date(settings.updatedAt).toLocaleString(locale)} ({settings.updatedBy})
      </span>
    </div>
  );
};
