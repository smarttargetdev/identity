/**
 * File: SettingsInfrastructureSection.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Seção orquestradora de configurações de infraestrutura Cloudflare Workers, D1, KV e pacote de deploy.
 * Version: 2.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React from 'react';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { WorkerWranglerConfig } from './WorkerWranglerConfig';
import { CloudflareStorageBindingsConfig } from './CloudflareStorageBindingsConfig';
import { DeployBundleConfig } from './DeployBundleConfig';

interface SettingsInfrastructureSectionProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const SettingsInfrastructureSection: React.FC<SettingsInfrastructureSectionProps> = ({
  draft,
  onChangeDraft,
}) => {
  return (
    <>
      <WorkerWranglerConfig draft={draft} onChangeDraft={onChangeDraft} />
      <CloudflareStorageBindingsConfig draft={draft} onChangeDraft={onChangeDraft} />
      <DeployBundleConfig draft={draft} onChangeDraft={onChangeDraft} />
    </>
  );
};
