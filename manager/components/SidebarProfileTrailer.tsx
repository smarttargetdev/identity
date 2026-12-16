/**
 * File: SidebarProfileTrailer.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Componente de rodapé da barra lateral com ícone de perfil à esquerda, dados empilhados (nome em negrito, login e e-mail em linhas separadas em cinza menor, sistema · função em Courier New) e tooltip quando colapsado.
 * Version: 1.0.1
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { UserCircle2 } from 'lucide-react';
import type { AuthSessionState } from '../domains/Identity';

export interface ProfileIdentityStackProps {
  displayName: string;
  loginIdentifier: string;
  email: string;
  systemAndRole: string;
  alwaysDarkSurface?: boolean;
}

export const ProfileIdentityStack: React.FC<ProfileIdentityStackProps> = ({
  displayName,
  loginIdentifier,
  email,
  systemAndRole,
  alwaysDarkSurface = false,
}) => {
  const primaryToneClass = alwaysDarkSurface ? 'text-white' : 'text-slate-900 dark:text-white';
  const mutedToneClass = alwaysDarkSurface ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400';

  return (
    <div className="min-w-0 flex-1 flex flex-col gap-0.5 text-left">
      <span className={`text-xs font-bold truncate ${primaryToneClass}`}>
        {displayName}
      </span>
      <span className={`text-[11px] font-normal leading-tight truncate ${primaryToneClass}`}>
        {loginIdentifier}
      </span>
      <span className={`text-[9.5px] leading-tight truncate ${mutedToneClass}`}>
        {email}
      </span>
      <span
        className={`text-[9px] leading-tight font-['Courier_New',Courier,monospace] truncate ${mutedToneClass}`}
      >
        {systemAndRole}
      </span>
    </div>
  );
};

export interface SidebarProfileTrailerProps {
  user: AuthSessionState['user'];
  systemSlug: string;
  collapsed: boolean;
  isActive: boolean;
  profileLabel: string;
  onSelectProfile: () => void;
}

export const SidebarProfileTrailer: React.FC<SidebarProfileTrailerProps> = ({
  user,
  systemSlug,
  collapsed,
  isActive,
  profileLabel,
  onSelectProfile,
}) => {
  const loginIdentifier = user.loginIdentifier || user.email.split('@')[0] || user.email;
  const systemAndRole = `${systemSlug} · ${user.roles.join(', ') || 'member'}`;

  const iconBoxClass = `w-8 h-8 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
    isActive
      ? 'bg-[#F6821F]/15 border-[#F6821F]/50 text-[#F6821F]'
      : 'bg-slate-100 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700/80 text-slate-600 dark:text-slate-300'
  }`;

  if (collapsed) {
    return (
      <div className="relative group px-2.5 py-2.5 border-t border-slate-200 dark:border-slate-800/80 shrink-0 flex items-center justify-start">
        <button
          type="button"
          onClick={onSelectProfile}
          aria-label={`${profileLabel} — ${user.displayName}`}
          aria-describedby="sidebar-profile-tooltip"
          className={`w-full flex items-center justify-start px-1.5 py-1.5 rounded-md cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
            isActive
              ? 'bg-[#F6821F]/15 border border-[#F6821F]/40 text-[#B45309] dark:text-white'
              : 'border border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/40'
          }`}
        >
          <div className={iconBoxClass}>
            <UserCircle2 className="w-4 h-4 shrink-0" />
          </div>
        </button>

        <div
          id="sidebar-profile-tooltip"
          role="tooltip"
          className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute left-full bottom-1.5 ml-2 z-50 w-64 max-w-[calc(100vw-5.5rem)] rounded-md bg-[#090D16] border border-slate-700/90 px-3 py-2.5 shadow-xl text-left"
        >
          <ProfileIdentityStack
            displayName={user.displayName}
            loginIdentifier={loginIdentifier}
            email={user.email}
            systemAndRole={systemAndRole}
            alwaysDarkSurface
          />
        </div>
      </div>
    );
  }

  return (
    <div className="p-2.5 border-t border-slate-200 dark:border-slate-800/80 shrink-0">
      <button
        type="button"
        onClick={onSelectProfile}
        aria-label={profileLabel}
        title={profileLabel}
        className={`w-full flex items-center justify-start gap-2.5 px-2 py-2 rounded-md text-left cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6821F]/60 ${
          isActive
            ? 'bg-[#F6821F]/15 border border-[#F6821F]/40'
            : 'border border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/40'
        }`}
      >
        <div className={iconBoxClass}>
          <UserCircle2 className="w-4 h-4 shrink-0" />
        </div>
        <ProfileIdentityStack
          displayName={user.displayName}
          loginIdentifier={loginIdentifier}
          email={user.email}
          systemAndRole={systemAndRole}
        />
      </button>
    </div>
  );
};
