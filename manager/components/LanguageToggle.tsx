/**
 * File: LanguageToggle.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Seletor de idioma com 6 localizações (pt-BR, en-US, fr-FR, it-IT, es-ES, de-DE) e bandeiras SVG em /locales.
 * Version: 2.0.0
 * Created: 2026-11-28
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useRef, useState } from 'react';
import { useLocale } from '../hooks/UseLocale';
import { AppLocale } from '../libraries/I18n';
import brFlagUrl from '../../locales/BR.svg';
import usFlagUrl from '../../locales/US.svg';
import frFlagUrl from '../../locales/FR.svg';
import itFlagUrl from '../../locales/IT.svg';
import esFlagUrl from '../../locales/ES.svg';
import deFlagUrl from '../../locales/DE.svg';

interface LanguageToggleProps {
  className?: string;
}

const LANGUAGE_OPTIONS: ReadonlyArray<{
  locale: AppLocale;
  nativeLabel: string;
  flagSrc: string;
}> = [
  {
    locale: AppLocale.PT_BR,
    nativeLabel: 'Português',
    flagSrc: brFlagUrl,
  },
  {
    locale: AppLocale.EN_US,
    nativeLabel: 'English',
    flagSrc: usFlagUrl,
  },
  {
    locale: AppLocale.FR_FR,
    nativeLabel: 'Français',
    flagSrc: frFlagUrl,
  },
  {
    locale: AppLocale.IT_IT,
    nativeLabel: 'Italiano',
    flagSrc: itFlagUrl,
  },
  {
    locale: AppLocale.ES_ES,
    nativeLabel: 'Español',
    flagSrc: esFlagUrl,
  },
  {
    locale: AppLocale.DE_DE,
    nativeLabel: 'Deutsch',
    flagSrc: deFlagUrl,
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
          <img
            src={currentOption.flagSrc}
            alt=""
            aria-hidden="true"
            className="w-4 h-3 rounded-[2px] shadow-xs ring-1 ring-black/10 dark:ring-white/10 shrink-0 object-cover"
          />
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
                  <img
                    src={opt.flagSrc}
                    alt=""
                    aria-hidden="true"
                    className="w-4 h-3 rounded-[2px] shadow-xs ring-1 ring-black/10 dark:ring-white/10 shrink-0 object-cover"
                  />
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
