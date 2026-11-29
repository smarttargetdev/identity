/**
 * File: AuthGateTrailer.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Componente de rodapé informativo (trailer) das telas de Login e Obter Token com políticas formatadas do sistema.
 * Version: 1.0.0
 * Created: 2026-11-28
 * Modified: 2026-11-28
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { Clock, KeyRound, Lock, ShieldCheck, Zap } from 'lucide-react';
import type { ExecutionEnvironment } from '../domains/Identity';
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
  executionEnvironment,
}) => {
  const { t, formatDuration, formatEnvironment } = useLocale();

  const envLabel = executionEnvironment ? formatEnvironment(executionEnvironment) : '';

  const envBadgeClass =
    executionEnvironment === 'Produção'
      ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/45 dark:text-amber-300 dark:border-amber-700/60'
      : executionEnvironment === 'Homologação'
        ? 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/45 dark:text-sky-300 dark:border-sky-700/60'
        : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/45 dark:text-emerald-300 dark:border-emerald-700/60';

  const mfaMethods = (system?.allowedMfaMethods || []).map((raw) => {
    const normalized = raw.toLowerCase();
    if (normalized === 'totp') return t('trailer.mfaTotp');
    if (normalized === 'sms') return t('trailer.mfaSms');
    if (normalized === 'backup_code') return t('trailer.mfaBackup');
    return raw.toUpperCase();
  });

  if (!executionEnvironment && !system) {
    return null;
  }

  return (
    <section
      aria-label={t('trailer.aria')}
      className="rounded-lg border border-slate-200 dark:border-slate-800/90 bg-slate-50/90 dark:bg-[#090D16]/90 overflow-hidden transition-colors duration-150"
    >
      {/* Top Bar: Execution Environment */}
      {envLabel && (
        <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-[#0D131F]/80 flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {t('trailer.environment')}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-medium shrink-0 ${envBadgeClass}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                executionEnvironment === 'Produção'
                  ? 'bg-amber-500 dark:bg-amber-400'
                  : executionEnvironment === 'Homologação'
                    ? 'bg-sky-500 dark:bg-sky-400'
                    : 'bg-emerald-500 dark:bg-emerald-400'
              }`}
            />
            <span>{envLabel}</span>
          </span>
        </div>
      )}

      {/* Policy Grid */}
      {system ? (
        <div className="p-3.5 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Signing Algorithm */}
            <div className="flex items-start gap-2.5 p-2.5 rounded-md bg-white dark:bg-[#111827]/75 border border-slate-200/80 dark:border-slate-800/80">
              <KeyRound className="w-3.5 h-3.5 text-[#D96B0D] dark:text-[#F6821F] mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t('trailer.signingAlg')}
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                    {system.signingAlg}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {system.signingAlg === 'HS256'
                      ? t('trailer.signingAlgHmac')
                      : t('trailer.signingAlgRsa')}
                  </span>
                </div>
              </div>
            </div>

            {/* Token Expiration */}
            <div className="flex items-start gap-2.5 p-2.5 rounded-md bg-white dark:bg-[#111827]/75 border border-slate-200/80 dark:border-slate-800/80">
              <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t('trailer.tokenTtl')}
                </div>
                <div className="mt-0.5 font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white">
                  {formatDuration(system.jwtTtlSeconds)}
                </div>
              </div>
            </div>

            {/* Edge Cache Expiration */}
            <div className="flex items-start gap-2.5 p-2.5 rounded-md bg-white dark:bg-[#111827]/75 border border-slate-200/80 dark:border-slate-800/80">
              <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t('trailer.cacheTtl')}
                </div>
                <div className="mt-0.5 font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white">
                  {system.edgeCacheTtl > 0
                    ? formatDuration(system.edgeCacheTtl)
                    : t('trailer.cacheBypass')}
                </div>
              </div>
            </div>

            {/* Secure Auth / 2FA */}
            <div className="flex items-start gap-2.5 p-2.5 rounded-md bg-white dark:bg-[#111827]/75 border border-slate-200/80 dark:border-slate-800/80">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('trailer.secureAuth')}
                  </span>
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
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {mfaMethods.length > 0 ? (
                    mfaMethods.map((methodLabel) => (
                      <span
                        key={methodLabel}
                        className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#090D16] border border-slate-200 dark:border-slate-700/80 font-mono text-[10px] text-slate-700 dark:text-slate-300"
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
            </div>
          </div>

          {system.clientId && (
            <div className="px-2.5 py-1.5 rounded bg-white/60 dark:bg-[#111827]/45 border border-slate-200/70 dark:border-slate-800/70 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-500 dark:text-slate-400">{t('trailer.clientId')}</span>
              <span className="font-mono text-slate-700 dark:text-slate-300 truncate">
                {system.clientId}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
          {t('trailer.awaitingSystem')}
        </div>
      )}
    </section>
  );
};
