/**
 * File: LanguageToggle.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Seletor de idioma pt-BR / en-US no cabeçalho com bandeiras do Brasil e dos Estados Unidos.
 * Version: 1.0.0
 * Created: 2026-11-28
 * Modified: 2026-11-28
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useRef, useState } from 'react';
import { useLocale } from '../hooks/UseLocale';
import type { AppLocale } from '../libraries/I18n';

interface LanguageToggleProps {
  className?: string;
}

const BrazilFlagIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-3' }) => (
  <svg
    viewBox="0 0 24 17"
    className={`${className} rounded-[2px] shadow-xs ring-1 ring-black/10 dark:ring-white/10 shrink-0`}
    aria-hidden="true"
  >
    <rect width="24" height="17" fill="#009B3A" rx="1.5" />
    <polygon points="12,2.2 21.2,8.5 12,14.8 2.8,8.5" fill="#FEDF00" />
    <circle cx="12" cy="8.5" r="3.6" fill="#002776" />
    <path
      d="M8.7 7.8 C10.8 7.0, 13.4 7.3, 15.3 9.0"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="0.95"
      strokeLinecap="round"
    />
  </svg>
);

const UsaFlagIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-3' }) => (
  <svg
    viewBox="0 0 24 17"
    className={`${className} rounded-[2px] shadow-xs ring-1 ring-black/10 dark:ring-white/10 shrink-0`}
    aria-hidden="true"
  >
    <rect width="24" height="17" fill="#FFFFFF" rx="1.5" />
    <rect y="0" width="24" height="1.31" fill="#B22234" />
    <rect y="2.62" width="24" height="1.31" fill="#B22234" />
    <rect y="5.24" width="24" height="1.31" fill="#B22234" />
    <rect y="7.86" width="24" height="1.31" fill="#B22234" />
    <rect y="10.48" width="24" height="1.31" fill="#B22234" />
    <rect y="13.10" width="24" height="1.31" fill="#B22234" />
    <rect y="15.69" width="24" height="1.31" fill="#B22234" />
    <rect width="10.6" height="9.17" fill="#3C3B6E" />
    <g fill="#FFFFFF">
      <circle cx="2.1" cy="1.8" r="0.55" />
      <circle cx="5.3" cy="1.8" r="0.55" />
      <circle cx="8.5" cy="1.8" r="0.55" />
      <circle cx="3.7" cy="3.6" r="0.55" />
      <circle cx="6.9" cy="3.6" r="0.55" />
      <circle cx="2.1" cy="5.4" r="0.55" />
      <circle cx="5.3" cy="5.4" r="0.55" />
      <circle cx="8.5" cy="5.4" r="0.55" />
      <circle cx="3.7" cy="7.2" r="0.55" />
      <circle cx="6.9" cy="7.2" r="0.55" />
    </g>
  </svg>
);

const LANGUAGE_OPTIONS: Array<{
  locale: AppLocale;
  nativeLabel: string;
  FlagIcon: React.FC<{ className?: string }>;
}> = [
  {
    locale: 'pt-BR',
    nativeLabel: 'Português',
    FlagIcon: BrazilFlagIcon,
  },
  {
    locale: 'en-US',
    nativeLabel: 'English',
    FlagIcon: UsaFlagIcon,
  },
];

export const LanguageToggle: React.FC<LanguageToggleProps> = ({ className = '' }) => {
  const { locale, setLocale, t } = useLocale();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const currentOption =
    LANGUAGE_OPTIONS.find((opt) => opt.locale === locale) ?? LANGUAGE_OPTIONS[0];
  const ActiveFlag = currentOption.FlagIcon;

  return (
    <div ref={containerRef} className={`relative shrink-0 ${className}`.trim()}>
      <button
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`${t('lang.selectorLabel')}: ${currentOption.nativeLabel}`}
        title={currentOption.nativeLabel}
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center justify-center p-2 text-xs font-medium rounded-md border transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 bg-white hover:bg-slate-100 border-slate-300 text-slate-700 dark:bg-[#111827] dark:hover:bg-slate-800 dark:border-slate-700/80 dark:text-slate-200"
      >
        <span className="w-4 h-4 flex items-center justify-center">
          <ActiveFlag className="w-4 h-3" />
        </span>
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={t('lang.selectorLabel')}
          className="absolute right-0 mt-1.5 z-50 min-w-[144px] bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-700/90 rounded-md shadow-xl overflow-hidden divide-y divide-slate-200/70 dark:divide-slate-800/60"
        >
          {LANGUAGE_OPTIONS.map((opt) => {
            const selected = opt.locale === locale;
            const ItemFlag = opt.FlagIcon;
            return (
              <li key={opt.locale} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    setLocale(opt.locale);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs text-left whitespace-nowrap transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-white font-semibold'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/70 font-medium'
                  }`}
                >
                  <ItemFlag className="w-4 h-3" />
                  <span>{opt.nativeLabel}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
