/**
 * File: SettingsEdgeSection.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Seção orquestradora de configurações de Edge Cache, auditoria, telemetria e alertas sonoros.
 * Version: 2.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React from 'react';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { EdgeAuditConfig } from './EdgeAuditConfig';
import { HealthAlertSoundConfig } from './HealthAlertSoundConfig';

interface SettingsEdgeSectionProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const SettingsEdgeSection: React.FC<SettingsEdgeSectionProps> = ({
  draft,
  onChangeDraft,
}) => {
  return (
    <>
      <EdgeAuditConfig draft={draft} onChangeDraft={onChangeDraft} />
      <HealthAlertSoundConfig draft={draft} onChangeDraft={onChangeDraft} />
    </>
  );
};
