/**
 * File: AuthGateTrailer.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Painel de propriedades das telas de Login e Obter Token com linhas de ícone e label à esquerda e valor alinhado à direita.
 * Version: 1.2.0
 * Created: 2026-11-28
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { AppWindow, Clock, KeyRound, Lock, Server, ShieldCheck, Tag, Zap } from 'lucide-react';
import { ExecutionEnvironment, MfaChallengeMethod, SigningAlgorithm } from '../domains/Identity';
import { useLocale } from '../hooks/UseLocale';

export interface AuthGateTrailerSystem {
  name?: string;
  slug: string;
  clientId?: string;
  signingAlg: string;
  jwtTtlSeconds: number;
  edgeCacheTtl: number;
  requireMfa: boolean;
  allowedMfaMethods: string[];
}

interface AuthGateTrailerProps {
  system?: AuthGateTrailerSystem | null;
  fallbackSlug?: string;
  executionEnvironment?: ExecutionEnvironment | null;
}

export const AuthGateTrailer: React.FC<AuthGateTrailerProps> = ({
  system,
  fallbackSlug,
  executionEnvironment,
}) => {
  const { t, formatDuration, formatEnvironment } = useLocale();

  const hasEnvironment = executionEnvironment !== null && executionEnvironment !== undefined;
  const envLabel = hasEnvironment ? formatEnvironment(executionEnvironment) : '';
  const systemDisplayName = system?.name || fallbackSlug || '—';

  const envBadgeClass =
    executionEnvironment === ExecutionEnvironment.PRODUCTION
      ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/45 dark:text-amber-300 dark:border-amber-700/60'
      : executionEnvironment === ExecutionEnvironment.STAGING
        ? 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/45 dark:text-sky-300 dark:border-sky-700/60'
        : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/45 dark:text-emerald-300 dark:border-emerald-700/60';

  const mfaMethods = (system?.allowedMfaMethods || []).map((raw) => {
    const normalized = raw.toLowerCase();
    if (normalized === MfaChallengeMethod.TOTP) return t('trailer.mfaTotp');
    if (normalized === MfaChallengeMethod.SMS) return t('trailer.mfaSms');
    if (normalized === MfaChallengeMethod.BACKUP_CODE) return t('trailer.mfaBackup');
    return raw.toUpperCase();
  });

  if (!hasEnvironment && !system && !fallbackSlug) {
    return null;
  }

  return (
    <section
      aria-label={t('trailer.aria')}
      className="rounded-lg border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#090D16]/90 overflow-hidden transition-colors duration-150 divide-y divide-slate-200/80 dark:divide-slate-800/80"
    >
      {/* System */}
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <AppWindow className="w-3.5 h-3.5 text-[#D96B0D] dark:text-[#F6821F] shrink-0" />
          <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
            {t('trailer.system')}
          </span>
        </div>
        <span className="text-xs font-semibold text-slate-900 dark:text-white truncate text-right">
          {systemDisplayName}
        </span>
      </div>

      {/* Execution Environment */}
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Server className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
          <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
            {t('trailer.environment')}
          </span>
        </div>
        <div className="flex items-center justify-end shrink-0">
          {envLabel ? (
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-medium ${envBadgeClass}`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  executionEnvironment === ExecutionEnvironment.PRODUCTION
                    ? 'bg-amber-500 dark:bg-amber-400'
                    : executionEnvironment === ExecutionEnvironment.STAGING
                      ? 'bg-sky-500 dark:bg-sky-400'
                      : 'bg-emerald-500 dark:bg-emerald-400'
                }`}
              />
              <span>{envLabel}</span>
            </span>
          ) : (
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">—</span>
          )}
        </div>
      </div>

      {system ? (
        <>
          {/* Signing Algorithm */}
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <KeyRound className="w-3.5 h-3.5 text-[#D96B0D] dark:text-[#F6821F] shrink-0" />
              <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                {t('trailer.signingAlg')}
              </span>
            </div>
            <div className="flex items-center justify-end gap-2 min-w-0 text-right">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {system.signingAlg === SigningAlgorithm.HS256
                  ? t('trailer.signingAlgHmac')
                  : t('trailer.signingAlgRsa')}
              </span>
              <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white shrink-0">
                {system.signingAlg}
              </span>
            </div>
          </div>

          {/* Token Expiration */}
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                {t('trailer.tokenTtl')}
              </span>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white text-right shrink-0">
              {formatDuration(system.jwtTtlSeconds)}
            </span>
          </div>

          {/* Edge Cache Expiration */}
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                {t('trailer.cacheTtl')}
              </span>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white text-right shrink-0">
              {system.edgeCacheTtl > 0
                ? formatDuration(system.edgeCacheTtl)
                : t('trailer.cacheBypass')}
            </span>
          </div>

          {/* Secure Auth / 2FA */}
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                {t('trailer.secureAuth')}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                  system.requireMfa
                    ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700/60'
                    : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700'
                }`}
              >
                <Lock className="w-2.5 h-2.5" />
                <span>
                  {system.requireMfa ? t('trailer.mfaRequired') : t('trailer.mfaOptional')}
                </span>
              </span>
              {mfaMethods.length > 0 ? (
                mfaMethods.map((methodLabel) => (
                  <span
                    key={methodLabel}
                    className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#111827] border border-slate-200 dark:border-slate-700/80 font-mono text-[10px] text-slate-700 dark:text-slate-300"
                  >
                    {methodLabel}
                  </span>
                ))
              ) : (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t('trailer.mfaNone')}
                </span>
              )}
            </div>
          </div>

          {/* Client ID */}
          {system.clientId && (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <Tag className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                  {t('trailer.clientId')}
                </span>
              </div>
              <span className="font-mono text-xs text-slate-700 dark:text-slate-300 truncate text-right">
                {system.clientId}
              </span>
            </div>
          )}
        </>
      ) : (
        <div className="px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400">
          {t('trailer.awaitingSystem')}
        </div>
      )}
    </section>
  );
};
