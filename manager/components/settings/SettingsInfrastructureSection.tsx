/**
 * File: SettingsInfrastructureSection.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Seção de configurações de infraestrutura Cloudflare Workers, D1, KV e pacote de deploy.
 * Version: 1.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { Database, FileCode2, Terminal } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip } from '../InfoTooltip';

interface SettingsInfrastructureSectionProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const SettingsInfrastructureSection: React.FC<SettingsInfrastructureSectionProps> = ({
  draft,
  onChangeDraft,
}) => {
  const { t } = useLocale();

  return (
    <>
      <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <Terminal className="w-4 h-4 text-[#F6821F]" />
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-white">{t('settings.workerWranglerTitle')}</h2>
            <InfoTooltip text={t('settings.workerWranglerTooltip')} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('settings.workerName')}
            </label>
            <input
              type="text"
              required
              value={draft.infraWorkerName}
              onChange={(e) =>
                onChangeDraft({
                  ...draft,
                  infraWorkerName: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                })
              }
              placeholder="idp-edge-worker"
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('settings.cfAccountId')}
            </label>
            <input
              type="text"
              value={draft.infraAccountId}
              onChange={(e) =>
                onChangeDraft({
                  ...draft,
                  infraAccountId: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                })
              }
              placeholder={t('settings.cfAccountPlaceholder')}
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('settings.compatDate')}
            </label>
            <input
              type="date"
              required
              value={draft.infraCompatibilityDate}
              onChange={(e) => onChangeDraft({ ...draft, infraCompatibilityDate: e.target.value })}
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('settings.compatFlags')}
            </label>
            <input
              type="text"
              required
              value={draft.infraCompatibilityFlags}
              onChange={(e) => onChangeDraft({ ...draft, infraCompatibilityFlags: e.target.value })}
              placeholder="nodejs_compat"
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('settings.workerJwtIssuer')}
            </label>
            <input
              type="text"
              value={draft.infraWorkerJwtIssuer}
              onChange={(e) => onChangeDraft({ ...draft, infraWorkerJwtIssuer: e.target.value })}
              placeholder={t('settings.globalDefaultPlaceholder', { issuer: draft.jwtIssuer })}
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('settings.customRoute')}
            </label>
            <input
              type="text"
              value={draft.infraCustomRoute}
              onChange={(e) => onChangeDraft({ ...draft, infraCustomRoute: e.target.value })}
              placeholder="iam.sua-empresa.com"
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800/80">
          <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.infraWorkersDev}
              onChange={(e) => onChangeDraft({ ...draft, infraWorkersDev: e.target.checked })}
              className="rounded border-slate-700 bg-[#090D16]"
            />
            <span>{t('settings.enableWorkersDev')}</span>
          </label>
        </div>
      </section>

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
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Binding</label>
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
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t('settings.dbName')}
                </label>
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
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Database ID</label>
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
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Binding</label>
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
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Namespace ID</label>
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

      <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <FileCode2 className="w-4 h-4 text-[#F6821F]" />
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-white">{t('settings.deployBundleTitle')}</h2>
            <InfoTooltip text={t('settings.deployBundleTooltip')} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('settings.bundleName')}
            </label>
            <input
              type="text"
              required
              value={draft.infraBundleFilename}
              onChange={(e) =>
                onChangeDraft({
                  ...draft,
                  infraBundleFilename: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                })
              }
              placeholder="idp-cloudflare-d1-bundle"
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('settings.wranglerEnv')}
            </label>
            <input
              type="text"
              value={draft.infraWranglerEnv}
              onChange={(e) =>
                onChangeDraft({
                  ...draft,
                  infraWranglerEnv: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                })
              }
              placeholder="production"
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800/80">
          <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.infraIncludeDeployScript}
              onChange={(e) => onChangeDraft({ ...draft, infraIncludeDeployScript: e.target.checked })}
              className="rounded border-slate-700 bg-[#090D16]"
            />
            <span>{t('settings.includeDeploySh')}</span>
          </label>
          <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.infraIncludeReadme}
              onChange={(e) => onChangeDraft({ ...draft, infraIncludeReadme: e.target.checked })}
              className="rounded border-slate-700 bg-[#090D16]"
            />
            <span>{t('settings.includeReadme')}</span>
          </label>
        </div>

        <div className="bg-[#090D16] border border-slate-800 rounded-md p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>{t('settings.wranglerPreview')}</span>
            <span>
              {t('settings.bundleFileLabel')}{' '}
              <strong className="text-slate-200">
                {draft.infraBundleFilename || 'idp-cloudflare-d1-bundle'}.zip
              </strong>
            </span>
          </div>
          <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto leading-relaxed">
{`name = "${draft.infraWorkerName || 'idp-edge-worker'}"
compatibility_date = "${draft.infraCompatibilityDate || '2026-03-01'}"
${draft.infraAccountId ? `account_id = "${draft.infraAccountId}"\n` : ''}[[d1_databases]] -> binding="${draft.infraD1Binding || 'DB'}", database_name="${draft.infraD1DatabaseName || 'idp-d1'}"
[[kv_namespaces]] -> binding="${draft.infraKvBinding || 'IAM_KV'}", id="${draft.infraKvNamespaceId || '00000000000000000000000000000000'}"
[vars] -> IAM_JWT_ISSUER="${draft.infraWorkerJwtIssuer || draft.jwtIssuer}" · DEFAULT_EDGE_CACHE_TTL="${draft.defaultEdgeCacheTtl}"
$ npx wrangler d1 execute ${draft.infraD1DatabaseName || 'idp-d1'} --remote --file=./schema.d1.sql${draft.infraWranglerEnv ? ` --env ${draft.infraWranglerEnv}` : ''} && npx wrangler deploy${draft.infraWranglerEnv ? ` --env ${draft.infraWranglerEnv}` : ''}`}
          </pre>
        </div>
      </section>
    </>
  );
};
