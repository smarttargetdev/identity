/**
 * File: UseSystemSettings.ts
 * Kind: TypeScript React Hook
 * Container: /manager/hooks
 * Summary: Hook de estado, carregamento GraphQL, detecção de alterações, salvamento e restauração das configurações globais da plataforma.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { gqlRequest } from '../libraries/GraphqlClient';
import { useLocale } from './UseLocale';
import { ExecutionEnvironment, type PlatformSystemSettings } from '../domains/Identity';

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

const COMPARED_KEYS: Array<keyof PlatformSystemSettings> = [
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

interface UseSystemSettingsOptions {
  token: string;
  isSuperAdmin: boolean;
  onNotify: (msg: string) => void;
  onSettingsUpdated?: (settings: PlatformSystemSettings) => void;
}

export function useSystemSettings({
  token,
  isSuperAdmin,
  onNotify,
  onSettingsUpdated,
}: UseSystemSettingsOptions) {
  const { t, formatEnvironment } = useLocale();
  const [saved, setSaved] = useState<PlatformSystemSettings | null>(null);
  const [draft, setDraft] = useState<PlatformSystemSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmProdModal, setConfirmProdModal] = useState(false);
  const [confirmResetModal, setConfirmResetModal] = useState(false);

  const loadSettings = useCallback(async () => {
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
  }, [isSuperAdmin, onNotify, t, token]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const isDirty = useMemo(() => {
    if (!saved || !draft) return false;
    return COMPARED_KEYS.some((k) => saved[k] !== draft[k]);
  }, [saved, draft]);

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

  const discardChanges = () => {
    if (saved) setDraft(saved);
  };

  return {
    saved,
    draft,
    setDraft,
    loading,
    saving,
    isDirty,
    confirmProdModal,
    setConfirmProdModal,
    confirmResetModal,
    setConfirmResetModal,
    executeSave,
    handleRequestSave,
    handleConfirmReset,
    discardChanges,
  };
}
