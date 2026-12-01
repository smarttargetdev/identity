/**
 * File: ConsoleHeader.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Componente de cabeçalho fixo com logotipo, nome do sistema, botão de colapso do menu lateral, controles operacionais e toggle de tema.
 * Version: 1.0.0
 * Created: 2026-11-28
 * Modified: 2026-11-28
 * Developer: Osvandir Júnior
 */

import React from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  LogOut,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { BrandHeader } from './BrandHeader';
import { LanguageToggle } from './LanguageToggle';
import { LatencySparkline } from './LatencySparkline';
import { ThemeToggle } from './ThemeToggle';
import { useLocale } from '../hooks/UseLocale';
import { EdgeCacheStatus, type DiagnosticHeaders } from '../domains/Identity';
import { SystemHealthLevel, type SystemHealthState } from '../hooks/UseSystemHealth';

export interface ConsoleBreadcrumb {
  group: string;
  section: string;
  detail: string | null;
}

interface ConsoleHeaderProps {
  platformName: string;
  breadcrumb: ConsoleBreadcrumb;
  isExpandedView: boolean;
  onToggleExpandedView: () => void;
  lastDiag: DiagnosticHeaders | null;
  systemHealth: SystemHealthState;
  formattedRemaining: string;
  isExpiringSoon: boolean;
  onLogout: () => void;
}

