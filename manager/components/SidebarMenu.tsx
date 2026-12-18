/**
 * File: SidebarMenu.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Componente de menu lateral colapsável e fixável da console IAM, com submenus aninhados, tooltips no modo colapsado e rodapé de perfil.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AppWindow,
  Users,
  Shield,
  Globe,
  Code2,
  FileCheck2,
  AlertOctagon,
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
  Pin,
  CalendarDays,
  Mail,
  ClipboardList,
  Contact,
  FolderOpen,
  FileSpreadsheet,
  ListTodo,
  MessageSquare,
  StickyNote,
  Languages,
  MonitorSmartphone,
  Boxes,
  Award,
} from 'lucide-react';
import { SidebarCollapsedTooltip } from './SidebarCollapsedTooltip';
import { SidebarProfileTrailer } from './SidebarProfileTrailer';
import { useLocale } from '../hooks/UseLocale';
import type { I18nKey } from '../libraries/I18n';
import {
  IdentitySubTab,
  NavTab,
  OverviewSection,
  SettingsSection,
  type AuthSessionState,
} from '../domains/Identity';

export enum NavGroup {
  ADMIN = 'admin',
  INFRA = 'infra',
  WORKSPACE = 'workspace',
  SELF = 'self',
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
  { id: NavTab.PKI, labelKey: 'nav.pki', group: NavGroup.ADMIN, icon: Award },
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
  { id: NavTab.CONTACTS, labelKey: 'nav.contacts', group: NavGroup.WORKSPACE, icon: Contact },
  { id: NavTab.PICKER, labelKey: 'nav.picker', group: NavGroup.WORKSPACE, icon: FolderOpen },
  { id: NavTab.SHEETS, labelKey: 'nav.sheets', group: NavGroup.WORKSPACE, icon: FileSpreadsheet },
  { id: NavTab.TASKS, labelKey: 'nav.tasks', group: NavGroup.WORKSPACE, icon: ListTodo },
  { id: NavTab.CHAT, labelKey: 'nav.chat', group: NavGroup.WORKSPACE, icon: MessageSquare },
  { id: NavTab.KEEP, labelKey: 'nav.keep', group: NavGroup.WORKSPACE, icon: StickyNote },
  { id: NavTab.COMPLIANCE, labelKey: 'nav.compliance', group: NavGroup.SELF, icon: FileCheck2 },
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
  { id: IdentitySubTab.DEVICES, navTab: NavTab.DEVICES, labelKey: 'nav.sub.devices', icon: MonitorSmartphone },
  { id: IdentitySubTab.SERVICES, navTab: NavTab.SERVICES, labelKey: 'nav.sub.services', icon: Boxes },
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
  { id: SettingsSection.SETTINGS_TRANSLATIONS, navTab: NavTab.SETTINGS_TRANSLATIONS, labelKey: 'nav.sub.settingsTranslations', icon: Languages },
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

export const GROUP_LABEL_KEYS: Record<NavGroup, I18nKey> = {
  [NavGroup.ADMIN]: 'nav.group.admin',
  [NavGroup.INFRA]: 'nav.group.infra',
  [NavGroup.WORKSPACE]: 'nav.group.workspace',
  [NavGroup.SELF]: 'nav.group.self',
};

export interface SidebarMenuProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  session: AuthSessionState;
  isSuperAdmin: boolean;
  hasPermission: (perm?: string) => boolean;
  overviewMenuExpanded: boolean;
  onToggleOverviewMenu: () => void;
  onExpandOverviewMenu: () => void;
  identitiesMenuExpanded: boolean;
  onToggleIdentitiesMenu: () => void;
  onExpandIdentitiesMenu: () => void;
  settingsMenuExpanded: boolean;
  onToggleSettingsMenu: () => void;
  onExpandSettingsMenu: () => void;
}

export const SidebarMenu: React.FC<SidebarMenuProps> = ({
  activeTab,
  onSelectTab,
  session,
  isSuperAdmin,
  hasPermission,
  overviewMenuExpanded,
  onToggleOverviewMenu,
  onExpandOverviewMenu,
  identitiesMenuExpanded,
  onToggleIdentitiesMenu,
  onExpandIdentitiesMenu,
  settingsMenuExpanded,
  onToggleSettingsMenu,
  onExpandSettingsMenu,
}) => {
  const { t } = useLocale();
  const LONG_PRESS_MS = 500;
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  const [keepMenuExpanded, setKeepMenuExpanded] = useState(() => {
    const defaultPin = typeof window !== 'undefined' ? window.innerWidth >= 768 : true;
    if (typeof window === 'undefined') return defaultPin;
    try {
      const saved = localStorage.getItem('idp_sidebar_keep_expanded_v1');
      return saved === null ? defaultPin : saved === 'true';
    } catch {
      return defaultPin;
    }
  });
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => !keepMenuExpanded);

  const effectiveSidebarCollapsed = keepMenuExpanded ? false : isSidebarCollapsed;

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => clearLongPressTimer, []);

  const persistPinPreference = (next: boolean) => {
    try {
      localStorage.setItem('idp_sidebar_keep_expanded_v1', String(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleHeaderButtonPointerDown = (ev: React.PointerEvent<HTMLButtonElement>) => {
    if (keepMenuExpanded) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    longPressTriggeredRef.current = false;
    clearLongPressTimer();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      longPressTriggeredRef.current = true;
      setKeepMenuExpanded(true);
      setIsSidebarCollapsed(false);
      persistPinPreference(true);
    }, LONG_PRESS_MS);
  };

  const handleHeaderButtonClick = () => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    if (keepMenuExpanded) {
      setKeepMenuExpanded(false);
      persistPinPreference(false);
      return;
    }
    setIsSidebarCollapsed((prev) => !prev);
  };

  const selectMenuTab = (tab: NavTab) => {
    onSelectTab(tab);
    if (!keepMenuExpanded) {
      setIsSidebarCollapsed(true);
    }
  };

  const renderGroupItems = (group: NavGroup.INFRA | NavGroup.WORKSPACE | NavGroup.SELF, collapsed: boolean) => (
    <div className={collapsed ? 'border-t border-slate-200 dark:border-slate-800/70 pt-3' : ''}>
      {!collapsed && (
        <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-500">{t(GROUP_LABEL_KEYS[group])}</div>
      )}
      <div className="space-y-0.5">
        {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
          const Icon = item.icon;
          const itemLabel = t(item.labelKey);
          const isActive = activeTab === item.id;
          return (
            <SidebarCollapsedTooltip key={item.id} label={itemLabel} enabled={collapsed}>
              <button
                type="button"
                onClick={() => selectMenuTab(item.id)}
                title={collapsed ? undefined : itemLabel}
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
            </SidebarCollapsedTooltip>
          );
        })}
      </div>
    </div>
  );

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
              isIdentitiesGroup && IDENTITIES_SUBMENUS.some((sub) => sub.navTab === activeTab);
            const isSettingsChildActive =
              isSettingsGroup && SETTINGS_SUBMENUS.some((sub) => sub.navTab === activeTab);
            const isActive = activeTab === item.id;

            if (isOverviewGroup) {
              const visibleOverviewSubs = OVERVIEW_SUBMENUS.filter((sub) => hasPermission(sub.requiredPermission));
              return (
                <div key={item.id} className="space-y-0.5">
                  <div className="flex items-center gap-0.5">
                    <SidebarCollapsedTooltip label={itemLabel} enabled={collapsed}>
                      <button
                        type="button"
                        onClick={() => {
                          selectMenuTab(NavTab.OVERVIEW);
                          onExpandOverviewMenu();
                        }}
                        title={collapsed ? undefined : itemLabel}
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
                    </SidebarCollapsedTooltip>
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

                  {(collapsed || overviewMenuExpanded) && (
                    <div
                      className={
                        collapsed
                          ? 'ml-1.5 pl-1 border-l border-slate-200 dark:border-slate-800/90 space-y-0.5 py-0.5'
                          : 'ml-3.5 pl-2 border-l border-slate-200 dark:border-slate-800/90 space-y-0.5 py-0.5'
                      }
                    >
                      {visibleOverviewSubs.map((sub) => {
                        const SubIcon = sub.icon;
                        const subLabel = t(sub.labelKey);
                        const isSubActive = activeTab === sub.navTab;
                        return (
                          <SidebarCollapsedTooltip
                            key={sub.id}
                            label={subLabel}
                            groupLabel={itemLabel}
                            enabled={collapsed}
                          >
                            <button
                              type="button"
                              onClick={() => selectMenuTab(sub.navTab)}
                              title={collapsed ? undefined : subLabel}
                              aria-label={subLabel}
                              className={`w-full flex items-center cursor-pointer ${
                                collapsed ? 'justify-center px-1.5 py-1.5' : 'gap-2 px-2 py-1.5'
                              } rounded-md text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
                                isSubActive
                                  ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-white border border-[#F6821F]/40'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent'
                              }`}
                            >
                              <SubIcon
                                className={`${collapsed ? 'w-3.5 h-3.5' : 'w-3 h-3'} shrink-0 ${
                                  isSubActive ? 'text-[#F6821F]' : 'text-slate-500'
                                }`}
                              />
                              {!collapsed && <span className="truncate">{subLabel}</span>}
                            </button>
                          </SidebarCollapsedTooltip>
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
                        <SidebarCollapsedTooltip
                          key={sub.id}
                          label={subLabel}
                          groupLabel={itemLabel}
                          enabled
                        >
                          <button
                            type="button"
                            onClick={() => selectMenuTab(sub.navTab)}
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
                        </SidebarCollapsedTooltip>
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
                    <SidebarCollapsedTooltip label={itemLabel} enabled={collapsed}>
                      <button
                        type="button"
                        onClick={() => {
                          if (collapsed || !isSettingsChildActive) {
                            selectMenuTab(SETTINGS_SUBMENUS[0].navTab);
                          }
                          onExpandSettingsMenu();
                        }}
                        title={collapsed ? undefined : itemLabel}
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
                    </SidebarCollapsedTooltip>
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

                  {(collapsed || settingsMenuExpanded) && (
                    <div
                      className={
                        collapsed
                          ? 'ml-1.5 pl-1 border-l border-slate-200 dark:border-slate-800/90 space-y-0.5 py-0.5'
                          : 'ml-3.5 pl-2 border-l border-slate-200 dark:border-slate-800/90 space-y-0.5 py-0.5'
                      }
                    >
                      {SETTINGS_SUBMENUS.map((sub) => {
                        const SubIcon = sub.icon;
                        const subLabel = t(sub.labelKey);
                        const isSubActive =
                          activeTab === sub.navTab ||
                          (activeTab === NavTab.SETTINGS && sub.id === SettingsSection.SETTINGS_ENVIRONMENT);
                        return (
                          <SidebarCollapsedTooltip
                            key={sub.id}
                            label={subLabel}
                            groupLabel={itemLabel}
                            enabled={collapsed}
                          >
                            <button
                              type="button"
                              onClick={() => selectMenuTab(sub.navTab)}
                              title={collapsed ? undefined : subLabel}
                              aria-label={subLabel}
                              className={`w-full flex items-center cursor-pointer ${
                                collapsed ? 'justify-center px-1.5 py-1.5' : 'gap-2 px-2 py-1.5'
                              } rounded-md text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
                                isSubActive
                                  ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-white border border-[#F6821F]/40'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent'
                              }`}
                            >
                              <SubIcon
                                className={`${collapsed ? 'w-3.5 h-3.5' : 'w-3 h-3'} shrink-0 ${
                                  isSubActive ? 'text-[#F6821F]' : 'text-slate-500'
                                }`}
                              />
                              {!collapsed && <span className="truncate">{subLabel}</span>}
                            </button>
                          </SidebarCollapsedTooltip>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <SidebarCollapsedTooltip key={item.id} label={itemLabel} enabled={collapsed}>
                <button
                  type="button"
                  onClick={() => selectMenuTab(item.id)}
                  title={collapsed ? undefined : itemLabel}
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
              </SidebarCollapsedTooltip>
            );
          })}
        </div>
      </div>

      {renderGroupItems(NavGroup.INFRA, collapsed)}
      {renderGroupItems(NavGroup.WORKSPACE, collapsed)}
      {renderGroupItems(NavGroup.SELF, collapsed)}
    </nav>
  );

  return (
    <>
      {/* Mobile Backdrop Below Fixed Header When Expanded */}
      {!effectiveSidebarCollapsed && !keepMenuExpanded && (
        <div
          aria-hidden="true"
          onClick={() => setIsSidebarCollapsed(true)}
          className="fixed inset-0 top-14 z-10 bg-black/40 dark:bg-black/60 backdrop-blur-xs md:hidden"
        />
      )}

      {/* Collapsible Sidebar Below Fixed Header (Always visible on all screen sizes; icons-only when closed) */}
      <aside
        aria-label={t('header.sidebarAria')}
        className={`${
          effectiveSidebarCollapsed
            ? 'w-16 sticky top-14 h-[calc(100vh-3.5rem)] z-20 shadow-none'
            : keepMenuExpanded
              ? 'w-[240px] sm:w-[264px] md:w-[272px] sticky top-14 h-[calc(100vh-3.5rem)] z-20 shadow-none'
              : 'fixed top-14 left-0 bottom-0 w-[264px] z-20 shadow-lg md:shadow-none md:sticky md:top-14 md:h-[calc(100vh-3.5rem)] md:w-[272px]'
        } shrink-0 bg-white dark:bg-[#0D131F] border-r border-slate-200 dark:border-slate-800/80 flex flex-col justify-between transition-all duration-200`}
      >
        <div
          className={`border-b border-slate-200 dark:border-slate-800/80 shrink-0 ${
            effectiveSidebarCollapsed ? 'p-2' : 'px-3 py-2'
          }`}
        >
          <SidebarCollapsedTooltip
            label={t('header.expandSidebar')}
            enabled={effectiveSidebarCollapsed}
          >
            <button
              type="button"
              onPointerDown={handleHeaderButtonPointerDown}
              onPointerUp={clearLongPressTimer}
              onPointerLeave={clearLongPressTimer}
              onPointerCancel={clearLongPressTimer}
              onContextMenu={(ev) => {
                if (longPressTriggeredRef.current) ev.preventDefault();
              }}
              onClick={handleHeaderButtonClick}
              aria-expanded={!effectiveSidebarCollapsed}
              aria-pressed={keepMenuExpanded}
              aria-label={
                keepMenuExpanded
                  ? t('header.keepMenuExpanded')
                  : effectiveSidebarCollapsed
                    ? t('header.expandSidebar')
                    : t('header.collapseSidebar')
              }
              title={
                effectiveSidebarCollapsed
                  ? undefined
                  : keepMenuExpanded
                    ? t('header.keepMenuExpanded')
                    : t('header.collapseSidebar')
              }
              className={`w-full flex items-center cursor-pointer select-none ${
                effectiveSidebarCollapsed
                  ? 'justify-center px-2 py-2'
                  : 'justify-between gap-2 px-2.5 py-1.5'
              } rounded-md text-xs font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
                keepMenuExpanded
                  ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-[#F6821F] border-[#F6821F]/40 hover:bg-[#F6821F]/25'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/40'
              }`}
            >
              {!effectiveSidebarCollapsed && (
                <span className="truncate">
                  {keepMenuExpanded ? t('header.pinnedMenuShort') : t('header.collapseMenuShort')}
                </span>
              )}
              {keepMenuExpanded ? (
                <Pin className="w-4 h-4 shrink-0" />
              ) : effectiveSidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4 shrink-0" />
              ) : (
                <PanelLeftClose className="w-4 h-4 shrink-0" />
              )}
            </button>
          </SidebarCollapsedTooltip>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pt-1">
          {renderSidebarNavigation(effectiveSidebarCollapsed)}
        </div>

        <SidebarProfileTrailer
          user={session.user}
          systemSlug={session.system.slug}
          collapsed={effectiveSidebarCollapsed}
          isActive={activeTab === NavTab.PROFILE}
          profileLabel={t('nav.profile')}
          onSelectProfile={() => selectMenuTab(NavTab.PROFILE)}
        />
      </aside>
    </>
  );
};
