/**
 * File: WorkspaceConfirmModal.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Modal obrigatório de confirmação explícita do usuário antes de criar, modificar, enviar ou excluir recursos no Google Workspace.
 * Version: 1.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { AlertTriangle, ShieldAlert, X } from 'lucide-react';
import { useLocale } from '../hooks/UseLocale';

export interface WorkspaceConfirmDetail {
  label: string;
  value: string;
}

export interface WorkspaceConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  details?: WorkspaceConfirmDetail[];
  onConfirm: () => Promise<void>;
}

interface WorkspaceConfirmModalProps {
  request: WorkspaceConfirmRequest | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const WorkspaceConfirmModal: React.FC<WorkspaceConfirmModalProps> = ({
  request,
  busy,
  onCancel,
  onConfirm,
}) => {
  const { t } = useLocale();
  if (!request) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="workspace-confirm-title"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="max-w-lg w-full bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-lg p-6 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start gap-2.5">
            {request.destructive ? (
              <AlertTriangle className="w-5 h-5 text-red-500 dark:text-red-400 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-[#F6821F] shrink-0 mt-0.5" />
            )}
            <div>
              <h3
                id="workspace-confirm-title"
                className="font-display text-base font-semibold text-slate-900 dark:text-white"
              >
                {request.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                {request.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label={t('workspace.cancel')}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {request.details && request.details.length > 0 && (
          <div className="rounded-md bg-slate-50 dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800/80">
            {request.details.map((item) => (
              <div key={item.label} className="px-3 py-2 flex items-start justify-between gap-3 text-xs">
                <span className="text-slate-500 dark:text-slate-400 shrink-0">{item.label}</span>
                <span className="font-mono text-slate-800 dark:text-slate-200 text-right break-all line-clamp-3">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md transition-colors disabled:opacity-50"
          >
            {t('workspace.cancel')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors disabled:opacity-50 ${
              request.destructive
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-[#F6821F] hover:bg-[#e27316] text-slate-950'
            }`}
          >
            {busy ? t('workspace.executing') : request.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