export const ConsoleHeader: React.FC<ConsoleHeaderProps> = ({
  platformName,
  breadcrumb,
  isExpandedView,
  onToggleExpandedView,
  lastDiag,
  systemHealth,
  formattedRemaining,
  isExpiringSoon,
  onLogout,
}) => {
  const { t } = useLocale();

  return (
    <header className="fixed top-0 inset-x-0 z-30 h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800/80 bg-white/95 dark:bg-[#090D16]/95 backdrop-blur flex items-center justify-between gap-4 transition-colors duration-150">
      {/* Left: Brand Logo & Name, Breadcrumb */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <div className="shrink-0">
          <BrandHeader platformName={platformName} />
        </div>

        <span aria-hidden="true" className="hidden lg:inline-block h-4 w-px bg-slate-200 dark:bg-slate-800 mx-1 shrink-0" />

        <nav aria-label={t('header.breadcrumbAria')} className="hidden lg:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 min-w-0">
          <span className="text-slate-500 truncate">{breadcrumb.group}</span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            /
          </span>
          <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{breadcrumb.section}</span>
          {breadcrumb.detail && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                /
              </span>
              <span className="text-[#D96B0D] dark:text-[#F6821F] font-medium truncate">{breadcrumb.detail}</span>
            </>
          )}
        </nav>
      </div>

      {/* Right: Action Buttons, Telemetry Status, Theme Toggle & Logout */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {lastDiag && (
          <div className="hidden xl:flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap mr-1">
            <span className={lastDiag.cacheStatus === EdgeCacheStatus.HIT ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
              CF:{lastDiag.cacheStatus}
            </span>
            <span aria-hidden="true">·</span>
            <span>{lastDiag.durationMs.toFixed(1)}ms</span>
            <span aria-hidden="true">·</span>
            <span>SQL:{lastDiag.sqliteQueriesCount}</span>
          </div>
        )}

        <div
          role="status"
          aria-label={`${t('header.healthAria', { label: systemHealth.label })}${
            systemHealth.avgLatencyMs !== null
              ? t('header.healthAriaLatency', { avg: systemHealth.avgLatencyMs.toFixed(1) })
              : ''
          }`}
          title={
            systemHealth.avgLatencyMs !== null
              ? t('header.healthTooltip', {
                  label: systemHealth.label,
                  avg: systemHealth.avgLatencyMs.toFixed(1),
                  count: systemHealth.sampleCount,
                  max: systemHealth.maxLatencyMs?.toFixed(1) ?? '0.0',
                  trendMax: systemHealth.latencyTrend
                    .reduce((acc, p) => Math.max(acc, p.avgLatencyMs), 0)
                    .toFixed(1),
                })
              : t('header.healthCalculating')
          }
          className={`hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-md border text-[11px] whitespace-nowrap ${
            systemHealth.level === SystemHealthLevel.CRITICAL
              ? 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/35 dark:border-red-800/60 dark:text-red-200'
              : systemHealth.level === SystemHealthLevel.DEGRADED
                ? 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/35 dark:border-amber-700/60 dark:text-amber-200'
                : systemHealth.level === SystemHealthLevel.HEALTHY
                  ? 'bg-slate-50 border-emerald-200 text-slate-700 dark:bg-[#111827] dark:border-emerald-800/60 dark:text-slate-200'
                  : 'bg-slate-50 border-slate-200 text-slate-500 dark:bg-[#111827] dark:border-slate-800 dark:text-slate-400'
          }`}
        >
          {systemHealth.level === SystemHealthLevel.CRITICAL ? (
            <AlertOctagon className="w-3.5 h-3.5 text-red-500 dark:text-red-400 shrink-0" />
          ) : systemHealth.level === SystemHealthLevel.DEGRADED ? (
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
          ) : systemHealth.level === SystemHealthLevel.HEALTHY ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" />
          ) : (
            <Activity className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          )}
          <span className="font-medium">{t('header.systemHealth')}</span>
          <LatencySparkline points={systemHealth.latencyTrend} level={systemHealth.level} />
          {systemHealth.avgLatencyMs !== null && (
            <span
              className={`font-mono tabular-nums ${
                systemHealth.level === SystemHealthLevel.CRITICAL
                  ? 'text-red-600 dark:text-red-300'
                  : systemHealth.level === SystemHealthLevel.DEGRADED
                    ? 'text-amber-600 dark:text-amber-300'
                    : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {systemHealth.avgLatencyMs.toFixed(1)}ms
            </span>
          )}
        </div>

        <div
          className={`hidden md:flex items-center gap-1.5 text-[11px] font-mono tabular-nums whitespace-nowrap px-1 ${
            isExpiringSoon ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'
          }`}
          title={t('header.jwtRemainingTitle')}
        >
          <Clock className="w-3 h-3" />
          <span>{formattedRemaining}</span>
        </div>

        <button
          type="button"
          onClick={onToggleExpandedView}
          aria-pressed={isExpandedView}
          aria-label={isExpandedView ? t('header.restoreViewTitle') : t('header.expandViewTitle')}
          title={isExpandedView ? t('header.restoreViewTitle') : t('header.expandViewTitle')}
          className={`hidden md:flex relative group items-center justify-center p-2 text-xs font-medium rounded-md border transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
            isExpandedView
              ? 'bg-[#F6821F]/15 border-[#F6821F]/50 text-[#B45309] dark:text-white'
              : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 dark:bg-[#111827] dark:hover:bg-slate-800 dark:border-slate-700/80 dark:text-slate-200'
          }`}
        >
          {isExpandedView ? (
            <Minimize2 className="w-4 h-4 text-[#F6821F]" />
          ) : (
            <Maximize2 className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          )}
          <span
            role="tooltip"
            className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 z-40 px-2 py-1 rounded-md bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-700/90 text-[11px] font-medium text-slate-700 dark:text-slate-200 shadow-xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
          >
            {isExpandedView ? t('header.restore') : t('header.expand')}
          </span>
        </button>

        <LanguageToggle />

        <ThemeToggle />

        <button
          type="button"
          onClick={onLogout}
          aria-label={t('header.logout')}
          title={t('header.logout')}
          className="relative group flex items-center justify-center p-2 text-xs font-medium bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 dark:bg-[#111827] dark:hover:bg-slate-800 dark:border-slate-700/80 dark:text-slate-200 rounded-md transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60"
        >
          <LogOut className="w-4 h-4" />
          <span
            role="tooltip"
            className="absolute top-full right-0 mt-1.5 z-40 px-2 py-1 rounded-md bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-700/90 text-[11px] font-medium text-slate-700 dark:text-slate-200 shadow-xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
          >
            {t('header.logout')}
          </span>
        </button>
      </div>
    </header>
  );
};
