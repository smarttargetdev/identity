/**
 * File: SettingsErrorsSection.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Seção de configurações e inspeção de logs detalhados de exceções técnicas.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { DetailedErrorLog } from '../DetailedErrorLog';

interface SettingsErrorsSectionProps {
  token: string;
  telemetryStreamEnabled: boolean;
  onNotify: (msg: string) => void;
  onCountChange?: (count: number) => void;
}

export const SettingsErrorsSection: React.FC<SettingsErrorsSectionProps> = ({
  token,
  telemetryStreamEnabled,
  onNotify,
  onCountChange,
}) => {
  return (
    <DetailedErrorLog
      token={token}
      telemetryStreamEnabled={telemetryStreamEnabled}
      onNotify={onNotify}
      onCountChange={onCountChange}
    />
  );
};
