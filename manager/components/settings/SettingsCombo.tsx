/**
 * File: SettingsCombo.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Componente combo compacto reutilizável para seletores tipados de configurações.
 * Version: 1.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export enum ComboMenuAlign {
  LEFT = 'left',
  RIGHT = 'right',
}

interface CompactComboProps<T extends string | number> {
  id: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  menuAlign?: ComboMenuAlign;
  menuMinWidthClass?: string;
  centerValue?: boolean;
}

export function CompactCombo<T extends string | number>({
  id,
  value,
  options,
  onChange,
  menuAlign = ComboMenuAlign.RIGHT,
  menuMinWidthClass = 'min-w-[156px]',
  centerValue = false,
}: CompactComboProps<T>) {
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
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-1.5 bg-[#090D16] border border-slate-700 hover:border-slate-500 rounded-md px-3 py-2 text-xs font-mono text-white transition-colors"
      >
        <span className={`flex-1 ${centerValue ? 'text-center' : 'text-left'}`}>{String(value)}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-labelledby={id}
          className={`absolute ${
            menuAlign === ComboMenuAlign.LEFT ? 'left-0' : 'right-0'
          } mt-1.5 z-40 ${menuMinWidthClass} bg-[#090D16] border border-slate-700/90 rounded-md shadow-xl overflow-hidden divide-y divide-slate-800/60`}
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <li key={String(opt.value)} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-xs font-mono text-left whitespace-nowrap transition-colors ${
                    selected
                      ? 'bg-[#F6821F]/15 text-white'
                      : 'text-slate-200 hover:bg-slate-800/70'
                  }`}
                >
                  <span>{opt.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
