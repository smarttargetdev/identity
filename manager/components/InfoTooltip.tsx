/**
 * File: InfoTooltip.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Tooltip informativo acessível com suporte a hover, foco e fixação por clique.
 * Version: 1.0.0
 * Created: 2026-11-24
 * Modified: 2026-11-24
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Info } from 'lucide-react';

export enum TooltipAlign {
  LEFT = 'left',
  RIGHT = 'right',
}

interface InfoTooltipLink {
  href: string;
  label: string;
}

interface InfoTooltipProps {
  text: string;
  align?: TooltipAlign;
  link?: InfoTooltipLink;
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({
  text,
  align = TooltipAlign.LEFT,
  link,
}) => {
  const [pinned, setPinned] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!pinned) return;
    const handleOutside = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setPinned(false);
      }
    };
    const handleEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setPinned(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [pinned]);

  return (
    <span ref={containerRef} className="relative inline-flex items-center group align-middle">
      <button
        type="button"
        onClick={(ev) => {
          ev.stopPropagation();
          setPinned((prev) => !prev);
        }}
        aria-label={text}
        aria-expanded={pinned}
        title={link ? `${text} (${link.href})` : text}
        className={`p-0.5 rounded transition-colors focus:outline-none ${
          pinned
            ? 'text-[#F6821F]'
            : 'text-slate-500 hover:text-[#F6821F] focus:text-[#F6821F]'
        }`}
      >
        <Info className="w-3.5 h-3.5 shrink-0" />
      </button>
      <span
        role="tooltip"
        className={`absolute top-full mt-1.5 z-40 w-64 sm:w-80 bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-700/90 text-[11px] font-sans font-normal text-slate-700 dark:text-slate-200 rounded-md px-3 py-2 shadow-xl leading-relaxed whitespace-normal transition-opacity duration-150 ${
          align === TooltipAlign.RIGHT ? 'right-0' : 'left-0'
        } ${
          pinned
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100'
        }`}
      >
        <span className="block">{text}</span>
        {link && (
          <a
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(ev) => ev.stopPropagation()}
            className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#F6821F] hover:text-[#ff983f] underline underline-offset-2 pointer-events-auto"
          >
            <span>{link.label}</span>
            <ExternalLink className="w-3 h-3 shrink-0" />
          </a>
        )}
      </span>
    </span>
  );
};
