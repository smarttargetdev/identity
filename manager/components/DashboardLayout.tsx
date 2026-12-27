/**
 * File: DashboardLayout.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Layout principal do painel administrativo integrando cabeçalho contextual, componente SidebarMenu, notificações e área principal de conteúdo.
 * Version: 1.1.0
 * Created: 2026-11-25
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  X,
} from 'lucide-react';
import { ConsoleHeader } from './ConsoleHeader';
import {
  SidebarMenu,
  NavGroup,
  GROUP_LABEL_KEYS,
  NAV_ITEMS,
  IDENTITIES_SUBMENUS,
  SETTINGS_SUBMENUS,
  OVERVIEW_SUBMENUS,
} from './SidebarMenu';
import { VersionBadge } from './VersionBadge';
import { useLocale } from '../hooks/UseLocale';
import { loadConsolePreferences, subscribeConsolePreferences } from '../libraries/ConsolePreferences';
import type { SystemHealthState } from '../hooks/UseSystemHealth';
import {
  IdentitySubTab,
  NavTab,
  ToastVariant,
  type AuthSessionState,
  type DiagnosticHeaders,
  type PlatformVersionInfo,
} from '../domains/Identity';

export {
  NavTab,
  IdentitySubTab,
  ToastVariant,
  NAV_ITEMS,
  IDENTITIES_SUBMENUS,
  SETTINGS_SUBMENUS,
  OVERVIEW_SUBMENUS,
};

export interface DashboardToastState {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface DashboardLayoutProps {
  platformName: string;
  platformVersion?: PlatformVersionInfo | null;
  companyName?: string;
  copyrightYear?: string;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  session: AuthSessionState;
  isSuperAdmin: boolean;
  hasPermission: (perm?: string) => boolean;
  systemHealth: SystemHealthState;
  lastDiag: DiagnosticHeaders | null;
  formattedRemaining: string;
  isExpiringSoon: boolean;
  overviewMenuExpanded: boolean;
  onToggleOverviewMenu: () => void;
  onExpandOverviewMenu: () => void;
  identitiesMenuExpanded: boolean;
  onToggleIdentitiesMenu: () => void;
  onExpandIdentitiesMenu: () => void;
  settingsMenuExpanded: boolean;
  onToggleSettingsMenu: () => void;
  onExpandSettingsMenu: () => void;
  toast: DashboardToastState | null;
  onDismissToast: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  platformName,
  platformVersion,
  companyName = 'Smart Target',
  copyrightYear = '2026',
  activeTab,
  onSelectTab,
  session,
  isSuperAdmin,
  hasPermission,
  systemHealth,
  lastDiag,
  formattedRemaining,
  isExpiringSoon,
  overviewMenuExpanded,
  onToggleOverviewMenu,
  onExpandOverviewMenu,
  identitiesMenuExpanded,
  onToggleIdentitiesMenu,
  onExpandIdentitiesMenu,
  settingsMenuExpanded,
  onToggleSettingsMenu,
  onExpandSettingsMenu,
  toast,
  onDismissToast,
  onLogout,
  children,
}) => {
  const { t } = useLocale();
  const [isExpandedView, setIsExpandedView] = useState<boolean>(
    () => loadConsolePreferences().sidebarCollapsed
  );

  useEffect(() => {
    return subscribeConsolePreferences((prefs) => {
      setIsExpandedView(prefs.sidebarCollapsed);
    });
  }, []);

  const breadcrumb = useMemo(() => {
    const overviewSub = OVERVIEW_SUBMENUS.find((s) => s.navTab === activeTab);
    if (overviewSub) {
      return { group: t(GROUP_LABEL_KEYS[NavGroup.ADMIN]), section: t('nav.overview'), detail: t(overviewSub.labelKey) };
    }
    const identitySub = IDENTITIES_SUBMENUS.find((s) => s.navTab === activeTab);
    if (identitySub) {
      return { group: t(GROUP_LABEL_KEYS[NavGroup.ADMIN]), section: t('nav.identities'), detail: t(identitySub.labelKey) };
    }
    const settingsSub = SETTINGS_SUBMENUS.find((s) => s.navTab === activeTab);
    if (settingsSub) {
      return { group: t(GROUP_LABEL_KEYS[NavGroup.ADMIN]), section: t('nav.settings'), detail: t(settingsSub.labelKey) };
    }
    if (activeTab === NavTab.SETTINGS) {
      return { group: t(GROUP_LABEL_KEYS[NavGroup.ADMIN]), section: t('nav.settings'), detail: t('nav.sub.settingsPlatform') };
    }
    if (activeTab === NavTab.PROFILE) {
      return { group: t(GROUP_LABEL_KEYS[NavGroup.SELF]), section: t('nav.profile'), detail: null };
    }
    const navItem = NAV_ITEMS.find((i) => i.id === activeTab);
    if (navItem) {
      return { group: t(GROUP_LABEL_KEYS[navItem.group]), section: t(navItem.labelKey), detail: null };
    }
    return { group: t(GROUP_LABEL_KEYS[NavGroup.ADMIN]), section: t('nav.overview'), detail: null };
  }, [activeTab, t]);

  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-150">
      {/* Fixed Full-Width Top Header */}
      <ConsoleHeader
        platformName={platformName}
        breadcrumb={breadcrumb}
        isExpandedView={isExpandedView}
        onToggleExpandedView={() => setIsExpandedView((prev) => !prev)}
        lastDiag={lastDiag}
        systemHealth={systemHealth}
        formattedRemaining={formattedRemaining}
        isExpiringSoon={isExpiringSoon}
        onLogout={onLogout}
      />

      {/* Body Below Fixed Header: Collapsible Sidebar + Main Viewport */}
      <div className="flex-1 w-full flex pt-14 min-w-0 relative">
        {!isExpandedView && (
          <SidebarMenu
            activeTab={activeTab}
            onSelectTab={onSelectTab}
            session={session}
            isSuperAdmin={isSuperAdmin}
            hasPermission={hasPermission}
            overviewMenuExpanded={overviewMenuExpanded}
            onToggleOverviewMenu={onToggleOverviewMenu}
            onExpandOverviewMenu={onExpandOverviewMenu}
            identitiesMenuExpanded={identitiesMenuExpanded}
            onToggleIdentitiesMenu={onToggleIdentitiesMenu}
            onExpandIdentitiesMenu={onExpandIdentitiesMenu}
            settingsMenuExpanded={settingsMenuExpanded}
            onToggleSettingsMenu={onToggleSettingsMenu}
            onExpandSettingsMenu={onExpandSettingsMenu}
          />
        )}

        {/* Main Content Area */}
        <div className="flex-1 w-full min-w-0 flex flex-col">
          {/* Notification Banner */}
          {toast && (
            <div
              role="alert"
              aria-live="polite"
              className={`mt-4 mx-4 sm:mx-6 px-4 py-2.5 rounded-md border flex items-center justify-between gap-3 text-xs ${
                toast.variant === ToastVariant.ERROR
                  ? 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/60 dark:border-red-700/70 dark:text-red-100'
                  : toast.variant === ToastVariant.WARNING
                    ? 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/60 dark:border-amber-600/70 dark:text-amber-100'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/60 dark:border-emerald-700/70 dark:text-emerald-100'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {toast.variant === ToastVariant.ERROR ? (
                  <AlertOctagon className="w-4 h-4 text-red-500 dark:text-red-400 shrink-0" />
                ) : toast.variant === ToastVariant.WARNING ? (
                  <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                )}
                <span className="truncate">{toast.message}</span>
              </div>
              <button
                type="button"
                onClick={onDismissToast}
                aria-label={t('header.dismissToast')}
                className="text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white p-0.5 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Active Identity Metrics & Console Viewport */}
          <main
            id="main-content"
            className="flex-1 flex flex-col p-4 sm:p-6 w-full min-w-0"
          >
            {children}
          </main>

          <footer className="w-full px-4 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800/60 flex items-center justify-between gap-4 text-xs text-slate-500">
            <VersionBadge version={platformVersion} />
            <span>© {copyrightYear}, {companyName}</span>
          </footer>
        </div>
      </div>
    </div>
  );
};
