/**
 * File: SettingsAuthSection.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Seção orquestradora de configurações de autorização, tokens JWT e políticas de segurança/2FA.
 * Version: 2.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React from 'react';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { TokensSessionConfig } from './TokensSessionConfig';
import { SecurityPoliciesConfig } from './SecurityPoliciesConfig';

interface SettingsAuthSectionProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const SettingsAuthSection: React.FC<SettingsAuthSectionProps> = ({
  draft,
  onChangeDraft,
}) => {
  return (
    <>
      <TokensSessionConfig draft={draft} onChangeDraft={onChangeDraft} />
      <SecurityPoliciesConfig draft={draft} onChangeDraft={onChangeDraft} />
    </>
  );
};
