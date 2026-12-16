/**
 * File: LanguageToggle.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Seletor de idioma do cabeçalho usando o componente reutilizável LanguageCombo.
 * Version: 3.0.0
 * Created: 2026-11-28
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { useLocale } from '../hooks/UseLocale';
import { LanguageCombo } from './LanguageCombo';

interface LanguageToggleProps {
  className?: string;
}

export const LanguageToggle: React.FC<LanguageToggleProps> = ({ className = '' }) => {
  const { locale, setLocale, t } = useLocale();

  return (
    <LanguageCombo
      value={locale}
      onChange={setLocale}
      align="right"
      ariaLabel={t('lang.selectorLabel')}
      className={className}
    />
  );
};
