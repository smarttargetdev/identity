/**
 * File: DevicesManager.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Gerenciamento CRUD de dispositivos confiáveis, chaves físicas FIDO2, servidores e terminais IoT vinculados a usuários e sistemas IAM.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useState } from 'react';
import { Cpu, Edit3, KeyRound, Laptop, Plus, Server, Smartphone, Trash2, X } from 'lucide-react';
import { gqlRequest } from '../libraries/GraphqlClient';
import { useLocale } from '../hooks/UseLocale';
import type { I18nKey } from '../libraries/I18n';
import { InfoTooltip } from './InfoTooltip';
import { ToastVariant } from './DashboardLayout';
import {
  DeviceStatus,
  DeviceType,
  type IamDevice,
  type IamSystem,
  type IamUser,
} from '../domains/Identity';

interface DevicesManagerProps {
  token: string;
  canWriteSystems?: boolean;
  canReadUsers?: boolean;
  onNotify: (msg: string, variant?: ToastVariant) => void;
}

const DEVICE_TYPE_LABEL_KEYS: Record<DeviceType, I18nKey> = {
  [DeviceType.WORKSTATION]: 'devices.type.workstation',
  [DeviceType.MOBILE]: 'devices.type.mobile',
  [DeviceType.SERVER]: 'devices.type.server',
  [DeviceType.IOT]: 'devices.type.iot',
  [DeviceType.SECURITY_KEY]: 'devices.type.security_key',
};

const DEVICE_STATUS_LABEL_KEYS: Record<DeviceStatus, I18nKey> = {
  [DeviceStatus.TRUSTED]: 'devices.status.trusted',
  [DeviceStatus.PENDING]: 'devices.status.pending',
  [DeviceStatus.REVOKED]: 'devices.status.revoked',
  [DeviceStatus.BLOCKED]: 'devices.status.blocked',
};

const DEVICE_TYPE_OPTIONS: readonly DeviceType[] = [
  DeviceType.WORKSTATION,
  DeviceType.MOBILE,
  DeviceType.SERVER,
  DeviceType.IOT,
  DeviceType.SECURITY_KEY,
];

const DEVICE_STATUS_OPTIONS: readonly DeviceStatus[] = [
  DeviceStatus.TRUSTED,
  DeviceStatus.PENDING,
  DeviceStatus.REVOKED,
  DeviceStatus.BLOCKED,
];

const DEVICES_AND_SYSTEMS_QUERY = `
  query AdminDevicesList($search: String, $systemId: ID, $status: String, $deviceType: String) {
    devices(search: $search, systemId: $systemId, status: $status, deviceType: $deviceType, limit: 100) {
      id
      name
      deviceIdentifier
      deviceType
      osPlatform
      systemId
      systemName
      systemSlug
      userId
      userDisplayName
      userEmail
      fingerprint
      ipMasked
      status
      lastSeenAt
      createdAt
      updatedAt
    }
    systems {
      id
      name
      slug
    }
  }
`;

const USERS_FOR_DEVICES_QUERY = `
  query AdminDeviceOwnerUsers {
    users(limit: 100) {
      id
      displayName
      email
    }
  }
`;

function renderDeviceTypeIcon(type: DeviceType) {
  switch (type) {
    case DeviceType.MOBILE:
      return <Smartphone className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
    case DeviceType.SERVER:
      return <Server className="w-3.5 h-3.5 text-indigo-400 shrink-0" />;
    case DeviceType.IOT:
      return <Cpu className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    case DeviceType.SECURITY_KEY:
      return <KeyRound className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
    default:
      return <Laptop className="w-3.5 h-3.5 text-slate-300 shrink-0" />;
  }
}

function getDeviceStatusColor(status: DeviceStatus): string {
  switch (status) {
    case DeviceStatus.TRUSTED:
      return 'text-emerald-400 font-medium';
    case DeviceStatus.PENDING:
      return 'text-amber-400 font-medium';
    case DeviceStatus.REVOKED:
      return 'text-slate-400 font-medium';
    case DeviceStatus.BLOCKED:
      return 'text-red-400 font-medium';
    default:
      return 'text-slate-300';
  }
}

export const DevicesManager: React.FC<DevicesManagerProps> = ({
  token,
  canWriteSystems = false,
  canReadUsers = false,
  onNotify,
}) => {
  const { t } = useLocale();
  const [devices, setDevices] = useState<IamDevice[]>([]);
  const [systems, setSystems] = useState<IamSystem[]>([]);
  const [users, setUsers] = useState<Array<Pick<IamUser, 'id' | 'displayName' | 'email'>>>([]);
  const [search, setSearch] = useState('');
  const [filterSystemId, setFilterSystemId] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [loading, setLoading] = useState(true);

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<IamDevice | null>(null);

  const [name, setName] = useState('');
  const [deviceIdentifier, setDeviceIdentifier] = useState('');
  const [deviceType, setDeviceType] = useState<DeviceType>(DeviceType.WORKSTATION);
  const [osPlatform, setOsPlatform] = useState('');
  const [systemId, setSystemId] = useState('');
  const [userId, setUserId] = useState('');
  const [fingerprint, setFingerprint] = useState('');
  const [status, setStatus] = useState<DeviceStatus>(DeviceStatus.TRUSTED);

  const loadDevices = async () => {
    setLoading(true);
    try {
      const { data } = await gqlRequest<{ devices: IamDevice[]; systems: IamSystem[] }>({
        token,
        query: DEVICES_AND_SYSTEMS_QUERY,
        operationName: 'AdminDevicesList',
        variables: {
          search: search || undefined,
          systemId: filterSystemId || undefined,
          status: filterStatus || undefined,
          deviceType: filterType || undefined,
        },
      });
      setDevices(data.devices);
      setSystems(data.systems);

      if (canReadUsers) {
        try {
          const usrRes = await gqlRequest<{ users: Array<Pick<IamUser, 'id' | 'displayName' | 'email'>> }>({
            token,
            query: USERS_FOR_DEVICES_QUERY,
            operationName: 'AdminDeviceOwnerUsers',
          });
          setUsers(usrRes.data.users);
        } catch {
          // Ignore if user lookup fails
        }
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('devices.errList'), ToastVariant.ERROR);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDevices();
  }, [token, search, filterSystemId, filterType, filterStatus, canReadUsers]);

  const openCreateModal = () => {
    setEditing(null);
    setCreating(true);
    setName('');
    setDeviceIdentifier('');
    setDeviceType(DeviceType.WORKSTATION);
    setOsPlatform('');
    setSystemId(systems[0]?.id || '');
    setUserId('');
    setFingerprint('');
    setStatus(DeviceStatus.TRUSTED);
  };

  const openEditModal = (dev: IamDevice) => {
    setCreating(false);
    setEditing(dev);
    setName(dev.name);
    setDeviceIdentifier(dev.deviceIdentifier);
    setDeviceType(dev.deviceType);
    setOsPlatform(dev.osPlatform);
    setSystemId(dev.systemId || '');
    setUserId(dev.userId || '');
    setFingerprint(dev.fingerprint);
    setStatus(dev.status);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWriteSystems) {
      onNotify(t('devices.errPermWrite'), ToastVariant.WARNING);
      return;
    }

    const input = {
      name: name.trim(),
      deviceIdentifier: deviceIdentifier.trim(),
      deviceType,
      osPlatform: osPlatform.trim(),
      systemId: systemId || null,
      userId: userId || null,
      fingerprint: fingerprint.trim(),
      status,
    };

    try {
      if (editing) {
        await gqlRequest({
          token,
          operationName: 'UpdateDevice',
          query: `
            mutation UpdateDevice($id: ID!, $input: DeviceInput!) {
              updateDevice(id: $id, input: $input) { id name status }
            }
          `,
          variables: { id: editing.id, input },
        });
        onNotify(t('devices.notifyUpdated', { name: input.name }));
      } else {
        await gqlRequest({
          token,
          operationName: 'CreateDevice',
          query: `
            mutation CreateDevice($input: DeviceInput!) {
              createDevice(input: $input) { id name deviceIdentifier }
            }
          `,
          variables: { input },
        });
        onNotify(t('devices.notifyCreated', { name: input.name }));
      }
      setCreating(false);
      setEditing(null);
      await loadDevices();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('devices.errSave'), ToastVariant.ERROR);
    }
  };

  const handleDelete = async (dev: IamDevice) => {
    if (!canWriteSystems) {
      onNotify(t('devices.errPermWrite'), ToastVariant.WARNING);
      return;
    }
    try {
      const { data } = await gqlRequest<{ deleteDevice: { success: boolean; message: string } }>({
        token,
        operationName: 'DeleteDevice',
        query: `
          mutation DeleteDevice($id: ID!) {
            deleteDevice(id: $id) { success message }
          }
        `,
        variables: { id: dev.id },
      });
      onNotify(data.deleteDevice.message);
      await loadDevices();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('devices.errDelete'), ToastVariant.ERROR);
    }
  };

  return (
    <div className="w-full flex-1 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <h1 className="font-display text-xl font-semibold text-white">{t('devices.title')}</h1>
          <InfoTooltip text={t('devices.tooltip')} />
        </div>
        {canWriteSystems && (
          <button
            type="button"
            onClick={openCreateModal}
            aria-label={t('devices.new')}
            title={t('devices.new')}
            className="relative group flex items-center justify-center p-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span
              role="tooltip"
              className="absolute top-full right-0 mt-1.5 z-40 px-2 py-1 rounded-md bg-[#090D16] border border-slate-700/90 text-[11px] font-medium text-slate-200 shadow-xl whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
            >
              {t('devices.new')}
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
          placeholder={t('devices.searchPlaceholder')}
          className="bg-[#111827] border border-slate-800 rounded-md px-3.5 py-2 text-xs text-white flex-1 min-w-[220px] focus:outline-none focus:border-[#F6821F]"
        />
        <select
          value={filterSystemId}
          onChange={(e) => setFilterSystemId(e.target.value)}
          className="bg-[#111827] border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 w-full sm:w-auto sm:min-w-[180px] focus:outline-none focus:border-[#F6821F]"
        >
          <option value="">{t('devices.allSystems')}</option>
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
          <option value="">{t('devices.allTypes')}</option>
          {DEVICE_TYPE_OPTIONS.map((dt) => (
            <option key={dt} value={dt}>
              {t(DEVICE_TYPE_LABEL_KEYS[dt])}
            </option>
          ))}
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="bg-[#111827] border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 w-full sm:w-auto sm:min-w-[160px] focus:outline-none focus:border-[#F6821F]"
        >
          <option value="">{t('devices.allStatuses')}</option>
          {DEVICE_STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {t(DEVICE_STATUS_LABEL_KEYS[st])}
            </option>
          ))}
        </select>
      </div>

      {/* Devices Table */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="border-b border-slate-800 text-[11px] text-slate-400">
              <tr>
                <th className="py-3 px-4 font-medium">{t('devices.colDevice')}</th>
                <th className="py-3 px-4 font-medium">{t('devices.colType')}</th>
                <th className="py-3 px-4 font-medium">{t('devices.colBinding')}</th>
                <th className="py-3 px-4 font-medium">{t('devices.colFingerprint')}</th>
                <th className="py-3 px-4 font-medium">{t('devices.colStatus')}</th>
                <th className="py-3 px-4 font-medium text-right">{t('devices.colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    {t('devices.loading')}
                  </td>
                </tr>
              ) : devices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    {t('devices.empty')}
                  </td>
                </tr>
              ) : (
                devices.map((dev) => (
                  <tr key={dev.id} className="hover:bg-slate-800/35 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-medium text-white">{dev.name}</div>
                      <div className="text-[11px] font-mono text-slate-400">{dev.deviceIdentifier}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="inline-flex items-center gap-2 text-slate-200">
                        {renderDeviceTypeIcon(dev.deviceType)}
                        <span>{t(DEVICE_TYPE_LABEL_KEYS[dev.deviceType] || 'devices.type.workstation')}</span>
                      </div>
                      {dev.osPlatform && (
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">{dev.osPlatform}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {dev.systemSlug ? (
                        <div className="text-[11px] font-mono text-slate-300">{dev.systemSlug}</div>
                      ) : (
                        <div className="text-[11px] text-slate-500">{t('devices.unbound')}</div>
                      )}
                      {dev.userDisplayName && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {dev.userDisplayName}
                          {dev.userEmail ? ` · ${dev.userEmail}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-[11px] font-mono text-slate-300">{dev.fingerprint || '—'}</div>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">{dev.ipMasked}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={getDeviceStatusColor(dev.status)}>
                        {t(DEVICE_STATUS_LABEL_KEYS[dev.status] || 'devices.status.pending')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {canWriteSystems ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(dev)}
                            title={t('devices.edit')}
                            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(dev)}
                            title={t('devices.delete')}
                            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500">{t('devices.readOnly')}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Device Modal */}
      {(creating || editing) && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-2xl w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-5 my-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-base font-semibold text-white">
                {editing
                  ? t('devices.modalEditTitle', { name: editing.name })
                  : t('devices.modalCreateTitle')}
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
                    {t('devices.fieldName')}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex.: Workstation Admin"
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('devices.fieldIdentifier')}
                  </label>
                  <input
                    type="text"
                    required
                    pattern="[A-Za-z0-9._:-]+"
                    value={deviceIdentifier}
                    onChange={(e) =>
                      setDeviceIdentifier(e.target.value.replace(/[^a-zA-Z0-9._:-]/g, ''))
                    }
                    placeholder="DEV-WKST-001"
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm font-mono text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('devices.fieldType')}
                  </label>
                  <select
                    value={deviceType}
                    onChange={(e) => setDeviceType(e.target.value as DeviceType)}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                  >
                    {DEVICE_TYPE_OPTIONS.map((dt) => (
                      <option key={dt} value={dt}>
                        {t(DEVICE_TYPE_LABEL_KEYS[dt])}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('devices.fieldStatus')}
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as DeviceStatus)}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                  >
                    {DEVICE_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {t(DEVICE_STATUS_LABEL_KEYS[st])}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('devices.fieldOs')}
                  </label>
                  <input
                    type="text"
                    value={osPlatform}
                    onChange={(e) => setOsPlatform(e.target.value)}
                    placeholder="macOS 15 / Linux / FIDO2"
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('devices.fieldFingerprint')}
                  </label>
                  <input
                    type="text"
                    value={fingerprint}
                    onChange={(e) => setFingerprint(e.target.value)}
                    placeholder="fp_sha256_..."
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm font-mono text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('devices.fieldSystem')}
                  </label>
                  <select
                    value={systemId}
                    onChange={(e) => setSystemId(e.target.value)}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                  >
                    <option value="">{t('devices.unbound')}</option>
                    {systems.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.slug})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('devices.fieldUser')}
                  </label>
                  <select
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                  >
                    <option value="">{t('devices.unbound')}</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.displayName} ({u.email})
                      </option>
                    ))}
                  </select>
                </div>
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
                  {t('devices.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] text-slate-950 rounded-md"
                >
                  {editing ? t('devices.save') : t('devices.createSubmit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
