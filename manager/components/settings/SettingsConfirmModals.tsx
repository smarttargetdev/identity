/**
 * File: SettingsConfirmModals.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Modais de confirmação para transição ao ambiente de Produção e restauração dos padrões de fábrica.
 * Version: 1.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import { ExecutionEnvironment } from '../../domains/Identity';

interface SettingsConfirmModalsProps {
  confirmProdModal: boolean;
  confirmResetModal: boolean;
  saving: boolean;
  onCloseProdModal: () => void;
  onConfirmProdSave: () => void;
  onCloseResetModal: () => void;
  onConfirmReset: () => void;
}

export const SettingsConfirmModals: React.FC<SettingsConfirmModalsProps> = ({
  confirmProdModal,
  confirmResetModal,
  saving,
  onCloseProdModal,
  onConfirmProdSave,
  onCloseResetModal,
  onConfirmReset,
}) => {
  const { t, formatEnvironment } = useLocale();

  return (
    <>
      {confirmProdModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#111827] border border-amber-600/60 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-amber-400">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <h3 className="font-display text-base font-semibold text-white">
                  {t('settings.confirmProdTitle')}
                </h3>
              </div>
              <button
                type="button"
                onClick={onCloseProdModal}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('settings.confirmProdBody1')}{' '}
              <strong className="text-white">{formatEnvironment(ExecutionEnvironment.PRODUCTION)}</strong>,{' '}
              {t('settings.confirmProdBody2')}{' '}
              <strong className="text-white">{t('settings.demoAccountsLabel')}</strong>{' '}
              {t('settings.confirmProdBody3')}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onCloseProdModal}
                className="px-4 py-2 text-xs text-slate-300 border border-slate-700 rounded-md"
              >
                {t('settings.cancel')}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={onConfirmProdSave}
                className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
              >
                {saving ? t('settings.applying') : t('settings.confirmProdBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmResetModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-base font-semibold text-white">
                {t('settings.confirmResetTitle')}
              </h3>
              <button
                type="button"
                onClick={onCloseResetModal}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('settings.confirmResetBody1')}{' '}
              <strong className="text-white">{formatEnvironment(ExecutionEnvironment.DEVELOPMENT)}</strong>.{' '}
              {t('settings.confirmResetBody2')}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onCloseResetModal}
                className="px-4 py-2 text-xs text-slate-300 border border-slate-700 rounded-md"
              >
                {t('settings.cancel')}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={onConfirmReset}
                className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
              >
                {saving ? t('settings.restoring') : t('settings.confirmResetBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
