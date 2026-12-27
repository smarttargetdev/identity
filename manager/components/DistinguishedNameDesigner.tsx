/**
 * File: DistinguishedNameDesigner.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Designer visual de Distinguished Names (DN) X.509 / RFC 4514 com ordenação de RDNs, validação, presets, parser e exportação OpenSSL/ASN.1.
 * Version: 1.0.0
 * Created: 2026-12-27
 * Modified: 2026-12-27
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  FileKey2,
  Import,
  Layers,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useLocale } from '../hooks/UseLocale';
import type { I18nKey } from '../libraries/I18n';
import { InfoTooltip } from './InfoTooltip';

export interface DnCoreFields {
  commonName: string;
  organization: string;
  organizationalUnit: string;
  country: string;
}

export interface DnRdnAttribute {
  id: string;
  type: string;
  value: string;
}

interface DnAttributeMeta {
  type: string;
  label: string;
  oid: string;
  asn1Type: 'PrintableString' | 'IA5String' | 'UTF8String';
  placeholder: string;
  maxLength?: number;
  repeatable?: boolean;
  validate?: (val: string) => I18nKey | null;
}

interface DnPreset {
  id: string;
  name: string;
  isCustom?: boolean;
  attributes: Array<{ type: string; value: string }>;
}

const DN_ATTRIBUTES: ReadonlyArray<DnAttributeMeta> = [
  {
    type: 'CN',
    label: 'Common Name',
    oid: '2.5.4.3',
    asn1Type: 'UTF8String',
    placeholder: 'api.service.local',
    maxLength: 64,
  },
  {
    type: 'O',
    label: 'Organization',
    oid: '2.5.4.10',
    asn1Type: 'UTF8String',
    placeholder: 'Smart Target IAM Authority',
    maxLength: 64,
  },
  {
    type: 'OU',
    label: 'Organizational Unit',
    oid: '2.5.4.11',
    asn1Type: 'UTF8String',
    placeholder: 'Platform Engineering',
    maxLength: 64,
    repeatable: true,
  },
  {
    type: 'C',
    label: 'Country (ISO-2)',
    oid: '2.5.4.6',
    asn1Type: 'PrintableString',
    placeholder: 'BR',
    maxLength: 2,
    validate: (val) => (/^[A-Za-z]{2}$/.test(val.trim()) ? null : 'dnDesigner.errCountryCode'),
  },
  {
    type: 'ST',
    label: 'State / Province',
    oid: '2.5.4.8',
    asn1Type: 'UTF8String',
    placeholder: 'SP',
    maxLength: 128,
  },
  {
    type: 'L',
    label: 'Locality / City',
    oid: '2.5.4.7',
    asn1Type: 'UTF8String',
    placeholder: 'São Paulo',
    maxLength: 128,
  },
  {
    type: 'DC',
    label: 'Domain Component',
    oid: '0.9.2342.19200300.100.1.25',
    asn1Type: 'IA5String',
    placeholder: 'example',
    maxLength: 63,
    repeatable: true,
  },
  {
    type: 'E',
    label: 'Email Address',
    oid: '1.2.840.113549.1.9.1',
    asn1Type: 'IA5String',
    placeholder: 'security@example.com',
    maxLength: 128,
    validate: (val) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim()) ? null : 'dnDesigner.errEmail'),
  },
  {
    type: 'UID',
    label: 'User ID',
    oid: '0.9.2342.19200300.100.1.1',
    asn1Type: 'UTF8String',
    placeholder: 'svc-gateway',
    maxLength: 64,
  },
  {
    type: 'SERIALNUMBER',
    label: 'Serial Number',
    oid: '2.5.4.5',
    asn1Type: 'PrintableString',
    placeholder: '123456789',
    maxLength: 64,
  },
  {
    type: 'STREET',
    label: 'Street Address',
    oid: '2.5.4.9',
    asn1Type: 'UTF8String',
    placeholder: 'Av. Paulista, 1000',
    maxLength: 128,
  },
  {
    type: 'TITLE',
    label: 'Title',
    oid: '2.5.4.12',
    asn1Type: 'UTF8String',
    placeholder: 'Security Engineer',
    maxLength: 64,
  },
  {
    type: 'GN',
    label: 'Given Name',
    oid: '2.5.4.42',
    asn1Type: 'UTF8String',
    placeholder: 'Alice',
    maxLength: 64,
  },
  {
    type: 'SN',
    label: 'Surname',
    oid: '2.5.4.4',
    asn1Type: 'UTF8String',
    placeholder: 'Silva',
    maxLength: 64,
  },
  {
    type: 'BUSINESSCATEGORY',
    label: 'Business Category',
    oid: '2.5.4.15',
    asn1Type: 'UTF8String',
    placeholder: 'Private Organization',
    maxLength: 128,
  },
];

const ATTRIBUTE_META_MAP = new Map<string, DnAttributeMeta>(
  DN_ATTRIBUTES.map((a) => [a.type.toUpperCase(), a])
);

const ALIAS_MAP: Record<string, string> = {
  COMMONNAME: 'CN',
  ORG: 'O',
  ORGANIZATION: 'O',
  ORGANIZATIONALUNIT: 'OU',
  COUNTRY: 'C',
  STATE: 'ST',
  S: 'ST',
  LOCALITY: 'L',
  EMAILADDRESS: 'E',
  EMAIL: 'E',
  USERID: 'UID',
  DOMAINCOMPONENT: 'DC',
  GIVENNAME: 'GN',
  SURNAME: 'SN',
  SERIAL: 'SERIALNUMBER',
};

const BUILTIN_PRESETS: ReadonlyArray<{
  id: string;
  labelKey: I18nKey;
  attributes: Array<{ type: string; value: string }>;
}> = [
  {
    id: 'server-tls',
    labelKey: 'dnDesigner.presetServerTls',
    attributes: [
      { type: 'CN', value: 'api.service.local' },
      { type: 'OU', value: 'Platform Engineering' },
      { type: 'O', value: 'Smart Target IAM Authority' },
      { type: 'C', value: 'BR' },
    ],
  },
  {
    id: 'root-ca',
    labelKey: 'dnDesigner.presetRootCa',
    attributes: [
      { type: 'CN', value: 'Enterprise Root CA G1' },
      { type: 'OU', value: 'Trust Services' },
      { type: 'O', value: 'Smart Target IAM Authority' },
      { type: 'C', value: 'BR' },
    ],
  },
  {
    id: 'device-mtls',
    labelKey: 'dnDesigner.presetDeviceMtls',
    attributes: [
      { type: 'CN', value: 'workstation-001.corp.local' },
      { type: 'OU', value: 'Managed Devices' },
      { type: 'O', value: 'Smart Target IAM Authority' },
      { type: 'C', value: 'BR' },
    ],
  },
  {
    id: 'user-smime',
    labelKey: 'dnDesigner.presetUserSmime',
    attributes: [
      { type: 'CN', value: 'Alice Silva' },
      { type: 'E', value: 'alice.silva@smarttarget.com.br' },
      { type: 'OU', value: 'Identity Security' },
      { type: 'O', value: 'Smart Target IAM Authority' },
      { type: 'C', value: 'BR' },
    ],
  },
  {
    id: 'code-signing',
    labelKey: 'dnDesigner.presetCodeSigning',
    attributes: [
      { type: 'CN', value: 'Release Artifact Signer' },
      { type: 'OU', value: 'CI/CD Security' },
      { type: 'O', value: 'Smart Target IAM Authority' },
      { type: 'C', value: 'BR' },
    ],
  },
];

const DRAFT_STORAGE_KEY = 'idp_pki_dn_designer_draft_v1';
const CUSTOM_PRESETS_STORAGE_KEY = 'idp_pki_dn_designer_presets_v1';

let rdnIdSeq = 1;
function makeRdnId(): string {
  rdnIdSeq += 1;
  return `rdn-${Date.now()}-${rdnIdSeq}`;
}

export function escapeRfc4514Value(raw: string): string {
  const val = raw;
  if (!val) return '';
  let out = '';
  for (let i = 0; i < val.length; i += 1) {
    const ch = val[i];
    if (
      ch === ',' ||
      ch === '+' ||
      ch === '"' ||
      ch === '\\' ||
      ch === '<' ||
      ch === '>' ||
      ch === ';'
    ) {
      out += `\\${ch}`;
    } else if (i === 0 && (ch === ' ' || ch === '#')) {
      out += `\\${ch}`;
    } else if (i === val.length - 1 && ch === ' ') {
      out += '\\ ';
    } else {
      out += ch;
    }
  }
  return out;
}

function unescapeRfc4514Value(raw: string): string {
  return raw.replace(/\\([,+"\\<>; #])/g, '$1');
}

export function formatRfc4514Dn(items: ReadonlyArray<{ type: string; value: string }>): string {
  return items
    .filter((item) => item.type.trim() && item.value.trim())
    .map((item) => {
      const val = item.type === 'C' ? item.value.trim().toUpperCase().slice(0, 2) : item.value.trim();
      return `${item.type}=${escapeRfc4514Value(val)}`;
    })
    .join(', ');
}

export function formatCanonicalDerDn(items: ReadonlyArray<{ type: string; value: string }>): string {
  return [...items]
    .reverse()
    .filter((item) => item.type.trim() && item.value.trim())
    .map((item) => {
      const val = item.type === 'C' ? item.value.trim().toUpperCase().slice(0, 2) : item.value.trim();
      return `${item.type}=${escapeRfc4514Value(val)}`;
    })
    .join(', ');
}

export function formatOpenSslSubjectDn(items: ReadonlyArray<{ type: string; value: string }>): string {
  const parts = [...items]
    .reverse()
    .filter((item) => item.type.trim() && item.value.trim())
    .map((item) => {
      const val = item.type === 'C' ? item.value.trim().toUpperCase().slice(0, 2) : item.value.trim();
      const escapedSlash = val.replace(/\\/g, '\\\\').replace(/\//g, '\\/');
      return `${item.type}=${escapedSlash}`;
    });
  return parts.length > 0 ? `/${parts.join('/')}` : '';
}

export function parseDistinguishedNameInput(input: string): Array<{ type: string; value: string }> {
  const trimmed = input.trim();
  if (!trimmed) return [];

  const results: Array<{ type: string; value: string }> = [];

  if (trimmed.startsWith('/')) {
    // OpenSSL slash format: /C=BR/O=Org/CN=host.local
    const tokens: string[] = [];
    let current = '';
    let escaped = false;
    for (let i = 1; i < trimmed.length; i += 1) {
      const ch = trimmed[i];
      if (escaped) {
        current += ch;
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '/') {
        if (current.trim()) tokens.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    if (current.trim()) tokens.push(current.trim());

    // OpenSSL format is root-to-leaf, reverse to RFC 4514 leaf-to-root order
    for (const token of tokens.reverse()) {
      const eq = token.indexOf('=');
      if (eq === -1) continue;
      const rawKey = token.slice(0, eq).trim().toUpperCase();
      const mappedKey = ALIAS_MAP[rawKey] || rawKey;
      const rawVal = token.slice(eq + 1).trim();
      if (!ATTRIBUTE_META_MAP.has(mappedKey) || !rawVal) continue;
      results.push({
        type: mappedKey,
        value: mappedKey === 'C' ? rawVal.toUpperCase().slice(0, 2) : rawVal,
      });
    }
    return results;
  }

  // RFC 4514 comma-separated format
  const tokens: string[] = [];
  let current = '';
  let escaped = false;
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (escaped) {
      current += `\\${ch}`;
      escaped = false;
    } else if (ch === '\\') {
      escaped = true;
    } else if (ch === ',') {
      if (current.trim()) tokens.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) tokens.push(current.trim());

  for (const token of tokens) {
    const eq = token.indexOf('=');
    if (eq === -1) continue;
    const rawKey = token.slice(0, eq).trim().toUpperCase();
    const mappedKey = ALIAS_MAP[rawKey] || rawKey;
    const rawVal = unescapeRfc4514Value(token.slice(eq + 1).trim());
    if (!ATTRIBUTE_META_MAP.has(mappedKey) || !rawVal) continue;
    results.push({
      type: mappedKey,
      value: mappedKey === 'C' ? rawVal.toUpperCase().slice(0, 2) : rawVal,
    });
  }

  return results;
}

export function extractCoreDnFields(items: ReadonlyArray<{ type: string; value: string }>): DnCoreFields {
  const findFirst = (type: string) =>
    items.find((item) => item.type === type && item.value.trim())?.value.trim() || '';
  return {
    commonName: findFirst('CN'),
    organization: findFirst('O'),
    organizationalUnit: findFirst('OU'),
    country: findFirst('C').toUpperCase().slice(0, 2),
  };
}

function defaultRdnRows(): DnRdnAttribute[] {
  return BUILTIN_PRESETS[0].attributes.map((a) => ({ id: makeRdnId(), ...a }));
}

function loadDraftRows(seedFields?: DnCoreFields | null, seedDnString?: string | null): DnRdnAttribute[] {
  if (seedDnString && seedDnString.trim()) {
    const parsed = parseDistinguishedNameInput(seedDnString);
    if (parsed.length > 0) {
      return parsed.map((entry) => ({ id: makeRdnId(), ...entry }));
    }
  }

  if (seedFields && (seedFields.commonName || seedFields.organization || seedFields.organizationalUnit || seedFields.country)) {
    const seeded: DnRdnAttribute[] = [];
    if (seedFields.commonName) seeded.push({ id: makeRdnId(), type: 'CN', value: seedFields.commonName });
    if (seedFields.organizationalUnit) seeded.push({ id: makeRdnId(), type: 'OU', value: seedFields.organizationalUnit });
    if (seedFields.organization) seeded.push({ id: makeRdnId(), type: 'O', value: seedFields.organization });
    if (seedFields.country) seeded.push({ id: makeRdnId(), type: 'C', value: seedFields.country.toUpperCase().slice(0, 2) });
    if (seeded.length > 0) return seeded;
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          const valid = parsed
            .filter(
              (entry): entry is { type: string; value: string } =>
                Boolean(entry) &&
                typeof entry === 'object' &&
                typeof (entry as { type?: unknown }).type === 'string' &&
                typeof (entry as { value?: unknown }).value === 'string' &&
                ATTRIBUTE_META_MAP.has((entry as { type: string }).type.toUpperCase())
            )
            .map((entry) => ({
              id: makeRdnId(),
              type: entry.type.toUpperCase(),
              value: entry.value,
            }));
          if (valid.length > 0) return valid;
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  return defaultRdnRows();
}

function loadCustomPresets(): DnPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (p): p is DnPreset =>
          Boolean(p) &&
          typeof p === 'object' &&
          typeof (p as DnPreset).id === 'string' &&
          typeof (p as DnPreset).name === 'string' &&
          Array.isArray((p as DnPreset).attributes)
      )
      .map((p) => ({ ...p, isCustom: true }));
  } catch {
    return [];
  }
}

interface DistinguishedNameDesignerProps {
  initialFields?: DnCoreFields | null;
  initialDnString?: string | null;
  canWritePki?: boolean;
  onApply?: (fields: DnCoreFields, formattedDn: string) => void;
  onCancel?: () => void;
  onApplyToCertificate?: (fields: DnCoreFields) => void;
  onApplyToCa?: (fields: DnCoreFields) => void;
  onNotify?: (msg: string) => void;
}

type CopySlot = 'rfc4514' | 'openssl' | 'canonical' | 'cli';

export const DistinguishedNameDesigner: React.FC<DistinguishedNameDesignerProps> = ({
  initialFields = null,
  initialDnString = null,
  canWritePki = false,
  onApply,
  onCancel,
  onApplyToCertificate,
  onApplyToCa,
  onNotify,
}) => {
  const { t } = useLocale();
  const [rows, setRows] = useState<DnRdnAttribute[]>(() => loadDraftRows(initialFields, initialDnString));
  const [addAttrType, setAddAttrType] = useState<string>('ST');
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [presetName, setPresetName] = useState('');
  const [customPresets, setCustomPresets] = useState<DnPreset[]>(() => loadCustomPresets());
  const [copiedSlot, setCopiedSlot] = useState<CopySlot | null>(null);

  useEffect(() => {
    if (initialDnString && initialDnString.trim()) {
      setRows(loadDraftRows(initialFields, initialDnString));
      return;
    }
    if (!initialFields) return;
    if (
      initialFields.commonName ||
      initialFields.organization ||
      initialFields.organizationalUnit ||
      initialFields.country
    ) {
      setRows(loadDraftRows(initialFields));
    }
  }, [
    initialDnString,
    initialFields?.commonName,
    initialFields?.organization,
    initialFields?.organizationalUnit,
    initialFields?.country,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const serializable = rows.map(({ type, value }) => ({ type, value }));
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore storage errors
    }
  }, [rows]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(CUSTOM_PRESETS_STORAGE_KEY, JSON.stringify(customPresets));
    } catch {
      // Ignore storage errors
    }
  }, [customPresets]);

  const rowIssues = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of rows) {
      const trimmed = row.value.trim();
      if (!trimmed) {
        map.set(row.id, t('dnDesigner.errEmptyValue'));
        continue;
      }
      const meta = ATTRIBUTE_META_MAP.get(row.type);
      if (meta?.maxLength && trimmed.length > meta.maxLength) {
        map.set(row.id, t('dnDesigner.errTooLong', { max: String(meta.maxLength) }));
        continue;
      }
      if (meta?.validate) {
        const key = meta.validate(trimmed);
        if (key) map.set(row.id, t(key));
      }
    }
    return map;
  }, [rows, t]);

  const hasCn = useMemo(
    () => rows.some((r) => r.type === 'CN' && r.value.trim().length > 0),
    [rows]
  );

  const hasExtraAttributes = useMemo(
    () => rows.some((r) => r.value.trim() && !['CN', 'O', 'OU', 'C'].includes(r.type)),
    [rows]
  );

  const nonEmptyRows = useMemo(
    () => rows.filter((r) => r.type.trim() && r.value.trim()),
    [rows]
  );

  const rfc4514 = useMemo(() => formatRfc4514Dn(nonEmptyRows), [nonEmptyRows]);
  const openSslDn = useMemo(() => formatOpenSslSubjectDn(nonEmptyRows), [nonEmptyRows]);
  const canonicalDn = useMemo(() => formatCanonicalDerDn(nonEmptyRows), [nonEmptyRows]);
  const openSslCli = useMemo(
    () => (openSslDn ? `openssl req -new -subj "${openSslDn}" -out request.csr` : ''),
    [openSslDn]
  );

  const coreFields = useMemo(() => extractCoreDnFields(nonEmptyRows), [nonEmptyRows]);
  const isValid = hasCn && rowIssues.size === 0 && nonEmptyRows.length > 0;

  const handleUpdateRow = (id: string, patch: Partial<Pick<DnRdnAttribute, 'type' | 'value'>>) => {
    setRows((curr) =>
      curr.map((row) => {
        if (row.id !== id) return row;
        const nextType = patch.type ?? row.type;
        let nextValue = patch.value ?? row.value;
        if (nextType === 'C') {
          nextValue = nextValue.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2);
        }
        return { ...row, type: nextType, value: nextValue };
      })
    );
  };

  const handleMoveRow = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    setRows((curr) => {
      const copy = [...curr];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleRemoveRow = (id: string) => {
    setRows((curr) => curr.filter((row) => row.id !== id));
  };

  const handleAddRow = () => {
    setRows((curr) => [...curr, { id: makeRdnId(), type: addAttrType, value: '' }]);
  };

  const handleApplyPreset = (attributes: Array<{ type: string; value: string }>) => {
    setRows(attributes.map((a) => ({ id: makeRdnId(), ...a })));
    setImportError(null);
  };

  const handleSaveCustomPreset = () => {
    const name = presetName.trim();
    if (!name || nonEmptyRows.length === 0) return;
    const preset: DnPreset = {
      id: `custom-${Date.now()}`,
      name,
      isCustom: true,
      attributes: nonEmptyRows.map(({ type, value }) => ({ type, value })),
    };
    setCustomPresets((curr) => [preset, ...curr]);
    setPresetName('');
    onNotify?.(t('dnDesigner.notifyPresetSaved', { name }));
  };

  const handleDeleteCustomPreset = (id: string) => {
    setCustomPresets((curr) => curr.filter((p) => p.id !== id));
  };

  const handleParseImport = () => {
    const parsed = parseDistinguishedNameInput(importText);
    if (parsed.length === 0) {
      setImportError(t('dnDesigner.errParseFailed'));
      return;
    }
    setRows(parsed.map((item) => ({ id: makeRdnId(), ...item })));
    setImportText('');
    setImportError(null);
    onNotify?.(t('dnDesigner.notifyParsed', { count: String(parsed.length) }));
  };

  const handleReset = () => {
    setRows(defaultRdnRows());
    setImportText('');
    setImportError(null);
  };

  const handleCopy = async (text: string, slot: CopySlot) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSlot(slot);
      onNotify?.(t('dnDesigner.notifyCopied'));
      window.setTimeout(() => {
        setCopiedSlot((curr) => (curr === slot ? null : curr));
      }, 1800);
    } catch {
      onNotify?.(t('dnDesigner.errClipboard'));
    }
  };

  return (
    <div className="space-y-5">
      {/* Presets Bar */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <span>{t('dnDesigner.presetsTitle')}</span>
            <InfoTooltip text={t('dnDesigner.presetsTooltip')} />
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{t('dnDesigner.resetBtn')}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {BUILTIN_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyPreset(preset.attributes)}
              className="px-2.5 py-1.5 text-xs rounded-md border border-slate-700/80 bg-[#090D16] hover:border-[#F6821F]/60 hover:text-white text-slate-300 transition-colors cursor-pointer"
            >
              {t(preset.labelKey)}
            </button>
          ))}
          {customPresets.map((preset) => (
            <div
              key={preset.id}
              className="inline-flex items-center rounded-md border border-[#F6821F]/40 bg-[#F6821F]/10 text-xs text-slate-100"
            >
              <button
                type="button"
                onClick={() => handleApplyPreset(preset.attributes)}
                className="px-2.5 py-1.5 hover:text-white cursor-pointer"
              >
                {preset.name}
              </button>
              <button
                type="button"
                onClick={() => handleDeleteCustomPreset(preset.id)}
                aria-label={t('dnDesigner.deletePresetAria', { name: preset.name })}
                className="pr-2 pl-0.5 py-1.5 text-slate-400 hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSaveCustomPreset();
              }
            }}
            placeholder={t('dnDesigner.savePresetPlaceholder')}
            className="flex-1 min-w-[200px] bg-[#090D16] border border-slate-700/80 focus:border-[#F6821F] rounded px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSaveCustomPreset}
            disabled={!presetName.trim() || nonEmptyRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-slate-200 rounded transition-colors cursor-pointer"
          >
            <BookmarkPlus className="w-3.5 h-3.5 text-[#F6821F]" />
            <span>{t('dnDesigner.savePresetBtn')}</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Designer Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: RDN Builder */}
        <div className="xl:col-span-7 bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="inline-flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#F6821F]" />
              <h3 className="text-sm font-semibold text-white">{t('dnDesigner.builderTitle')}</h3>
              <InfoTooltip text={t('dnDesigner.builderTooltip')} />
            </div>
            <div
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                isValid ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {isValid ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              <span>{isValid ? t('dnDesigner.statusValid') : t('dnDesigner.statusNeedsAttention')}</span>
            </div>
          </div>

          {!hasCn && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-md border border-amber-500/40 bg-amber-950/30 text-xs text-amber-200">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
              <span>{t('dnDesigner.errMissingCn')}</span>
            </div>
          )}

          <div className="space-y-2.5">
            {rows.map((row, idx) => {
              const meta = ATTRIBUTE_META_MAP.get(row.type);
              const issue = rowIssues.get(row.id);
              return (
                <div
                  key={row.id}
                  className={`rounded-md border p-2.5 space-y-1.5 transition-colors ${
                    issue
                      ? 'bg-red-950/15 border-red-800/60'
                      : 'bg-[#090D16] border-slate-800/90 hover:border-slate-700'
                  }`}
                >
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <span className="text-[10px] font-mono tabular-nums text-slate-500 w-5 text-center shrink-0">
                      {idx + 1}
                    </span>
                    <select
                      value={row.type}
                      onChange={(e) => handleUpdateRow(row.id, { type: e.target.value })}
                      aria-label={t('dnDesigner.attrTypeAria')}
                      className="w-40 shrink-0 bg-[#111827] border border-slate-700/80 focus:border-[#F6821F] rounded px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none"
                    >
                      {DN_ATTRIBUTES.map((attr) => (
                        <option key={attr.type} value={attr.type}>
                          {attr.type} — {attr.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={row.value}
                      maxLength={meta?.maxLength}
                      onChange={(e) => handleUpdateRow(row.id, { value: e.target.value })}
                      placeholder={meta?.placeholder || ''}
                      className="flex-1 min-w-[140px] bg-[#111827] border border-slate-700/80 focus:border-[#F6821F] rounded px-2.5 py-1.5 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none"
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMoveRow(idx, -1)}
                        disabled={idx === 0}
                        aria-label={t('dnDesigner.moveUpAria')}
                        className="p-1.5 rounded border border-slate-800 text-slate-400 hover:text-white hover:border-slate-600 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveRow(idx, 1)}
                        disabled={idx === rows.length - 1}
                        aria-label={t('dnDesigner.moveDownAria')}
                        className="p-1.5 rounded border border-slate-800 text-slate-400 hover:text-white hover:border-slate-600 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(row.id)}
                        aria-label={t('dnDesigner.removeRowAria')}
                        className="p-1.5 rounded border border-slate-800 text-slate-400 hover:text-red-400 hover:border-red-800/60 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pl-7 text-[10px] font-mono">
                    <span className="text-slate-500">
                      OID {meta?.oid ?? '—'} · {meta?.asn1Type ?? 'UTF8String'}
                    </span>
                    {issue && <span className="text-red-400 font-sans">{issue}</span>}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add RDN Attribute Row */}
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800/80">
            <select
              value={addAttrType}
              onChange={(e) => setAddAttrType(e.target.value)}
              aria-label={t('dnDesigner.addAttrLabel')}
              className="flex-1 min-w-[180px] bg-[#090D16] border border-slate-700/80 focus:border-[#F6821F] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none"
            >
              {DN_ATTRIBUTES.map((attr) => (
                <option key={attr.type} value={attr.type}>
                  {attr.type} — {attr.label} ({attr.oid})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('dnDesigner.addAttrBtn')}</span>
            </button>
          </div>

          {/* Import / Parse DN String */}
          <div className="space-y-2 pt-3 border-t border-slate-800/80">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <Import className="w-3.5 h-3.5 text-[#F6821F]" />
              <span>{t('dnDesigner.importTitle')}</span>
              <InfoTooltip text={t('dnDesigner.importTooltip')} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  if (importError) setImportError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleParseImport();
                  }
                }}
                placeholder="CN=api.service.local, O=Acme, C=BR  |  /C=BR/O=Acme/CN=api.service.local"
                className="flex-1 min-w-[220px] bg-[#090D16] border border-slate-700/80 focus:border-[#F6821F] rounded px-3 py-1.5 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleParseImport}
                disabled={!importText.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-slate-200 rounded transition-colors cursor-pointer"
              >
                <span>{t('dnDesigner.parseBtn')}</span>
              </button>
            </div>
            {importError && <p className="text-[11px] text-amber-400">{importError}</p>}
          </div>
        </div>

        {/* Right: Live Formats, ASN.1 Breakdown & PKI Actions */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-4">
            <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3">
              {t('dnDesigner.previewTitle')}
            </h3>

            {(
              [
                {
                  slot: 'rfc4514' as const,
                  label: t('dnDesigner.formatRfc4514'),
                  tooltip: t('dnDesigner.formatRfc4514Tooltip'),
                  value: rfc4514,
                },
                {
                  slot: 'openssl' as const,
                  label: t('dnDesigner.formatOpenSsl'),
                  tooltip: t('dnDesigner.formatOpenSslTooltip'),
                  value: openSslDn,
                },
                {
                  slot: 'canonical' as const,
                  label: t('dnDesigner.formatCanonical'),
                  tooltip: t('dnDesigner.formatCanonicalTooltip'),
                  value: canonicalDn,
                },
                {
                  slot: 'cli' as const,
                  label: t('dnDesigner.formatOpenSslCli'),
                  tooltip: t('dnDesigner.formatOpenSslCliTooltip'),
                  value: openSslCli,
                },
              ]
            ).map((item) => (
              <div key={item.slot} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                    <span>{item.label}</span>
                    <InfoTooltip text={item.tooltip} />
                  </div>
                  <button
                    type="button"
                    disabled={!item.value}
                    onClick={() => void handleCopy(item.value, item.slot)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F6821F] hover:text-[#ff983f] disabled:opacity-40 cursor-pointer"
                  >
                    {copiedSlot === item.slot ? (
                      <Check className="w-3 h-3" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedSlot === item.slot ? t('dnDesigner.copied') : t('dnDesigner.copy')}</span>
                  </button>
                </div>
                <pre className="p-2.5 rounded bg-[#090D16] border border-slate-800 text-[11px] font-mono text-emerald-300 break-all whitespace-pre-wrap">
                  {item.value || '—'}
                </pre>
              </div>
            ))}

            {(onApply || ((onApplyToCertificate || onApplyToCa) && canWritePki)) && (
              <div className="space-y-2.5 pt-3 border-t border-slate-800/80">
                <div className="flex flex-wrap gap-2">
                  {onApply && (
                    <>
                      <button
                        type="button"
                        disabled={!rfc4514}
                        onClick={() => onApply(coreFields, rfc4514)}
                        className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] disabled:opacity-50 text-slate-950 rounded-md transition-colors cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{t('dnDesigner.applyDnBtn')}</span>
                      </button>
                      {onCancel && (
                        <button
                          type="button"
                          onClick={onCancel}
                          className="px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white border border-slate-700 rounded-md transition-colors cursor-pointer"
                        >
                          {t('dnDesigner.cancelBtn')}
                        </button>
                      )}
                    </>
                  )}
                  {!onApply && onApplyToCertificate && (
                    <button
                      type="button"
                      disabled={!coreFields.commonName}
                      onClick={() => onApplyToCertificate(coreFields)}
                      className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] disabled:opacity-50 text-slate-950 rounded-md transition-colors cursor-pointer"
                    >
                      <FileKey2 className="w-3.5 h-3.5" />
                      <span>{t('dnDesigner.applyToCertBtn')}</span>
                    </button>
                  )}
                  {!onApply && onApplyToCa && (
                    <button
                      type="button"
                      disabled={!coreFields.commonName}
                      onClick={() => onApplyToCa(coreFields)}
                      className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-slate-100 rounded-md transition-colors cursor-pointer"
                    >
                      <Award className="w-3.5 h-3.5 text-[#F6821F]" />
                      <span>{t('dnDesigner.applyToCaBtn')}</span>
                    </button>
                  )}
                </div>
                {hasExtraAttributes && (
                  <p className="text-[11px] text-amber-400 leading-relaxed">
                    {t('dnDesigner.applyExtraAttrsNote')}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* ASN.1 DER Encoding Order Breakdown */}
          <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                <span>{t('dnDesigner.asn1Title')}</span>
                <InfoTooltip text={t('dnDesigner.asn1Tooltip')} />
              </div>
              <span className="text-[10px] font-mono text-slate-500">
                {nonEmptyRows.length} RDN{nonEmptyRows.length === 1 ? '' : 's'}
              </span>
            </div>

            {nonEmptyRows.length === 0 ? (
              <p className="text-xs text-slate-500">{t('dnDesigner.emptyPreview')}</p>
            ) : (
              <ol className="space-y-1.5 font-mono text-[11px]">
                {[...nonEmptyRows].reverse().map((row, idx) => {
                  const meta = ATTRIBUTE_META_MAP.get(row.type);
                  return (
                    <li
                      key={`${row.id}-asn1`}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#090D16] border border-slate-800/80"
                    >
                      <div className="min-w-0 truncate">
                        <span className="text-slate-500 mr-2">SET[{idx}]</span>
                        <span className="text-[#F6821F] font-semibold">{row.type}</span>
                        <span className="text-slate-500 mx-1">=</span>
                        <span className="text-slate-200">{row.value}</span>
                      </div>
                      <span className="text-[10px] text-slate-500 shrink-0">
                        {meta?.asn1Type ?? 'UTF8String'}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface DistinguishedNameDesignerModalProps {
  open: boolean;
  initialFields?: DnCoreFields | null;
  initialDnString?: string | null;
  onApply: (fields: DnCoreFields, formattedDn: string) => void;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

export const DistinguishedNameDesignerModal: React.FC<DistinguishedNameDesignerModalProps> = ({
  open,
  initialFields = null,
  initialDnString = null,
  onApply,
  onClose,
  onNotify,
}) => {
  const { t } = useLocale();

  useEffect(() => {
    if (!open) return;
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t('dnDesigner.modalTitle')}
    >
      <div className="max-w-6xl w-full max-h-[90vh] flex flex-col bg-[#090D16] border border-slate-700 rounded-lg shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#111827] border-b border-slate-800 shrink-0">
          <div className="inline-flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#F6821F]" />
            <h3 className="font-display text-base font-semibold text-white">
              {t('dnDesigner.modalTitle')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('dnDesigner.cancelBtn')}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          <DistinguishedNameDesigner
            initialFields={initialFields}
            initialDnString={initialDnString}
            onApply={(fields, formattedDn) => {
              onApply(fields, formattedDn);
              onClose();
            }}
            onCancel={onClose}
            onNotify={onNotify}
          />
        </div>
      </div>
    </div>
  );
};

