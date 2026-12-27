/**
 * File: CloudflareStorageBindingsConfig.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Componente de configuração dos bindings Cloudflare D1 e Workers KV.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { Database } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip, TooltipAlign } from '../InfoTooltip';

interface CloudflareStorageBindingsConfigProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const CloudflareStorageBindingsConfig: React.FC<CloudflareStorageBindingsConfigProps> = ({
  draft,
  onChangeDraft,
}) => {
  const { t } = useLocale();

  return (
    <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <Database className="w-4 h-4 text-[#F6821F]" />
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-white">{t('settings.d1KvTitle')}</h2>
          <InfoTooltip text={t('settings.d1KvTooltip')} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-[#090D16]/60 border border-slate-800/80 rounded-md p-4 space-y-3">
          <div className="text-xs font-semibold text-white">{t('settings.d1CardTitle')}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center gap-1.5 mb-1.5">
                <label className="block text-xs font-medium text-slate-300">Binding</label>
                <InfoTooltip text={t('settings.d1BindingTooltip')} />
              </div>
              <input
                type="text"
                required
                value={draft.infraD1Binding}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    infraD1Binding: e.target.value.replace(/[^a-zA-Z0-9_]/g, ''),
                  })
                }
                placeholder="DB"
                className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
              />
            </div>
            <div>
              <div className="flex items-center gap-1.5 mb-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  {t('settings.dbName')}
                </label>
                <InfoTooltip text={t('settings.dbNameTooltip')} />
              </div>
              <input
                type="text"
                required
                value={draft.infraD1DatabaseName}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    infraD1DatabaseName: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                  })
                }
                placeholder="idp-d1"
                className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
              />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <label className="block text-xs font-medium text-slate-300">Database ID</label>
              <InfoTooltip text={t('settings.d1DatabaseIdTooltip')} />
            </div>
            <input
              type="text"
              required
              value={draft.infraD1DatabaseId}
              onChange={(e) =>
                onChangeDraft({
                  ...draft,
                  infraD1DatabaseId: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                })
              }
              placeholder="00000000-0000-0000-0000-000000000000"
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
            />
          </div>
        </div>

        <div className="bg-[#090D16]/60 border border-slate-800/80 rounded-md p-4 space-y-3">
          <div className="text-xs font-semibold text-white">Cloudflare Workers KV</div>
          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <label className="block text-xs font-medium text-slate-300">Binding</label>
              <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.kvBindingTooltip')} />
            </div>
            <input
              type="text"
              required
              value={draft.infraKvBinding}
              onChange={(e) =>
                onChangeDraft({
                  ...draft,
                  infraKvBinding: e.target.value.replace(/[^a-zA-Z0-9_]/g, ''),
                })
              }
              placeholder="IAM_KV"
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <label className="block text-xs font-medium text-slate-300">Namespace ID</label>
              <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.kvNamespaceIdTooltip')} />
            </div>
            <input
              type="text"
              required
              value={draft.infraKvNamespaceId}
              onChange={(e) =>
                onChangeDraft({
                  ...draft,
                  infraKvNamespaceId: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                })
              }
              placeholder="00000000000000000000000000000000"
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
