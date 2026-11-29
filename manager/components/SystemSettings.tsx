/**
 * File: SystemSettings.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Painel administrativo de configurações globais de tokens, segurança, borda, auditoria e privacidade.
 * Version: 1.0.0
 * Created: 2026-11-24
 * Modified: 2026-11-24
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  ChevronDown,
  Code2,
  Copyright,
  Database,
  FileCode2,
  Globe,
  KeyRound,
  Layers,
  Link2,
  Lock,
  RotateCcw,
  Save,
  Server,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Terminal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { gqlRequest } from '../libraries/GraphqlClient';
import { playHealthAlertSound } from '../libraries/HealthAlertAudio';
import type { I18nKey } from '../libraries/I18n';
import { useLocale } from '../hooks/UseLocale';
import { DetailedErrorLog } from './DetailedErrorLog';
import { InfoTooltip } from './InfoTooltip';
import type { ExecutionEnvironment, PlatformSystemSettings } from '../domains/Identity';

export type SettingsSection =
  | 'settings'
  | 'settings-environment'
  | 'settings-platform'
  | 'settings-infra'
  | 'settings-auth'
  | 'settings-edge'
  | 'settings-compliance'
  | 'settings-errors';

interface SystemSettingsProps {
  token: string;
  section?: SettingsSection;
  isSuperAdmin: boolean;
  onNotify: (msg: string) => void;
  onNavigateToSystems?: () => void;
  onSettingsUpdated?: (settings: PlatformSystemSettings) => void;
}

type SettingsTab = 'environment' | 'platform' | 'infra' | 'auth' | 'edge' | 'compliance' | 'errors';

const SYSTEM_SETTINGS_QUERY = `
  query AdminSystemSettings {
    systemSettings {
      executionEnvironment
      platformName
      platformDescription
      versionNumber
      versionRelease
      versionRevision
      versionBuild
      versionCodename
      companyName
      copyrightYear
      jwtIssuer
      appBaseUrl
      defaultJwtTtlSeconds
      defaultSigningAlg
      sessionWarningSeconds
      oauthCodeTtlSeconds
      pkceRequired
      allowSelfRegistration
      globalRequireMfa
      globalPasswordMinLength
      maxLoginAttempts
      smsOtpTtlSeconds
      smsSandboxPreview
      jitProvisioningEnabled
      edgeCacheEnabled
      defaultEdgeCacheTtl
      auditFlushBatchSize
      auditRetentionDays
      piiMaskingEnabled
      telemetryStreamEnabled
      healthAlertSoundEnabled
      defaultPrivacyPolicyVersion
      requireExplicitConsent
      allowDataPortabilityExport
      allowSelfErasure
      systemIdPrefix
      clientIdPrefix
      normalizeIdentifiers
      systemIdSeparator
      clientIdSeparator
      infraWorkerName
      infraAccountId
      infraCompatibilityDate
      infraCompatibilityFlags
      infraCustomRoute
      infraWorkersDev
      infraWorkerJwtIssuer
      infraD1Binding
      infraD1DatabaseName
      infraD1DatabaseId
      infraKvBinding
      infraKvNamespaceId
      infraBundleFilename
      infraWranglerEnv
      infraIncludeDeployScript
      infraIncludeReadme
      updatedAt
      updatedBy
      runtime {
        sqliteJournalMode
        d1Compatible
        rsaKeyId
        activeSystemsCount
        activeUsersCount
      }
    }
  }
`;

const UPDATE_SETTINGS_MUTATION = `
  mutation UpdateAdminSystemSettings($input: SystemSettingsInput!) {
    updateSystemSettings(input: $input) {
      executionEnvironment
      platformName
      platformDescription
      versionNumber
      versionRelease
      versionRevision
      versionBuild
      versionCodename
      companyName
      copyrightYear
      jwtIssuer
      appBaseUrl
      defaultJwtTtlSeconds
      defaultSigningAlg
      sessionWarningSeconds
      oauthCodeTtlSeconds
      pkceRequired
      allowSelfRegistration
      globalRequireMfa
      globalPasswordMinLength
      maxLoginAttempts
      smsOtpTtlSeconds
      smsSandboxPreview
      jitProvisioningEnabled
      edgeCacheEnabled
      defaultEdgeCacheTtl
      auditFlushBatchSize
      auditRetentionDays
      piiMaskingEnabled
      telemetryStreamEnabled
      healthAlertSoundEnabled
      defaultPrivacyPolicyVersion
      requireExplicitConsent
      allowDataPortabilityExport
      allowSelfErasure
      systemIdPrefix
      clientIdPrefix
      normalizeIdentifiers
      systemIdSeparator
      clientIdSeparator
      infraWorkerName
      infraAccountId
      infraCompatibilityDate
      infraCompatibilityFlags
      infraCustomRoute
      infraWorkersDev
      infraWorkerJwtIssuer
      infraD1Binding
      infraD1DatabaseName
      infraD1DatabaseId
      infraKvBinding
      infraKvNamespaceId
      infraBundleFilename
      infraWranglerEnv
      infraIncludeDeployScript
      infraIncludeReadme
      updatedAt
      updatedBy
      runtime {
        sqliteJournalMode
        d1Compatible
        rsaKeyId
        activeSystemsCount
        activeUsersCount
      }
    }
  }
`;

const RESET_SETTINGS_MUTATION = `
  mutation ResetAdminSystemSettings {
    resetSystemSettings {
      executionEnvironment
      platformName
      platformDescription
      versionNumber
      versionRelease
      versionRevision
      versionBuild
      versionCodename
      companyName
      copyrightYear
      jwtIssuer
      appBaseUrl
      defaultJwtTtlSeconds
      defaultSigningAlg
      sessionWarningSeconds
      oauthCodeTtlSeconds
      pkceRequired
      allowSelfRegistration
      globalRequireMfa
      globalPasswordMinLength
      maxLoginAttempts
      smsOtpTtlSeconds
      smsSandboxPreview
      jitProvisioningEnabled
      edgeCacheEnabled
      defaultEdgeCacheTtl
      auditFlushBatchSize
      auditRetentionDays
      piiMaskingEnabled
      telemetryStreamEnabled
      healthAlertSoundEnabled
      defaultPrivacyPolicyVersion
      requireExplicitConsent
      allowDataPortabilityExport
      allowSelfErasure
      systemIdPrefix
      clientIdPrefix
      normalizeIdentifiers
      systemIdSeparator
      clientIdSeparator
      infraWorkerName
      infraAccountId
      infraCompatibilityDate
      infraCompatibilityFlags
      infraCustomRoute
      infraWorkersDev
      infraWorkerJwtIssuer
      infraD1Binding
      infraD1DatabaseName
      infraD1DatabaseId
      infraKvBinding
      infraKvNamespaceId
      infraBundleFilename
      infraWranglerEnv
      infraIncludeDeployScript
      infraIncludeReadme
      updatedAt
      updatedBy
      runtime {
        sqliteJournalMode
        d1Compatible
        rsaKeyId
        activeSystemsCount
        activeUsersCount
      }
    }
  }
`;

const ENVIRONMENTS: Array<{
  value: ExecutionEnvironment;
  descKey: I18nKey;
}> = [
  {
    value: 'Desenvolvimento',
    descKey: 'settings.envDevDesc',
  },
  {
    value: 'Homologação',
    descKey: 'settings.envHomologDesc',
  },
  {
    value: 'Produção',
    descKey: 'settings.envProdDesc',
  },
];

const TABS: Array<{
  id: SettingsTab;
  labelKey: I18nKey;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'environment', labelKey: 'nav.sub.settingsEnv', icon: Server },
  { id: 'platform', labelKey: 'nav.sub.settingsPlatform', icon: Globe },
  { id: 'infra', labelKey: 'nav.sub.settingsInfra', icon: Code2 },
  { id: 'auth', labelKey: 'nav.sub.settingsAuth', icon: Lock },
  { id: 'edge', labelKey: 'nav.sub.settingsEdge', icon: Database },
  { id: 'compliance', labelKey: 'nav.sub.settingsCompliance', icon: ShieldCheck },
  { id: 'errors', labelKey: 'nav.sub.settingsErrors', icon: Bug },
];

const SEPARATOR_OPTION_KEYS: Array<{ value: '_' | '-'; labelKey: I18nKey }> = [
  { value: '_', labelKey: 'settings.sepUnderscore' },
  { value: '-', labelKey: 'settings.sepHyphen' },
];

const SIGNING_ALG_OPTION_KEYS: Array<{ value: 'RS256' | 'HS256'; labelKey: I18nKey }> = [
  { value: 'RS256', labelKey: 'settings.algRs256' },
  { value: 'HS256', labelKey: 'settings.algHs256' },
];

interface CompactComboProps<T extends string> {
  id: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  menuAlign?: 'left' | 'right';
  menuMinWidthClass?: string;
  centerValue?: boolean;
}

function CompactCombo<T extends string>({
  id,
  value,
  options,
  onChange,
  menuAlign = 'right',
  menuMinWidthClass = 'min-w-[156px]',
  centerValue = false,
}: CompactComboProps<T>) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-1.5 bg-[#090D16] border border-slate-700 hover:border-slate-500 rounded-md px-3 py-2 text-xs font-mono text-white transition-colors"
      >
        <span className={`flex-1 ${centerValue ? 'text-center' : 'text-left'}`}>{value}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-labelledby={id}
          className={`absolute ${
            menuAlign === 'left' ? 'left-0' : 'right-0'
          } mt-1.5 z-40 ${menuMinWidthClass} bg-[#090D16] border border-slate-700/90 rounded-md shadow-xl overflow-hidden divide-y divide-slate-800/60`}
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-xs font-mono text-left whitespace-nowrap transition-colors ${
                    selected
                      ? 'bg-[#F6821F]/15 text-white'
                      : 'text-slate-200 hover:bg-slate-800/70'
                  }`}
                >
                  <span>{opt.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export const SystemSettings: React.FC<SystemSettingsProps> = ({
  token,
  section = 'settings-environment',
  isSuperAdmin,
  onNotify,
  onNavigateToSystems,
  onSettingsUpdated,
}) => {
  const { locale, t, formatEnvironment } = useLocale();
  const [saved, setSaved] = useState<PlatformSystemSettings | null>(null);
  const [draft, setDraft] = useState<PlatformSystemSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorLogCount, setErrorLogCount] = useState<number | null>(null);
  const [confirmProdModal, setConfirmProdModal] = useState(false);
  const [confirmResetModal, setConfirmResetModal] = useState(false);

  const separatorOptions = useMemo(
    () => SEPARATOR_OPTION_KEYS.map((opt) => ({ value: opt.value, label: t(opt.labelKey) })),
    [t]
  );

  const signingAlgOptions = useMemo(
    () => SIGNING_ALG_OPTION_KEYS.map((opt) => ({ value: opt.value, label: t(opt.labelKey) })),
    [t]
  );

  const activeTab: SettingsTab = (() => {
    if (!section || section === 'settings' || section === 'settings-environment') return 'environment';
    const mapped = section.replace(/^settings-/, '') as SettingsTab;
    return TABS.some((tab) => tab.id === mapped) ? mapped : 'environment';
  })();

  const loadSettings = async () => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data } = await gqlRequest<{ systemSettings: PlatformSystemSettings }>({
        token,
        query: SYSTEM_SETTINGS_QUERY,
        operationName: 'AdminSystemSettings',
        bypassCache: true,
      });
      setSaved(data.systemSettings);
      setDraft(data.systemSettings);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('settings.errLoad'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSettings();
  }, [token, isSuperAdmin]);

  const isDirty = useMemo(() => {
    if (!saved || !draft) return false;
    const keys: Array<keyof PlatformSystemSettings> = [
      'executionEnvironment',
      'platformName',
      'platformDescription',
      'versionNumber',
      'versionRelease',
      'versionRevision',
      'versionBuild',
      'versionCodename',
      'companyName',
      'copyrightYear',
      'jwtIssuer',
      'appBaseUrl',
      'defaultJwtTtlSeconds',
      'defaultSigningAlg',
      'sessionWarningSeconds',
      'oauthCodeTtlSeconds',
      'pkceRequired',
      'allowSelfRegistration',
      'globalRequireMfa',
      'globalPasswordMinLength',
      'maxLoginAttempts',
      'smsOtpTtlSeconds',
      'smsSandboxPreview',
      'jitProvisioningEnabled',
      'edgeCacheEnabled',
      'defaultEdgeCacheTtl',
      'auditFlushBatchSize',
      'auditRetentionDays',
      'piiMaskingEnabled',
      'telemetryStreamEnabled',
      'healthAlertSoundEnabled',
      'defaultPrivacyPolicyVersion',
      'requireExplicitConsent',
      'allowDataPortabilityExport',
      'allowSelfErasure',
      'systemIdPrefix',
      'clientIdPrefix',
      'normalizeIdentifiers',
      'systemIdSeparator',
      'clientIdSeparator',
      'infraWorkerName',
      'infraAccountId',
      'infraCompatibilityDate',
      'infraCompatibilityFlags',
      'infraCustomRoute',
      'infraWorkersDev',
      'infraWorkerJwtIssuer',
      'infraD1Binding',
      'infraD1DatabaseName',
      'infraD1DatabaseId',
      'infraKvBinding',
      'infraKvNamespaceId',
      'infraBundleFilename',
      'infraWranglerEnv',
      'infraIncludeDeployScript',
      'infraIncludeReadme',
    ];
    return keys.some((k) => saved[k] !== draft[k]);
  }, [saved, draft]);

  if (!isSuperAdmin) {
    return (
      <div className="bg-[#111827] border border-red-800/50 rounded-lg p-8 max-w-2xl space-y-3">
        <div className="flex items-center gap-2.5 text-red-400">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <h1 className="font-display text-lg font-semibold text-white">{t('settings.restrictedTitle')}</h1>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          {t('settings.restrictedBodyPrefix')} <span className="font-mono text-white">super_admin</span>.
        </p>
      </div>
    );
  }

  const executeSave = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const { data } = await gqlRequest<{ updateSystemSettings: PlatformSystemSettings }>({
        token,
        operationName: 'UpdateAdminSystemSettings',
        query: UPDATE_SETTINGS_MUTATION,
        variables: {
          input: {
            executionEnvironment: draft.executionEnvironment,
            platformName: draft.platformName,
            platformDescription: draft.platformDescription,
            versionNumber: Number(draft.versionNumber),
            versionRelease: Number(draft.versionRelease),
            versionRevision: Number(draft.versionRevision),
            versionBuild: Number(draft.versionBuild),
            versionCodename: draft.versionCodename,
            companyName: draft.companyName,
            copyrightYear: draft.copyrightYear,
            jwtIssuer: draft.jwtIssuer,
            appBaseUrl: draft.appBaseUrl,
            defaultJwtTtlSeconds: Number(draft.defaultJwtTtlSeconds),
            defaultSigningAlg: draft.defaultSigningAlg,
            sessionWarningSeconds: Number(draft.sessionWarningSeconds),
            oauthCodeTtlSeconds: Number(draft.oauthCodeTtlSeconds),
            pkceRequired: draft.pkceRequired,
            allowSelfRegistration: draft.allowSelfRegistration,
            globalRequireMfa: draft.globalRequireMfa,
            globalPasswordMinLength: Number(draft.globalPasswordMinLength),
            maxLoginAttempts: Number(draft.maxLoginAttempts),
            smsOtpTtlSeconds: Number(draft.oauthCodeTtlSeconds),
            smsSandboxPreview: draft.smsSandboxPreview,
            jitProvisioningEnabled: draft.jitProvisioningEnabled,
            edgeCacheEnabled: draft.edgeCacheEnabled,
            defaultEdgeCacheTtl: Number(draft.defaultEdgeCacheTtl),
            auditFlushBatchSize: Number(draft.auditFlushBatchSize),
            auditRetentionDays: Number(draft.auditRetentionDays),
            piiMaskingEnabled: draft.piiMaskingEnabled,
            telemetryStreamEnabled: draft.telemetryStreamEnabled,
            healthAlertSoundEnabled: draft.healthAlertSoundEnabled,
            defaultPrivacyPolicyVersion: draft.defaultPrivacyPolicyVersion,
            requireExplicitConsent: draft.requireExplicitConsent,
            allowDataPortabilityExport: draft.allowDataPortabilityExport,
            allowSelfErasure: draft.allowSelfErasure,
            systemIdPrefix: draft.systemIdPrefix,
            clientIdPrefix: draft.clientIdPrefix,
            normalizeIdentifiers: draft.normalizeIdentifiers,
            systemIdSeparator: draft.systemIdSeparator,
            clientIdSeparator: draft.clientIdSeparator,
            infraWorkerName: draft.infraWorkerName,
            infraAccountId: draft.infraAccountId,
            infraCompatibilityDate: draft.infraCompatibilityDate,
            infraCompatibilityFlags: draft.infraCompatibilityFlags,
            infraCustomRoute: draft.infraCustomRoute,
            infraWorkersDev: draft.infraWorkersDev,
            infraWorkerJwtIssuer: draft.infraWorkerJwtIssuer,
            infraD1Binding: draft.infraD1Binding,
            infraD1DatabaseName: draft.infraD1DatabaseName,
            infraD1DatabaseId: draft.infraD1DatabaseId,
            infraKvBinding: draft.infraKvBinding,
            infraKvNamespaceId: draft.infraKvNamespaceId,
            infraBundleFilename: draft.infraBundleFilename,
            infraWranglerEnv: draft.infraWranglerEnv,
            infraIncludeDeployScript: draft.infraIncludeDeployScript,
            infraIncludeReadme: draft.infraIncludeReadme,
          },
        },
      });
      setSaved(data.updateSystemSettings);
      setDraft(data.updateSystemSettings);
      setConfirmProdModal(false);
      onSettingsUpdated?.(data.updateSystemSettings);
      onNotify(
        t('settings.notifySaved', {
          env: formatEnvironment(data.updateSystemSettings.executionEnvironment),
        })
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('settings.errSave'));
    } finally {
      setSaving(false);
    }
  };

  const handleRequestSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !saved) return;
    if (draft.executionEnvironment === 'Produção' && saved.executionEnvironment !== 'Produção') {
      setConfirmProdModal(true);
      return;
    }
    void executeSave();
  };

  const handleConfirmReset = async () => {
    setSaving(true);
    try {
      const { data } = await gqlRequest<{ resetSystemSettings: PlatformSystemSettings }>({
        token,
        operationName: 'ResetAdminSystemSettings',
        query: RESET_SETTINGS_MUTATION,
      });
      setSaved(data.resetSystemSettings);
      setDraft(data.resetSystemSettings);
      setConfirmResetModal(false);
      onSettingsUpdated?.(data.resetSystemSettings);
      onNotify(t('settings.notifyReset'));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('settings.errReset'));
    } finally {
      setSaving(false);
    }
  };

  const activeTabMeta = TABS.find((tab) => tab.id === activeTab);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <h1 className="font-display text-xl font-semibold text-white">
            {activeTabMeta
              ? t('settings.titleWithTab', { tab: t(activeTabMeta.labelKey) })
              : t('settings.title')}
          </h1>
          <InfoTooltip text={t('settings.tooltip')} />
          {activeTab === 'errors' && errorLogCount !== null && errorLogCount > 0 && (
            <span className="text-xs font-mono tabular-nums text-red-300">
              · {t('settings.recordsCount', { count: errorLogCount })}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isDirty && saved && (
            <button
              type="button"
              onClick={() => setDraft(saved)}
              className="px-3 py-2 text-xs text-slate-300 hover:text-white border border-slate-700 rounded-md whitespace-nowrap"
            >
              {t('settings.discardChanges')}
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfirmResetModal(true)}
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
            disabled={loading || saving || !draft}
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
      </div>

      {/* Runtime Read-Only Diagnostics Bar */}
      {saved?.runtime && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 bg-[#111827] border border-slate-800/90 rounded-lg text-xs text-slate-400 font-mono tabular-nums">
          <span>
            {t('settings.activeEnvBar')}{' '}
            <strong className={saved.executionEnvironment === 'Produção' ? 'text-amber-400' : 'text-emerald-400'}>
              {formatEnvironment(saved.executionEnvironment)}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>SQLite: {saved.runtime.sqliteJournalMode}</span>
          <span aria-hidden="true">·</span>
          <span>
            {t('settings.rsaKeyBar')} {saved.runtime.rsaKeyId}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {t('settings.activeSystemsBar')} {saved.runtime.activeSystemsCount}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {t('settings.activeUsersBar')} {saved.runtime.activeUsersCount}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {t('settings.updatedBar')} {new Date(saved.updatedAt).toLocaleString(locale)} ({saved.updatedBy})
          </span>
        </div>
      )}

      {activeTab === 'errors' && (
        <div role="tabpanel" id="settings-panel-errors" aria-labelledby="settings-tab-errors">
          <DetailedErrorLog
            token={token}
            telemetryStreamEnabled={draft?.telemetryStreamEnabled ?? true}
            onNotify={onNotify}
            onCountChange={setErrorLogCount}
          />
        </div>
      )}

      {loading || !draft ? (
        activeTab !== 'errors' && (
          <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-8 text-center text-xs text-slate-500">
            {t('settings.loadingParams')}
          </div>
        )
      ) : (
        <form
          id="system-settings-form"
          onSubmit={handleRequestSave}
          role="tabpanel"
          aria-labelledby={activeTabMeta ? `settings-tab-${activeTabMeta.id}` : undefined}
          className={activeTab === 'errors' ? 'hidden' : 'space-y-6'}
        >
          {/* 1. Execution Environments */}
          {activeTab === 'environment' && (
            <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                <Server className="w-4 h-4 text-[#F6821F]" />
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">{t('settings.envSectionTitle')}</h2>
                  <InfoTooltip text={t('settings.envSectionTooltip')} />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {ENVIRONMENTS.map((envOpt) => {
                  const selected = draft.executionEnvironment === envOpt.value;
                  return (
                    <button
                      key={envOpt.value}
                      type="button"
                      onClick={() => setDraft({ ...draft, executionEnvironment: envOpt.value })}
                      className={`text-left p-3.5 rounded-md border transition-colors ${
                        selected
                          ? 'bg-[#F6821F]/15 border-[#F6821F] text-white'
                          : 'bg-[#090D16] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-xs font-semibold">{formatEnvironment(envOpt.value)}</div>
                      <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">{t(envOpt.descKey)}</div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 1a. Platform (Platform Identity, Version & Copyright) */}
          {activeTab === 'platform' && (
            <>
              <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[#F6821F]" />
                    <h2 className="text-sm font-semibold text-white">{t('settings.platformIdentityTitle')}</h2>
                    <InfoTooltip text={t('settings.platformIdentityTooltip')} />
                  </div>
                  {onNavigateToSystems ? (
                    <button
                      type="button"
                      onClick={onNavigateToSystems}
                      className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
                    >
                      <Link2 className="w-3.5 h-3.5 text-[#F6821F]" />
                      <span>
                        {t('settings.primarySystemLabel')}{' '}
                        <span className="font-mono text-slate-300">identity-provider</span>
                      </span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                      <Link2 className="w-3.5 h-3.5 text-[#F6821F]" />
                      <span>
                        {t('settings.primarySystemLabel')}{' '}
                        <span className="font-mono text-slate-300">identity-provider</span>
                      </span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="settings-platform-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.platformName')}
                    </label>
                    <input
                      id="settings-platform-name"
                      type="text"
                      required
                      value={draft.platformName}
                      onChange={(e) => setDraft({ ...draft, platformName: e.target.value })}
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="settings-jwt-issuer" className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.tokenIssuer')}
                    </label>
                    <input
                      id="settings-jwt-issuer"
                      type="text"
                      required
                      value={draft.jwtIssuer}
                      onChange={(e) => setDraft({ ...draft, jwtIssuer: e.target.value })}
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="settings-app-base-url" className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.authServerCallback')}
                    </label>
                    <input
                      id="settings-app-base-url"
                      type="text"
                      value={draft.appBaseUrl}
                      onChange={(e) => setDraft({ ...draft, appBaseUrl: e.target.value })}
                      placeholder={t('settings.autoDetectHost')}
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label htmlFor="settings-platform-description" className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.descriptionLabel')}
                    </label>
                    <textarea
                      id="settings-platform-description"
                      rows={3}
                      required
                      value={draft.platformDescription}
                      onChange={(e) => setDraft({ ...draft, platformDescription: e.target.value })}
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white leading-relaxed"
                    />
                  </div>
                </div>
              </section>

              <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
                <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                  <Tag className="w-4 h-4 text-[#F6821F]" />
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-white">{t('settings.versionTitle')}</h2>
                    <InfoTooltip text={t('settings.versionTooltip')} />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  <div>
                    <label htmlFor="settings-version-number" className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.versionNumber')}
                    </label>
                    <input
                      id="settings-version-number"
                      type="number"
                      min={0}
                      required
                      value={draft.versionNumber}
                      onChange={(e) => setDraft({ ...draft, versionNumber: Number(e.target.value) })}
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="settings-version-release" className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.versionRelease')}
                    </label>
                    <input
                      id="settings-version-release"
                      type="number"
                      min={0}
                      required
                      value={draft.versionRelease}
                      onChange={(e) => setDraft({ ...draft, versionRelease: Number(e.target.value) })}
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="settings-version-revision" className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.versionRevision')}
                    </label>
                    <input
                      id="settings-version-revision"
                      type="number"
                      min={0}
                      required
                      value={draft.versionRevision}
                      onChange={(e) => setDraft({ ...draft, versionRevision: Number(e.target.value) })}
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="settings-version-build" className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.versionBuild')}
                    </label>
                    <input
                      id="settings-version-build"
                      type="number"
                      min={0}
                      required
                      value={draft.versionBuild}
                      onChange={(e) => setDraft({ ...draft, versionBuild: Number(e.target.value) })}
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="settings-version-codename" className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.versionCodename')}
                    </label>
                    <input
                      id="settings-version-codename"
                      type="text"
                      required
                      value={draft.versionCodename}
                      onChange={(e) => setDraft({ ...draft, versionCodename: e.target.value })}
                      placeholder="genesis"
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                </div>
              </section>

              <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
                <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                  <Copyright className="w-4 h-4 text-[#F6821F]" />
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-white">{t('settings.copyrightTitle')}</h2>
                    <InfoTooltip text={t('settings.copyrightTooltip')} />
                  </div>
                </div>

                <div className="flex items-end gap-3">
                  <div className="flex-1 min-w-0">
                    <label htmlFor="settings-company-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.company')}
                    </label>
                    <input
                      id="settings-company-name"
                      type="text"
                      required
                      value={draft.companyName}
                      onChange={(e) => setDraft({ ...draft, companyName: e.target.value })}
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="w-28 shrink-0">
                    <label htmlFor="settings-copyright-year" className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.year')}
                    </label>
                    <input
                      id="settings-copyright-year"
                      type="text"
                      required
                      value={draft.copyrightYear}
                      onChange={(e) => setDraft({ ...draft, copyrightYear: e.target.value })}
                      placeholder="2026"
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
                    />
                  </div>
                </div>
                <div className="text-[11px] text-slate-400">
                  {t('settings.examplePrefix')} © {draft.companyName.trim() || 'Smart Target'},{' '}
                  {draft.copyrightYear.trim() || '2026'}
                </div>
              </section>
            </>
          )}

          {/* 1b. Prefixes & Identifier Normalization */}
          {activeTab === 'environment' && (
            <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                <Layers className="w-4 h-4 text-[#F6821F]" />
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">{t('settings.prefixesTitle')}</h2>
                  <InfoTooltip text={t('settings.prefixesTooltip')} />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-[#090D16]/60 border border-slate-800/80 rounded-md p-4 space-y-3">
                  <div className="text-xs font-semibold text-white">{t('settings.systemIdentifier')}</div>
                  <div className="flex items-end gap-3">
                    <div className="flex-1 min-w-0">
                      <label htmlFor="system-id-prefix" className="block text-xs font-medium text-slate-300 mb-1.5">
                        {t('settings.prefix')}
                      </label>
                      <input
                        id="system-id-prefix"
                        type="text"
                        required
                        value={draft.systemIdPrefix}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            systemIdPrefix: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                          })
                        }
                        placeholder="system"
                        className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                      />
                    </div>
                    <div className="w-20 shrink-0">
                      <label htmlFor="system-id-separator" className="block text-xs font-medium text-slate-300 mb-1.5">
                        {t('settings.separator')}
                      </label>
                      <CompactCombo
                        id="system-id-separator"
                        value={draft.systemIdSeparator}
                        options={separatorOptions}
                        centerValue
                        onChange={(val) => setDraft({ ...draft, systemIdSeparator: val })}
                      />
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {t('settings.examplePrefix')}{' '}
                    <span className="text-slate-200">
                      {(draft.systemIdPrefix || 'system').replace(/[-_]+$/g, '')}
                      {draft.systemIdSeparator}
                      {draft.normalizeIdentifiers
                        ? `portal${draft.systemIdSeparator}parceiros`
                        : 'portal-parceiros'}
                    </span>
                  </div>
                </div>

                <div className="bg-[#090D16]/60 border border-slate-800/80 rounded-md p-4 space-y-3">
                  <div className="text-xs font-semibold text-white">{t('settings.clientIdentifier')}</div>
                  <div className="flex items-end gap-3">
                    <div className="flex-1 min-w-0">
                      <label htmlFor="client-id-prefix" className="block text-xs font-medium text-slate-300 mb-1.5">
                        {t('settings.prefix')}
                      </label>
                      <input
                        id="client-id-prefix"
                        type="text"
                        required
                        value={draft.clientIdPrefix}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            clientIdPrefix: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                          })
                        }
                        placeholder="client"
                        className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                      />
                    </div>
                    <div className="w-20 shrink-0">
                      <label htmlFor="client-id-separator" className="block text-xs font-medium text-slate-300 mb-1.5">
                        {t('settings.separator')}
                      </label>
                      <CompactCombo
                        id="client-id-separator"
                        value={draft.clientIdSeparator}
                        options={separatorOptions}
                        centerValue
                        onChange={(val) => setDraft({ ...draft, clientIdSeparator: val })}
                      />
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {t('settings.examplePrefix')}{' '}
                    <span className="text-slate-200">
                      {(draft.clientIdPrefix || 'client').replace(/[-_]+$/g, '')}
                      {draft.clientIdSeparator}
                      {draft.normalizeIdentifiers
                        ? `portal${draft.clientIdSeparator}parceiros`
                        : 'portal-parceiros'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/80">
                <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.normalizeIdentifiers}
                    onChange={(e) => setDraft({ ...draft, normalizeIdentifiers: e.target.checked })}
                    className="rounded border-slate-700 bg-[#090D16]"
                  />
                  <span>{t('settings.normalizeCheck')}</span>
                </label>
              </div>
            </section>
          )}

          {/* 1c. Infrastructure Deployment Scripts */}
          {activeTab === 'infra' && (
            <>
              <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
                <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                  <Terminal className="w-4 h-4 text-[#F6821F]" />
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-white">{t('settings.workerWranglerTitle')}</h2>
                    <InfoTooltip text={t('settings.workerWranglerTooltip')} />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.workerName')}
                    </label>
                    <input
                      type="text"
                      required
                      value={draft.infraWorkerName}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          infraWorkerName: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                        })
                      }
                      placeholder="idp-edge-worker"
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.cfAccountId')}
                    </label>
                    <input
                      type="text"
                      value={draft.infraAccountId}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          infraAccountId: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                        })
                      }
                      placeholder={t('settings.cfAccountPlaceholder')}
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.compatDate')}
                    </label>
                    <input
                      type="date"
                      required
                      value={draft.infraCompatibilityDate}
                      onChange={(e) => setDraft({ ...draft, infraCompatibilityDate: e.target.value })}
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.compatFlags')}
                    </label>
                    <input
                      type="text"
                      required
                      value={draft.infraCompatibilityFlags}
                      onChange={(e) => setDraft({ ...draft, infraCompatibilityFlags: e.target.value })}
                      placeholder="nodejs_compat"
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.workerJwtIssuer')}
                    </label>
                    <input
                      type="text"
                      value={draft.infraWorkerJwtIssuer}
                      onChange={(e) => setDraft({ ...draft, infraWorkerJwtIssuer: e.target.value })}
                      placeholder={t('settings.globalDefaultPlaceholder', { issuer: draft.jwtIssuer })}
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.customRoute')}
                    </label>
                    <input
                      type="text"
                      value={draft.infraCustomRoute}
                      onChange={(e) => setDraft({ ...draft, infraCustomRoute: e.target.value })}
                      placeholder="iam.sua-empresa.com"
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800/80">
                  <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.infraWorkersDev}
                      onChange={(e) => setDraft({ ...draft, infraWorkersDev: e.target.checked })}
                      className="rounded border-slate-700 bg-[#090D16]"
                    />
                    <span>{t('settings.enableWorkersDev')}</span>
                  </label>
                </div>
              </section>

              <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
                <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                  <Database className="w-4 h-4 text-[#F6821F]" />
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-white">{t('settings.d1KvTitle')}</h2>
                    <InfoTooltip text={t('settings.d1KvTooltip')} />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="bg-[#090D16]/60 border border-slate-800/80 rounded-md p-4 space-y-3">
                    <div className="text-xs font-semibold text-white">{t('settings.d1CardTitle')}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">Binding</label>
                        <input
                          type="text"
                          required
                          value={draft.infraD1Binding}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              infraD1Binding: e.target.value.replace(/[^a-zA-Z0-9_]/g, ''),
                            })
                          }
                          placeholder="DB"
                          className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">
                          {t('settings.dbName')}
                        </label>
                        <input
                          type="text"
                          required
                          value={draft.infraD1DatabaseName}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              infraD1DatabaseName: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                            })
                          }
                          placeholder="idp-d1"
                          className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">Database ID</label>
                      <input
                        type="text"
                        required
                        value={draft.infraD1DatabaseId}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            infraD1DatabaseId: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                          })
                        }
                        placeholder="00000000-0000-0000-0000-000000000000"
                        className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                      />
                    </div>
                  </div>

                  <div className="bg-[#090D16]/60 border border-slate-800/80 rounded-md p-4 space-y-3">
                    <div className="text-xs font-semibold text-white">Cloudflare Workers KV</div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">Binding</label>
                      <input
                        type="text"
                        required
                        value={draft.infraKvBinding}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            infraKvBinding: e.target.value.replace(/[^a-zA-Z0-9_]/g, ''),
                          })
                        }
                        placeholder="IAM_KV"
                        className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">Namespace ID</label>
                      <input
                        type="text"
                        required
                        value={draft.infraKvNamespaceId}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            infraKvNamespaceId: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                          })
                        }
                        placeholder="00000000000000000000000000000000"
                        className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                      />
                    </div>
                  </div>
                </div>
              </section>

              <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
                <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                  <FileCode2 className="w-4 h-4 text-[#F6821F]" />
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-white">{t('settings.deployBundleTitle')}</h2>
                    <InfoTooltip text={t('settings.deployBundleTooltip')} />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.bundleName')}
                    </label>
                    <input
                      type="text"
                      required
                      value={draft.infraBundleFilename}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          infraBundleFilename: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                        })
                      }
                      placeholder="idp-cloudflare-d1-bundle"
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t('settings.wranglerEnv')}
                    </label>
                    <input
                      type="text"
                      value={draft.infraWranglerEnv}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          infraWranglerEnv: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                        })
                      }
                      placeholder="production"
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800/80">
                  <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.infraIncludeDeployScript}
                      onChange={(e) => setDraft({ ...draft, infraIncludeDeployScript: e.target.checked })}
                      className="rounded border-slate-700 bg-[#090D16]"
                    />
                    <span>{t('settings.includeDeploySh')}</span>
                  </label>
                  <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.infraIncludeReadme}
                      onChange={(e) => setDraft({ ...draft, infraIncludeReadme: e.target.checked })}
                      className="rounded border-slate-700 bg-[#090D16]"
                    />
                    <span>{t('settings.includeReadme')}</span>
                  </label>
                </div>

                <div className="bg-[#090D16] border border-slate-800 rounded-md p-4 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span>{t('settings.wranglerPreview')}</span>
                    <span>
                      {t('settings.bundleFileLabel')}{' '}
                      <strong className="text-slate-200">
                        {draft.infraBundleFilename || 'idp-cloudflare-d1-bundle'}.zip
                      </strong>
                    </span>
                  </div>
                  <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto leading-relaxed">
{`name = "${draft.infraWorkerName || 'idp-edge-worker'}"
compatibility_date = "${draft.infraCompatibilityDate || '2026-03-01'}"
${draft.infraAccountId ? `account_id = "${draft.infraAccountId}"\n` : ''}[[d1_databases]] -> binding="${draft.infraD1Binding || 'DB'}", database_name="${draft.infraD1DatabaseName || 'idp-d1'}"
[[kv_namespaces]] -> binding="${draft.infraKvBinding || 'IAM_KV'}", id="${draft.infraKvNamespaceId || '00000000000000000000000000000000'}"
[vars] -> IAM_JWT_ISSUER="${draft.infraWorkerJwtIssuer || draft.jwtIssuer}" · DEFAULT_EDGE_CACHE_TTL="${draft.defaultEdgeCacheTtl}"
$ npx wrangler d1 execute ${draft.infraD1DatabaseName || 'idp-d1'} --remote --file=./schema.d1.sql${draft.infraWranglerEnv ? ` --env ${draft.infraWranglerEnv}` : ''} && npx wrangler deploy${draft.infraWranglerEnv ? ` --env ${draft.infraWranglerEnv}` : ''}`}
                  </pre>
                </div>
              </section>
            </>
          )}

          {/* 2. Authorization & Authentication */}
          {activeTab === 'auth' && (
            <>
              <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
                <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                  <KeyRound className="w-4 h-4 text-[#F6821F]" />
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-white">{t('settings.tokensSessionTitle')}</h2>
                    <InfoTooltip text={t('settings.tokensSessionTooltip')} />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <div>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <label htmlFor="default-signing-alg" className="block text-xs font-medium text-slate-300">
                        {t('settings.signingAlgLabel')}
                      </label>
                      <InfoTooltip text={t('settings.signingAlgTooltip')} />
                    </div>
                    <CompactCombo
                      id="default-signing-alg"
                      value={draft.defaultSigningAlg}
                      options={signingAlgOptions}
                      menuAlign="left"
                      menuMinWidthClass="min-w-[230px]"
                      onChange={(val) => setDraft({ ...draft, defaultSigningAlg: val })}
                    />
                  </div>
                  <div className="flex items-center gap-2 h-[34px]">
                    <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.pkceRequired}
                        onChange={(e) => setDraft({ ...draft, pkceRequired: e.target.checked })}
                        className="rounded border-slate-700 bg-[#090D16]"
                      />
                      <span>{t('settings.requirePkce')}</span>
                    </label>
                    <InfoTooltip align="right" text={t('settings.requirePkceTooltip')} />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-800/80">
                  <div>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <label htmlFor="default-jwt-ttl" className="block text-xs font-medium text-slate-300">
                        {t('settings.tokenExpiration')}
                      </label>
                      <InfoTooltip text={t('settings.tokenExpirationTooltip')} />
                    </div>
                    <input
                      id="default-jwt-ttl"
                      type="number"
                      min={60}
                      max={86400}
                      required
                      value={draft.defaultJwtTtlSeconds}
                      onChange={(e) => setDraft({ ...draft, defaultJwtTtlSeconds: Number(e.target.value) })}
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <label htmlFor="session-warning-seconds" className="block text-xs font-medium text-slate-300">
                        {t('settings.sessionExpiration')}
                      </label>
                      <InfoTooltip text={t('settings.sessionExpirationTooltip')} />
                    </div>
                    <input
                      id="session-warning-seconds"
                      type="number"
                      min={30}
                      max={1800}
                      required
                      value={draft.sessionWarningSeconds}
                      onChange={(e) => setDraft({ ...draft, sessionWarningSeconds: Number(e.target.value) })}
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <label htmlFor="oauth-code-ttl" className="block text-xs font-medium text-slate-300">
                        {t('settings.validationExpiration')}
                      </label>
                      <InfoTooltip align="right" text={t('settings.validationExpirationTooltip')} />
                    </div>
                    <input
                      id="oauth-code-ttl"
                      type="number"
                      min={60}
                      max={1800}
                      required
                      value={draft.oauthCodeTtlSeconds}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setDraft({ ...draft, oauthCodeTtlSeconds: val, smsOtpTtlSeconds: val });
                      }}
                      className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
                    />
                  </div>
                </div>
              </section>

              <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
                <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                  <Lock className="w-4 h-4 text-[#F6821F]" />
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-white">{t('settings.security2faTitle')}</h2>
                    <InfoTooltip text={t('settings.security2faTooltip')} />
                  </div>
                </div>

                <div className="bg-[#090D16]/60 border border-slate-800/80 rounded-md p-4 space-y-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-white">{t('settings.authPolicyTitle')}</span>
                    <InfoTooltip text={t('settings.authPolicyTooltip')} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <label htmlFor="global-password-min-length" className="block text-xs font-medium text-slate-300">
                          {t('settings.passwordSize')}
                        </label>
                        <InfoTooltip text={t('settings.passwordSizeTooltip')} />
                      </div>
                      <input
                        id="global-password-min-length"
                        type="number"
                        min={6}
                        max={64}
                        required
                        value={draft.globalPasswordMinLength}
                        onChange={(e) => setDraft({ ...draft, globalPasswordMinLength: Number(e.target.value) })}
                        className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <label htmlFor="max-login-attempts" className="block text-xs font-medium text-slate-300">
                          {t('settings.maxFailures')}
                        </label>
                        <InfoTooltip align="right" text={t('settings.maxFailuresTooltip')} />
                      </div>
                      <input
                        id="max-login-attempts"
                        type="number"
                        min={3}
                        max={50}
                        required
                        value={draft.maxLoginAttempts}
                        onChange={(e) => setDraft({ ...draft, maxLoginAttempts: Number(e.target.value) })}
                        className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="bg-[#090D16]/60 border border-slate-800/80 rounded-md p-4 space-y-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-white">{t('settings.secondFactorTitle')}</span>
                      <InfoTooltip text={t('settings.secondFactorTooltip')} />
                    </div>
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.globalRequireMfa}
                            onChange={(e) => setDraft({ ...draft, globalRequireMfa: e.target.checked })}
                            className="rounded border-slate-700 bg-[#090D16]"
                          />
                          <span>{t('settings.globalMfaCheck')}</span>
                        </label>
                        <InfoTooltip text={t('settings.globalMfaTooltip')} />
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.smsSandboxPreview}
                            onChange={(e) => setDraft({ ...draft, smsSandboxPreview: e.target.checked })}
                            className="rounded border-slate-700 bg-[#090D16]"
                          />
                          <span>{t('settings.smsSandboxCheck')}</span>
                        </label>
                        <InfoTooltip text={t('settings.smsSandboxTooltip')} />
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#090D16]/60 border border-slate-800/80 rounded-md p-4 space-y-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-white">{t('settings.userProvTitle')}</span>
                      <InfoTooltip align="right" text={t('settings.userProvTooltip')} />
                    </div>
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.jitProvisioningEnabled}
                            onChange={(e) => setDraft({ ...draft, jitProvisioningEnabled: e.target.checked })}
                            className="rounded border-slate-700 bg-[#090D16]"
                          />
                          <span>{t('settings.jitCheck')}</span>
                        </label>
                        <InfoTooltip align="right" text={t('settings.jitTooltip')} />
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.allowSelfRegistration}
                            onChange={(e) => setDraft({ ...draft, allowSelfRegistration: e.target.checked })}
                            className="rounded border-slate-700 bg-[#090D16]"
                          />
                          <span>{t('settings.selfRegCheck')}</span>
                        </label>
                        <InfoTooltip align="right" text={t('settings.selfRegTooltip')} />
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* 4. Edge Cache, SQLite WAL & Audit */}
          {activeTab === 'edge' && (
            <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                <Database className="w-4 h-4 text-[#F6821F]" />
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">{t('settings.edgeAuditTitle')}</h2>
                  <InfoTooltip text={t('settings.edgeAuditTooltip')} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t('settings.defaultEdgeTtl')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={3600}
                    required
                    value={draft.defaultEdgeCacheTtl}
                    onChange={(e) => setDraft({ ...draft, defaultEdgeCacheTtl: Number(e.target.value) })}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t('settings.auditFlushBatch')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={draft.auditFlushBatchSize}
                    onChange={(e) => setDraft({ ...draft, auditFlushBatchSize: Number(e.target.value) })}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t('settings.auditRetention')}
                  </label>
                  <input
                    type="number"
                    min={7}
                    max={3650}
                    required
                    value={draft.auditRetentionDays}
                    onChange={(e) => setDraft({ ...draft, auditRetentionDays: Number(e.target.value) })}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80">
                <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.edgeCacheEnabled}
                    onChange={(e) => setDraft({ ...draft, edgeCacheEnabled: e.target.checked })}
                    className="rounded border-slate-700 bg-[#090D16]"
                  />
                  <span>{t('settings.edgeCacheEnabled')}</span>
                </label>
                <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.piiMaskingEnabled}
                    onChange={(e) => setDraft({ ...draft, piiMaskingEnabled: e.target.checked })}
                    className="rounded border-slate-700 bg-[#090D16]"
                  />
                  <span>{t('settings.piiMaskingEnabled')}</span>
                </label>
                <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.telemetryStreamEnabled}
                    onChange={(e) => setDraft({ ...draft, telemetryStreamEnabled: e.target.checked })}
                    className="rounded border-slate-700 bg-[#090D16]"
                  />
                  <span>{t('settings.telemetryStreamEnabled')}</span>
                </label>
              </div>

              <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-2.5 min-w-0">
                  {draft.healthAlertSoundEnabled ? (
                    <Volume2 className="w-4 h-4 text-[#F6821F] mt-0.5 shrink-0" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                  )}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-white">{t('settings.healthSoundTitle')}</span>
                    <InfoTooltip text={t('settings.healthSoundTooltip')} />
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void playHealthAlertSound('degraded')}
                    disabled={!draft.healthAlertSoundEnabled}
                    className="px-2.5 py-1 text-[11px] font-medium bg-[#090D16] hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-slate-200 rounded-md transition-colors"
                  >
                    {t('settings.testSound')}
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={draft.healthAlertSoundEnabled}
                    aria-label={t('settings.healthSoundAria')}
                    onClick={() =>
                      setDraft({ ...draft, healthAlertSoundEnabled: !draft.healthAlertSoundEnabled })
                    }
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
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
          )}

          {/* 5. LGPD Compliance & Privacy */}
          {activeTab === 'compliance' && (
            <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                <ShieldCheck className="w-4 h-4 text-[#F6821F]" />
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">{t('settings.lgpdTitle')}</h2>
                  <InfoTooltip text={t('settings.lgpdTooltip')} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t('settings.defaultPrivacyVer')}
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.defaultPrivacyPolicyVersion}
                    onChange={(e) => setDraft({ ...draft, defaultPrivacyPolicyVersion: e.target.value })}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80">
                <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.requireExplicitConsent}
                    onChange={(e) => setDraft({ ...draft, requireExplicitConsent: e.target.checked })}
                    className="rounded border-slate-700 bg-[#090D16]"
                  />
                  <span>{t('settings.requireConsentCheck')}</span>
                </label>
                <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.allowDataPortabilityExport}
                    onChange={(e) => setDraft({ ...draft, allowDataPortabilityExport: e.target.checked })}
                    className="rounded border-slate-700 bg-[#090D16]"
                  />
                  <span>{t('settings.allowExportCheck')}</span>
                </label>
                <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.allowSelfErasure}
                    onChange={(e) => setDraft({ ...draft, allowSelfErasure: e.target.checked })}
                    className="rounded border-slate-700 bg-[#090D16]"
                  />
                  <span>{t('settings.allowErasureCheck')}</span>
                </label>
              </div>
            </section>
          )}
        </form>
      )}

      {/* Confirmation Popup: Switching to Produção */}
      {confirmProdModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#111827] border border-amber-600/60 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-amber-400">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <h3 className="font-display text-base font-semibold text-white">{t('settings.confirmProdTitle')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmProdModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('settings.confirmProdBody1')}{' '}
              <strong className="text-white">{formatEnvironment('Produção')}</strong>, {t('settings.confirmProdBody2')}{' '}
              <strong className="text-white">{t('settings.demoAccountsLabel')}</strong>{' '}
              {t('settings.confirmProdBody3')}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmProdModal(false)}
                className="px-4 py-2 text-xs text-slate-300 border border-slate-700 rounded-md"
              >
                {t('settings.cancel')}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void executeSave()}
                className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
              >
                {saving ? t('settings.applying') : t('settings.confirmProdBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Popup: Reset Defaults */}
      {confirmResetModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-base font-semibold text-white">{t('settings.confirmResetTitle')}</h3>
              <button
                type="button"
                onClick={() => setConfirmResetModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('settings.confirmResetBody1')}{' '}
              <strong className="text-white">{formatEnvironment('Desenvolvimento')}</strong>.{' '}
              {t('settings.confirmResetBody2')}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetModal(false)}
                className="px-4 py-2 text-xs text-slate-300 border border-slate-700 rounded-md"
              >
                {t('settings.cancel')}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirmReset()}
                className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
              >
                {saving ? t('settings.restoring') : t('settings.confirmResetBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
