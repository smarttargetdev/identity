/**
 * File: DashboardLayout.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Layout principal do painel administrativo com barra lateral de navegação responsiva, cabeçalho contextual e área principal de métricas de identidade.
 * Version: 1.0.0
 * Created: 2026-11-25
 * Modified: 2026-11-25
 * Developer: Osvandir Júnior
 */

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AppWindow,
  Users,
  Shield,
  Globe,
  Code2,
  FileCheck2,
  UserCircle2,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  X,
  ScrollText,
  Settings,
  ChevronDown,
  ChevronRight,
  TrendingUp,
  ServerCrash,
  Zap,
  History,
  KeyRound,
  Fingerprint,
  Server,
  Lock,
  Database,
  ShieldCheck,
  Bug,
  PanelLeftClose,
  PanelLeftOpen,
  CalendarDays,
  Mail,
  ClipboardList,
} from 'lucide-react';
import { OverviewSection } from './OverviewTelemetry';
import { SettingsSection } from './SystemSettings';
import { ConsoleHeader } from './ConsoleHeader';
import { VersionBadge } from './VersionBadge';
import { useLocale } from '../hooks/UseLocale';
import type { I18nKey } from '../libraries/I18n';
import type { SystemHealthState } from '../hooks/UseSystemHealth';
import type { AuthSessionState, DiagnosticHeaders, PlatformVersionInfo } from '../domains/Identity';

export enum NavTab {
  OVERVIEW = 'overview',
  OVERVIEW_STATS = 'overview-stats',
  OVERVIEW_TREND = 'overview-trend',
  OVERVIEW_HTTP = 'overview-http',
  OVERVIEW_EDGE = 'overview-edge',
  OVERVIEW_HEALTH = 'overview-health',
  OVERVIEW_ALERTS = 'overview-alerts',
  OVERVIEW_AUDIT = 'overview-audit',
  IDENTITIES = 'identities',
  SYSTEMS = 'systems',
  USERS = 'users',
  RBAC = 'rbac',
  AUDIT_LOGS = 'audit-logs',
  SETTINGS = 'settings',
  SETTINGS_ENVIRONMENT = 'settings-environment',
  SETTINGS_PLATFORM = 'settings-platform',
  SETTINGS_INFRA = 'settings-infra',
  SETTINGS_AUTH = 'settings-auth',
  SETTINGS_EDGE = 'settings-edge',
  SETTINGS_COMPLIANCE = 'settings-compliance',
  SETTINGS_ERRORS = 'settings-errors',
  IDPS = 'idps',
  GRAPHQL = 'graphql',
  GET_TOKEN = 'get-token',
  CALENDAR = 'calendar',
  GMAIL = 'gmail',
  FORMS = 'forms',
  COMPLIANCE = 'compliance',
  PROFILE = 'profile',
}

export enum IdentitySubTab {
  SYSTEMS = 'systems',
  USERS = 'users',
}

export enum ToastVariant {
  SUCCESS = 'success',
  ERROR = 'error',
  WARNING = 'warning',
}

enum NavGroup {
  ADMIN = 'admin',
  INFRA = 'infra',
  WORKSPACE = 'workspace',
  SELF = 'self',
}

export interface DashboardToastState {
  id: number;
  message: string;
  variant: ToastVariant;
}

export const NAV_ITEMS: Array<{
  id: NavTab;
  labelKey: I18nKey;
  group: NavGroup;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
  requiredPermission?: string;
}> = [
  { id: NavTab.OVERVIEW, labelKey: 'nav.overview', group: NavGroup.ADMIN, icon: Activity },
  { id: NavTab.IDENTITIES, labelKey: 'nav.identities', group: NavGroup.ADMIN, icon: Fingerprint },
  { id: NavTab.RBAC, labelKey: 'nav.rbac', group: NavGroup.ADMIN, icon: Shield },
  {
    id: NavTab.AUDIT_LOGS,
    labelKey: 'nav.auditLogs',
    group: NavGroup.ADMIN,
    icon: ScrollText,
    requiredPermission: 'iam:audit:read',
  },
  { id: NavTab.SETTINGS, labelKey: 'nav.settings', group: NavGroup.ADMIN, icon: Settings, adminOnly: true },
  { id: NavTab.IDPS, labelKey: 'nav.idps', group: NavGroup.INFRA, icon: Globe },
  { id: NavTab.GRAPHQL, labelKey: 'nav.graphql', group: NavGroup.INFRA, icon: Code2 },
  { id: NavTab.GET_TOKEN, labelKey: 'nav.getToken', group: NavGroup.INFRA, icon: KeyRound },
  { id: NavTab.CALENDAR, labelKey: 'nav.calendar', group: NavGroup.WORKSPACE, icon: CalendarDays },
  { id: NavTab.GMAIL, labelKey: 'nav.gmail', group: NavGroup.WORKSPACE, icon: Mail },
  { id: NavTab.FORMS, labelKey: 'nav.forms', group: NavGroup.WORKSPACE, icon: ClipboardList },
  { id: NavTab.COMPLIANCE, labelKey: 'nav.compliance', group: NavGroup.SELF, icon: FileCheck2 },
  { id: NavTab.PROFILE, labelKey: 'nav.profile', group: NavGroup.SELF, icon: UserCircle2 },
];

