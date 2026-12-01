/**
 * File: AuditLogs.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Visualizador de logs de auditoria em tempo real via SSE, filtros, ordenação e exportação JSON/CSV.
 * Version: 1.0.0
 * Created: 2026-11-24
 * Modified: 2026-11-24
 * Developer: Osvandir Júnior
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  RefreshCw,
  Eye,
  X,
  Radio,
  Filter,
  Download,
  ArrowUpDown,
  RotateCcw,
  Copy,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { gqlRequest } from '../libraries/GraphqlClient';
import { useLocale } from '../hooks/UseLocale';
import type { I18nKey } from '../libraries/I18n';
import { InfoTooltip } from './InfoTooltip';
import { ToastVariant } from './DashboardLayout';
import { AuditStatus, EdgeCacheStatus, type AuditLog, type DiagnosticHeaders, type IamSystem } from '../domains/Identity';

export interface AuditLogsProps {
  token: string;
  canReadUsers?: boolean;
  onNotify: (msg: string, variant?: ToastVariant) => void;
  refreshSignal?: number;
  onLogsUpdated?: (logs: AuditLog[]) => void;
}

const AUDIT_FILTERS_STORAGE_KEY = 'sig_audit_filters_v1';

interface PersistedAuditFilters {
  searchTerm: string;
  systemFilter: string;
  statusFilter: AuditStatusFilter;
  actionFilter: string;
  resourceFilter: string;
  timeWindow: TimeWindowFilter;
  recordLimit: number;
}

const AUDIT_USERS_QUERY = `
  query AuditUsersLookup {
    users(limit: 200) {
      id
      displayName
      email
    }
  }
`;

async function computeAuditActorHash(userId: string): Promise<string> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) return '';
  const data = new TextEncoder().encode(`audit:${userId}`);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16);
}

const AUDIT_LOGS_QUERY = `
  query AdminAuditLogs($systemId: ID, $action: String, $limit: Int) {
    systems {
      id
      name
      slug
    }
    auditLogs(systemId: $systemId, action: $action, limit: $limit) {
      id
      traceId
      actorHash
      actorMasked
      systemId
      systemSlug
      action
      resourceType
      resourceId
      status
      cacheStatus
      durationMs
      ipMasked
      detailsJson
      createdAt
    }
  }
`;

enum AuditStatusFilter {
  ALL = 'all',
  SUCCESS = 'success',
  DENIED = 'denied',
  ERROR = 'error',
}

enum TimeWindowFilter {
  ALL = 'all',
  ONE_HOUR = '1h',
  TWENTY_FOUR_HOURS = '24h',
  SEVEN_DAYS = '7d',
}

enum AuditSortField {
  CREATED_AT = 'createdAt',
  DURATION_MS = 'durationMs',
}

enum SortDirection {
  DESC = 'desc',
  ASC = 'asc',
}

function translateStatus(
  status: AuditLog['status'],
  t: (key: I18nKey) => string
): string {
  if (status === AuditStatus.SUCCESS) return t('audit.statusSuccess');
  if (status === AuditStatus.DENIED) return t('audit.statusDenied');
  return t('audit.statusError');
}

function readPersistedFilters(): Partial<PersistedAuditFilters> {
  try {
    const raw = sessionStorage.getItem(AUDIT_FILTERS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<PersistedAuditFilters>;
  } catch {
    return {};
  }
}

export const AuditLogs: React.FC<AuditLogsProps> = ({
  token,
  canReadUsers = false,
  onNotify,
  refreshSignal = 0,
  onLogsUpdated,
}) => {
  const { locale, t } = useLocale();
  const tRef = React.useRef(t);
  tRef.current = t;
  const initialFilters = useMemo(() => readPersistedFilters(), []);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [systems, setSystems] = useState<IamSystem[]>([]);
  const [actorDirectory, setActorDirectory] = useState<Record<string, { displayName: string; email: string }>>({});
  const [loading, setLoading] = useState(true);
  const [sseConnected, setSseConnected] = useState(false);
  const [diagnostics, setDiagnostics] = useState<DiagnosticHeaders | null>(null);

  // Query & Filter State (persisted across tab switches and exports)
  const [searchTerm, setSearchTerm] = useState(initialFilters.searchTerm ?? '');
  const [systemFilter, setSystemFilter] = useState(initialFilters.systemFilter ?? '');
  const [statusFilter, setStatusFilter] = useState<AuditStatusFilter>(
    initialFilters.statusFilter ?? AuditStatusFilter.ALL
  );
  const [actionFilter, setActionFilter] = useState(initialFilters.actionFilter ?? '');
  const [resourceFilter, setResourceFilter] = useState(initialFilters.resourceFilter ?? '');
  const [timeWindow, setTimeWindow] = useState<TimeWindowFilter>(
    initialFilters.timeWindow ?? TimeWindowFilter.ALL
  );
  const [recordLimit, setRecordLimit] = useState<number>(initialFilters.recordLimit ?? 100);

  // Sorting State
  const [sortField, setSortField] = useState<AuditSortField>(AuditSortField.CREATED_AT);
  const [sortDir, setSortDir] = useState<SortDirection>(SortDirection.DESC);

  // Master/Details Popup State
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const payload: PersistedAuditFilters = {
        searchTerm,
        systemFilter,
        statusFilter,
        actionFilter,
        resourceFilter,
        timeWindow,
        recordLimit,
      };
      sessionStorage.setItem(AUDIT_FILTERS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota issues
    }
  }, [searchTerm, systemFilter, statusFilter, actionFilter, resourceFilter, timeWindow, recordLimit]);

  useEffect(() => {
    if (!canReadUsers) {
      setActorDirectory({});
      return;
    }
    let active = true;
    gqlRequest<{ users: Array<{ id: string; displayName: string; email: string }> }>({
      token,
      query: AUDIT_USERS_QUERY,
      operationName: 'AuditUsersLookup',
      silentDiagnostics: true,
    })
      .then(async ({ data }) => {
        if (!active) return;
        const entries = await Promise.all(
          (data.users || []).map(async (u) => {
            const hash = await computeAuditActorHash(u.id);
            return [hash, { displayName: u.displayName, email: u.email }] as const;
          })
        );
        if (!active) return;
        const nextMap: Record<string, { displayName: string; email: string }> = {};
        for (const [hash, meta] of entries) {
          if (hash) nextMap[hash] = meta;
        }
        setActorDirectory(nextMap);
      })
      .catch(() => {
        // User may lack iam:users:read; fall back to actorMasked matching
      });
    return () => {
      active = false;
    };
  }, [token, canReadUsers]);

  const loadAuditTrail = useCallback(
    async (bypassCache = false) => {
      setLoading(true);
      try {
        const { data, diagnostics: diag } = await gqlRequest<{
          systems: IamSystem[];
          auditLogs: AuditLog[];
        }>({
          token,
          query: AUDIT_LOGS_QUERY,
          operationName: 'AdminAuditLogs',
          bypassCache,
          variables: {
            systemId: systemFilter || undefined,
            action: actionFilter || undefined,
            limit: recordLimit,
          },
        });
        setSystems(data.systems || []);
        setLogs(data.auditLogs || []);
        setDiagnostics(diag);
        onLogsUpdated?.(data.auditLogs || []);
      } catch (err) {
        onNotify(err instanceof Error ? err.message : tRef.current('audit.errQuery'), ToastVariant.ERROR);
      } finally {
        setLoading(false);
      }
    },
    [token, systemFilter, actionFilter, recordLimit, onLogsUpdated, onNotify]
  );

  useEffect(() => {
    void loadAuditTrail(false);
  }, [loadAuditTrail, refreshSignal]);

  // Real-time SSE updates appended to the audit trail
  useEffect(() => {
    const es = new EventSource('/api/telemetry/stream');
    es.addEventListener('connected', () => setSseConnected(true));
    es.addEventListener('audit', (ev) => {
      try {
        const raw = JSON.parse((ev as MessageEvent).data) as {
          id: string;
          trace_id: string;
          actor_hash: string;
          actor_masked: string;
          system_id: string | null;
          system_slug: string | null;
          action: string;
          resource_type: string;
          resource_id: string;
          status: AuditStatus;
          cache_status: string;
          duration_ms: number;
          ip_masked: string;
          details_json: string;
          created_at: string;
        };
        const mapped: AuditLog = {
          id: raw.id,
          traceId: raw.trace_id,
          actorHash: raw.actor_hash,
          actorMasked: raw.actor_masked,
          systemId: raw.system_id,
          systemSlug: raw.system_slug,
          action: raw.action,
          resourceType: raw.resource_type,
          resourceId: raw.resource_id,
          status: raw.status,
          cacheStatus: raw.cache_status,
          durationMs: raw.duration_ms,
          ipMasked: raw.ip_masked,
          detailsJson: raw.details_json,
          createdAt: raw.created_at,
        };
        setLogs((prev) => {
          if (prev.some((item) => item.id === mapped.id)) return prev;
          const next = [mapped, ...prev.slice(0, recordLimit - 1)];
          onLogsUpdated?.(next);
          return next;
        });
      } catch {
        // Ignore malformed SSE payload
      }
    });
    es.onerror = () => setSseConnected(false);
    return () => es.close();
  }, [recordLimit, onLogsUpdated]);

  const availableResourceTypes = useMemo(() => {
    const set = new Set<string>();
    for (const log of logs) {
      if (log.resourceType) set.add(log.resourceType);
    }
    return Array.from(set).sort();
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const nowMs = Date.now();
    const cutoffMs =
      timeWindow === TimeWindowFilter.ONE_HOUR
        ? nowMs - 3600 * 1000
        : timeWindow === TimeWindowFilter.TWENTY_FOUR_HOURS
          ? nowMs - 24 * 3600 * 1000
          : timeWindow === TimeWindowFilter.SEVEN_DAYS
            ? nowMs - 7 * 24 * 3600 * 1000
            : null;

    const list = logs.filter((log) => {
      if (statusFilter !== AuditStatusFilter.ALL && log.status !== (statusFilter as string)) return false;
      if (systemFilter && log.systemId !== systemFilter) return false;
      if (actionFilter && !log.action.toLowerCase().includes(actionFilter.toLowerCase())) return false;
      if (resourceFilter && log.resourceType !== resourceFilter) return false;
      if (cutoffMs !== null) {
        const ts = Date.parse(log.createdAt);
        if (Number.isNaN(ts) || ts < cutoffMs) return false;
      }
      if (!q) return true;
      const resolvedActor = actorDirectory[log.actorHash];
      return (
        log.action.toLowerCase().includes(q) ||
        log.traceId.toLowerCase().includes(q) ||
        log.actorMasked.toLowerCase().includes(q) ||
        (resolvedActor?.displayName.toLowerCase().includes(q) ?? false) ||
        (resolvedActor?.email.toLowerCase().includes(q) ?? false) ||
        log.resourceType.toLowerCase().includes(q) ||
        log.resourceId.toLowerCase().includes(q) ||
        (log.systemSlug || '').toLowerCase().includes(q) ||
        log.ipMasked.toLowerCase().includes(q) ||
        log.detailsJson.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      const mul = sortDir === SortDirection.ASC ? 1 : -1;
      if (sortField === AuditSortField.DURATION_MS) {
        return (a.durationMs - b.durationMs) * mul;
      }
      return (Date.parse(a.createdAt) - Date.parse(b.createdAt)) * mul;
    });
  }, [logs, actorDirectory, searchTerm, statusFilter, systemFilter, actionFilter, resourceFilter, timeWindow, sortField, sortDir]);

  const statusSummary = useMemo(() => {
    return filteredLogs.reduce(
      (acc, log) => {
        if (log.status === AuditStatus.SUCCESS) acc.success += 1;
        else if (log.status === AuditStatus.DENIED) acc.denied += 1;
        else acc.error += 1;
        return acc;
      },
      { success: 0, denied: 0, error: 0 }
    );
  }, [filteredLogs]);

  const hasActiveFilters =
    Boolean(searchTerm) ||
    Boolean(systemFilter) ||
    statusFilter !== AuditStatusFilter.ALL ||
    Boolean(actionFilter) ||
    Boolean(resourceFilter) ||
    timeWindow !== TimeWindowFilter.ALL;

  const handleResetFilters = () => {
    setSearchTerm('');
    setSystemFilter('');
    setStatusFilter(AuditStatusFilter.ALL);
    setActionFilter('');
    setResourceFilter('');
    setTimeWindow(TimeWindowFilter.ALL);
  };

  const toggleSort = (field: AuditSortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === SortDirection.DESC ? SortDirection.ASC : SortDirection.DESC));
    } else {
      setSortField(field);
      setSortDir(SortDirection.DESC);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'id',
      'createdAt',
      'traceId',
      'action',
      'status',
      'cacheStatus',
      'durationMs',
      'systemSlug',
      'resourceType',
      'resourceId',
      'actorName',
      'actorMasked',
      'ipMasked',
    ].join(',');
    const escapeCell = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredLogs.map((log) =>
      [
        log.id,
        log.createdAt,
        log.traceId,
        log.action,
        log.status,
        log.cacheStatus,
        log.durationMs.toFixed(2),
        log.systemSlug || 'global',
        log.resourceType,
        log.resourceId,
        actorDirectory[log.actorHash]?.displayName || '',
        log.actorMasked,
        log.ipMasked,
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = `\uFEFF${[header, ...rows].join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sig-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(t('audit.notifyExported', { count: filteredLogs.length }), ToastVariant.SUCCESS);
  };

  const handleCopyJson = async (log: AuditLog) => {
    try {
      const parsedDetails = (() => {
        try {
          return JSON.parse(log.detailsJson);
        } catch {
          return log.detailsJson;
        }
      })();
      await navigator.clipboard.writeText(JSON.stringify({ ...log, details: parsedDetails }, null, 2));
      setCopiedId(log.id);
      window.setTimeout(() => setCopiedId((curr) => (curr === log.id ? null : curr)), 2000);
    } catch {
      onNotify(t('audit.errCopyJson'), ToastVariant.ERROR);
    }
  };

  return (
    <section
      aria-label={t('audit.title')}
      className="bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden"
    >
      {/* Header & Actions */}
      <div className="px-5 py-4 border-b border-slate-800/80 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#F6821F]" />
                <h2 className="text-sm font-semibold text-white">{t('audit.title')}</h2>
                <InfoTooltip text={t('audit.tooltip')} />
              </div>
              <span className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
                <Radio className={`w-3.5 h-3.5 ${sseConnected ? 'text-emerald-400' : 'text-slate-500'}`} />
                <span>{sseConnected ? t('audit.sseLive') : t('audit.sseOffline')}</span>
                {diagnostics && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className={diagnostics.cacheStatus === EdgeCacheStatus.HIT ? 'text-emerald-400' : 'text-amber-400'}>
                      CF:{diagnostics.cacheStatus}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{diagnostics.durationMs.toFixed(1)}ms</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">SQL:{diagnostics.sqliteQueriesCount}</span>
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white rounded-md transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('audit.clearFilters')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredLogs.length === 0}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 disabled:opacity-40 border border-slate-700/80 text-slate-200 rounded-md transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('audit.exportCsv')}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadAuditTrail(true)}
              aria-label={t('audit.refresh')}
              title={t('audit.refresh')}
              className="relative group flex items-center justify-center p-2 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700/80 text-slate-200 rounded-md transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span
                role="tooltip"
                className="absolute top-full right-0 mt-1.5 z-40 px-2 py-1 rounded-md bg-[#090D16] border border-slate-700/90 text-[11px] font-medium text-slate-200 shadow-xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
              >
                {t('audit.refresh')}
              </span>
            </button>
          </div>
        </div>

        {/* Search & Multi-Facet Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          <div className="lg:col-span-4 relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label={t('audit.searchAria')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('audit.searchPlaceholder')}
              className="w-full bg-[#090D16] border border-slate-700/80 rounded-md pl-8 pr-8 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-[#F6821F]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label={t('audit.clearSearch')}
                title={t('audit.clearSearch')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-2 flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <select
              aria-label={t('audit.filterSystemAria')}
              value={systemFilter}
              onChange={(e) => setSystemFilter(e.target.value)}
              className="w-full bg-[#090D16] border border-slate-700/80 rounded-md px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#F6821F]"
            >
              <option value="">{t('audit.allSystems')}</option>
              {systems.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.slug})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label={t('audit.filterStatusAria')}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as AuditStatusFilter)}
              className="w-full bg-[#090D16] border border-slate-700/80 rounded-md px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#F6821F]"
            >
              <option value={AuditStatusFilter.ALL}>{t('audit.allStatuses')}</option>
              <option value={AuditStatusFilter.SUCCESS}>{t('audit.statusSuccess')}</option>
              <option value={AuditStatusFilter.DENIED}>{t('audit.statusDenied')}</option>
              <option value={AuditStatusFilter.ERROR}>{t('audit.statusError')}</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label={t('audit.filterActionAria')}
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="w-full bg-[#090D16] border border-slate-700/80 rounded-md px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#F6821F]"
            >
              <option value="">{t('audit.allActions')}</option>
              <option value="LOGIN">{t('audit.actionLogin')}</option>
              <option value="MFA">{t('audit.actionMfa')}</option>
              <option value="OAUTH">{t('audit.actionOauth')}</option>
              <option value="USER">{t('audit.actionUsers')}</option>
              <option value="SYSTEM">{t('audit.actionSystems')}</option>
              <option value="ROLE">{t('audit.actionRoles')}</option>
              <option value="LGPD">{t('audit.actionLgpd')}</option>
              <option value="CACHE">{t('audit.actionCache')}</option>
            </select>
          </div>

          <div className="lg:col-span-2 flex items-center gap-2">
            <select
              aria-label={t('audit.filterResourceAria')}
              value={resourceFilter}
              onChange={(e) => setResourceFilter(e.target.value)}
              className="w-full bg-[#090D16] border border-slate-700/80 rounded-md px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#F6821F]"
            >
              <option value="">{t('audit.allResources')}</option>
              {availableResourceTypes.map((rt) => (
                <option key={rt} value={rt}>
                  {rt}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Summary & Window Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[11px] font-mono tabular-nums text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              {t('audit.showingPrefix')} <strong className="text-white">{filteredLogs.length}</strong>{' '}
              {t('audit.ofTotalSuffix', { total: logs.length })}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-400">{t('audit.countSuccess', { count: statusSummary.success })}</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-400">{t('audit.countDenied', { count: statusSummary.denied })}</span>
            <span aria-hidden="true">·</span>
            <span className="text-red-400">{t('audit.countError', { count: statusSummary.error })}</span>
          </div>

          <div className="flex items-center gap-2 font-sans">
            <select
              aria-label={t('audit.periodAria')}
              value={timeWindow}
              onChange={(e) => setTimeWindow(e.target.value as TimeWindowFilter)}
              className="bg-[#090D16] border border-slate-800 rounded px-2 py-1 text-[11px] text-slate-300 focus:outline-none focus:border-[#F6821F]"
            >
              <option value={TimeWindowFilter.ALL}>{t('audit.periodAll')}</option>
              <option value={TimeWindowFilter.ONE_HOUR}>{t('audit.period1h')}</option>
              <option value={TimeWindowFilter.TWENTY_FOUR_HOURS}>{t('audit.period24h')}</option>
              <option value={TimeWindowFilter.SEVEN_DAYS}>{t('audit.period7d')}</option>
            </select>
            <select
              aria-label={t('audit.limitAria')}
              value={recordLimit}
              onChange={(e) => setRecordLimit(Number(e.target.value))}
              className="bg-[#090D16] border border-slate-800 rounded px-2 py-1 text-[11px] font-mono text-slate-300 focus:outline-none focus:border-[#F6821F]"
            >
              <option value={50}>{t('audit.limitRecords', { count: 50 })}</option>
              <option value={100}>{t('audit.limitRecords', { count: 100 })}</option>
              <option value={200}>{t('audit.limitRecords', { count: 200 })}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Audit Trail Table */}
      <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 bg-[#111827] border-b border-slate-800 text-[11px] text-slate-400 z-10">
            <tr>
              <th className="py-2.5 px-4 font-medium">
                <button
                  type="button"
                  onClick={() => toggleSort(AuditSortField.CREATED_AT)}
                  className="inline-flex items-center gap-1 hover:text-white transition-colors"
                >
                  <span>{t('audit.colTime')}</span>
                  <ArrowUpDown className={`w-3 h-3 ${sortField === AuditSortField.CREATED_AT ? 'text-[#F6821F]' : ''}`} />
                </button>
              </th>
              <th className="py-2.5 px-4 font-medium">{t('audit.colEventTrace')}</th>
              <th className="py-2.5 px-4 font-medium">{t('audit.colResource')}</th>
              <th className="py-2.5 px-4 font-medium">{t('audit.colActorPii')}</th>
              <th className="py-2.5 px-4 font-medium">{t('audit.colSystem')}</th>
              <th className="py-2.5 px-4 font-medium">{t('audit.colStatusCache')}</th>
              <th className="py-2.5 px-4 font-medium text-right">
                <button
                  type="button"
                  onClick={() => toggleSort(AuditSortField.DURATION_MS)}
                  className="inline-flex items-center gap-1 hover:text-white transition-colors"
                >
                  <span>{t('audit.colDuration')}</span>
                  <ArrowUpDown className={`w-3 h-3 ${sortField === AuditSortField.DURATION_MS ? 'text-[#F6821F]' : ''}`} />
                </button>
              </th>
              <th className="py-2.5 px-4 font-medium text-right">{t('audit.colDetails')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-xs">
            {loading && logs.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-slate-500">
                  {t('audit.loading')}
                </td>
              </tr>
            ) : filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-slate-500">
                  {t('audit.empty')}
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => (
                <tr
                  key={log.id}
                  onClick={() => setSelectedLog(log)}
                  className="hover:bg-slate-800/35 cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-4 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                    <div>{new Date(log.createdAt).toLocaleTimeString(locale)}</div>
                    <div className="text-[10px] text-slate-500">
                      {new Date(log.createdAt).toLocaleDateString(locale)}
                    </div>
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="font-mono text-slate-100">{log.action}</div>
                    <div className="text-[11px] font-mono text-slate-500">{log.traceId}</div>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-slate-300">
                    <div>{log.resourceType}</div>
                    <div className="text-[11px] text-slate-500 truncate max-w-[140px]">{log.resourceId}</div>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-slate-300">
                    <div>
                      {log.actorMasked}
                      {actorDirectory[log.actorHash]?.displayName && (
                        <span className="font-sans text-[11px] text-slate-400 ml-1.5">
                          ({actorDirectory[log.actorHash].displayName})
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">{log.ipMasked}</div>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-slate-300 whitespace-nowrap">
                    {log.systemSlug || 'global'}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap font-mono">
                    <span
                      className={
                        log.status === AuditStatus.SUCCESS
                          ? 'text-emerald-400'
                          : log.status === AuditStatus.DENIED
                            ? 'text-amber-400'
                            : 'text-red-400'
                      }
                    >
                      {translateStatus(log.status, t)}
                    </span>
                    <span className="text-slate-500"> · {log.cacheStatus}</span>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                    {log.durationMs.toFixed(2)} ms
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setSelectedLog(log);
                      }}
                      title={t('audit.inspectRow')}
                      className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Master/Details Popup Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-2xl w-full bg-[#111827] border border-slate-700 rounded-lg p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  {t('audit.modalTitle')} · <span className="font-mono">{selectedLog.action}</span>
                </h3>
                <p className="text-xs font-mono text-slate-400 mt-0.5">
                  Trace {selectedLog.traceId} · LGPD PII-Safe ·{' '}
                  {new Date(selectedLog.createdAt).toLocaleString(locale)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                aria-label={t('audit.closeDetails')}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="bg-[#090D16] border border-slate-800 rounded p-2.5">
                <div className="text-slate-400 text-[11px]">{t('audit.maskedActor')}</div>
                <div className="font-mono text-white mt-0.5 truncate">{selectedLog.actorMasked}</div>
              </div>
              <div className="bg-[#090D16] border border-slate-800 rounded p-2.5">
                <div className="text-slate-400 text-[11px]">{t('audit.maskedIp')}</div>
                <div className="font-mono text-white mt-0.5">{selectedLog.ipMasked}</div>
              </div>
              <div className="bg-[#090D16] border border-slate-800 rounded p-2.5">
                <div className="text-slate-400 text-[11px]">{t('audit.statusCacheLabel')}</div>
                <div className="font-mono text-white mt-0.5">
                  {translateStatus(selectedLog.status, t)} · {selectedLog.cacheStatus}
                </div>
              </div>
              <div className="bg-[#090D16] border border-slate-800 rounded p-2.5">
                <div className="text-slate-400 text-[11px]">{t('audit.durationLabel')}</div>
                <div className="font-mono tabular-nums text-white mt-0.5">
                  {selectedLog.durationMs.toFixed(2)} ms
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="bg-[#090D16] border border-slate-800 rounded p-2.5">
                <div className="text-slate-400 text-[11px]">{t('audit.systemLabel')}</div>
                <div className="font-mono text-slate-200 mt-0.5">{selectedLog.systemSlug || 'global'}</div>
              </div>
              <div className="bg-[#090D16] border border-slate-800 rounded p-2.5">
                <div className="text-slate-400 text-[11px]">{t('audit.resourceLabel')}</div>
                <div className="font-mono text-slate-200 mt-0.5 truncate">
                  {selectedLog.resourceType} · {selectedLog.resourceId}
                </div>
              </div>
              <div className="bg-[#090D16] border border-slate-800 rounded p-2.5">
                <div className="text-slate-400 text-[11px]">{t('audit.actorHashLabel')}</div>
                <div className="font-mono text-slate-200 mt-0.5 truncate">{selectedLog.actorHash}</div>
              </div>
            </div>

            <pre className="bg-[#090D16] border border-slate-800 rounded-md p-3.5 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-80 leading-relaxed">
              {JSON.stringify(
                {
                  ...selectedLog,
                  details: (() => {
                    try {
                      return JSON.parse(selectedLog.detailsJson);
                    } catch {
                      return selectedLog.detailsJson;
                    }
                  })(),
                },
                null,
                2
              )}
            </pre>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleCopyJson(selectedLog)}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md"
              >
                {copiedId === selectedLog.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{t('audit.copied')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t('audit.copyJson')}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
              >
                {t('audit.close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
