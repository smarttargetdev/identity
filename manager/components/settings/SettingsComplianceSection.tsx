/**
 * File: SettingsComplianceSection.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Seção orquestradora de configurações de conformidade LGPD/GDPR.
 * Version: 2.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React from 'react';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { ComplianceLgpdConfig } from './ComplianceLgpdConfig';

interface SettingsComplianceSectionProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const SettingsComplianceSection: React.FC<SettingsComplianceSectionProps> = ({
  draft,
  onChangeDraft,
}) => {
  return <ComplianceLgpdConfig draft={draft} onChangeDraft={onChangeDraft} />;
};
