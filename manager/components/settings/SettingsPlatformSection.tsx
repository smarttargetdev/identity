/**
 * File: SettingsPlatformSection.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Seção orquestradora de configurações da plataforma (identidade, versão semântica e copyright).
 * Version: 2.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React from 'react';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { PlatformIdentityConfig } from './PlatformIdentityConfig';
import { PlatformVersionConfig } from './PlatformVersionConfig';
import { PlatformCopyrightConfig } from './PlatformCopyrightConfig';

interface SettingsPlatformSectionProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
  onNavigateToSystems?: () => void;
}

export const SettingsPlatformSection: React.FC<SettingsPlatformSectionProps> = ({
  draft,
  onChangeDraft,
  onNavigateToSystems,
}) => {
  return (
    <>
      <PlatformIdentityConfig
        draft={draft}
        onChangeDraft={onChangeDraft}
        onNavigateToSystems={onNavigateToSystems}
      />
      <PlatformVersionConfig draft={draft} onChangeDraft={onChangeDraft} />
      <PlatformCopyrightConfig draft={draft} onChangeDraft={onChangeDraft} />
    </>
  );
};