export const IDENTITIES_SUBMENUS: Array<{
  id: IdentitySubTab;
  navTab: NavTab;
  labelKey: I18nKey;
  icon: React.ComponentType<{ className?: string }>;
  requiredPermission?: string;
}> = [
  { id: IdentitySubTab.SYSTEMS, navTab: NavTab.SYSTEMS, labelKey: 'nav.sub.systems', icon: AppWindow },
  {
    id: IdentitySubTab.USERS,
    navTab: NavTab.USERS,
    labelKey: 'nav.sub.users',
    icon: Users,
    requiredPermission: 'iam:users:read',
  },
];

export const SETTINGS_SUBMENUS: Array<{
  id: Exclude<SettingsSection, SettingsSection.SETTINGS>;
  navTab: NavTab;
  labelKey: I18nKey;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: SettingsSection.SETTINGS_ENVIRONMENT, navTab: NavTab.SETTINGS_ENVIRONMENT, labelKey: 'nav.sub.settingsEnv', icon: Server },
  { id: SettingsSection.SETTINGS_PLATFORM, navTab: NavTab.SETTINGS_PLATFORM, labelKey: 'nav.sub.settingsPlatform', icon: Globe },
  { id: SettingsSection.SETTINGS_INFRA, navTab: NavTab.SETTINGS_INFRA, labelKey: 'nav.sub.settingsInfra', icon: Code2 },
  { id: SettingsSection.SETTINGS_AUTH, navTab: NavTab.SETTINGS_AUTH, labelKey: 'nav.sub.settingsAuth', icon: Lock },
  { id: SettingsSection.SETTINGS_EDGE, navTab: NavTab.SETTINGS_EDGE, labelKey: 'nav.sub.settingsEdge', icon: Database },
  { id: SettingsSection.SETTINGS_COMPLIANCE, navTab: NavTab.SETTINGS_COMPLIANCE, labelKey: 'nav.sub.settingsCompliance', icon: ShieldCheck },
  { id: SettingsSection.SETTINGS_ERRORS, navTab: NavTab.SETTINGS_ERRORS, labelKey: 'nav.sub.settingsErrors', icon: Bug },
];

export const OVERVIEW_SUBMENUS: Array<{
  id: OverviewSection;
  navTab: NavTab;
  labelKey: I18nKey;
  icon: React.ComponentType<{ className?: string }>;
  requiredPermission?: string;
}> = [
  { id: OverviewSection.OVERVIEW_STATS, navTab: NavTab.OVERVIEW_STATS, labelKey: 'nav.sub.overviewStats', icon: Users },
  { id: OverviewSection.OVERVIEW_TREND, navTab: NavTab.OVERVIEW_TREND, labelKey: 'nav.sub.overviewTrend', icon: TrendingUp },
  { id: OverviewSection.OVERVIEW_HTTP, navTab: NavTab.OVERVIEW_HTTP, labelKey: 'nav.sub.overviewHttp', icon: ServerCrash },
  { id: OverviewSection.OVERVIEW_EDGE, navTab: NavTab.OVERVIEW_EDGE, labelKey: 'nav.sub.overviewEdge', icon: Zap },
  { id: OverviewSection.OVERVIEW_HEALTH, navTab: NavTab.OVERVIEW_HEALTH, labelKey: 'nav.sub.overviewHealth', icon: History },
  { id: OverviewSection.OVERVIEW_ALERTS, navTab: NavTab.OVERVIEW_ALERTS, labelKey: 'nav.sub.overviewAlerts', icon: AlertOctagon, requiredPermission: 'iam:audit:read' },
  { id: OverviewSection.OVERVIEW_AUDIT, navTab: NavTab.OVERVIEW_AUDIT, labelKey: 'nav.sub.overviewAudit', icon: ScrollText, requiredPermission: 'iam:audit:read' },
];

