/**
 * File: IdpAndOAuthSandbox.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Gestão de provedores de identidade federados OIDC/SAML e sandbox interativo OAuth 2.0 + PKCE.
 * Version: 1.0.0
 * Created: 2026-11-24
 * Modified: 2026-11-24
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useState } from 'react';
import { Globe, Play, CheckCircle2, KeyRound, Save, X, SlidersHorizontal } from 'lucide-react';
import { gqlRequest } from '../libraries/GraphqlClient';
import { InfoTooltip, TooltipAlign } from './InfoTooltip';
import { useLocale } from '../hooks/UseLocale';
import { ToastVariant } from './DashboardLayout';
import {
  getIdentityProviderClientConsoleUrl,
  getIdentityProviderFullName,
  getIdentityProviderProtocolLabel,
  MfaChallengeMethod,
  sortIdentityProviders,
  type IamSystem,
  type IdentityProvider,
} from '../domains/Identity';

interface IdpAndOAuthSandboxProps {
  token: string;
  canWriteSystems?: boolean;
  onNotify: (msg: string, variant?: ToastVariant) => void;
}

const IDP_QUERY = `
  query IdpAndSystems {
    identityProviders {
      id
      name
      fullName
      providerType
      issuerUrl
      authUrl
      tokenUrl
      userinfoUrl
      clientId
      scopes
      simulationMode
      enabled
      updatedAt
    }
    systems {
      id
      name
      slug
      clientId
      redirectUris
      jwtTtlSeconds
      signingAlg
      requireMfa
    }
  }
`;

export const IdpAndOAuthSandbox: React.FC<IdpAndOAuthSandboxProps> = ({
  token,
  canWriteSystems = false,
  onNotify,
}) => {
  const { t } = useLocale();
  const [idps, setIdps] = useState<IdentityProvider[]>([]);
  const [systems, setSystems] = useState<IamSystem[]>([]);
  const [editingIdp, setEditingIdp] = useState<IdentityProvider | null>(null);

  // OAuth 2.0 + PKCE Sandbox State
  const [sandboxClientId, setSandboxClientId] = useState('secure-identity');
  const [sandboxEmail, setSandboxEmail] = useState('administrator@smarttarget.com.br');
  const [sandboxPassword, setSandboxPassword] = useState('Vektor@2026!');
  const [pkceVerifier, setPkceVerifier] = useState('idp_pkce_verifier_demo_99123');
  const [authCode, setAuthCode] = useState('');
  const [sandboxMfaToken, setSandboxMfaToken] = useState('');
  const [sandboxMfaCode, setSandboxMfaCode] = useState('');
  const [issuedAccessToken, setIssuedAccessToken] = useState('');
  const [decodedResult, setDecodedResult] = useState<Record<string, unknown> | null>(null);

  const loadIdps = async () => {
    try {
      const { data } = await gqlRequest<{ identityProviders: IdentityProvider[]; systems: IamSystem[] }>({
        token,
        query: IDP_QUERY,
        operationName: 'IdpAndSystems',
      });
      setIdps(sortIdentityProviders(data.identityProviders));
      setSystems(data.systems);
      if (data.systems[0]) setSandboxClientId(data.systems[0].clientId);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('idp.errLoad'));
    }
  };

  useEffect(() => {
    void loadIdps();
  }, [token]);

  const handleSaveIdp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingIdp) return;
    try {
      await gqlRequest({
        token,
        operationName: 'UpdateIdp',
        query: `
          mutation UpdateIdp($id: ID!, $input: IdpUpdateInput!) {
            updateIdentityProvider(id: $id, input: $input) { id name fullName enabled }
          }
        `,
        variables: {
          id: editingIdp.id,
          input: {
            name: editingIdp.name,
            fullName: editingIdp.fullName,
            issuerUrl: editingIdp.issuerUrl,
            authUrl: editingIdp.authUrl,
            tokenUrl: editingIdp.tokenUrl,
            userinfoUrl: editingIdp.userinfoUrl,
            clientId: editingIdp.clientId,
            scopes: editingIdp.scopes,
            simulationMode: editingIdp.simulationMode,
            enabled: editingIdp.enabled,
          },
        },
      });
      onNotify(t('idp.notifyUpdated', { name: editingIdp.name }));
      setEditingIdp(null);
      await loadIdps();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('idp.errUpdate'));
    }
  };

  const computeS256Challenge = async (verifier: string): Promise<string> => {
    const data = new TextEncoder().encode(verifier);
    const hash = await crypto.subtle.digest('SHA-256', data);
    const bytes = Array.from(new Uint8Array(hash));
    const base64 = btoa(String.fromCharCode(...bytes));
    return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };

  const handleStep1Authorize = async () => {
    try {
      const challenge = await computeS256Challenge(pkceVerifier);
      const res = await fetch('/api/oauth/authorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: sandboxClientId,
          codeChallenge: challenge,
          codeChallengeMethod: 'S256',
          email: sandboxEmail,
          password: sandboxPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro em /api/oauth/authorize');
      setAuthCode(data.code);
      if (data.requiresMfa) {
        setSandboxMfaToken(data.mfaToken);
        onNotify(t('idp.notifyMfaPending'));
      } else {
        setSandboxMfaToken('');
        onNotify(t('idp.notifyCodeIssued'));
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('idp.errStep1'));
    }
  };

  const handleSandboxVerifyMfa = async () => {
    try {
      const res = await fetch('/api/auth/mfa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mfaToken: sandboxMfaToken,
          method: MfaChallengeMethod.TOTP,
          code: sandboxMfaCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('login.errMfaInvalid'));
      setSandboxMfaToken('');
      setSandboxMfaCode('');
      onNotify(t('idp.notifyMfaDone'));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('idp.errMfaSandbox'));
    }
  };

  const handleStep2ExchangeToken = async () => {
    try {
      const res = await fetch('/api/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'authorization_code',
          code: authCode,
          client_id: sandboxClientId,
          code_verifier: pkceVerifier,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error_description || data.error || t('idp.errTokenExchange'));
      setIssuedAccessToken(data.access_token);

      const decRes = await fetch('/api/auth/decode-jwt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: data.access_token }),
      });
      const decData = await decRes.json();
      setDecodedResult(decData);
      onNotify(t('idp.notifyJwtIssued'));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('idp.errTokenExchange'));
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex items-center gap-2">
        <h1 className="font-display text-xl font-semibold text-white">{t('idp.title')}</h1>
        <InfoTooltip text={t('idp.tooltip')} />
      </div>

      {/* Identity Providers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {sortIdentityProviders(idps).map((idp) => {
          const fullName = idp.fullName || getIdentityProviderFullName(idp.providerType, idp.name);
          const protocolLabel = getIdentityProviderProtocolLabel(idp.providerType);
          const statusLabel = !idp.enabled
            ? t('idp.statusDisabled')
            : idp.simulationMode
              ? t('idp.statusSimulated')
              : t('idp.statusEnabled');
          const statusColor = !idp.enabled
            ? 'text-slate-500'
            : idp.simulationMode
              ? 'text-blue-400'
              : 'text-emerald-400';
          return (
          <div key={idp.id} className="bg-[#111827] border border-slate-800/90 rounded-lg p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Globe className={`w-4 h-4 shrink-0 mt-0.5 ${statusColor}`} />
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-white truncate" title={fullName}>
                      {idp.name}
                    </span>
                    <InfoTooltip text={fullName} />
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {protocolLabel}
                  </div>
                  <div className={`text-[10px] font-medium truncate ${statusColor}`}>
                    {statusLabel}
                  </div>
                </div>
              </div>
              {canWriteSystems && (
                <button
                  type="button"
                  onClick={() => setEditingIdp({ ...idp })}
                  className="flex items-center gap-1.5 px-2.5 py-1 text-xs bg-[#090D16] border border-slate-700 hover:border-slate-500 text-slate-200 rounded transition-colors"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>{t('idp.configure')}</span>
                </button>
              )}
            </div>
            <div className="text-[11px] font-mono text-slate-400 space-y-1 pt-2 border-t border-slate-800/70 truncate">
              <div className="truncate">{t('idp.issuerLabel')}: {idp.issuerUrl}</div>
              <div className="truncate">Client ID: {idp.clientId || t('idp.notSet')}</div>
              <div className="truncate">{t('idp.scopesLabel')}: {idp.scopes}</div>
            </div>
          </div>
          );
        })}
      </div>

      {/* Live OAuth 2.0 + PKCE Sandbox */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#F6821F]" />
            <h2 className="text-sm font-semibold text-white">
              {t('idp.sandboxTitle')}
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-400">/.well-known/jwks.json</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 space-y-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">{t('idp.systemClientLabel')}</label>
              <select
                value={sandboxClientId}
                onChange={(e) => setSandboxClientId(e.target.value)}
                className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs font-mono text-white"
              >
                {systems.map((s) => (
                  <option key={s.id} value={s.clientId}>
                    {s.name} ({s.clientId})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t('idp.userLabel')}</label>
                <input
                  type="email"
                  value={sandboxEmail}
                  onChange={(e) => setSandboxEmail(e.target.value)}
                  className="w-full bg-[#090D16] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t('idp.passwordLabel')}</label>
                <input
                  type="password"
                  value={sandboxPassword}
                  onChange={(e) => setSandboxPassword(e.target.value)}
                  className="w-full bg-[#090D16] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">PKCE code_verifier</label>
              <input
                type="text"
                value={pkceVerifier}
                onChange={(e) => setPkceVerifier(e.target.value)}
                className="w-full bg-[#090D16] border border-slate-700 rounded px-2.5 py-1.5 text-xs font-mono text-white"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={handleStep1Authorize}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded"
              >
                <Play className="w-3 h-3" />
                <span>{t('idp.step1Btn')}</span>
              </button>
              <button
                type="button"
                disabled={!authCode}
                onClick={handleStep2ExchangeToken}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#F6821F] disabled:opacity-40 text-slate-950 rounded"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t('idp.step2Btn')}</span>
              </button>
            </div>

            {sandboxMfaToken && (
              <div className="p-3 rounded bg-amber-950/30 border border-amber-700/60 space-y-2">
                <div className="text-xs text-amber-300">{t('idp.mfaPrompt')}</div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={sandboxMfaCode}
                    onChange={(e) => setSandboxMfaCode(e.target.value)}
                    placeholder={t('idp.totpPlaceholder')}
                    className="flex-1 bg-[#090D16] border border-slate-700 rounded px-2.5 py-1 text-xs font-mono text-white"
                  />
                  <button
                    type="button"
                    onClick={handleSandboxVerifyMfa}
                    className="px-3 py-1 text-xs font-semibold bg-amber-500 text-slate-950 rounded"
                  >
                    {t('idp.validateBtn')}
                  </button>
                </div>
              </div>
            )}

            {authCode && (
              <div className="text-[11px] font-mono text-slate-400 break-all bg-[#090D16] p-2.5 rounded border border-slate-800">
                code: {authCode}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 flex flex-col space-y-3">
            <div className="text-xs font-medium text-slate-300">{t('idp.decodedTitle')}</div>
            {decodedResult ? (
              <div className="flex-1 flex flex-col space-y-2.5">
                <div className="bg-[#090D16] border border-slate-800 rounded p-2.5 text-[11px] font-mono text-slate-400 break-all max-h-20 overflow-y-auto">
                  {issuedAccessToken}
                </div>
                <pre className="flex-1 bg-[#090D16] border border-slate-800 rounded p-3 text-[11px] font-mono text-emerald-300 overflow-x-auto max-h-64">
                  {JSON.stringify(decodedResult, null, 2)}
                </pre>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center bg-[#090D16] border border-slate-800 rounded p-8 text-center text-xs text-slate-500">
                {t('idp.emptySandboxHint')}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Configure IdP Modal Popup */}
      {editingIdp && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-2xl w-full bg-[#111827] border border-slate-700 rounded-lg p-6 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  {t('idp.modalTitle', { name: editingIdp.name })}
                </h3>
                <p className="text-xs font-mono text-slate-400 mt-0.5">{editingIdp.providerType}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingIdp(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveIdp} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1">
                    <span>{t('idp.displayNameLabel')}</span>
                    <InfoTooltip text={t('idp.displayNameTooltip')} />
                  </label>
                  <input
                    type="text"
                    required
                    value={editingIdp.name}
                    onChange={(e) => setEditingIdp({ ...editingIdp, name: e.target.value })}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1">
                    <span>{t('idp.fullNameLabel')}</span>
                    <InfoTooltip align={TooltipAlign.RIGHT} text={t('idp.fullNameTooltip')} />
                  </label>
                  <input
                    type="text"
                    required
                    value={editingIdp.fullName}
                    onChange={(e) => setEditingIdp({ ...editingIdp, fullName: e.target.value })}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1">
                    <span>Client ID</span>
                    {(() => {
                      const consoleUrl = getIdentityProviderClientConsoleUrl(editingIdp.providerType);
                      return (
                        <InfoTooltip
                          text={
                            consoleUrl
                              ? t('idp.clientIdTooltip')
                              : `${t('idp.clientIdTooltip')} ${t('idp.clientIdEnterpriseHint')}`
                          }
                          link={
                            consoleUrl
                              ? {
                                  href: consoleUrl,
                                  label: t('idp.clientIdConsoleLink', { provider: editingIdp.name }),
                                }
                              : undefined
                          }
                        />
                      );
                    })()}
                  </label>
                  <input
                    type="text"
                    value={editingIdp.clientId}
                    onChange={(e) => setEditingIdp({ ...editingIdp, clientId: e.target.value })}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1">
                    <span>Issuer URL</span>
                    <InfoTooltip align={TooltipAlign.RIGHT} text={t('idp.issuerUrlTooltip')} />
                  </label>
                  <input
                    type="text"
                    value={editingIdp.issuerUrl}
                    onChange={(e) => setEditingIdp({ ...editingIdp, issuerUrl: e.target.value })}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1">
                    <span>Authorization URL</span>
                    <InfoTooltip text={t('idp.authUrlTooltip')} />
                  </label>
                  <input
                    type="text"
                    value={editingIdp.authUrl}
                    onChange={(e) => setEditingIdp({ ...editingIdp, authUrl: e.target.value })}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1">
                    <span>Token URL</span>
                    <InfoTooltip align={TooltipAlign.RIGHT} text={t('idp.tokenUrlTooltip')} />
                  </label>
                  <input
                    type="text"
                    value={editingIdp.tokenUrl}
                    onChange={(e) => setEditingIdp({ ...editingIdp, tokenUrl: e.target.value })}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1">
                    <span>UserInfo URL</span>
                    <InfoTooltip text={t('idp.userinfoUrlTooltip')} />
                  </label>
                  <input
                    type="text"
                    value={editingIdp.userinfoUrl}
                    onChange={(e) => setEditingIdp({ ...editingIdp, userinfoUrl: e.target.value })}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1">
                  <span>{t('idp.scopesInputLabel')}</span>
                  <InfoTooltip text={t('idp.scopesTooltip')} />
                </label>
                <input
                  type="text"
                  value={editingIdp.scopes}
                  onChange={(e) => setEditingIdp({ ...editingIdp, scopes: e.target.value })}
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                />
              </div>

              <div className="flex items-center gap-6 flex-nowrap pt-2 border-t border-slate-800 text-xs text-slate-300">
                <label className="inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={editingIdp.enabled}
                    onChange={(e) => setEditingIdp({ ...editingIdp, enabled: e.target.checked })}
                    className="rounded border-slate-700 bg-[#090D16]"
                  />
                  <span>{t('idp.providerEnabledCheck')}</span>
                  <InfoTooltip text={t('idp.enabledTooltip')} />
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={editingIdp.simulationMode}
                    onChange={(e) => setEditingIdp({ ...editingIdp, simulationMode: e.target.checked })}
                    className="rounded border-slate-700 bg-[#090D16]"
                  />
                  <span>{t('idp.simModeCheck')}</span>
                  <InfoTooltip text={t('idp.simulatedTooltip')} />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingIdp(null)}
                  className="px-4 py-2 text-xs text-slate-300 border border-slate-700 rounded-md"
                >
                  {t('idp.cancel')}
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{t('idp.save')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
