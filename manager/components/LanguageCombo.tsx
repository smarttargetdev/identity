/**
 * File: LanguageCombo.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Componente reutilizável de seleção de idioma exibindo apenas a bandeira no campo de seleção e bandeira + nome do idioma nos itens da lista.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AppLocale } from '../libraries/I18n';
import usFlagUrl from '../../locales/Us.svg';
import brFlagUrl from '../../locales/Br.svg';
import frFlagUrl from '../../locales/Fr.svg';
import itFlagUrl from '../../locales/It.svg';
import esFlagUrl from '../../locales/Es.svg';
import deFlagUrl from '../../locales/De.svg';

export interface LanguageOption {
  locale: AppLocale;
  nativeLabel: string;
  flagSrc: string;
  isPrimary?: boolean;
}

export const LANGUAGE_OPTIONS: ReadonlyArray<LanguageOption> = [
  {
    locale: AppLocale.EN_US,
    nativeLabel: 'English',
    flagSrc: usFlagUrl,
    isPrimary: true,
  },
  {
    locale: AppLocale.PT_BR,
    nativeLabel: 'Português',
    flagSrc: brFlagUrl,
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

export interface LanguageComboProps {
  value: AppLocale;
  onChange: (locale: AppLocale) => void;
  disabledLocales?: AppLocale[];
  align?: 'left' | 'right';
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
}

export const LanguageCombo: React.FC<LanguageComboProps> = ({
  value,
  onChange,
  disabledLocales = [],
  align = 'left',
  ariaLabel = 'Language',
  disabled = false,
  className = '',
  buttonClassName = '',
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; right: number; openUpward: boolean } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);

  const currentOption =
    LANGUAGE_OPTIONS.find((opt) => opt.locale === value) ?? LANGUAGE_OPTIONS[0];

  useLayoutEffect(() => {
    if (!open || !buttonRef.current || typeof window === 'undefined') {
      setCoords(null);
      return;
    }

    const updatePosition = () => {
      if (!buttonRef.current) return;
      const rect = buttonRef.current.getBoundingClientRect();
      const estimatedMenuHeight = 230;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpward = spaceBelow < estimatedMenuHeight && rect.top > estimatedMenuHeight;
      setCoords({
        top: openUpward ? rect.top - 6 : rect.bottom + 6,
        left: rect.left,
        right: window.innerWidth - rect.right,
        openUpward,
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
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

  const menuContent =
    open && coords && typeof document !== 'undefined'
      ? createPortal(
          <ul
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              position: 'fixed',
              top: coords.openUpward ? undefined : `${coords.top}px`,
              bottom: coords.openUpward ? `${window.innerHeight - coords.top}px` : undefined,
              left: align === 'left' ? `${coords.left}px` : undefined,
              right: align === 'right' ? `${coords.right}px` : undefined,
            }}
            className="z-[90] min-w-[152px] bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-700/90 rounded-md shadow-xl overflow-hidden divide-y divide-slate-200/70 dark:divide-slate-800/60"
          >
            {LANGUAGE_OPTIONS.map((opt) => {
              const selected = opt.locale === value;
              const isOptionDisabled = !selected && disabledLocales.includes(opt.locale);
              return (
                <li key={opt.locale} role="option" aria-selected={selected} aria-disabled={isOptionDisabled}>
                  <button
                    type="button"
                    disabled={isOptionDisabled}
                    onClick={() => {
                      if (isOptionDisabled) return;
                      onChange(opt.locale);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs text-left whitespace-nowrap transition-colors ${
                      isOptionDisabled
                        ? 'opacity-40 cursor-not-allowed text-slate-400 dark:text-slate-500'
                        : selected
                        ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-white font-semibold cursor-pointer'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/70 font-medium cursor-pointer'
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
          </ul>,
          document.body
        )
      : null;

  return (
    <div ref={containerRef} className={`relative shrink-0 ${className}`.trim()}>
      <button
        ref={buttonRef}
        type="button"
        role="combobox"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`${ariaLabel}: ${currentOption.nativeLabel}`}
        title={currentOption.nativeLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex items-center justify-center p-2 text-xs font-medium rounded-md border transition-colors shrink-0 cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 bg-white hover:bg-slate-100 border-slate-300 text-slate-700 dark:bg-[#111827] dark:hover:bg-slate-800 dark:border-slate-700/80 dark:text-slate-200 ${buttonClassName}`.trim()}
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

      {menuContent}
    </div>
  );
};
