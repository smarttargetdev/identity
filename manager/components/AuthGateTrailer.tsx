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

import React, { useState } from 'react';
import {
  AppWindow,
  ChevronDown,
  Clock,
  KeyRound,
  Lock,
  MessageSquare,
  QrCode,
  Server,
  ShieldCheck,
  Tag,
  Zap,
} from 'lucide-react';
import { ExecutionEnvironment, MfaChallengeMethod, SigningAlgorithm } from '../domains/Identity';
import { useLocale } from '../hooks/UseLocale';
import { InfoTooltip } from './InfoTooltip';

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
  defaultCollapsed?: boolean;
}

export const AuthGateTrailer: React.FC<AuthGateTrailerProps> = ({
  system,
  fallbackSlug,
  executionEnvironment,
  defaultCollapsed = true,
}) => {
  const { t, formatDuration, formatEnvironment } = useLocale();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  const hasEnvironment = executionEnvironment !== null && executionEnvironment !== undefined;
  const envLabel = hasEnvironment ? formatEnvironment(executionEnvironment) : '';
  const systemDisplayName = system?.name || fallbackSlug || '—';

  const envBadgeClass =
    executionEnvironment === ExecutionEnvironment.PRODUCTION
      ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/45 dark:text-amber-300 dark:border-amber-700/60'
      : executionEnvironment === ExecutionEnvironment.STAGING
        ? 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/45 dark:text-sky-300 dark:border-sky-700/60'
        : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/45 dark:text-emerald-300 dark:border-emerald-700/60';

  const rawMfaMethods = (system?.allowedMfaMethods || []).map((raw) => raw.trim().toLowerCase());
  const hasAnyMfa = Boolean(system?.requireMfa) || rawMfaMethods.length > 0;
  const mfaCards: Array<{ key: string; label: string; icon: React.ReactNode }> = [];
  if (hasAnyMfa) {
    mfaCards.push({
      key: '2fa',
      label: '2FA',
      icon: <Lock className="w-2.5 h-2.5 shrink-0" />,
    });
  }
  for (const method of rawMfaMethods) {
    if (method === MfaChallengeMethod.TOTP && !mfaCards.some((c) => c.key === 'totp')) {
      mfaCards.push({
        key: 'totp',
        label: 'TOTP',
        icon: <QrCode className="w-2.5 h-2.5 shrink-0" />,
      });
    } else if (method === 'otp' && !mfaCards.some((c) => c.key === 'otp')) {
      mfaCards.push({
        key: 'otp',
        label: 'OTP',
        icon: <KeyRound className="w-2.5 h-2.5 shrink-0" />,
      });
    } else if (method === MfaChallengeMethod.SMS && !mfaCards.some((c) => c.key === 'sms')) {
      mfaCards.push({
        key: 'sms',
        label: 'SMS',
        icon: <MessageSquare className="w-2.5 h-2.5 shrink-0" />,
      });
    } else if (method === MfaChallengeMethod.BACKUP_CODE && !mfaCards.some((c) => c.key === 'otp')) {
      mfaCards.push({
        key: 'otp',
        label: t('trailer.mfaBackup'),
        icon: <KeyRound className="w-2.5 h-2.5 shrink-0" />,
      });
    } else if (
      method &&
      method !== MfaChallengeMethod.TOTP &&
      method !== MfaChallengeMethod.SMS &&
      method !== MfaChallengeMethod.BACKUP_CODE &&
      !mfaCards.some((c) => c.key === method)
    ) {
      mfaCards.push({
        key: method,
        label: method.toUpperCase(),
        icon: <KeyRound className="w-2.5 h-2.5 shrink-0" />,
      });
    }
  }

  const mfaCardClass = system?.requireMfa
    ? 'bg-orange-50 text-orange-700 border-orange-300 dark:bg-[#F6821F]/15 dark:text-[#F6821F] dark:border-[#F6821F]/45'
    : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700';

  if (!hasEnvironment && !system && !fallbackSlug) {
    return null;
  }

  return (
    <section
      aria-label={t('trailer.aria')}
      className="rounded-lg border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#090D16]/90 transition-colors duration-150"
    >
      <div className="py-1">
        {/* System (Collapse Toggle) */}
        <div
          onClick={() => setCollapsed((prev) => !prev)}
          className="w-full flex items-center justify-between gap-3 px-3.5 py-2 text-left rounded-t-lg hover:bg-slate-50 dark:hover:bg-slate-900/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AppWindow className="w-3.5 h-3.5 text-[#D96B0D] dark:text-[#F6821F] shrink-0" />
            <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
              {t('trailer.system')}
            </span>
            <InfoTooltip text={t('trailer.systemTooltip')} />
          </div>
          <button
            type="button"
            onClick={(ev) => {
              ev.stopPropagation();
              setCollapsed((prev) => !prev);
            }}
            aria-expanded={!collapsed}
            className="flex items-center justify-end gap-2 min-w-0 focus:outline-none"
          >
            <span className="text-xs font-semibold text-slate-900 dark:text-white truncate text-right">
              {systemDisplayName}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-150 ${
                collapsed ? '' : 'rotate-180'
              }`}
            />
          </button>
        </div>

        {/* Execution Environment */}
        <div className="flex items-center justify-between gap-3 px-3.5 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <Server className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
              {t('trailer.environment')}
            </span>
            <InfoTooltip text={t('trailer.environmentTooltip')} />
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

        {!collapsed &&
          (system ? (
            <>
          {/* Algorithm */}
          <div className="flex items-center justify-between gap-3 px-3.5 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <KeyRound className="w-3.5 h-3.5 text-[#D96B0D] dark:text-[#F6821F] shrink-0" />
              <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                {t('trailer.signingAlg')}
              </span>
              <InfoTooltip text={t('trailer.signingAlgTooltip')} />
            </div>
            {(() => {
              const isHmac = system.signingAlg === SigningAlgorithm.HS256;
              const algLabel = isHmac ? SigningAlgorithm.HS256 : SigningAlgorithm.RS256;
              const algTooltip = isHmac ? t('trailer.signingAlgHmac') : t('trailer.signingAlgRsa');
              return (
                <span
                  tabIndex={0}
                  aria-label={`${algLabel} (${algTooltip})`}
                  title={algTooltip}
                  className="relative group inline-flex items-center justify-end font-mono text-xs font-semibold text-slate-900 dark:text-white focus:outline-none cursor-help shrink-0"
                >
                  <span>{algLabel}</span>
                  <span
                    role="tooltip"
                    className="absolute bottom-full right-0 mb-1.5 z-40 px-2 py-1 rounded-md bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-700/90 text-[11px] font-sans font-medium text-slate-700 dark:text-slate-200 shadow-xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
                  >
                    {algTooltip}
                  </span>
                </span>
              );
            })()}
          </div>

          {/* Token */}
          <div className="flex items-center justify-between gap-3 px-3.5 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                {t('trailer.tokenTtl')}
              </span>
              <InfoTooltip text={t('trailer.tokenTtlTooltip')} />
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white text-right shrink-0">
              {formatDuration(system.jwtTtlSeconds)}
            </span>
          </div>

          {/* Cache */}
          <div className="flex items-center justify-between gap-3 px-3.5 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                {t('trailer.cacheTtl')}
              </span>
              <InfoTooltip text={t('trailer.cacheTtlTooltip')} />
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white text-right shrink-0">
              {system.edgeCacheTtl > 0
                ? formatDuration(system.edgeCacheTtl)
                : t('trailer.cacheBypass')}
            </span>
          </div>

          {/* Security */}
          <div className="flex items-center justify-between gap-3 px-3.5 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                {t('trailer.secureAuth')}
              </span>
              <InfoTooltip text={t('trailer.secureAuthTooltip')} />
            </div>
            <div
              className="flex flex-wrap items-center justify-end gap-1.5"
              title={system.requireMfa ? t('trailer.mfaRequired') : t('trailer.mfaOptional')}
            >
              {mfaCards.length > 0 ? (
                mfaCards.map((card) => (
                  <span
                    key={card.key}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold ${mfaCardClass}`}
                  >
                    {card.icon}
                    <span>{card.label}</span>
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
            <div className="flex items-center justify-between gap-3 px-3.5 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <Tag className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                  {t('trailer.clientId')}
                </span>
                <InfoTooltip text={t('trailer.clientIdTooltip')} />
              </div>
              <span className="font-mono text-xs text-slate-700 dark:text-slate-300 truncate text-right">
                {system.clientId}
              </span>
            </div>
          )}
            </>
          ) : (
            <div className="px-3.5 py-2 text-xs text-slate-500 dark:text-slate-400">
              {t('trailer.awaitingSystem')}
            </div>
          ))}
      </div>
    </section>
  );
};
