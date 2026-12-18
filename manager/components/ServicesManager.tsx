/**
 * File: ServicesManager.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Gerenciamento CRUD de identidades não-humanas e contas de serviço M2M, escopos, roles RBAC e rotação de segredo.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useState } from 'react';
import { Boxes, Clock, Edit3, Key, Plus, ServerCog, Trash2, Webhook, Workflow, X } from 'lucide-react';
import { gqlRequest } from '../libraries/GraphqlClient';
import { useLocale } from '../hooks/UseLocale';
import type { I18nKey } from '../libraries/I18n';
import { InfoTooltip } from './InfoTooltip';
import { ToastVariant } from './DashboardLayout';
import {
  ServiceStatus,
  ServiceType,
  type IamService,
  type IamSystem,
  type ServiceSecretRotation,
} from '../domains/Identity';

interface ServicesManagerProps {
  token: string;
  canWriteSystems?: boolean;
  onNotify: (msg: string, variant?: ToastVariant) => void;
}

const SERVICE_TYPE_LABEL_KEYS: Record<ServiceType, I18nKey> = {
  [ServiceType.MICROSERVICE]: 'services.type.microservice',
  [ServiceType.WORKER]: 'services.type.worker',
  [ServiceType.API_GATEWAY]: 'services.type.api_gateway',
  [ServiceType.WEBHOOK]: 'services.type.webhook',
  [ServiceType.CRON_JOB]: 'services.type.cron_job',
};

const SERVICE_STATUS_LABEL_KEYS: Record<ServiceStatus, I18nKey> = {
  [ServiceStatus.ACTIVE]: 'services.status.active',
  [ServiceStatus.DISABLED]: 'services.status.disabled',
  [ServiceStatus.SUSPENDED]: 'services.status.suspended',
};

const SERVICE_TYPE_OPTIONS: readonly ServiceType[] = [
  ServiceType.MICROSERVICE,
  ServiceType.WORKER,
  ServiceType.API_GATEWAY,
  ServiceType.WEBHOOK,
  ServiceType.CRON_JOB,
];

const SERVICE_STATUS_OPTIONS: readonly ServiceStatus[] = [
  ServiceStatus.ACTIVE,
  ServiceStatus.DISABLED,
  ServiceStatus.SUSPENDED,
];

const SERVICES_AND_SYSTEMS_QUERY = `
  query AdminServicesList($search: String, $systemId: ID, $status: String, $serviceType: String) {
    services(search: $search, systemId: $systemId, status: $status, serviceType: $serviceType, limit: 100) {
      id
      name
      slug
      serviceType
      description
      systemId
      systemName
      systemSlug
      roleId
      roleName
      clientId
      allowedScopes
      status
      lastAuthAt
      createdAt
      updatedAt
    }
    systems {
      id
      name
      slug
      roles {
        id
        name
      }
    }
  }
`;

function renderServiceTypeIcon(type: ServiceType) {
  switch (type) {
    case ServiceType.WORKER:
      return <Workflow className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    case ServiceType.API_GATEWAY:
      return <ServerCog className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
    case ServiceType.WEBHOOK:
      return <Webhook className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
    case ServiceType.CRON_JOB:
      return <Clock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />;
    default:
      return <Boxes className="w-3.5 h-3.5 text-slate-300 shrink-0" />;
  }
}

function getServiceStatusColor(status: ServiceStatus): string {
  switch (status) {
    case ServiceStatus.ACTIVE:
      return 'text-emerald-400 font-medium';
    case ServiceStatus.DISABLED:
      return 'text-slate-400 font-medium';
    case ServiceStatus.SUSPENDED:
      return 'text-red-400 font-medium';
    default:
      return 'text-slate-300';
  }
}

export const ServicesManager: React.FC<ServicesManagerProps> = ({
  token,
  canWriteSystems = false,
  onNotify,
}) => {
  const { t } = useLocale();
  const [services, setServices] = useState<IamService[]>([]);
  const [systems, setSystems] = useState<IamSystem[]>([]);
  const [search, setSearch] = useState('');
  const [filterSystemId, setFilterSystemId] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [loading, setLoading] = useState(true);

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<IamService | null>(null);
  const [rotatedSecret, setRotatedSecret] = useState<ServiceSecretRotation | null>(null);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [serviceType, setServiceType] = useState<ServiceType>(ServiceType.MICROSERVICE);
  const [description, setDescription] = useState('');
  const [systemId, setSystemId] = useState('');
  const [roleId, setRoleId] = useState('');
  const [scopesText, setScopesText] = useState('read');
  const [status, setStatus] = useState<ServiceStatus>(ServiceStatus.ACTIVE);

  const loadServices = async () => {
    setLoading(true);
    try {
      const { data } = await gqlRequest<{ services: IamService[]; systems: IamSystem[] }>({
        token,
        query: SERVICES_AND_SYSTEMS_QUERY,
        operationName: 'AdminServicesList',
        variables: {
          search: search || undefined,
          systemId: filterSystemId || undefined,
          status: filterStatus || undefined,
          serviceType: filterType || undefined,
        },
      });
      setServices(data.services);
      setSystems(data.systems);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('services.errList'), ToastVariant.ERROR);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadServices();
  }, [token, search, filterSystemId, filterType, filterStatus]);

  const openCreateModal = () => {
    setEditing(null);
    setCreating(true);
    setName('');
    setSlug('');
    setServiceType(ServiceType.MICROSERVICE);
    setDescription('');
    const defaultSystem = systems[0];
    setSystemId(defaultSystem?.id || '');
    setRoleId(defaultSystem?.roles?.[0]?.id || '');
    setScopesText('read');
    setStatus(ServiceStatus.ACTIVE);
  };

  const openEditModal = (svc: IamService) => {
    setCreating(false);
    setEditing(svc);
    setName(svc.name);
    setSlug(svc.slug);
    setServiceType(svc.serviceType);
    setDescription(svc.description);
    setSystemId(svc.systemId);
    setRoleId(svc.roleId || '');
    setScopesText(svc.allowedScopes.join(', '));
    setStatus(svc.status);
  };

  const selectedSystemRoles = systems.find((s) => s.id === systemId)?.roles || [];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWriteSystems) {
      onNotify(t('services.errPermWrite'), ToastVariant.WARNING);
      return;
    }

    const allowedScopes = scopesText
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const input = {
      name: name.trim(),
      slug: slug.trim(),
      serviceType,
      description: description.trim(),
      systemId,
      roleId: roleId || null,
      allowedScopes: allowedScopes.length > 0 ? allowedScopes : ['read'],
      status,
    };

    try {
      if (editing) {
        await gqlRequest({
          token,
          operationName: 'UpdateService',
          query: `
            mutation UpdateService($id: ID!, $input: ServiceInput!) {
              updateService(id: $id, input: $input) { id name status }
            }
          `,
          variables: { id: editing.id, input },
        });
        onNotify(t('services.notifyUpdated', { name: input.name }));
      } else {
        await gqlRequest({
          token,
          operationName: 'CreateService',
          query: `
            mutation CreateService($input: ServiceInput!) {
              createService(input: $input) { id name clientId }
            }
          `,
          variables: { input },
        });
        onNotify(t('services.notifyCreated', { name: input.name }));
      }
      setCreating(false);
      setEditing(null);
      await loadServices();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('services.errSave'), ToastVariant.ERROR);
    }
  };

  const handleDelete = async (svc: IamService) => {
    if (!canWriteSystems) {
      onNotify(t('services.errPermWrite'), ToastVariant.WARNING);
      return;
    }
    try {
      const { data } = await gqlRequest<{ deleteService: { success: boolean; message: string } }>({
        token,
        operationName: 'DeleteService',
        query: `
          mutation DeleteService($id: ID!) {
            deleteService(id: $id) { success message }
          }
        `,
        variables: { id: svc.id },
      });
      onNotify(data.deleteService.message);
      await loadServices();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('services.errDelete'), ToastVariant.ERROR);
    }
  };

  const handleRotateSecret = async (svc: IamService) => {
    if (!canWriteSystems) {
      onNotify(t('services.errPermWrite'), ToastVariant.WARNING);
      return;
    }
    try {
      const { data } = await gqlRequest<{ rotateServiceSecret: ServiceSecretRotation }>({
        token,
        operationName: 'RotateServiceSecret',
        query: `
          mutation RotateServiceSecret($id: ID!) {
            rotateServiceSecret(id: $id) { serviceId clientId newServiceSecret }
          }
        `,
        variables: { id: svc.id },
      });
      setRotatedSecret(data.rotateServiceSecret);
      onNotify(t('services.notifyRotated', { name: svc.name }));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('services.errRotate'), ToastVariant.ERROR);
    }
  };

  return (
    <div className="w-full flex-1 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <h1 className="font-display text-xl font-semibold text-white">{t('services.title')}</h1>
          <InfoTooltip text={t('services.tooltip')} />
        </div>
        {canWriteSystems && (
          <button
            type="button"
            onClick={openCreateModal}
            aria-label={t('services.new')}
            title={t('services.new')}
            className="relative group flex items-center justify-center p-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span
              role="tooltip"
              className="absolute top-full right-0 mt-1.5 z-40 px-2 py-1 rounded-md bg-[#090D16] border border-slate-700/90 text-[11px] font-medium text-slate-200 shadow-xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
            >
              {t('services.new')}
            </span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="w-full flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('services.searchPlaceholder')}
          className="bg-[#111827] border border-slate-800 rounded-md px-3.5 py-2 text-xs text-white flex-1 min-w-[220px] focus:outline-none focus:border-[#F6821F]"
        />
        <select
          value={filterSystemId}
          onChange={(e) => setFilterSystemId(e.target.value)}
          className="bg-[#111827] border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 w-full sm:w-auto sm:min-w-[180px] focus:outline-none focus:border-[#F6821F]"
        >
          <option value="">{t('services.allSystems')}</option>
          {systems.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="bg-[#111827] border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 w-full sm:w-auto sm:min-w-[170px] focus:outline-none focus:border-[#F6821F]"
        >
          <option value="">{t('services.allTypes')}</option>
          {SERVICE_TYPE_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {t(SERVICE_TYPE_LABEL_KEYS[st])}
            </option>
          ))}
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="bg-[#111827] border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 w-full sm:w-auto sm:min-w-[160px] focus:outline-none focus:border-[#F6821F]"
        >
          <option value="">{t('services.allStatuses')}</option>
          {SERVICE_STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {t(SERVICE_STATUS_LABEL_KEYS[st])}
            </option>
          ))}
        </select>
      </div>

      {/* Services Table */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="border-b border-slate-800 text-[11px] text-slate-400">
              <tr>
                <th className="py-3 px-4 font-medium">{t('services.colService')}</th>
                <th className="py-3 px-4 font-medium">{t('services.colType')}</th>
                <th className="py-3 px-4 font-medium">{t('services.colClientId')}</th>
                <th className="py-3 px-4 font-medium">{t('services.colSystemRole')}</th>
                <th className="py-3 px-4 font-medium">{t('services.colScopes')}</th>
                <th className="py-3 px-4 font-medium">{t('services.colStatus')}</th>
                <th className="py-3 px-4 font-medium text-right">{t('services.colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    {t('services.loading')}
                  </td>
                </tr>
              ) : services.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    {t('services.empty')}
                  </td>
                </tr>
              ) : (
                services.map((svc) => (
                  <tr key={svc.id} className="hover:bg-slate-800/35 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-medium text-white">{svc.name}</div>
                      <div className="text-[11px] font-mono text-slate-400">{svc.slug}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-2 text-slate-200">
                        {renderServiceTypeIcon(svc.serviceType)}
                        <span>{t(SERVICE_TYPE_LABEL_KEYS[svc.serviceType] || 'services.type.microservice')}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">{svc.clientId}</td>
                    <td className="py-3 px-4">
                      <div className="text-[11px] font-mono text-slate-300">{svc.systemSlug}</div>
                      <div className="text-[11px] font-mono text-[#F6821F] mt-0.5">
                        {svc.roleName || t('services.noRole')}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {svc.allowedScopes.map((sc) => (
                          <span
                            key={sc}
                            className="px-1.5 py-0.5 rounded bg-[#090D16] border border-slate-800 text-[10px] font-mono text-slate-300"
                          >
                            {sc}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={getServiceStatusColor(svc.status)}>
                        {t(SERVICE_STATUS_LABEL_KEYS[svc.status] || 'services.status.active')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {canWriteSystems ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleRotateSecret(svc)}
                            title={t('services.rotateSecret')}
                            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-amber-400 transition-colors"
                          >
                            <Key className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(svc)}
                            title={t('services.edit')}
                            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(svc)}
                            title={t('services.delete')}
                            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500">{t('services.readOnly')}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Service Modal */}
      {(creating || editing) && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-2xl w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-5 my-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-base font-semibold text-white">
                {editing
                  ? t('services.modalEditTitle', { name: editing.name })
                  : t('services.modalCreateTitle')}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('services.fieldName')}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex.: Billing Sync Worker"
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('services.fieldSlug')}
                  </label>
                  <input
                    type="text"
                    required
                    pattern="[A-Za-z0-9_-]+"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                    placeholder="billing-sync-worker"
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm font-mono text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('services.fieldType')}
                  </label>
                  <select
                    value={serviceType}
                    onChange={(e) => setServiceType(e.target.value as ServiceType)}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                  >
                    {SERVICE_TYPE_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {t(SERVICE_TYPE_LABEL_KEYS[st])}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('services.fieldStatus')}
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ServiceStatus)}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                  >
                    {SERVICE_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {t(SERVICE_STATUS_LABEL_KEYS[st])}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('services.fieldSystem')}
                  </label>
                  <select
                    required
                    value={systemId}
                    onChange={(e) => {
                      const nextSysId = e.target.value;
                      setSystemId(nextSysId);
                      const nextSys = systems.find((s) => s.id === nextSysId);
                      setRoleId(nextSys?.roles?.[0]?.id || '');
                    }}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                  >
                    {systems.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.slug})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('services.fieldRole')}
                  </label>
                  <select
                    value={roleId}
                    onChange={(e) => setRoleId(e.target.value)}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                  >
                    <option value="">{t('services.noRole')}</option>
                    {selectedSystemRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('services.fieldScopes')}
                </label>
                <input
                  type="text"
                  value={scopesText}
                  onChange={(e) => setScopesText(e.target.value)}
                  placeholder="read, telemetry:ingest, iam:audit:read"
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm font-mono text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('services.fieldDescription')}
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setCreating(false);
                    setEditing(null);
                  }}
                  className="px-4 py-2 text-xs text-slate-300 border border-slate-700 rounded-md"
                >
                  {t('services.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] text-slate-950 rounded-md"
                >
                  {editing ? t('services.save') : t('services.createSubmit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rotated Service Secret Modal */}
      {rotatedSecret && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-[#111827] border border-amber-600/60 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Key className="w-4 h-4 text-amber-400" />
                <h3 className="font-display text-base font-semibold text-white">
                  {t('services.rotatedTitle')}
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
              {t('services.rotatedDesc')}
            </p>
            <div className="bg-[#090D16] border border-slate-800 rounded-md p-3.5 space-y-2 text-xs font-mono">
              <div className="text-slate-400">
                client_id: <span className="text-white">{rotatedSecret.clientId}</span>
              </div>
              <div className="text-slate-400 break-all">
                service_secret: <span className="text-amber-300">{rotatedSecret.newServiceSecret}</span>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setRotatedSecret(null)}
                className="px-4 py-2 text-xs font-semibold bg-[#F6821F] text-slate-950 rounded-md"
              >
                {t('services.rotatedAck')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