const GROUP_LABEL_KEYS: Record<NavGroup, I18nKey> = {
  [NavGroup.ADMIN]: 'nav.group.admin',
  [NavGroup.INFRA]: 'nav.group.infra',
  [NavGroup.WORKSPACE]: 'nav.group.workspace',
  [NavGroup.SELF]: 'nav.group.self',
};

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
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [isExpandedView, setIsExpandedView] = useState(false);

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
      return { group: t(GROUP_LABEL_KEYS[NavGroup.ADMIN]), section: t('nav.settings'), detail: t('nav.sub.settingsEnv') };
    }
    const navItem = NAV_ITEMS.find((i) => i.id === activeTab);
    if (navItem) {
      return { group: t(GROUP_LABEL_KEYS[navItem.group]), section: t(navItem.labelKey), detail: null };
    }
    return { group: t(GROUP_LABEL_KEYS[NavGroup.ADMIN]), section: t('nav.overview'), detail: null };
  }, [activeTab, t]);

  const selectMenuTab = (tab: NavTab) => {
    onSelectTab(tab);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsSidebarCollapsed(true);
    }
  };

  const renderSidebarNavigation = (collapsed: boolean) => (
    <nav aria-label={t('header.mainNavAria')} className={`${collapsed ? 'p-2 space-y-3' : 'p-3 space-y-5'}`}>
      <div>
        {!collapsed && (
          <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-500">
            {t(GROUP_LABEL_KEYS[NavGroup.ADMIN])}
          </div>
        )}
        <div className="space-y-0.5">
          {NAV_ITEMS.filter(
            (i) => i.group === NavGroup.ADMIN && (!i.adminOnly || isSuperAdmin) && hasPermission(i.requiredPermission)
          ).map((item) => {
            const Icon = item.icon;
            const itemLabel = t(item.labelKey);
            const isOverviewGroup = item.id === NavTab.OVERVIEW;
            const isIdentitiesGroup = item.id === NavTab.IDENTITIES;
            const isSettingsGroup = item.id === NavTab.SETTINGS;
            const isOverviewChildActive = isOverviewGroup && activeTab.startsWith('overview-');
            const isIdentitiesChildActive =
              isIdentitiesGroup && (activeTab === NavTab.SYSTEMS || activeTab === NavTab.USERS);
            const isSettingsChildActive = isSettingsGroup && activeTab.startsWith('settings-');
            const isActive =
              activeTab === item.id ||
              (collapsed && (isOverviewChildActive || isIdentitiesChildActive || isSettingsChildActive));

            if (isOverviewGroup) {
              return (
                <div key={item.id} className="space-y-0.5">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        selectMenuTab(NavTab.OVERVIEW);
                        onExpandOverviewMenu();
                      }}
                      title={itemLabel}
                      aria-label={itemLabel}
                      className={`flex-1 flex items-center cursor-pointer ${
                        collapsed ? 'justify-center px-2 py-2' : 'justify-between gap-2 px-2.5 py-2'
                      } rounded-md text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
                        isActive
                          ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-white border border-[#F6821F]/40'
                          : isOverviewChildActive
                            ? 'bg-slate-200/70 dark:bg-slate-800/40 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700/60'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive || isOverviewChildActive ? 'text-[#F6821F]' : 'text-slate-400'
                          }`}
                        />
                        {!collapsed && <span className="truncate">{itemLabel}</span>}
                      </span>
                    </button>
                    {!collapsed && (
                      <button
                        type="button"
                        onClick={onToggleOverviewMenu}
                        aria-label={
                          overviewMenuExpanded
                            ? t('nav.collapseOverviewSub')
                            : t('nav.expandOverviewSub')
                        }
                        aria-expanded={overviewMenuExpanded}
                        className="p-1.5 rounded-md text-slate-500 hover:text-slate-200 hover:bg-slate-800/40 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60"
                      >
                        {overviewMenuExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {!collapsed && overviewMenuExpanded && (
                    <div className="ml-3.5 pl-2 border-l border-slate-200 dark:border-slate-800/90 space-y-0.5 py-0.5">
                      {OVERVIEW_SUBMENUS.filter((sub) => hasPermission(sub.requiredPermission)).map((sub) => {
                        const SubIcon = sub.icon;
                        const subLabel = t(sub.labelKey);
                        const isSubActive = activeTab === sub.navTab;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => selectMenuTab(sub.navTab)}
                            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
                              isSubActive
                                ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-white border border-[#F6821F]/40'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent'
                            }`}
                          >
                            <SubIcon
                              className={`w-3 h-3 shrink-0 ${
                                isSubActive ? 'text-[#F6821F]' : 'text-slate-500'
                              }`}
                            />
                            <span className="truncate">{subLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            if (isIdentitiesGroup) {
              const visibleIdentitySubs = IDENTITIES_SUBMENUS.filter((sub) => hasPermission(sub.requiredPermission));
              if (collapsed) {
                return (
                  <div key={item.id} className="space-y-0.5">
                    {visibleIdentitySubs.map((sub) => {
                      const SubIcon = sub.icon;
                      const subLabel = t(sub.labelKey);
                      const isSubActive = activeTab === sub.navTab;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => selectMenuTab(sub.navTab)}
                          title={subLabel}
                          aria-label={subLabel}
                          className={`w-full flex items-center justify-center px-2 py-2 rounded-md text-xs font-medium cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
                            isSubActive
                              ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-white border border-[#F6821F]/40'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent'
                          }`}
                        >
                          <SubIcon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isSubActive ? 'text-[#F6821F]' : 'text-slate-400'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                );
              }
              return (
                <div key={item.id} className="space-y-0.5">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (!isIdentitiesChildActive) {
                          selectMenuTab(visibleIdentitySubs[0]?.navTab ?? NavTab.SYSTEMS);
                        }
                        onExpandIdentitiesMenu();
                      }}
                      title={itemLabel}
                      aria-label={itemLabel}
                      className={`flex-1 flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
                        isActive
                          ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-white border border-[#F6821F]/40'
                          : isIdentitiesChildActive
                            ? 'bg-slate-200/70 dark:bg-slate-800/40 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700/60'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive || isIdentitiesChildActive ? 'text-[#F6821F]' : 'text-slate-400'
                          }`}
                        />
                        <span className="truncate">{itemLabel}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={onToggleIdentitiesMenu}
                      aria-label={
                        identitiesMenuExpanded
                          ? t('nav.collapseIdentitiesSub')
                          : t('nav.expandIdentitiesSub')
                      }
                      aria-expanded={identitiesMenuExpanded}
                      className="p-1.5 rounded-md text-slate-500 hover:text-slate-200 hover:bg-slate-800/40 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60"
                    >
                      {identitiesMenuExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {identitiesMenuExpanded && (
                    <div className="ml-3.5 pl-2 border-l border-slate-200 dark:border-slate-800/90 space-y-0.5 py-0.5">
                      {visibleIdentitySubs.map((sub) => {
                        const SubIcon = sub.icon;
                        const subLabel = t(sub.labelKey);
                        const isSubActive = activeTab === sub.navTab;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => selectMenuTab(sub.navTab)}
                            title={subLabel}
                            className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
                              isSubActive
                                ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-white border border-[#F6821F]/40'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <SubIcon
                                className={`w-3 h-3 shrink-0 ${
                                  isSubActive ? 'text-[#F6821F]' : 'text-slate-500'
                                }`}
                              />
                              <span className="truncate">{subLabel}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            if (isSettingsGroup) {
              return (
                <div key={item.id} className="space-y-0.5">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (collapsed || !isSettingsChildActive) {
                          selectMenuTab(SETTINGS_SUBMENUS[0].navTab);
                        }
                        onExpandSettingsMenu();
                      }}
                      title={itemLabel}
                      aria-label={itemLabel}
                      className={`flex-1 flex items-center cursor-pointer ${
                        collapsed ? 'justify-center px-2 py-2' : 'justify-between gap-2 px-2.5 py-2'
                      } rounded-md text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
                        isActive
                          ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-white border border-[#F6821F]/40'
                          : isSettingsChildActive
                            ? 'bg-slate-200/70 dark:bg-slate-800/40 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700/60'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive || isSettingsChildActive ? 'text-[#F6821F]' : 'text-slate-400'
                          }`}
                        />
                        {!collapsed && <span className="truncate">{itemLabel}</span>}
                      </span>
                    </button>
                    {!collapsed && (
                      <button
                        type="button"
                        onClick={onToggleSettingsMenu}
                        aria-label={
                          settingsMenuExpanded
                            ? t('nav.collapseSettingsSub')
                            : t('nav.expandSettingsSub')
                        }
                        aria-expanded={settingsMenuExpanded}
                        className="p-1.5 rounded-md text-slate-500 hover:text-slate-200 hover:bg-slate-800/40 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60"
                      >
                        {settingsMenuExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {!collapsed && settingsMenuExpanded && (
                    <div className="ml-3.5 pl-2 border-l border-slate-200 dark:border-slate-800/90 space-y-0.5 py-0.5">
                      {SETTINGS_SUBMENUS.map((sub) => {
                        const SubIcon = sub.icon;
                        const subLabel = t(sub.labelKey);
                        const isSubActive =
                          activeTab === sub.navTab ||
                          (activeTab === NavTab.SETTINGS && sub.id === SettingsSection.SETTINGS_ENVIRONMENT);
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => selectMenuTab(sub.navTab)}
                            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
                              isSubActive
                                ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-white border border-[#F6821F]/40'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent'
                            }`}
                          >
                            <SubIcon
                              className={`w-3 h-3 shrink-0 ${
                                isSubActive ? 'text-[#F6821F]' : 'text-slate-500'
                              }`}
                            />
                            <span className="truncate">{subLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectMenuTab(item.id)}
                title={itemLabel}
                aria-label={itemLabel}
                className={`w-full flex items-center cursor-pointer ${
                  collapsed ? 'justify-center px-2 py-2' : 'justify-between gap-2 px-2.5 py-2'
                } rounded-md text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
                  isActive
                    ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-white border border-[#F6821F]/40'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#F6821F]' : 'text-slate-400'}`} />
                  {!collapsed && <span className="truncate">{itemLabel}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={collapsed ? 'border-t border-slate-200 dark:border-slate-800/70 pt-3' : ''}>
        {!collapsed && (
          <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-500">{t(GROUP_LABEL_KEYS[NavGroup.INFRA])}</div>
        )}
        <div className="space-y-0.5">
          {NAV_ITEMS.filter((i) => i.group === NavGroup.INFRA).map((item) => {
            const Icon = item.icon;
            const itemLabel = t(item.labelKey);
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectMenuTab(item.id)}
                title={itemLabel}
                aria-label={itemLabel}
                className={`w-full flex items-center cursor-pointer ${
                  collapsed ? 'justify-center px-2 py-2' : 'justify-between gap-2 px-2.5 py-2'
                } rounded-md text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
                  isActive
                    ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-white border border-[#F6821F]/40'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#F6821F]' : 'text-slate-400'}`} />
                  {!collapsed && <span className="truncate">{itemLabel}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={collapsed ? 'border-t border-slate-200 dark:border-slate-800/70 pt-3' : ''}>
        {!collapsed && (
          <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-500">{t(GROUP_LABEL_KEYS[NavGroup.WORKSPACE])}</div>
        )}
        <div className="space-y-0.5">
          {NAV_ITEMS.filter((i) => i.group === NavGroup.WORKSPACE).map((item) => {
            const Icon = item.icon;
            const itemLabel = t(item.labelKey);
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectMenuTab(item.id)}
                title={itemLabel}
                aria-label={itemLabel}
                className={`w-full flex items-center cursor-pointer ${
                  collapsed ? 'justify-center px-2 py-2' : 'justify-between gap-2 px-2.5 py-2'
                } rounded-md text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
                  isActive
                    ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-white border border-[#F6821F]/40'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#F6821F]' : 'text-slate-400'}`} />
                  {!collapsed && <span className="truncate">{itemLabel}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={collapsed ? 'border-t border-slate-200 dark:border-slate-800/70 pt-3' : ''}>
        {!collapsed && (
          <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-500">{t(GROUP_LABEL_KEYS[NavGroup.SELF])}</div>
        )}
        <div className="space-y-0.5">
          {NAV_ITEMS.filter((i) => i.group === NavGroup.SELF).map((item) => {
            const Icon = item.icon;
            const itemLabel = t(item.labelKey);
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectMenuTab(item.id)}
                title={itemLabel}
                aria-label={itemLabel}
                className={`w-full flex items-center cursor-pointer ${
                  collapsed ? 'justify-center px-2 py-2' : 'justify-between gap-2 px-2.5 py-2'
                } rounded-md text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
                  isActive
                    ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-white border border-[#F6821F]/40'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#F6821F]' : 'text-slate-400'}`} />
                  {!collapsed && <span className="truncate">{itemLabel}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );

  const renderUserFooter = (collapsed: boolean) =>
    collapsed ? (
      <div
        className="p-3 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-center"
        title={`${session.user.displayName} (${session.user.email})`}
      >
        <div className="w-8 h-8 rounded-md bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700/80 flex items-center justify-center text-slate-600 dark:text-slate-300">
          <UserCircle2 className="w-4 h-4 shrink-0" />
        </div>
      </div>
    ) : (
      <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 space-y-1.5 text-[11px]">
        <div className="text-slate-800 dark:text-slate-200 font-medium truncate">{session.user.displayName}</div>
        <div className="font-mono text-slate-500 dark:text-slate-400 truncate">{session.user.email}</div>
        <div className="font-mono text-slate-500 truncate">
          {session.system.slug} · {session.user.roles.join(', ') || 'member'}
        </div>
      </div>
    );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-150">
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
      <div className="flex-1 flex pt-14 min-w-0 relative">
        {/* Mobile Backdrop Below Fixed Header When Expanded */}
        {!isExpandedView && !isSidebarCollapsed && (
          <div
            aria-hidden="true"
            onClick={() => setIsSidebarCollapsed(true)}
            className="fixed inset-0 top-14 z-10 bg-black/40 dark:bg-black/60 backdrop-blur-xs md:hidden"
          />
        )}

        {/* Collapsible Sidebar Below Fixed Header (Always visible on all screen sizes; icons-only when closed) */}
        {!isExpandedView && (
          <aside
            aria-label={t('header.sidebarAria')}
            className={`${
              isSidebarCollapsed
                ? 'w-16 sticky top-14 h-[calc(100vh-3.5rem)] z-20'
                : 'fixed top-14 left-0 bottom-0 w-[264px] z-20 md:sticky md:top-14 md:h-[calc(100vh-3.5rem)] md:w-[272px]'
            } shrink-0 bg-white dark:bg-[#0D131F] border-r border-slate-200 dark:border-slate-800/80 flex flex-col justify-between transition-all duration-200 shadow-lg md:shadow-none`}
          >
            <div className={`border-b border-slate-200 dark:border-slate-800/80 shrink-0 ${isSidebarCollapsed ? 'p-2' : 'px-3 py-2'}`}>
              <button
                type="button"
                onClick={() => setIsSidebarCollapsed((prev) => !prev)}
                aria-expanded={!isSidebarCollapsed}
                aria-label={isSidebarCollapsed ? t('header.expandSidebar') : t('header.collapseSidebar')}
                title={isSidebarCollapsed ? t('header.expandSidebar') : t('header.collapseSidebar')}
                className={`w-full flex items-center cursor-pointer ${
                  isSidebarCollapsed ? 'justify-center px-2 py-2' : 'justify-between gap-2 px-2.5 py-1.5'
                } rounded-md text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60`}
              >
                {!isSidebarCollapsed && <span className="truncate">{t('header.collapseMenuShort')}</span>}
                {isSidebarCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4 shrink-0" />
                ) : (
                  <PanelLeftClose className="w-4 h-4 shrink-0" />
                )}
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto pt-1">
              {renderSidebarNavigation(isSidebarCollapsed)}
            </div>

            {renderUserFooter(isSidebarCollapsed)}
          </aside>
        )}

        {/* Main Content Area */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Notification Banner */}
          {toast && (
            <div
              role="alert"
              aria-live="polite"
              className={`mt-4 px-4 py-2.5 rounded-md border flex items-center justify-between gap-3 text-xs ${
                isExpandedView ? 'mx-auto max-w-[1312px] w-[calc(100%-3rem)]' : 'mx-4 sm:mx-6'
              } ${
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
            className={`flex-1 p-4 sm:p-6 max-w-[1360px] w-full ${isExpandedView ? 'mx-auto' : ''}`}
          >
            {children}
          </main>

          <footer className="w-full px-4 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800/60 flex items-center justify-between gap-4 text-xs text-slate-500">
            <div className="flex items-center gap-3">
              <span>{platformName}</span>
              <VersionBadge version={platformVersion} />
            </div>
            <span>© {copyrightYear}, {companyName}</span>
          </footer>
        </div>
      </div>
    </div>
  );
};
