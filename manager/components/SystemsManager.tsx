/**
 * File: SystemsManager.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: CRUD administrativo de sistemas clientes OAuth/OIDC, segredos, TTL e políticas de cache/2FA.
 * Version: 1.0.0
 * Created: 2026-11-24
 * Modified: 2026-11-24
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, Key, ShieldCheck, X, Link2 } from 'lucide-react';
import { gqlRequest } from '../libraries/GraphqlClient';
import { useLocale } from '../hooks/UseLocale';
import { InfoTooltip } from './InfoTooltip';
import { ToastVariant } from './DashboardLayout';
import {
  getIdentityProviderFullName,
  IdentifierSeparator,
  IdentityProviderType,
  SigningAlgorithm,
  SystemStatus,
  type IamSystem,
} from '../domains/Identity';

interface IdentifierConfig {
  systemIdPrefix: string;
  clientIdPrefix: string;
  normalizeIdentifiers: boolean;
  systemIdSeparator: IdentifierSeparator;
  clientIdSeparator: IdentifierSeparator;
}

interface SystemsManagerProps {
  token: string;
  canWriteSystems?: boolean;
  identifierConfig?: IdentifierConfig;
  onNotify: (msg: string, variant?: ToastVariant) => void;
  onOpenPlatformSettings?: () => void;
  onSystemsChanged: () => void;
}

const SYSTEMS_QUERY = `
  query AdminSystemsList {
    systems {
      id
      name
      slug
      description
      clientId
      redirectUris
      allowedGrants
      allowedIdps
      jwtTtlSeconds
      signingAlg
      requireMfa
      allowedMfaMethods
      passwordMinLength
      edgeCacheTtl
      policyVersion
      privacyPolicyVersion
      status
      userCount
      updatedAt
    }
  }
`;

export const SystemsManager: React.FC<SystemsManagerProps> = ({
  token,
  canWriteSystems = false,
  identifierConfig = {
    systemIdPrefix: 'system',
    clientIdPrefix: 'client',
    normalizeIdentifiers: true,
    systemIdSeparator: IdentifierSeparator.HYPHEN,
    clientIdSeparator: IdentifierSeparator.UNDERSCORE,
  },
  onNotify,
  onOpenPlatformSettings,
  onSystemsChanged,
}) => {
  const { t } = useLocale();
  const [systems, setSystems] = useState<IamSystem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<IamSystem | null>(null);
  const [creating, setCreating] = useState(false);
  const [rotatedSecret, setRotatedSecret] = useState<{ clientId: string; newClientSecret: string } | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [redirectUrisText, setRedirectUrisText] = useState('http://localhost:3000/oauth/sandbox');
  const [jwtTtlSeconds, setJwtTtlSeconds] = useState(3600);
  const [signingAlg, setSigningAlg] = useState<SigningAlgorithm>(SigningAlgorithm.RS256);
  const [requireMfa, setRequireMfa] = useState(false);
  const [edgeCacheTtl, setEdgeCacheTtl] = useState(120);
  const [privacyPolicyVersion, setPrivacyPolicyVersion] = useState('2026.1');
  const [allowedIdps, setAllowedIdps] = useState<string[]>([
    IdentityProviderType.GOOGLE,
    IdentityProviderType.GITHUB,
    IdentityProviderType.ENTERPRISE,
  ]);
  const [status, setStatus] = useState<SystemStatus>(SystemStatus.ACTIVE);

  const fetchSystems = async () => {
    setLoading(true);
    try {
      const { data } = await gqlRequest<{ systems: IamSystem[] }>({
        token,
        query: SYSTEMS_QUERY,
        operationName: 'AdminSystemsList',
      });
      setSystems(data.systems);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('systems.errList'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchSystems();
  }, [token]);

  const openCreateModal = () => {
    setEditing(null);
    setCreating(true);
    setName('');
    setSlug('');
    setDescription('');
    setRedirectUrisText('http://localhost:3000/oauth/sandbox');
    setJwtTtlSeconds(3600);
    setSigningAlg(SigningAlgorithm.RS256);
    setRequireMfa(false);
    setEdgeCacheTtl(120);
    setPrivacyPolicyVersion('2026.1');
    setAllowedIdps([
      IdentityProviderType.GOOGLE,
      IdentityProviderType.GITHUB,
      IdentityProviderType.ENTERPRISE,
      IdentityProviderType.MICROSOFT,
    ]);
    setStatus(SystemStatus.ACTIVE);
  };

  const openEditModal = (sys: IamSystem) => {
    setCreating(false);
    setEditing(sys);
    setName(sys.name);
    setSlug(sys.slug);
    setDescription(sys.description);
    setRedirectUrisText(sys.redirectUris.join('\n'));
    setJwtTtlSeconds(sys.jwtTtlSeconds);
    setSigningAlg(sys.signingAlg);
    setRequireMfa(sys.requireMfa);
    setEdgeCacheTtl(sys.edgeCacheTtl);
    setPrivacyPolicyVersion(sys.privacyPolicyVersion);
    setAllowedIdps(sys.allowedIdps);
    setStatus(sys.status);
  };

  const sysSep =
    identifierConfig.systemIdSeparator === IdentifierSeparator.HYPHEN
      ? IdentifierSeparator.HYPHEN
      : IdentifierSeparator.UNDERSCORE;
  const cliSep =
    identifierConfig.clientIdSeparator === IdentifierSeparator.HYPHEN
      ? IdentifierSeparator.HYPHEN
      : IdentifierSeparator.UNDERSCORE;
  const formatToken = (val: string, sep: IdentifierSeparator) =>
    identifierConfig.normalizeIdentifiers
      ? val.trim().replace(/[^a-zA-Z0-9]+/g, sep).replace(new RegExp(`^[${sep}]+|[${sep}]+$`, 'g'), '')
      : val.trim().replace(/[^a-zA-Z0-9_-]/g, '');

  const cleanSysPrefix = formatToken(identifierConfig.systemIdPrefix, sysSep).replace(/[-_]+$/g, '') || 'system';
  const cleanCliPrefix = formatToken(identifierConfig.clientIdPrefix, cliSep).replace(/[-_]+$/g, '') || 'client';
  const sysSlugPart = formatToken(slug, sysSep).replace(/^[-_]+/g, '');
  const cliSlugPart = formatToken(slug, cliSep).replace(/^[-_]+/g, '');
  const systemIdentity = editing
    ? editing.id
    : sysSlugPart
      ? `${cleanSysPrefix}${sysSep}${sysSlugPart}`
      : `${cleanSysPrefix}${sysSep}{SLUG}`;
  const systemClientId = editing
    ? editing.clientId
    : cliSlugPart
      ? `${cleanCliPrefix}${cliSep}${cliSlugPart}`
      : `${cleanCliPrefix}${cliSep}{SLUG}`;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWriteSystems) {
      onNotify(t('systems.errPermWrite'), ToastVariant.WARNING);
      return;
    }
    const redirectUris = redirectUrisText
      .split('\n')
      .map((u) => u.trim())
      .filter(Boolean);

    const input = {
      name,
      slug,
      description,
      redirectUris,
      allowedIdps,
      jwtTtlSeconds: Number(jwtTtlSeconds),
      signingAlg,
      requireMfa,
      edgeCacheTtl: Number(edgeCacheTtl),
      privacyPolicyVersion,
      status,
    };

    try {
      if (editing) {
        await gqlRequest({
          token,
          operationName: 'UpdateSystem',
          query: `
            mutation UpdateSystem($id: ID!, $input: SystemInput!) {
              updateSystem(id: $id, input: $input) { id name policyVersion }
            }
          `,
          variables: { id: editing.id, input },
        });
        onNotify(t('systems.notifyUpdated', { name }));
      } else {
        await gqlRequest({
          token,
          operationName: 'CreateSystem',
          query: `
            mutation CreateSystem($input: SystemInput!) {
              createSystem(input: $input) { id name clientId }
            }
          `,
          variables: {
            input: {
              ...input,
              id: systemIdentity,
              clientId: systemClientId,
            },
          },
        });
        onNotify(t('systems.notifyCreated', { name }));
      }
      setEditing(null);
      setCreating(false);
      await fetchSystems();
      onSystemsChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('systems.errSave'));
    }
  };

  const handleDelete = async (sys: IamSystem) => {
    if (!canWriteSystems) {
      onNotify(t('systems.errPermDelete'), ToastVariant.WARNING);
      return;
    }
    try {
      const { data } = await gqlRequest<{ deleteSystem: { success: boolean; message: string } }>({
        token,
        operationName: 'DeleteSystem',
        query: `
          mutation DeleteSystem($id: ID!) {
            deleteSystem(id: $id) { success message }
          }
        `,
        variables: { id: sys.id },
      });
      onNotify(data.deleteSystem.message);
      await fetchSystems();
      onSystemsChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('systems.errDelete'));
    }
  };

  const handleRotateSecret = async (sys: IamSystem) => {
    if (!canWriteSystems) {
      onNotify(t('systems.errPermRotate'), ToastVariant.WARNING);
      return;
    }
    try {
      const { data } = await gqlRequest<{
        rotateSystemSecret: { systemId: string; clientId: string; newClientSecret: string };
      }>({
        token,
        operationName: 'RotateSystemSecret',
        query: `
          mutation RotateSystemSecret($id: ID!) {
            rotateSystemSecret(id: $id) { systemId clientId newClientSecret }
          }
        `,
        variables: { id: sys.id },
      });
      setRotatedSecret(data.rotateSystemSecret);
      onNotify(t('systems.notifyRotated', { name: sys.name }));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('systems.errRotate'));
    }
  };

  const toggleIdp = (idp: string) => {
    setAllowedIdps((prev) => (prev.includes(idp) ? prev.filter((x) => x !== idp) : [...prev, idp]));
  };

  return (
    <div className="w-full flex-1 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <h1 className="font-display text-xl font-semibold text-white">{t('systems.title')}</h1>
          <InfoTooltip text={t('systems.tooltip')} />
        </div>
        {canWriteSystems && (
          <button
            type="button"
            onClick={openCreateModal}
            aria-label={t('systems.new')}
            title={t('systems.new')}
            className="relative group flex items-center justify-center p-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span
              role="tooltip"
              className="absolute top-full right-0 mt-1.5 z-40 px-2 py-1 rounded-md bg-[#090D16] border border-slate-700/90 text-[11px] font-medium text-slate-200 shadow-xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
            >
              {t('systems.new')}
            </span>
          </button>
        )}
      </div>

      {/* Systems Table */}

      <div className="bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="border-b border-slate-800 text-[11px] text-slate-400">
              <tr>
                <th className="py-3 px-4 font-medium">{t('systems.colName')}</th>
                <th className="py-3 px-4 font-medium">{t('systems.colSlug')}</th>
                <th className="py-3 px-4 font-medium">{t('systems.colSystemId')}</th>
                <th className="py-3 px-4 font-medium">{t('systems.colClientId')}</th>
                <th className="py-3 px-4 font-medium">{t('systems.colStatus')}</th>
                <th className="py-3 px-4 font-medium">{t('systems.colPolicy')}</th>
                <th className="py-3 px-4 font-medium">{t('systems.colAlg')}</th>
                <th className="py-3 px-4 font-medium">{t('systems.colExpiration')}</th>
                <th className="py-3 px-4 font-medium">{t('systems.colSecurity')}</th>
                <th className="py-3 px-4 font-medium">{t('systems.colCache')}</th>
                <th className="py-3 px-4 font-medium text-right">{t('systems.colUsers')}</th>
                <th className="py-3 px-4 font-medium text-right">{t('systems.colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-slate-500">
                    {t('systems.loading')}
                  </td>
                </tr>
              ) : (
                systems.map((sys) => (
                  <tr key={sys.id} className="hover:bg-slate-800/35 transition-colors">
                    <td className="py-3 px-4 font-medium text-white whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <span>{sys.name}</span>
                        {sys.id === 'secure-identity' && (
                          <span className="text-[11px] font-normal text-slate-400">· {t('systems.primaryBadge')}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">{sys.slug}</td>
                    <td className="py-3 px-4 font-mono text-slate-400 whitespace-nowrap">
                      {sys.id}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">{sys.clientId}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={
                          sys.status === SystemStatus.ACTIVE
                            ? 'text-emerald-400 font-medium'
                            : 'text-red-400 font-medium'
                        }
                      >
                        {sys.status === SystemStatus.ACTIVE ? t('systems.active') : t('systems.disabled')}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      v{sys.policyVersion}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">{sys.signingAlg}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      {sys.jwtTtlSeconds}s
                    </td>
                    <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <span
                          tabIndex={0}
                          aria-label={sys.requireMfa ? t('systems.mfaRequired') : t('systems.mfaOptional')}
                          title={sys.requireMfa ? t('systems.mfaRequired') : t('systems.mfaOptional')}
                          className="relative group inline-flex items-center justify-center focus:outline-none"
                        >
                          <ShieldCheck
                            className={`w-4 h-4 ${sys.requireMfa ? 'text-amber-400' : 'text-slate-500'}`}
                          />
                          <span
                            role="tooltip"
                            className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-40 px-2 py-1 rounded-md bg-[#090D16] border border-slate-700/90 text-[11px] font-medium text-slate-200 shadow-xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
                          >
                            {sys.requireMfa ? t('systems.mfaRequired') : t('systems.mfaOptional')}
                          </span>
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {sys.allowedMfaMethods && sys.allowedMfaMethods.length > 0
                            ? sys.allowedMfaMethods.map((m) => m.toUpperCase()).join(', ')
                            : t('systems.mfaNone')}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                      {sys.edgeCacheTtl}s
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                      {sys.userCount ?? 0}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {canWriteSystems ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleRotateSecret(sys)}
                            title={t('systems.rotateSecret')}
                            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-amber-400 transition-colors"
                          >
                            <Key className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(sys)}
                            title={t('systems.edit')}
                            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {sys.id === 'secure-identity' && onOpenPlatformSettings && (
                            <button
                              type="button"
                              onClick={onOpenPlatformSettings}
                              title={t('systems.linkedPlatformSettings')}
                              aria-label={t('systems.linkedPlatformSettings')}
                              className="p-1.5 rounded hover:bg-slate-800 text-[#F6821F] hover:text-amber-300 transition-colors"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {sys.id !== 'secure-identity' && (
                            <button
                              type="button"
                              onClick={() => handleDelete(sys)}
                              title={t('systems.delete')}
                              className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-red-400 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500">{t('systems.readOnly')}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {(creating || editing) && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-2xl w-full bg-[#111827] border border-slate-700 rounded-lg p-6 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-base font-semibold text-white">
                {editing ? t('systems.modalEditTitle', { name: editing.name }) : t('systems.modalCreateTitle')}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setCreating(false);
                  setEditing(null);
                }}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {editing?.id === 'secure-identity' && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md border border-slate-800 bg-[#090D16] text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-[#F6821F] shrink-0" />
                    {t('systems.syncBanner')}
                  </span>
                  {onOpenPlatformSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(null);
                        onOpenPlatformSettings();
                      }}
                      className="text-xs font-medium text-[#F6821F] hover:underline whitespace-nowrap"
                    >
                      {t('systems.openPlatform')}
                    </button>
                  )}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('systems.colName')}</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex.: Portal Parceiros"
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('systems.colSlug')}</label>
                  <input
                    type="text"
                    required
                    pattern="[A-Za-z0-9_-]+"
                    title={t('systems.slugTitle')}
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                    placeholder="ex: partners-portal"
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm font-mono text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('systems.colSystemId')}</label>
                  <input
                    type="text"
                    readOnly
                    disabled
                    value={systemIdentity}
                    className="w-full bg-[#090D16]/60 border border-slate-800 rounded-md px-3 py-2 text-sm font-mono text-slate-400 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('systems.colClientId')}</label>
                  <input
                    type="text"
                    readOnly
                    disabled
                    value={systemClientId}
                    className="w-full bg-[#090D16]/60 border border-slate-800 rounded-md px-3 py-2 text-sm font-mono text-slate-400 cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">{t('systems.description')}</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('systems.jwtTtlLabel')}</label>
                  <input
                    type="number"
                    min={60}
                    max={86400}
                    required
                    value={jwtTtlSeconds}
                    onChange={(e) => setJwtTtlSeconds(Number(e.target.value))}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm font-mono tabular-nums text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('systems.jwtAlgLabel')}</label>
                  <select
                    value={signingAlg}
                    onChange={(e) => setSigningAlg(e.target.value as SigningAlgorithm)}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                  >
                    <option value={SigningAlgorithm.RS256}>{t('systems.algRs256')}</option>
                    <option value={SigningAlgorithm.HS256}>{t('systems.algHs256')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('systems.edgeCacheLabel')}</label>
                  <input
                    type="number"
                    min={0}
                    max={3600}
                    required
                    value={edgeCacheTtl}
                    onChange={(e) => setEdgeCacheTtl(Number(e.target.value))}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm font-mono tabular-nums text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('systems.privacyVersionLabel')}</label>
                  <input
                    type="text"
                    value={privacyPolicyVersion}
                    onChange={(e) => setPrivacyPolicyVersion(e.target.value)}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('systems.colStatus')}</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as SystemStatus)}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                  >
                    <option value={SystemStatus.ACTIVE}>{t('systems.active')}</option>
                    <option value={SystemStatus.DISABLED}>{t('systems.statusDisabledOption')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">{t('systems.redirectUrisLabel')}</label>
                <textarea
                  rows={2}
                  value={redirectUrisText}
                  onChange={(e) => setRedirectUrisText(e.target.value)}
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs font-mono text-white"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-800">
                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requireMfa}
                    onChange={(e) => setRequireMfa(e.target.checked)}
                    className="rounded border-slate-700 bg-[#090D16] text-[#F6821F]"
                  />
                  <span>{t('systems.requireMfaCheck')}</span>
                </label>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-slate-400">{t('systems.idpsLabel')}</span>
                  {[
                    { type: IdentityProviderType.GOOGLE, label: 'Google' },
                    { type: IdentityProviderType.MICROSOFT, label: 'Microsoft' },
                    { type: IdentityProviderType.GITHUB, label: 'Github' },
                    { type: IdentityProviderType.ENTERPRISE, label: 'Empresarial' },
                  ].map(({ type: idp, label }) => (
                    <button
                      key={idp}
                      type="button"
                      title={getIdentityProviderFullName(idp, label)}
                      onClick={() => toggleIdp(idp)}
                      className={`px-2 py-1 rounded border text-[11px] font-medium ${
                        allowedIdps.includes(idp)
                          ? 'bg-[#F6821F]/15 border-[#F6821F] text-white'
                          : 'bg-[#090D16] border-slate-800 text-slate-500'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setCreating(false);
                    setEditing(null);
                  }}
                  className="px-4 py-2 text-xs text-slate-300 border border-slate-700 rounded-md"
                >
                  {t('systems.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] text-slate-950 rounded-md"
                >
                  {editing ? t('systems.save') : t('systems.createSubmit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rotated Client Secret Modal */}
      {rotatedSecret && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-[#111827] border border-amber-600/60 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Key className="w-4 h-4 text-amber-400" />
                <h3 className="font-display text-base font-semibold text-white">
                  {t('systems.rotatedTitle')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRotatedSecret(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('systems.rotatedDesc')}
            </p>
            <div className="bg-[#090D16] border border-slate-800 rounded-md p-3.5 space-y-2 text-xs font-mono">
              <div className="text-slate-400">
                client_id: <span className="text-white">{rotatedSecret.clientId}</span>
              </div>
              <div className="text-slate-400 break-all">
                client_secret: <span className="text-amber-300">{rotatedSecret.newClientSecret}</span>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setRotatedSecret(null)}
                className="px-4 py-2 text-xs font-semibold bg-[#F6821F] text-slate-950 rounded-md"
              >
                {t('systems.rotatedAck')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
