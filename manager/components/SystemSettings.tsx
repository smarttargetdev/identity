/**
 * File: SystemSettings.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Painel administrativo orquestrador das seções modulares de configurações globais em /manager/components/settings.
 * Version: 2.0.0
 * Created: 2026-11-24
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bug,
  Code2,
  Database,
  Globe,
  Languages,
  Lock,
  RotateCcw,
  Save,
  Server,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { gqlRequest } from '../libraries/GraphqlClient';
import type { I18nKey } from '../libraries/I18n';
import { useLocale } from '../hooks/UseLocale';
import { DetailedErrorLog } from './DetailedErrorLog';
import { InfoTooltip } from './InfoTooltip';
import { ExecutionEnvironment, SettingsSection, type PlatformSystemSettings } from '../domains/Identity';
import { SettingsEnvironmentSection } from './settings/SettingsEnvironmentSection';
import { SettingsPlatformSection } from './settings/SettingsPlatformSection';
import { SettingsInfrastructureSection } from './settings/SettingsInfrastructureSection';
import { SettingsAuthSection } from './settings/SettingsAuthSection';
import { SettingsEdgeSection } from './settings/SettingsEdgeSection';
import { SettingsComplianceSection } from './settings/SettingsComplianceSection';
import { SettingsTranslationsSection } from './settings/SettingsTranslationsSection';
import { SettingsConfirmModals } from './settings/SettingsConfirmModals';

export { SettingsSection };

interface SystemSettingsProps {
  token: string;
  section?: SettingsSection;
  isSuperAdmin: boolean;
  onNotify: (msg: string) => void;
  onNavigateToSystems?: () => void;
  onSettingsUpdated?: (settings: PlatformSystemSettings) => void;
}

enum SettingsTab {
  ENVIRONMENT = 'environment',
  PLATFORM = 'platform',
  INFRA = 'infra',
  AUTH = 'auth',
  EDGE = 'edge',
  COMPLIANCE = 'compliance',
  ERRORS = 'errors',
  TRANSLATIONS = 'translations',
}

const SETTINGS_FIELDS = `
      executionEnvironment
      executionEnvironmentLabel
      platformName
      platformNamespace
      platformDescription
      versionCode
      versionRelease
      versionRevision
      versionBuild
      versionName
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
`;

const SYSTEM_SETTINGS_QUERY = `
  query AdminSystemSettings {
    systemSettings {
      ${SETTINGS_FIELDS}
    }
  }
`;

const UPDATE_SETTINGS_MUTATION = `
  mutation UpdateAdminSystemSettings($input: SystemSettingsInput!) {
    updateSystemSettings(input: $input) {
      ${SETTINGS_FIELDS}
    }
  }
`;

const RESET_SETTINGS_MUTATION = `
  mutation ResetAdminSystemSettings {
    resetSystemSettings {
      ${SETTINGS_FIELDS}
    }
  }
`;

const SECTION_TO_TAB: Record<SettingsSection, SettingsTab> = {
  [SettingsSection.SETTINGS]: SettingsTab.ENVIRONMENT,
  [SettingsSection.SETTINGS_ENVIRONMENT]: SettingsTab.ENVIRONMENT,
  [SettingsSection.SETTINGS_PLATFORM]: SettingsTab.PLATFORM,
  [SettingsSection.SETTINGS_INFRA]: SettingsTab.INFRA,
  [SettingsSection.SETTINGS_AUTH]: SettingsTab.AUTH,
  [SettingsSection.SETTINGS_EDGE]: SettingsTab.EDGE,
  [SettingsSection.SETTINGS_COMPLIANCE]: SettingsTab.COMPLIANCE,
  [SettingsSection.SETTINGS_ERRORS]: SettingsTab.ERRORS,
  [SettingsSection.SETTINGS_TRANSLATIONS]: SettingsTab.TRANSLATIONS,
};

const TABS: Array<{
  id: SettingsTab;
  labelKey: I18nKey;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: SettingsTab.ENVIRONMENT, labelKey: 'nav.sub.settingsEnv', icon: Server },
  { id: SettingsTab.PLATFORM, labelKey: 'nav.sub.settingsPlatform', icon: Globe },
  { id: SettingsTab.INFRA, labelKey: 'nav.sub.settingsInfra', icon: Code2 },
  { id: SettingsTab.AUTH, labelKey: 'nav.sub.settingsAuth', icon: Lock },
  { id: SettingsTab.EDGE, labelKey: 'nav.sub.settingsEdge', icon: Database },
  { id: SettingsTab.COMPLIANCE, labelKey: 'nav.sub.settingsCompliance', icon: ShieldCheck },
  { id: SettingsTab.ERRORS, labelKey: 'nav.sub.settingsErrors', icon: Bug },
  { id: SettingsTab.TRANSLATIONS, labelKey: 'nav.sub.settingsTranslations', icon: Languages },
];

export const SystemSettings: React.FC<SystemSettingsProps> = ({
  token,
  section = SettingsSection.SETTINGS_ENVIRONMENT,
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

  const activeTab: SettingsTab = SECTION_TO_TAB[section] ?? SettingsTab.ENVIRONMENT;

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
      'platformNamespace',
      'platformDescription',
      'versionCode',
      'versionRelease',
      'versionRevision',
      'versionBuild',
      'versionName',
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
      <div className="bg-[#111827] border border-red-800/50 rounded-lg p-8 w-full space-y-3">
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
            executionEnvironment: Number(draft.executionEnvironment),
            platformName: draft.platformName,
            platformNamespace: draft.platformNamespace,
            platformDescription: draft.platformDescription,
            versionCode: Number(draft.versionCode),
            versionRelease: Number(draft.versionRelease),
            versionRevision: Number(draft.versionRevision),
            versionBuild: Number(draft.versionBuild),
            versionName: draft.versionName,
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
    if (
      draft.executionEnvironment === ExecutionEnvironment.PRODUCTION &&
      saved.executionEnvironment !== ExecutionEnvironment.PRODUCTION
    ) {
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
    <div className="space-y-6 w-full">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <h1 className="font-display text-xl font-semibold text-white">
            {activeTabMeta
              ? t('settings.titleWithTab', { tab: t(activeTabMeta.labelKey) })
              : t('settings.title')}
          </h1>
          <InfoTooltip text={t('settings.tooltip')} />
          {activeTab === SettingsTab.ERRORS && errorLogCount !== null && errorLogCount > 0 && (
            <span className="text-xs font-mono tabular-nums text-red-300">
              · {t('settings.recordsCount', { count: errorLogCount })}
            </span>
          )}
        </div>

        {activeTab !== SettingsTab.TRANSLATIONS && (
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
        )}
      </div>

      {saved?.runtime && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 bg-[#111827] border border-slate-800/90 rounded-lg text-xs text-slate-400 font-mono tabular-nums">
          <span>
            {t('settings.activeEnvBar')}{' '}
            <strong
              className={
                saved.executionEnvironment === ExecutionEnvironment.PRODUCTION
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }
            >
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

      {activeTab === SettingsTab.ERRORS && (
        <div role="tabpanel" id="settings-panel-errors" aria-labelledby="settings-tab-errors" className="w-full">
          <DetailedErrorLog
            token={token}
            telemetryStreamEnabled={draft?.telemetryStreamEnabled ?? true}
            onNotify={onNotify}
            onCountChange={setErrorLogCount}
          />
        </div>
      )}

      {activeTab === SettingsTab.TRANSLATIONS && (
        <div role="tabpanel" id="settings-panel-translations" aria-labelledby="settings-tab-translations" className="w-full">
          <SettingsTranslationsSection token={token} onNotify={onNotify} />
        </div>
      )}

      {loading || !draft ? (
        activeTab !== SettingsTab.ERRORS &&
        activeTab !== SettingsTab.TRANSLATIONS && (
          <div className="w-full bg-[#111827] border border-slate-800/90 rounded-lg p-8 text-center text-xs text-slate-500">
            {t('settings.loadingParams')}
          </div>
        )
      ) : (
        <form
          id="system-settings-form"
          onSubmit={handleRequestSave}
          role="tabpanel"
          aria-labelledby={activeTabMeta ? `settings-tab-${activeTabMeta.id}` : undefined}
          className={
            activeTab === SettingsTab.ERRORS || activeTab === SettingsTab.TRANSLATIONS
              ? 'hidden'
              : 'space-y-6 w-full'
          }
        >
          {activeTab === SettingsTab.ENVIRONMENT && (
            <SettingsEnvironmentSection draft={draft} onChangeDraft={setDraft} />
          )}

          {activeTab === SettingsTab.PLATFORM && (
            <SettingsPlatformSection
              draft={draft}
              onChangeDraft={setDraft}
              onNavigateToSystems={onNavigateToSystems}
            />
          )}

          {activeTab === SettingsTab.INFRA && (
            <SettingsInfrastructureSection draft={draft} onChangeDraft={setDraft} />
          )}

          {activeTab === SettingsTab.AUTH && (
            <SettingsAuthSection draft={draft} onChangeDraft={setDraft} />
          )}

          {activeTab === SettingsTab.EDGE && (
            <SettingsEdgeSection draft={draft} onChangeDraft={setDraft} />
          )}

          {activeTab === SettingsTab.COMPLIANCE && (
            <SettingsComplianceSection draft={draft} onChangeDraft={setDraft} />
          )}
        </form>
      )}

      <SettingsConfirmModals
        confirmProdModal={confirmProdModal}
        confirmResetModal={confirmResetModal}
        saving={saving}
        onCloseProdModal={() => setConfirmProdModal(false)}
        onConfirmProdSave={() => void executeSave()}
        onCloseResetModal={() => setConfirmResetModal(false)}
        onConfirmReset={() => void handleConfirmReset()}
      />
    </div>
  );
};
