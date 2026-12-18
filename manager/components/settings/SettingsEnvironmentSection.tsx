/**
 * File: SettingsEnvironmentSection.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Seção orquestradora de configurações de ambiente de execução e prefixos de identificadores.
 * Version: 2.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React from 'react';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { EnvironmentModeConfig } from './EnvironmentModeConfig';
import { IdentifierPrefixesConfig } from './IdentifierPrefixesConfig';

interface SettingsEnvironmentSectionProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const SettingsEnvironmentSection: React.FC<SettingsEnvironmentSectionProps> = ({
  draft,
  onChangeDraft,
}) => {
  return (
    <>
      <EnvironmentModeConfig draft={draft} onChangeDraft={onChangeDraft} />
      <IdentifierPrefixesConfig draft={draft} onChangeDraft={onChangeDraft} />
    </>
  );
};
