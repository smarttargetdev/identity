/**
 * File: HealthHistoryPanel.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Linha do tempo das transições de saúde e latência do sistema registradas pelo backend.
 * Version: 1.0.0
 * Created: 2026-11-24
 * Modified: 2026-11-24
 * Developer: Osvandir Júnior
 */

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  History,
} from 'lucide-react';
import { InfoTooltip } from './InfoTooltip';
import { useLocale } from '../hooks/UseLocale';
import type { I18nKey } from '../libraries/I18n';
import { HealthTransitionStatus, type SystemHealthEvent } from '../domains/Identity';

interface HealthHistoryPanelProps {
  events: SystemHealthEvent[];
  sseConnected: boolean;
  expanded?: boolean;
}

enum HealthStatusFilter {
  ALL = 'all',
  CRITICAL = 'critical',
  DEGRADED = 'degraded',
  HEALTHY = 'healthy',
}

const STATUS_META: Record<
  HealthTransitionStatus,
  {
    labelKey: I18nKey;
    textClass: string;
    bgClass: string;
    borderClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  [HealthTransitionStatus.HEALTHY]: {
    labelKey: 'healthPanel.filterHealthy',
    textClass: 'text-emerald-300',
    bgClass: 'bg-emerald-950/50',
    borderClass: 'border-emerald-700/60',
    icon: CheckCircle2,
  },
  [HealthTransitionStatus.DEGRADED]: {
    labelKey: 'healthPanel.filterDegraded',
    textClass: 'text-amber-300',
    bgClass: 'bg-amber-950/50',
    borderClass: 'border-amber-700/60',
    icon: AlertTriangle,
  },
  [HealthTransitionStatus.CRITICAL]: {
    labelKey: 'healthPanel.filterCritical',
    textClass: 'text-red-300',
    bgClass: 'bg-red-950/50',
    borderClass: 'border-red-700/60',
    icon: AlertOctagon,
  },
};

export const HealthHistoryPanel: React.FC<HealthHistoryPanelProps> = ({
  events,
  sseConnected,
  expanded = false,
}) => {
  const { locale, t } = useLocale();
  const [filter, setFilter] = useState<HealthStatusFilter>(HealthStatusFilter.ALL);

  const filteredEvents = useMemo(() => {
    if (filter === HealthStatusFilter.ALL) return events;
    return events.filter(
      (ev) => (ev.newStatus as string) === filter || (ev.previousStatus as string | null) === filter
    );
  }, [events, filter]);

  const counts = useMemo(() => {
    let critical = 0;
    let degraded = 0;
    let healthy = 0;
    for (const ev of events) {
      if (ev.newStatus === HealthTransitionStatus.CRITICAL) critical += 1;
      else if (ev.newStatus === HealthTransitionStatus.DEGRADED) degraded += 1;
      else healthy += 1;
    }
    return { critical, degraded, healthy };
  }, [events]);

  return (
    <section
      aria-label={t('healthPanel.title')}
      className="w-full flex-1 flex flex-col bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden"
    >
      <div className="px-5 py-3.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <History className="w-4 h-4 text-[#F6821F] shrink-0" />
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-white">{t('healthPanel.title')}</h2>
            <InfoTooltip text={t('healthPanel.tooltip')} />
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              · {t('healthPanel.records', { count: events.length })}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono text-slate-400 mr-1">
            {sseConnected ? t('healthPanel.sseLive') : t('healthPanel.viaGraphql')}
          </span>
          {(
            [
              { id: HealthStatusFilter.ALL, label: `${t('healthPanel.filterAll')} (${events.length})` },
              { id: HealthStatusFilter.CRITICAL, label: `${t('healthPanel.filterCritical')} (${counts.critical})` },
              { id: HealthStatusFilter.DEGRADED, label: `${t('healthPanel.filterDegraded')} (${counts.degraded})` },
              { id: HealthStatusFilter.HEALTHY, label: `${t('healthPanel.filterHealthy')} (${counts.healthy})` },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap ${
                filter === opt.id
                  ? 'bg-[#F6821F]/15 border-[#F6821F]/60 text-white'
                  : 'bg-[#090D16] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {filteredEvents.length === 0 ? (
        <div className="px-5 py-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <Activity className="w-3.5 h-3.5 text-slate-500" />
          <span>{t('healthPanel.empty')}</span>
        </div>
      ) : (
        <div className={`divide-y divide-slate-800/60 ${expanded ? '' : 'max-h-72 overflow-y-auto'}`}>
          {filteredEvents.map((ev) => {
            const nextMeta = STATUS_META[ev.newStatus] ?? STATUS_META[HealthTransitionStatus.HEALTHY];
            const NextIcon = nextMeta.icon;
            const prevMeta = ev.previousStatus ? STATUS_META[ev.previousStatus] : null;

            return (
              <div
                key={ev.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-800/30 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {prevMeta ? (
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-medium ${prevMeta.bgClass} ${prevMeta.borderClass} ${prevMeta.textClass}`}
                      >
                        {t(prevMeta.labelKey)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded border border-slate-700 bg-[#090D16] text-[11px] font-medium text-slate-300">
                        {t('healthPanel.initial')}
                      </span>
                    )}

                    <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />

                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-semibold ${nextMeta.bgClass} ${nextMeta.borderClass} ${nextMeta.textClass}`}
                    >
                      <NextIcon className="w-3 h-3 shrink-0" />
                      <span>{t(nextMeta.labelKey)}</span>
                    </span>

                    <span className="text-slate-300 text-xs">{ev.reason}</span>
                  </div>

                  <div className="text-[11px] font-mono tabular-nums text-slate-400">
                    {t('healthPanel.avg')} {ev.avgLatencyMs.toFixed(1)}ms · {t('healthPanel.max')}{' '}
                    {ev.maxLatencyMs.toFixed(1)}ms · {ev.sampleCount} {t('healthPanel.samples')}
                    {ev.errorCount > 0 ? ` · ${ev.errorCount} ${t('healthPanel.errors')}` : ''}
                  </div>
                </div>

                <div className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                  {new Date(ev.createdAt).toLocaleString(locale)}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
