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
import { OverviewTelemetry, type OverviewSection } from './components/OverviewTelemetry';
import { AuditLogs } from './components/AuditLogs';
import { SystemsManager } from './components/SystemsManager';
import { UsersManager } from './components/UsersManager';
import { RbacClaimsManager } from './components/RbacClaimsManager';
import { IdpAndOAuthSandbox } from './components/IdpAndOAuthSandbox';
import { GraphqlAndCloudflare } from './components/GraphqlAndCloudflare';
import { ProfileAndCompliance } from './components/ProfileAndCompliance';
import { SystemSettings, type SettingsSection } from './components/SystemSettings';
import { TokenGate } from './components/TokenGate';
import {
  DashboardLayout,
  type DashboardToastState,
  type NavTab,
  type ToastVariant,
} from './components/DashboardLayout';
import { subscribeDiagnostics } from './libraries/GraphqlClient';
import { playHealthAlertSound, unlockHealthAlertAudio } from './libraries/HealthAlertAudio';
import { useLocale } from './hooks/UseLocale';
import { useSessionExpiration } from './hooks/UseSessionExpiration';
import { useSystemHealth, type SystemHealthLevel } from './hooks/UseSystemHealth';
import type { AuthSessionState, DiagnosticHeaders, PublicPlatformConfig } from './domains/Identity';

const SESSION_STORAGE_KEY = 'identity_provider_session_v1';
const LEGACY_SESSION_STORAGE_KEY = 'secure_identity_gate_session_v1';

function inferToastVariant(message: string): ToastVariant {
  if (/erro|falha|inválid|invalido|não foi possível|sem permissão|bloquead|negad|expirad|error|failed|invalid|unable|permission|blocked|denied|expired/i.test(message)) {
    return 'error';
  }
  if (/alerta|aviso|aguardando|desativad|revogad|atenção|anonimizad|warning|alert|waiting|disabled|revoked|attention|anonymized/i.test(message)) {
    return 'warning';
  }
  return 'success';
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

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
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
      (nextLevel === 'critical' || nextLevel === 'degraded')
    ) {
      void playHealthAlertSound(nextLevel);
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
    setActiveTab(hasAdmin ? 'overview' : 'profile');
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
  const platformName = publicConfig?.platformName || 'Identity Provider';
  const platformVersion = publicConfig?.version ?? null;
  const companyName = publicConfig?.companyName || 'Smart Target';
  const copyrightYear = publicConfig?.copyrightYear || '2026';

  const resolvedActiveTab: NavTab = (() => {
    if (activeTab === 'identities') return 'systems';
    if (activeTab === 'users' && !canReadUsers) return 'systems';
    if ((activeTab === 'audit-logs' || activeTab === 'overview-audit' || activeTab === 'overview-alerts') && !canReadAuditLogs) {
      return 'overview';
    }
    if ((activeTab === 'settings' || activeTab.startsWith('settings-')) && !isSuperAdmin) return 'overview';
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
        {(resolvedActiveTab === 'overview' || resolvedActiveTab.startsWith('overview-')) && (
            <OverviewTelemetry
              key={refreshTick}
              token={session.token}
              section={resolvedActiveTab as OverviewSection}
              canReadUsers={canReadUsers}
              canReadAuditLogs={canReadAuditLogs}
              onNavigateSection={(sec) => {
                setActiveTab(sec);
                setOverviewMenuExpanded(true);
              }}
              onNotify={notify}
            />
          )}
          {resolvedActiveTab === 'systems' && (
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
                      setActiveTab('settings-platform');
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
          {resolvedActiveTab === 'users' && (
            <UsersManager
              token={session.token}
              currentUserId={session.user.id}
              canWriteUsers={canWriteUsers}
              onNotify={notify}
            />
          )}
          {resolvedActiveTab === 'rbac' && (
            <RbacClaimsManager token={session.token} canWriteRoles={canWriteRoles} onNotify={notify} />
          )}
          {resolvedActiveTab === 'audit-logs' && (
            <AuditLogs
              token={session.token}
              canReadUsers={canReadUsers}
              onNotify={notify}
              refreshSignal={refreshTick}
            />
          )}
          {(resolvedActiveTab === 'settings' || resolvedActiveTab.startsWith('settings-')) && (
            <SystemSettings
              token={session.token}
              section={resolvedActiveTab as SettingsSection}
              isSuperAdmin={isSuperAdmin}
              onNotify={notify}
              onNavigateToSystems={() => {
                setIdentitiesMenuExpanded(true);
                setActiveTab('systems');
              }}
              onSettingsUpdated={(updated) => {
                setPublicConfig({
                  executionEnvironment: updated.executionEnvironment,
                  platformName: updated.platformName,
                  platformDescription: updated.platformDescription,
                  version: {
                    number: updated.versionNumber,
                    release: updated.versionRelease,
                    revision: updated.versionRevision,
                    build: updated.versionBuild,
                    codename: updated.versionCodename,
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
          {resolvedActiveTab === 'idps' && (
            <IdpAndOAuthSandbox token={session.token} canWriteSystems={canWriteSystems} onNotify={notify} />
          )}
          {resolvedActiveTab === 'graphql' && <GraphqlAndCloudflare token={session.token} onNotify={notify} />}
          {resolvedActiveTab === 'get-token' && <TokenGate standalone={false} onNotify={notify} />}
          {resolvedActiveTab === 'compliance' && (
            <ProfileAndCompliance
              token={session.token}
              mode="compliance"
              onNotify={notify}
              onSessionInvalidated={handleLogout}
            />
          )}
          {resolvedActiveTab === 'profile' && (
            <ProfileAndCompliance
              token={session.token}
              mode="profile"
              onNotify={notify}
              onSessionInvalidated={handleLogout}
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
