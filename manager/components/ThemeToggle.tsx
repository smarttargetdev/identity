/**
 * File: ThemeToggle.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Seletor de tema Claro, Escuro e Sistema em formato combo no cabeçalho sincronizado com a classe raiz do Tailwind.
 * Version: 1.0.0
 * Created: 2026-11-28
 * Modified: 2026-11-28
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useRef, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useLocale } from '../hooks/UseLocale';
import { useTheme, type ThemeMode } from '../hooks/UseTheme';

interface ThemeToggleProps {
  className?: string;
  tooltipAlign?: 'center' | 'right';
}

const THEME_OPTIONS: Array<{
  mode: ThemeMode;
  labelKey: 'theme.light' | 'theme.dark' | 'theme.system';
  Icon: React.ComponentType<{ className?: string }>;
  iconClass: string;
}> = [
  {
    mode: 'light',
    labelKey: 'theme.light',
    Icon: Sun,
    iconClass: 'text-amber-500',
  },
  {
    mode: 'dark',
    labelKey: 'theme.dark',
    Icon: Moon,
    iconClass: 'text-slate-600 dark:text-slate-300',
  },
  {
    mode: 'system',
    labelKey: 'theme.system',
    Icon: Monitor,
    iconClass: 'text-sky-600 dark:text-sky-400',
  },
];

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = '' }) => {
  const { theme, setTheme } = useTheme();
  const { t } = useLocale();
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

  const currentOption = THEME_OPTIONS.find((opt) => opt.mode === theme) ?? THEME_OPTIONS[1];
  const ActiveIcon = currentOption.Icon;
  const currentLabel = t(currentOption.labelKey);

  return (
    <div ref={containerRef} className={`relative shrink-0 ${className}`.trim()}>
      <button
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`${t('theme.selectorLabel')}: ${currentLabel}`}
        title={currentLabel}
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center justify-center p-2 text-xs font-medium rounded-md border transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 bg-white hover:bg-slate-100 border-slate-300 text-slate-700 dark:bg-[#111827] dark:hover:bg-slate-800 dark:border-slate-700/80 dark:text-slate-200"
      >
        <span className="w-4 h-4 flex items-center justify-center">
          <ActiveIcon
            className={`w-4 h-4 ${
              theme === 'light'
                ? 'text-amber-500'
                : theme === 'system'
                  ? 'text-sky-600 dark:text-sky-400'
                  : 'text-amber-400'
            }`}
          />
        </span>
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={t('theme.selectorLabel')}
          className="absolute right-0 mt-1.5 z-50 min-w-[136px] bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-700/90 rounded-md shadow-xl overflow-hidden divide-y divide-slate-200/70 dark:divide-slate-800/60"
        >
          {THEME_OPTIONS.map((opt) => {
            const selected = opt.mode === theme;
            const ItemIcon = opt.Icon;
            return (
              <li key={opt.mode} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    setTheme(opt.mode);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs text-left whitespace-nowrap transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#F6821F]/15 text-[#B45309] dark:text-white font-semibold'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/70 font-medium'
                  }`}
                >
                  <ItemIcon className={`w-4 h-4 shrink-0 ${opt.iconClass}`} />
                  <span>{t(opt.labelKey)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
