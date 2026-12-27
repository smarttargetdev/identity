/**
 * File: DeployBundleConfig.tsx
 * Kind: TypeScript React
 * Container: /manager/components/settings
 * Summary: Componente de configuração do pacote de deploy Wrangler, scripts auxiliares e pré-visualização gerada.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React from 'react';
import { FileCode2 } from 'lucide-react';
import { useLocale } from '../../hooks/UseLocale';
import type { PlatformSystemSettings } from '../../domains/Identity';
import { InfoTooltip, TooltipAlign } from '../InfoTooltip';

interface DeployBundleConfigProps {
  draft: PlatformSystemSettings;
  onChangeDraft: (next: PlatformSystemSettings) => void;
}

export const DeployBundleConfig: React.FC<DeployBundleConfigProps> = ({
  draft,
  onChangeDraft,
}) => {
  const { t } = useLocale();

  return (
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
          <div className="flex items-center gap-1.5 mb-1.5">
            <label className="block text-xs font-medium text-slate-300">
              {t('settings.bundleName')}
            </label>
            <InfoTooltip text={t('settings.bundleNameTooltip')} />
          </div>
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
          <div className="flex items-center gap-1.5 mb-1.5">
            <label className="block text-xs font-medium text-slate-300">
              {t('settings.wranglerEnv')}
            </label>
            <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.wranglerEnvTooltip')} />
          </div>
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
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.infraIncludeDeployScript}
              onChange={(e) => onChangeDraft({ ...draft, infraIncludeDeployScript: e.target.checked })}
              className="rounded border-slate-700 bg-[#090D16]"
            />
            <span>{t('settings.includeDeploySh')}</span>
          </label>
          <InfoTooltip text={t('settings.includeDeployShTooltip')} />
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.infraIncludeReadme}
              onChange={(e) => onChangeDraft({ ...draft, infraIncludeReadme: e.target.checked })}
              className="rounded border-slate-700 bg-[#090D16]"
            />
            <span>{t('settings.includeReadme')}</span>
          </label>
          <InfoTooltip align={TooltipAlign.RIGHT} text={t('settings.includeReadmeTooltip')} />
        </div>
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
  );
};
