/**
 * File: SidebarCollapsedTooltip.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Tooltip flutuante via Portal para ícones de menu e submenus quando a barra lateral está colapsada, evitando recorte por overflow de rolagem.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface SidebarCollapsedTooltipProps {
  label: string;
  groupLabel?: string;
  enabled: boolean;
  fullWidth?: boolean;
  children: React.ReactNode;
}

export const SidebarCollapsedTooltip: React.FC<SidebarCollapsedTooltipProps> = ({
  label,
  groupLabel,
  enabled,
  fullWidth = true,
  children,
}) => {
  const triggerRef = useRef<HTMLSpanElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  const showTooltip = () => {
    if (!enabled || !triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const clampedTop = Math.max(24, Math.min(window.innerHeight - 24, rect.top + rect.height / 2));
    setCoords({
      top: clampedTop,
      left: rect.right + 8,
    });
  };

  const hideTooltip = () => {
    setCoords(null);
  };

  useEffect(() => {
    if (!enabled) {
      setCoords(null);
      return;
    }
    if (!coords) return;

    const handleScrollOrResize = () => {
      setCoords(null);
    };

    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [enabled, coords]);

  if (!enabled) {
    return <>{children}</>;
  }

  return (
    <span
      ref={triggerRef}
      onMouseEnter={showTooltip}
      onMouseLeave={hideTooltip}
      onFocus={showTooltip}
      onBlur={hideTooltip}
      className={fullWidth ? 'flex w-full' : 'inline-flex'}
    >
      {children}
      {coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <span
            role="tooltip"
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
            className="fixed -translate-y-1/2 z-[90] pointer-events-none rounded-md bg-[#090D16] border border-slate-700/90 px-2.5 py-1.5 shadow-xl whitespace-nowrap flex flex-col gap-0.5 text-left"
          >
            {groupLabel && (
              <span className="text-[10px] leading-tight text-slate-400 font-normal">
                {groupLabel}
              </span>
            )}
            <span className="text-xs leading-tight text-white font-medium">
              {label}
            </span>
          </span>,
          document.body
        )}
    </span>
  );
};
