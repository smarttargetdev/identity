/**
 * File: Application.tsx
 * Kind: TypeScript React
 * Container: /manager
 * Summary: Shell principal do console IAM com navegação lateral, barra superior, atalhos, saúde do sistema e sessão.
 * Version: 1.0.0
 * Created: 2026-11-24
 * Modified: 2026-11-24
 * Developer: Osvandir Júnior
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, X } from 'lucide-react';
import { LoginGate } from './components/LoginGate';
import { OverviewTelemetry, OverviewSection } from './components/OverviewTelemetry';
import { AuditLogs } from './components/AuditLogs';
import { SystemsManager } from './components/SystemsManager';
import { UsersManager } from './components/UsersManager';
import { DevicesManager } from './components/DevicesManager';
import { ServicesManager } from './components/ServicesManager';
import { RbacClaimsManager } from './components/RbacClaimsManager';
import { IdpAndOAuthSandbox } from './components/IdpAndOAuthSandbox';
import { PkiManager } from './components/PkiManager';
import { GraphqlAndCloudflare } from './components/GraphqlAndCloudflare';
import { ProfileAndCompliance, ProfileComplianceMode } from './components/ProfileAndCompliance';
import { GoogleWorkspacePanel, WorkspaceServiceTab } from './components/GoogleWorkspacePanel';
import { SystemSettings, SettingsSection } from './components/SystemSettings';
import { TokenGate } from './components/TokenGate';
import {
  DashboardLayout,
  type DashboardToastState,
  NavTab,
  ToastVariant,
} from './components/DashboardLayout';
import { subscribeDiagnostics } from './libraries/GraphqlClient';
import { loadConsolePreferences } from './libraries/ConsolePreferences';
import { HealthAlertLevel, playHealthAlertSound, unlockHealthAlertAudio } from './libraries/HealthAlertAudio';
import { useLocale } from './hooks/UseLocale';
import { useSessionExpiration } from './hooks/UseSessionExpiration';
import { useSystemHealth, SystemHealthLevel } from './hooks/UseSystemHealth';
import type { AuthSessionState, DiagnosticHeaders, PublicPlatformConfig } from './domains/Identity';

const SESSION_STORAGE_KEY = 'secure_identity_gate_session_v1';
const LEGACY_SESSION_STORAGE_KEY = 'identity_provider_session_v1';

function inferToastVariant(message: string): ToastVariant {
  if (/erro|falha|inválid|invalido|não foi possível|sem permissão|bloquead|negad|expirad|error|failed|invalid|unable|permission|blocked|denied|expired/i.test(message)) {
    return ToastVariant.ERROR;
  }
  if (/alerta|aviso|aguardando|desativad|revogad|atenção|anonimizad|warning|alert|waiting|disabled|revoked|attention|anonymized/i.test(message)) {
    return ToastVariant.WARNING;
  }
  return ToastVariant.SUCCESS;
}

function toOverviewSection(tab: NavTab): OverviewSection {
  switch (tab) {
    case NavTab.OVERVIEW_STATS:
      return OverviewSection.OVERVIEW_STATS;
    case NavTab.OVERVIEW_TREND:
      return OverviewSection.OVERVIEW_TREND;
    case NavTab.OVERVIEW_HTTP:
      return OverviewSection.OVERVIEW_HTTP;
    case NavTab.OVERVIEW_EDGE:
      return OverviewSection.OVERVIEW_EDGE;
    case NavTab.OVERVIEW_HEALTH:
      return OverviewSection.OVERVIEW_HEALTH;
    case NavTab.OVERVIEW_ALERTS:
      return OverviewSection.OVERVIEW_ALERTS;
    case NavTab.OVERVIEW_AUDIT:
      return OverviewSection.OVERVIEW_AUDIT;
    default:
      return OverviewSection.OVERVIEW;
  }
}

function fromOverviewSection(section: OverviewSection): NavTab {
  switch (section) {
    case OverviewSection.OVERVIEW_STATS:
      return NavTab.OVERVIEW_STATS;
    case OverviewSection.OVERVIEW_TREND:
      return NavTab.OVERVIEW_TREND;
    case OverviewSection.OVERVIEW_HTTP:
      return NavTab.OVERVIEW_HTTP;
    case OverviewSection.OVERVIEW_EDGE:
      return NavTab.OVERVIEW_EDGE;
    case OverviewSection.OVERVIEW_HEALTH:
      return NavTab.OVERVIEW_HEALTH;
    case OverviewSection.OVERVIEW_ALERTS:
      return NavTab.OVERVIEW_ALERTS;
    case OverviewSection.OVERVIEW_AUDIT:
      return NavTab.OVERVIEW_AUDIT;
    default:
      return NavTab.OVERVIEW;
  }
}

function toSettingsSection(tab: NavTab): SettingsSection {
  switch (tab) {
    case NavTab.SETTINGS_ENVIRONMENT:
      return SettingsSection.SETTINGS_ENVIRONMENT;
    case NavTab.SETTINGS_PLATFORM:
      return SettingsSection.SETTINGS_PLATFORM;
    case NavTab.SETTINGS_INFRA:
      return SettingsSection.SETTINGS_INFRA;
    case NavTab.SETTINGS_AUTH:
      return SettingsSection.SETTINGS_AUTH;
    case NavTab.SETTINGS_EDGE:
      return SettingsSection.SETTINGS_EDGE;
    case NavTab.SETTINGS_COMPLIANCE:
      return SettingsSection.SETTINGS_COMPLIANCE;
    case NavTab.SETTINGS_ERRORS:
      return SettingsSection.SETTINGS_ERRORS;
    case NavTab.SETTINGS_TRANSLATIONS:
      return SettingsSection.SETTINGS_TRANSLATIONS;
    default:
      return SettingsSection.SETTINGS;
  }
}

function toWorkspaceServiceTab(tab: NavTab): WorkspaceServiceTab {
  switch (tab) {
    case NavTab.GMAIL:
      return WorkspaceServiceTab.GMAIL;
    case NavTab.FORMS:
      return WorkspaceServiceTab.FORMS;
    case NavTab.CONTACTS:
      return WorkspaceServiceTab.CONTACTS;
    case NavTab.PICKER:
      return WorkspaceServiceTab.PICKER;
    case NavTab.SHEETS:
      return WorkspaceServiceTab.SHEETS;
    case NavTab.TASKS:
      return WorkspaceServiceTab.TASKS;
    case NavTab.CHAT:
      return WorkspaceServiceTab.CHAT;
    case NavTab.KEEP:
      return WorkspaceServiceTab.KEEP;
    default:
      return WorkspaceServiceTab.CALENDAR;
  }
}

function fromWorkspaceServiceTab(svc: WorkspaceServiceTab): NavTab {
  switch (svc) {
    case WorkspaceServiceTab.GMAIL:
      return NavTab.GMAIL;
    case WorkspaceServiceTab.FORMS:
      return NavTab.FORMS;
    case WorkspaceServiceTab.CONTACTS:
      return NavTab.CONTACTS;
    case WorkspaceServiceTab.PICKER:
      return NavTab.PICKER;
    case WorkspaceServiceTab.SHEETS:
      return NavTab.SHEETS;
    case WorkspaceServiceTab.TASKS:
      return NavTab.TASKS;
    case WorkspaceServiceTab.CHAT:
      return NavTab.CHAT;
    case WorkspaceServiceTab.KEEP:
      return NavTab.KEEP;
    default:
      return NavTab.CALENDAR;
  }
}

export default function Application() {
  const { t } = useLocale();
  const [session, setSession] = useState<AuthSessionState | null>(() => {
    try {
      const saved =
        localStorage.getItem(SESSION_STORAGE_KEY) ??
        localStorage.getItem(LEGACY_SESSION_STORAGE_KEY);
      if (!saved) return null;
      const parsed = JSON.parse(saved) as AuthSessionState;
      if (new Date(parsed.expiresAt).getTime() <= Date.now()) {
        localStorage.removeItem(SESSION_STORAGE_KEY);
        localStorage.removeItem(LEGACY_SESSION_STORAGE_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState<NavTab>(() => loadConsolePreferences().defaultTab);
  const [overviewMenuExpanded, setOverviewMenuExpanded] = useState(true);
  const [identitiesMenuExpanded, setIdentitiesMenuExpanded] = useState(true);
  const [settingsMenuExpanded, setSettingsMenuExpanded] = useState(true);
  const [toast, setToast] = useState<DashboardToastState | null>(null);
  const [lastDiag, setLastDiag] = useState<DiagnosticHeaders | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [publicConfig, setPublicConfig] = useState<PublicPlatformConfig | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    fetch('/api/public/config')
      .then((r) => r.json())
      .then((cfg: PublicPlatformConfig) => setPublicConfig(cfg))
      .catch(() => {});
  }, [session?.token]);

  useEffect(() => {
    return subscribeDiagnostics((diag) => {
      setLastDiag(diag);
    });
  }, []);

  const handleLogout = useCallback(() => {
    setSession(null);
    localStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem(LEGACY_SESSION_STORAGE_KEY);
  }, []);

  const { formattedRemaining, isExpiringSoon, showWarning, dismissWarning } = useSessionExpiration(
    session?.expiresAt ?? null,
    handleLogout,
    publicConfig?.sessionWarningSeconds ?? 300
  );

  const canReadAuditLogs = Boolean(
    session &&
      (session.user.roles.includes('super_admin') ||
        session.user.permissions.includes('iam:audit:read'))
  );

  const systemHealth = useSystemHealth({
    token: session?.token ?? null,
    canReadAuditLogs,
    telemetryStreamEnabled: publicConfig?.telemetryStreamEnabled ?? true,
    refreshSignal: refreshTick,
  });

  const prevHealthLevelRef = useRef<SystemHealthLevel | null>(null);

  useEffect(() => {
    if (!session) return;
    const handleUnlock = () => unlockHealthAlertAudio();
    window.addEventListener('pointerdown', handleUnlock, { once: true });
    window.addEventListener('keydown', handleUnlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, [session]);

  useEffect(() => {
    if (!session) {
      prevHealthLevelRef.current = null;
      return;
    }
    const prevLevel = prevHealthLevelRef.current;
    const nextLevel = systemHealth.level;
    prevHealthLevelRef.current = nextLevel;

    const soundEnabled = publicConfig?.healthAlertSoundEnabled ?? true;
    if (
      soundEnabled &&
      prevLevel !== null &&
      prevLevel !== nextLevel &&
      (nextLevel === SystemHealthLevel.CRITICAL || nextLevel === SystemHealthLevel.DEGRADED)
    ) {
      void playHealthAlertSound(
        nextLevel === SystemHealthLevel.CRITICAL ? HealthAlertLevel.CRITICAL : HealthAlertLevel.DEGRADED
      );
    }
  }, [session, systemHealth.level, publicConfig?.healthAlertSoundEnabled]);

  const notify = useCallback(
    (msg: string, variant?: ToastVariant) => {
      if (msg === 'UNAUTHENTICATED') {
        handleLogout();
        return;
      }
      const nextToast: DashboardToastState = {
        id: Date.now(),
        message: msg,
        variant: variant ?? inferToastVariant(msg),
      };
      setToast(nextToast);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast((curr) => (curr?.id === nextToast.id ? null : curr));
        toastTimerRef.current = null;
      }, 4500);
    },
    [handleLogout]
  );

  const handleAuthenticated = (nextSession: AuthSessionState) => {
    setSession(nextSession);
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSession));
    const hasAdmin =
      nextSession.user.roles.includes('super_admin') ||
      nextSession.user.permissions.includes('iam:users:read') ||
      nextSession.user.permissions.includes('iam:audit:read');
    const preferredTab = loadConsolePreferences().defaultTab;
    if (hasAdmin) {
      setActiveTab(preferredTab);
    } else {
      setActiveTab(preferredTab === NavTab.COMPLIANCE ? NavTab.COMPLIANCE : NavTab.PROFILE);
    }
  };

  const isTokenPortalRoute =
    typeof window !== 'undefined' && /^\/obter-token\/?$/i.test(window.location.pathname);

  if (isTokenPortalRoute) {
    return <TokenGate standalone />;
  }

  if (!session) {
    return <LoginGate onAuthenticated={handleAuthenticated} />;
  }

  const isSuperAdmin = session.user.roles.includes('super_admin');
  const hasPermission = (perm?: string) =>
    !perm || isSuperAdmin || session.user.permissions.includes(perm);
  const canReadUsers = hasPermission('iam:users:read');
  const canWriteUsers = hasPermission('iam:users:write');
  const canWriteSystems = hasPermission('iam:systems:write');
  const canWriteRoles = hasPermission('iam:roles:write');
  const platformName = publicConfig?.platformName || 'Secure Identity Authority';
  const platformVersion = publicConfig?.version ?? null;
  const companyName = publicConfig?.companyName || 'Smart Target';
  const copyrightYear = publicConfig?.copyrightYear || '2026';

  const resolvedActiveTab: NavTab = (() => {
    if (activeTab === NavTab.IDENTITIES) return NavTab.SYSTEMS;
    if (activeTab === NavTab.USERS && !canReadUsers) return NavTab.SYSTEMS;
    if (
      (activeTab === NavTab.AUDIT_LOGS ||
        activeTab === NavTab.OVERVIEW_AUDIT ||
        activeTab === NavTab.OVERVIEW_ALERTS) &&
      !canReadAuditLogs
    ) {
      return NavTab.OVERVIEW;
    }
    if ((activeTab === NavTab.SETTINGS || activeTab.startsWith('settings-')) && !isSuperAdmin) {
      return NavTab.OVERVIEW;
    }
    return activeTab;
  })();

  return (
    <>
      <DashboardLayout
        platformName={platformName}
        platformVersion={platformVersion}
        companyName={companyName}
        copyrightYear={copyrightYear}
        activeTab={resolvedActiveTab}
        onSelectTab={setActiveTab}
        session={session}
        isSuperAdmin={isSuperAdmin}
        hasPermission={hasPermission}
        systemHealth={systemHealth}
        lastDiag={lastDiag}
        formattedRemaining={formattedRemaining}
        isExpiringSoon={isExpiringSoon}
        overviewMenuExpanded={overviewMenuExpanded}
        onToggleOverviewMenu={() => setOverviewMenuExpanded((prev) => !prev)}
        onExpandOverviewMenu={() => setOverviewMenuExpanded(true)}
        identitiesMenuExpanded={identitiesMenuExpanded}
        onToggleIdentitiesMenu={() => setIdentitiesMenuExpanded((prev) => !prev)}
        onExpandIdentitiesMenu={() => setIdentitiesMenuExpanded(true)}
        settingsMenuExpanded={settingsMenuExpanded}
        onToggleSettingsMenu={() => setSettingsMenuExpanded((prev) => !prev)}
        onExpandSettingsMenu={() => setSettingsMenuExpanded(true)}
        toast={toast}
        onDismissToast={() => setToast(null)}
        onLogout={handleLogout}
      >
        {(resolvedActiveTab === NavTab.OVERVIEW || resolvedActiveTab.startsWith('overview-')) && (
            <OverviewTelemetry
              key={refreshTick}
              token={session.token}
              section={toOverviewSection(resolvedActiveTab)}
              canReadUsers={canReadUsers}
              canReadAuditLogs={canReadAuditLogs}
              onNavigateSection={(sec) => {
                setActiveTab(fromOverviewSection(sec));
                setOverviewMenuExpanded(true);
              }}
              onNotify={notify}
            />
          )}
          {resolvedActiveTab === NavTab.SYSTEMS && (
            <SystemsManager
              token={session.token}
              canWriteSystems={canWriteSystems}
              identifierConfig={
                publicConfig
                  ? {
                      systemIdPrefix: publicConfig.systemIdPrefix,
                      clientIdPrefix: publicConfig.clientIdPrefix,
                      normalizeIdentifiers: publicConfig.normalizeIdentifiers,
                      systemIdSeparator: publicConfig.systemIdSeparator,
                      clientIdSeparator: publicConfig.clientIdSeparator,
                    }
                  : undefined
              }
              onNotify={notify}
              onOpenPlatformSettings={
                isSuperAdmin
                  ? () => {
                      setSettingsMenuExpanded(true);
                      setActiveTab(NavTab.SETTINGS_PLATFORM);
                    }
                  : undefined
              }
              onSystemsChanged={() => {
                fetch('/api/public/config')
                  .then((r) => r.json())
                  .then((cfg) => setPublicConfig(cfg))
                  .catch(() => {});
                setRefreshTick((t) => t + 1);
              }}
            />
          )}
          {resolvedActiveTab === NavTab.USERS && (
            <UsersManager
              token={session.token}
              currentUserId={session.user.id}
              canWriteUsers={canWriteUsers}
              onNotify={notify}
            />
          )}
          {resolvedActiveTab === NavTab.DEVICES && (
            <DevicesManager
              token={session.token}
              canWriteSystems={canWriteSystems}
              canReadUsers={canReadUsers}
              onNotify={notify}
            />
          )}
          {resolvedActiveTab === NavTab.SERVICES && (
            <ServicesManager
              token={session.token}
              canWriteSystems={canWriteSystems}
              onNotify={notify}
            />
          )}
          {resolvedActiveTab === NavTab.RBAC && (
            <RbacClaimsManager token={session.token} canWriteRoles={canWriteRoles} onNotify={notify} />
          )}
          {resolvedActiveTab === NavTab.AUDIT_LOGS && (
            <AuditLogs
              token={session.token}
              canReadUsers={canReadUsers}
              onNotify={notify}
              refreshSignal={refreshTick}
            />
          )}
          {(resolvedActiveTab === NavTab.SETTINGS || resolvedActiveTab.startsWith('settings-')) && (
            <SystemSettings
              token={session.token}
              section={toSettingsSection(resolvedActiveTab)}
              isSuperAdmin={isSuperAdmin}
              onNotify={notify}
              onNavigateToSystems={() => {
                setIdentitiesMenuExpanded(true);
                setActiveTab(NavTab.SYSTEMS);
              }}
              onSettingsUpdated={(updated) => {
                setPublicConfig({
                  executionEnvironment: updated.executionEnvironment,
                  executionEnvironmentLabel: updated.executionEnvironmentLabel,
                  platformName: updated.platformName,
                  platformNamespace: updated.platformNamespace,
                  platformDescription: updated.platformDescription,
                  version: {
                    code: updated.versionCode,
                    release: updated.versionRelease,
                    revision: updated.versionRevision,
                    build: updated.versionBuild,
                    name: updated.versionName,
                  },
                  companyName: updated.companyName,
                  copyrightYear: updated.copyrightYear,
                  allowSelfRegistration: updated.allowSelfRegistration,
                  sessionWarningSeconds: updated.sessionWarningSeconds,
                  telemetryStreamEnabled: updated.telemetryStreamEnabled,
                  healthAlertSoundEnabled: updated.healthAlertSoundEnabled,
                  defaultJwtTtlSeconds: updated.defaultJwtTtlSeconds,
                  defaultSigningAlg: updated.defaultSigningAlg,
                  defaultEdgeCacheTtl: updated.defaultEdgeCacheTtl,
                  defaultPrivacyPolicyVersion: updated.defaultPrivacyPolicyVersion,
                  pkceRequired: updated.pkceRequired,
                  systemIdPrefix: updated.systemIdPrefix,
                  clientIdPrefix: updated.clientIdPrefix,
                  normalizeIdentifiers: updated.normalizeIdentifiers,
                  systemIdSeparator: updated.systemIdSeparator,
                  clientIdSeparator: updated.clientIdSeparator,
                });
                setRefreshTick((t) => t + 1);
              }}
            />
          )}
          {resolvedActiveTab === NavTab.PKI && (
            <PkiManager
              token={session.token}
              canWritePki={canWriteSystems || hasPermission('iam:pki:write')}
              canReadUsers={canReadUsers}
              onNotify={notify}
            />
          )}
          {resolvedActiveTab === NavTab.IDPS && (
            <IdpAndOAuthSandbox token={session.token} canWriteSystems={canWriteSystems} onNotify={notify} />
          )}
          {resolvedActiveTab === NavTab.GRAPHQL && <GraphqlAndCloudflare token={session.token} onNotify={notify} />}
          {resolvedActiveTab === NavTab.GET_TOKEN && <TokenGate standalone={false} onNotify={notify} />}
          {(resolvedActiveTab === NavTab.CALENDAR ||
            resolvedActiveTab === NavTab.GMAIL ||
            resolvedActiveTab === NavTab.FORMS ||
            resolvedActiveTab === NavTab.CONTACTS ||
            resolvedActiveTab === NavTab.PICKER ||
            resolvedActiveTab === NavTab.SHEETS ||
            resolvedActiveTab === NavTab.TASKS ||
            resolvedActiveTab === NavTab.CHAT ||
            resolvedActiveTab === NavTab.KEEP) && (
            <GoogleWorkspacePanel
              activeService={toWorkspaceServiceTab(resolvedActiveTab)}
              onSelectService={(svc) => setActiveTab(fromWorkspaceServiceTab(svc))}
              onNotify={notify}
            />
          )}
          {resolvedActiveTab === NavTab.COMPLIANCE && (
            <ProfileAndCompliance
              token={session.token}
              mode={ProfileComplianceMode.COMPLIANCE}
              onNotify={notify}
              onSessionInvalidated={handleLogout}
            />
          )}
          {resolvedActiveTab === NavTab.PROFILE && (
            <ProfileAndCompliance
              token={session.token}
              mode={ProfileComplianceMode.PROFILE}
              onNotify={notify}
              onSessionInvalidated={handleLogout}
              onProfileUpdated={(nextDisplayName) => {
                setSession((prev) => {
                  if (!prev || prev.user.displayName === nextDisplayName) return prev;
                  const updated: AuthSessionState = {
                    ...prev,
                    user: {
                      ...prev.user,
                      displayName: nextDisplayName,
                    },
                  };
                  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(updated));
                  return updated;
                });
              }}
            />
          )}
      </DashboardLayout>

      {/* Subtle Non-Intrusive Session Expiration Modal Warning (5 min before expiry) */}
      {showWarning && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label={t('session.warningAria')}
          className="fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100vw-2.5rem)] bg-white/95 dark:bg-[#111827]/95 backdrop-blur border border-amber-500/50 rounded-lg p-4 shadow-2xl space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <Clock className="w-4 h-4 shrink-0" />
              <h3 className="font-display text-xs font-semibold text-slate-900 dark:text-white">{t('session.expiringTitle')}</h3>
            </div>
            <button
              type="button"
              onClick={dismissWarning}
              aria-label={t('session.closeWarning')}
              className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {t('session.expiringBodyBefore')}{' '}
            <span className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-300">{formattedRemaining}</span>.{' '}
            {t('session.expiringBodyAfter')}
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={dismissWarning}
              className="px-3 py-1.5 text-xs text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white border border-slate-300 dark:border-slate-700 rounded-md"
            >
              {t('session.continue')}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-1.5 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
            >
              {t('session.reauthenticate')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
