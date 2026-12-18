/**
 * File: SystemSettings.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Painel administrativo orquestrador das seções modulares de configurações globais em /manager/components/settings.
 * Version: 3.0.0
 * Created: 2026-11-24
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React, { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import type { I18nKey } from '../libraries/I18n';
import { useLocale } from '../hooks/UseLocale';
import { useSystemSettings } from '../hooks/UseSystemSettings';
import { SettingsSection, type PlatformSystemSettings } from '../domains/Identity';
import { SettingsHeader } from './settings/SettingsHeader';
import { SettingsRuntimeBar } from './settings/SettingsRuntimeBar';
import { SettingsEnvironmentSection } from './settings/SettingsEnvironmentSection';
import { SettingsPlatformSection } from './settings/SettingsPlatformSection';
import { SettingsInfrastructureSection } from './settings/SettingsInfrastructureSection';
import { SettingsAuthSection } from './settings/SettingsAuthSection';
import { SettingsEdgeSection } from './settings/SettingsEdgeSection';
import { SettingsComplianceSection } from './settings/SettingsComplianceSection';
import { SettingsErrorsSection } from './settings/SettingsErrorsSection';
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

const TAB_LABEL_KEYS: Record<SettingsTab, I18nKey> = {
  [SettingsTab.ENVIRONMENT]: 'nav.sub.settingsEnv',
  [SettingsTab.PLATFORM]: 'nav.sub.settingsPlatform',
  [SettingsTab.INFRA]: 'nav.sub.settingsInfra',
  [SettingsTab.AUTH]: 'nav.sub.settingsAuth',
  [SettingsTab.EDGE]: 'nav.sub.settingsEdge',
  [SettingsTab.COMPLIANCE]: 'nav.sub.settingsCompliance',
  [SettingsTab.ERRORS]: 'nav.sub.settingsErrors',
  [SettingsTab.TRANSLATIONS]: 'nav.sub.settingsTranslations',
};

export const SystemSettings: React.FC<SystemSettingsProps> = ({
  token,
  section = SettingsSection.SETTINGS_ENVIRONMENT,
  isSuperAdmin,
  onNotify,
  onNavigateToSystems,
  onSettingsUpdated,
}) => {
  const { t } = useLocale();
  const [errorLogCount, setErrorLogCount] = useState<number | null>(null);
  const {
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
  } = useSystemSettings({
    token,
    isSuperAdmin,
    onNotify,
    onSettingsUpdated,
  });

  const activeTab: SettingsTab = SECTION_TO_TAB[section] ?? SettingsTab.ENVIRONMENT;
  const activeTabLabelKey = TAB_LABEL_KEYS[activeTab];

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

  return (
    <div className="space-y-6 w-full">
      <SettingsHeader
        title={
          activeTabLabelKey
            ? t('settings.titleWithTab', { tab: t(activeTabLabelKey) })
            : t('settings.title')
        }
        showErrorCount={activeTab === SettingsTab.ERRORS}
        errorLogCount={errorLogCount}
        showFormActions={activeTab !== SettingsTab.TRANSLATIONS}
        isDirty={isDirty}
        loading={loading}
        saving={saving}
        hasDraft={Boolean(draft)}
        onDiscard={discardChanges}
        onRequestReset={() => setConfirmResetModal(true)}
      />

      {saved && <SettingsRuntimeBar settings={saved} />}

      {activeTab === SettingsTab.ERRORS && (
        <div role="tabpanel" id="settings-panel-errors" aria-labelledby="settings-tab-errors" className="w-full">
          <SettingsErrorsSection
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
          aria-labelledby={`settings-tab-${activeTab}`}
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
