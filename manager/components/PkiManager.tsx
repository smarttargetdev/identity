/**
 * File: PkiManager.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Console Enterprise PKI integrada ao IAM para Autoridades Certificadoras (Root/Intermediate), emissão X.509 v3 / CSR, vínculos de identidade, CRL v2 e verificação OCSP/cadeia.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Ban,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileKey2,
  Layers,
  Link2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { gqlRequest } from '../libraries/GraphqlClient';
import { useLocale } from '../hooks/UseLocale';
import type { I18nKey } from '../libraries/I18n';
import { InfoTooltip } from './InfoTooltip';
import { ToastVariant } from './DashboardLayout';
import {
  DistinguishedNameDesigner,
  DistinguishedNameDesignerModal,
  extractCoreDnFields,
  formatRfc4514Dn,
  parseDistinguishedNameInput,
  type DnCoreFields,
} from './DistinguishedNameDesigner';
import {
  CertificateAuthorityStatus,
  CertificateAuthorityType,
  CertificateProfile,
  CertificateStatus,
  PkiKeyAlgorithm,
  RevocationReason,
  SubjectBindingType,
  type CertificateAuthority,
  type CertificateRevocation,
  type CertificateVerificationResult,
  type IamDevice,
  type IamService,
  type IamSystem,
  type IamUser,
  type IssuedCertificatePayload,
  type PkiCertificate,
  type PkiSummary,
} from '../domains/Identity';

interface PkiManagerProps {
  token: string;
  canWritePki?: boolean;
  canReadUsers?: boolean;
  onNotify: (msg: string, variant?: ToastVariant) => void;
}

type PkiSubTab = 'certificates' | 'cas' | 'crl' | 'verify' | 'dn-designer';

const PKI_PROFILE_LABEL_KEYS: Record<CertificateProfile, I18nKey> = {
  [CertificateProfile.SERVER_TLS]: 'pki.profile.server_tls',
  [CertificateProfile.CLIENT_MTLS]: 'pki.profile.client_mtls',
  [CertificateProfile.DEVICE_ATTESTATION]: 'pki.profile.device_attestation',
  [CertificateProfile.SERVICE_WORKLOAD]: 'pki.profile.service_workload',
  [CertificateProfile.CODE_SIGNING]: 'pki.profile.code_signing',
  [CertificateProfile.USER_SMIME]: 'pki.profile.user_smime',
};

const PKI_SUBJECT_TYPE_LABEL_KEYS: Record<SubjectBindingType, I18nKey> = {
  [SubjectBindingType.NONE]: 'pki.subject.none',
  [SubjectBindingType.SYSTEM]: 'pki.subject.system',
  [SubjectBindingType.USER]: 'pki.subject.user',
  [SubjectBindingType.DEVICE]: 'pki.subject.device',
  [SubjectBindingType.SERVICE]: 'pki.subject.service',
};

const PKI_REASON_LABEL_KEYS: Record<RevocationReason, I18nKey> = {
  [RevocationReason.UNSPECIFIED]: 'pki.reason.unspecified',
  [RevocationReason.KEY_COMPROMISE]: 'pki.reason.key_compromise',
  [RevocationReason.CA_COMPROMISE]: 'pki.reason.ca_compromise',
  [RevocationReason.AFFILIATION_CHANGED]: 'pki.reason.affiliation_changed',
  [RevocationReason.SUPERSEDED]: 'pki.reason.superseded',
  [RevocationReason.CESSATION_OF_OPERATION]: 'pki.reason.cessation_of_operation',
};

const PKI_CERT_STATUS_KEYS: Record<CertificateStatus, I18nKey> = {
  [CertificateStatus.ACTIVE]: 'pki.status.active',
  [CertificateStatus.REVOKED]: 'pki.status.revoked',
  [CertificateStatus.EXPIRED]: 'pki.status.expired',
};

const PKI_CA_STATUS_KEYS: Record<CertificateAuthorityStatus, I18nKey> = {
  [CertificateAuthorityStatus.ACTIVE]: 'pki.status.active',
  [CertificateAuthorityStatus.REVOKED]: 'pki.status.revoked',
  [CertificateAuthorityStatus.EXPIRED]: 'pki.status.expired',
  [CertificateAuthorityStatus.SUSPENDED]: 'pki.status.suspended',
};

const PROFILE_OPTIONS = Object.values(CertificateProfile);
const ALGORITHM_OPTIONS = Object.values(PkiKeyAlgorithm);
const SUBJECT_TYPE_OPTIONS = Object.values(SubjectBindingType);
const REVOCATION_REASON_OPTIONS = Object.values(RevocationReason);

const PKI_DASHBOARD_QUERY = `
  query PkiDashboard($caId: ID, $status: String, $profile: String, $subjectType: String, $search: String) {
    pkiSummary {
      totalCas
      activeCas
      totalCertificates
      activeCertificates
      expiringSoonCount
      revokedCertificates
      boundToSystems
      boundToUsers
      boundToDevices
      boundToServices
    }
    certificateAuthorities {
      id
      name
      slug
      caType
      parentCaId
      parentCaName
      subjectDn
      commonName
      organization
      organizationalUnit
      country
      serialNumber
      keyAlgorithm
      fingerprintSha256
      certificatePem
      pathLenConstraint
      crlDistributionUrl
      ocspUrl
      issuedCount
      crlNumber
      status
      validFrom
      validUntil
      createdAt
      updatedAt
    }
    certificates(caId: $caId, status: $status, profile: $profile, subjectType: $subjectType, search: $search, limit: 150) {
      id
      caId
      caName
      caType
      serialNumber
      commonName
      subjectDn
      sanDns
      sanIps
      sanEmails
      profile
      keyAlgorithm
      keyUsage
      extKeyUsage
      subjectType
      subjectId
      subjectLabel
      fingerprintSha256
      publicKeyPem
      certificatePem
      chainPem
      csrPem
      status
      revokedAt
      revocationReason
      validFrom
      validUntil
      createdAt
      updatedAt
    }
    certificateRevocations(limit: 100) {
      id
      caId
      caName
      certificateId
      commonName
      serialNumber
      reason
      revokedBy
      revokedAt
    }
    systems {
      id
      name
      slug
    }
    devices(limit: 100) {
      id
      name
      deviceIdentifier
    }
    services(limit: 100) {
      id
      name
      slug
      clientId
    }
  }
`;

const PKI_USERS_QUERY = `
  query PkiUsersCatalog {
    users(limit: 100) {
      id
      displayName
      email
    }
  }
`;

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case CertificateStatus.ACTIVE:
      return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
    case CertificateStatus.REVOKED:
      return 'bg-red-500/15 text-red-300 border-red-500/30';
    case CertificateStatus.EXPIRED:
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    default:
      return 'bg-slate-800 text-slate-300 border-slate-700';
  }
}

function getSubjectBadgeClass(subjectType: SubjectBindingType): string {
  switch (subjectType) {
    case SubjectBindingType.SYSTEM:
      return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
    case SubjectBindingType.USER:
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    case SubjectBindingType.DEVICE:
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    case SubjectBindingType.SERVICE:
      return 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';
    default:
      return 'bg-slate-800/80 text-slate-400 border-slate-700';
  }
}

function parseCsvItems(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function triggerPemDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/x-pem-file;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const PkiManager: React.FC<PkiManagerProps> = ({
  token,
  canWritePki = false,
  canReadUsers = false,
  onNotify,
}) => {
  const { locale, t } = useLocale();
  const [subTab, setSubTab] = useState<PkiSubTab>('certificates');
  const [summary, setSummary] = useState<PkiSummary | null>(null);
  const [cas, setCas] = useState<CertificateAuthority[]>([]);
  const [certificates, setCertificates] = useState<PkiCertificate[]>([]);
  const [revocations, setRevocations] = useState<CertificateRevocation[]>([]);
  const [systems, setSystems] = useState<Array<Pick<IamSystem, 'id' | 'name' | 'slug'>>>([]);
  const [devices, setDevices] = useState<Array<Pick<IamDevice, 'id' | 'name' | 'deviceIdentifier'>>>([]);
  const [services, setServices] = useState<Array<Pick<IamService, 'id' | 'name' | 'slug' | 'clientId'>>>([]);
  const [users, setUsers] = useState<Array<Pick<IamUser, 'id' | 'displayName' | 'email'>>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCaId, setFilterCaId] = useState('');
  const [filterProfile, setFilterProfile] = useState('');
  const [filterSubjectType, setFilterSubjectType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Inspect modals
  const [inspectCert, setInspectCert] = useState<PkiCertificate | null>(null);
  const [inspectCa, setInspectCa] = useState<CertificateAuthority | null>(null);
  const [issuedBundleModal, setIssuedBundleModal] = useState<IssuedCertificatePayload | null>(null);

  // Issue Certificate Modal State
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueCaId, setIssueCaId] = useState('');
  const [issueProfile, setIssueProfile] = useState<CertificateProfile>(CertificateProfile.SERVER_TLS);
  const [issueAlgorithm, setIssueAlgorithm] = useState<PkiKeyAlgorithm>(PkiKeyAlgorithm.ECDSA_P256);
  const [issueValidityDays, setIssueValidityDays] = useState(365);
  const [issueSubjectType, setIssueSubjectType] = useState<SubjectBindingType>(SubjectBindingType.SYSTEM);
  const [issueSubjectId, setIssueSubjectId] = useState('');
  const [issueCn, setIssueCn] = useState('');
  const [issueOrg, setIssueOrg] = useState('Smart Target IAM Authority');
  const [issueOu, setIssueOu] = useState('IAM Workloads & Identities');
  const [issueCountry, setIssueCountry] = useState('BR');
  const [issueSanDns, setIssueSanDns] = useState('');
  const [issueSanIps, setIssueSanIps] = useState('');
  const [issueSanEmails, setIssueSanEmails] = useState('');
  const [issueUseCsr, setIssueUseCsr] = useState(false);
  const [issueCsrPem, setIssueCsrPem] = useState('');

  // Create CA Modal State
  const [caModalOpen, setCaModalOpen] = useState(false);
  const [caName, setCaName] = useState('');
  const [caSlug, setCaSlug] = useState('');
  const [caType, setCaType] = useState<CertificateAuthorityType>(CertificateAuthorityType.INTERMEDIATE);
  const [caParentId, setCaParentId] = useState('');
  const [caCn, setCaCn] = useState('');
  const [caOrg, setCaOrg] = useState('Smart Target IAM Authority');
  const [caOu, setCaOu] = useState('Enterprise Issuing Authority');
  const [caCountry, setCaCountry] = useState('BR');
  const [caAlgorithm, setCaAlgorithm] = useState<PkiKeyAlgorithm>(PkiKeyAlgorithm.ECDSA_P256);
  const [caValidityDays, setCaValidityDays] = useState(1825);

  // Revoke Modals
  const [revokeCertTarget, setRevokeCertTarget] = useState<PkiCertificate | null>(null);
  const [revokeCaTarget, setRevokeCaTarget] = useState<CertificateAuthority | null>(null);
  const [revokeReason, setRevokeReason] = useState<RevocationReason>(RevocationReason.KEY_COMPROMISE);

  // Verifier State
  const [verifyPemInput, setVerifyPemInput] = useState('');
  const [verifySerialInput, setVerifySerialInput] = useState('');
  const [verifyResult, setVerifyResult] = useState<CertificateVerificationResult | null>(null);
  const [verifySerialResponse, setVerifySerialResponse] = useState<Record<string, unknown> | null>(null);
  const [verifying, setVerifying] = useState(false);

  // DN Designer Seed & Popup State
  const [dnSeedFields, setDnSeedFields] = useState<DnCoreFields | null>(null);
  const [issueDnCustom, setIssueDnCustom] = useState<string | null>(null);
  const [caDnCustom, setCaDnCustom] = useState<string | null>(null);
  const [dnPopupTarget, setDnPopupTarget] = useState<'certificate' | 'ca' | null>(null);

  const formattedIssueDn = useMemo(
    () =>
      issueDnCustom !== null
        ? issueDnCustom
        : formatRfc4514Dn([
            { type: 'CN', value: issueCn },
            { type: 'OU', value: issueOu },
            { type: 'O', value: issueOrg },
            { type: 'C', value: issueCountry },
          ]),
    [issueDnCustom, issueCn, issueOu, issueOrg, issueCountry]
  );

  const formattedCaDn = useMemo(
    () =>
      caDnCustom !== null
        ? caDnCustom
        : formatRfc4514Dn([
            { type: 'CN', value: caCn || caName },
            { type: 'OU', value: caOu },
            { type: 'O', value: caOrg },
            { type: 'C', value: caCountry },
          ]),
    [caDnCustom, caCn, caName, caOu, caOrg, caCountry]
  );

  const handleIssueDnChange = (raw: string) => {
    setIssueDnCustom(raw);
    const parsed = parseDistinguishedNameInput(raw);
    if (parsed.length > 0) {
      const core = extractCoreDnFields(parsed);
      if (core.commonName) setIssueCn(core.commonName);
      if (core.organization) setIssueOrg(core.organization);
      if (core.organizationalUnit) setIssueOu(core.organizationalUnit);
      if (core.country) setIssueCountry(core.country);
    }
  };

  const handleCaDnChange = (raw: string) => {
    setCaDnCustom(raw);
    const parsed = parseDistinguishedNameInput(raw);
    if (parsed.length > 0) {
      const core = extractCoreDnFields(parsed);
      if (core.commonName) setCaCn(core.commonName);
      if (core.organization) setCaOrg(core.organization);
      if (core.organizationalUnit) setCaOu(core.organizationalUnit);
      if (core.country) setCaCountry(core.country);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await gqlRequest<{
        pkiSummary: PkiSummary;
        certificateAuthorities: CertificateAuthority[];
        certificates: PkiCertificate[];
        certificateRevocations: CertificateRevocation[];
        systems: Array<Pick<IamSystem, 'id' | 'name' | 'slug'>>;
        devices: Array<Pick<IamDevice, 'id' | 'name' | 'deviceIdentifier'>>;
        services: Array<Pick<IamService, 'id' | 'name' | 'slug' | 'clientId'>>;
      }>({
        token,
        operationName: 'PkiDashboard',
        query: PKI_DASHBOARD_QUERY,
        variables: {
          caId: filterCaId || null,
          status: filterStatus || null,
          profile: filterProfile || null,
          subjectType: filterSubjectType || null,
          search: searchQuery.trim() || null,
        },
        bypassCache: true,
      });

      setSummary(data.pkiSummary);
      setCas(data.certificateAuthorities);
      setCertificates(data.certificates);
      setRevocations(data.certificateRevocations);
      setSystems(data.systems);
      setDevices(data.devices);
      setServices(data.services);

      if (canReadUsers) {
        try {
          const uResp = await gqlRequest<{
            users: Array<Pick<IamUser, 'id' | 'displayName' | 'email'>>;
          }>({
            token,
            operationName: 'PkiUsersCatalog',
            query: PKI_USERS_QUERY,
            bypassCache: true,
          });
          setUsers(uResp.data.users);
        } catch {
          setUsers([]);
        }
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('pki.errLoad'));
    } finally {
      setLoading(false);
    }
  }, [canReadUsers, filterCaId, filterProfile, filterStatus, filterSubjectType, onNotify, searchQuery, t, token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeCas = useMemo(
    () => cas.filter((c) => c.status === CertificateAuthorityStatus.ACTIVE),
    [cas]
  );

  const preferredIssuingCaId = useMemo(() => {
    const intermediate = activeCas.find((c) => c.caType === CertificateAuthorityType.INTERMEDIATE);
    return intermediate?.id || activeCas[0]?.id || '';
  }, [activeCas]);

  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(t('pki.notifyCopied'));
    } catch {
      onNotify(t('pki.errCopy'));
    }
  };

  const applyEntityBindingDefaults = (nextType: SubjectBindingType, nextId: string) => {
    setIssueSubjectType(nextType);
    setIssueSubjectId(nextId);
    if (!nextId || nextType === SubjectBindingType.NONE) return;

    if (nextType === SubjectBindingType.SYSTEM) {
      const sys = systems.find((s) => s.id === nextId);
      if (sys) {
        const cn = `${sys.slug}.iam.local`;
        setIssueCn(cn);
        setIssueSanDns(cn);
        setIssueSanEmails('');
      }
    } else if (nextType === SubjectBindingType.USER) {
      const usr = users.find((u) => u.id === nextId);
      if (usr) {
        setIssueCn(usr.email);
        setIssueSanEmails(usr.email);
        setIssueSanDns('');
      }
    } else if (nextType === SubjectBindingType.DEVICE) {
      const dev = devices.find((d) => d.id === nextId);
      if (dev) {
        const host = `${dev.deviceIdentifier.toLowerCase().replace(/[^a-z0-9-]/g, '-')}.device.local`;
        setIssueCn(host);
        setIssueSanDns(host);
        setIssueSanEmails('');
      }
    } else if (nextType === SubjectBindingType.SERVICE) {
      const svc = services.find((sv) => sv.id === nextId);
      if (svc) {
        const host = `${svc.slug}.mesh.local`;
        setIssueCn(host);
        setIssueSanDns(`${host}, ${svc.clientId}.internal`);
        setIssueSanEmails('');
      }
    }
  };

  const openIssueModal = () => {
    setIssueCaId(preferredIssuingCaId);
    setIssueProfile(CertificateProfile.SERVER_TLS);
    setIssueAlgorithm(PkiKeyAlgorithm.ECDSA_P256);
    setIssueValidityDays(365);
    setIssueOrg('Smart Target IAM Authority');
    setIssueOu('IAM Workloads & Identities');
    setIssueCountry('BR');
    setIssueDnCustom(null);
    setIssueUseCsr(false);
    setIssueCsrPem('');
    if (systems[0]) {
      applyEntityBindingDefaults(SubjectBindingType.SYSTEM, systems[0].id);
    } else {
      setIssueSubjectType(SubjectBindingType.NONE);
      setIssueSubjectId('');
      setIssueCn('');
      setIssueSanDns('');
      setIssueSanIps('');
      setIssueSanEmails('');
    }
    setIssueModalOpen(true);
  };

  const openCreateCaModal = () => {
    setCaName('');
    setCaSlug('');
    const hasActiveCas = activeCas.length > 0;
    setCaType(hasActiveCas ? CertificateAuthorityType.INTERMEDIATE : CertificateAuthorityType.ROOT);
    setCaParentId(activeCas.find((c) => c.caType === CertificateAuthorityType.ROOT)?.id || activeCas[0]?.id || '');
    setCaCn('');
    setCaOrg('Smart Target IAM Authority');
    setCaOu('Enterprise Issuing Authority');
    setCaCountry('BR');
    setCaDnCustom(null);
    setCaAlgorithm(PkiKeyAlgorithm.ECDSA_P256);
    setCaValidityDays(1825);
    setCaModalOpen(true);
  };

  const handleIssueCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWritePki) return;
    setSaving(true);
    try {
      const { data } = await gqlRequest<{ issueCertificate: IssuedCertificatePayload }>({
        token,
        operationName: 'IssueCertificate',
        query: `
          mutation IssueCertificate($input: IssueCertificateInput!) {
            issueCertificate(input: $input) {
              privateKeyPem
              chainPem
              certificate {
                id
                caId
                caName
                caType
                serialNumber
                commonName
                subjectDn
                sanDns
                sanIps
                sanEmails
                profile
                keyAlgorithm
                keyUsage
                extKeyUsage
                subjectType
                subjectId
                subjectLabel
                fingerprintSha256
                publicKeyPem
                certificatePem
                chainPem
                csrPem
                status
                validFrom
                validUntil
              }
            }
          }
        `,
        variables: {
          input: {
            caId: issueCaId,
            commonName: issueCn.trim(),
            organization: issueOrg.trim(),
            organizationalUnit: issueOu.trim(),
            country: issueCountry.trim(),
            profile: issueProfile,
            keyAlgorithm: issueAlgorithm,
            validityDays: Number(issueValidityDays) || 365,
            sanDns: parseCsvItems(issueSanDns),
            sanIps: parseCsvItems(issueSanIps),
            sanEmails: parseCsvItems(issueSanEmails),
            csrPem: issueUseCsr && issueCsrPem.trim() ? issueCsrPem.trim() : null,
            subjectType: issueSubjectType,
            subjectId: issueSubjectType === SubjectBindingType.NONE ? null : issueSubjectId || null,
          },
        },
      });
      setIssueModalOpen(false);
      setIssuedBundleModal(data.issueCertificate);
      onNotify(t('pki.notifyCertIssued', { cn: data.issueCertificate.certificate.commonName }));
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('pki.errIssue'));
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWritePki) return;
    setSaving(true);
    try {
      const { data } = await gqlRequest<{ createCertificateAuthority: CertificateAuthority }>({
        token,
        operationName: 'CreateCertificateAuthority',
        query: `
          mutation CreateCertificateAuthority($input: CertificateAuthorityInput!) {
            createCertificateAuthority(input: $input) {
              id
              name
              slug
              caType
            }
          }
        `,
        variables: {
          input: {
            name: caName.trim(),
            slug: caSlug.trim(),
            caType,
            parentCaId: caType === CertificateAuthorityType.INTERMEDIATE ? caParentId || null : null,
            commonName: caCn.trim() || caName.trim(),
            organization: caOrg.trim(),
            organizationalUnit: caOu.trim(),
            country: caCountry.trim(),
            keyAlgorithm: caAlgorithm,
            validityDays: Number(caValidityDays) || 1825,
          },
        },
      });
      setCaModalOpen(false);
      onNotify(t('pki.notifyCaCreated', { name: data.createCertificateAuthority.name }));
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('pki.errCreateCa'));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmRevokeCert = async () => {
    if (!revokeCertTarget || !canWritePki) return;
    setSaving(true);
    try {
      await gqlRequest({
        token,
        operationName: 'RevokeCertificate',
        query: `
          mutation RevokeCertificate($id: ID!, $reason: String) {
            revokeCertificate(id: $id, reason: $reason) {
              success
              message
            }
          }
        `,
        variables: { id: revokeCertTarget.id, reason: revokeReason },
      });
      setRevokeCertTarget(null);
      onNotify(t('pki.notifyCertRevoked', { cn: revokeCertTarget.commonName }));
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('pki.errRevoke'));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmRevokeCa = async () => {
    if (!revokeCaTarget || !canWritePki) return;
    setSaving(true);
    try {
      await gqlRequest({
        token,
        operationName: 'RevokeCertificateAuthority',
        query: `
          mutation RevokeCertificateAuthority($id: ID!, $reason: String) {
            revokeCertificateAuthority(id: $id, reason: $reason) {
              success
              message
            }
          }
        `,
        variables: { id: revokeCaTarget.id, reason: RevocationReason.CA_COMPROMISE },
      });
      setRevokeCaTarget(null);
      onNotify(t('pki.notifyCaRevoked', { name: revokeCaTarget.name }));
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('pki.errRevoke'));
    } finally {
      setSaving(false);
    }
  };

  const handleRenewCertificate = async (cert: PkiCertificate) => {
    if (!canWritePki) return;
    setSaving(true);
    try {
      const { data } = await gqlRequest<{ renewCertificate: IssuedCertificatePayload }>({
        token,
        operationName: 'RenewCertificate',
        query: `
          mutation RenewCertificate($id: ID!, $validityDays: Int) {
            renewCertificate(id: $id, validityDays: $validityDays) {
              privateKeyPem
              chainPem
              certificate {
                id
                caId
                caName
                caType
                serialNumber
                commonName
                subjectDn
                sanDns
                sanIps
                sanEmails
                profile
                keyAlgorithm
                keyUsage
                extKeyUsage
                subjectType
                subjectId
                subjectLabel
                fingerprintSha256
                publicKeyPem
                certificatePem
                chainPem
                csrPem
                status
                validFrom
                validUntil
              }
            }
          }
        `,
        variables: { id: cert.id, validityDays: 365 },
      });
      setIssuedBundleModal(data.renewCertificate);
      onNotify(t('pki.notifyCertRenewed', { cn: cert.commonName }));
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('pki.errRenew'));
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyPem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyPemInput.trim()) return;
    setVerifying(true);
    setVerifyResult(null);
    try {
      const { data } = await gqlRequest<{ verifyCertificatePem: CertificateVerificationResult }>({
        token,
        operationName: 'VerifyCertificatePem',
        query: `
          query VerifyCertificatePem($certificatePem: String!) {
            verifyCertificatePem(certificatePem: $certificatePem) {
              validChain
              withinValidityWindow
              revoked
              revocationReason
              knownInCatalog
              certificateId
              caId
              subject
              issuer
              serialNumber
              fingerprintSha256
              validFrom
              validTo
              isCa
              matchedIssuerSubject
              subjectType
              subjectId
              subjectLabel
            }
          }
        `,
        variables: { certificatePem: verifyPemInput.trim() },
      });
      setVerifyResult(data.verifyCertificatePem);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('pki.errVerify'));
    } finally {
      setVerifying(false);
    }
  };

  const handleVerifySerialHttp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifySerialInput.trim()) return;
    setVerifying(true);
    setVerifySerialResponse(null);
    try {
      const resp = await fetch(`/api/pki/verify/${encodeURIComponent(verifySerialInput.trim())}`);
      const json = (await resp.json()) as Record<string, unknown>;
      setVerifySerialResponse(json);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('pki.errVerify'));
    } finally {
      setVerifying(false);
    }
  };

  const totalBoundEntities =
    (summary?.boundToSystems ?? 0) +
    (summary?.boundToUsers ?? 0) +
    (summary?.boundToDevices ?? 0) +
    (summary?.boundToServices ?? 0);

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#F6821F]" />
            <h1 className="font-display text-xl font-semibold text-white">{t('pki.title')}</h1>
            <InfoTooltip text={t('pki.tooltip')} />
          </div>
          <p className="text-xs text-slate-400 mt-1">{t('pki.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/pki/ca-bundle"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#111827] border border-slate-700 hover:border-slate-500 text-slate-200 rounded-md"
          >
            <Download className="w-3.5 h-3.5 text-[#F6821F]" />
            <span>{t('pki.downloadBundleBtn')}</span>
          </a>

          {canWritePki && (
            <>
              <button
                type="button"
                onClick={openCreateCaModal}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#111827] border border-slate-700 hover:border-[#F6821F]/60 text-white rounded-md cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-[#F6821F]" />
                <span>{t('pki.newCaBtn')}</span>
              </button>
              <button
                type="button"
                onClick={openIssueModal}
                disabled={activeCas.length === 0}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] disabled:opacity-50 text-slate-950 rounded-md transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('pki.issueCertBtn')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-400">{t('pki.kpi.activeCas')}</div>
          <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
            <span className="text-lg font-semibold text-white">{summary?.activeCas ?? 0}</span>
            <span className="text-[11px] text-slate-500">/ {summary?.totalCas ?? 0}</span>
          </div>
        </div>
        <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-400">{t('pki.kpi.activeCerts')}</div>
          <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
            <span className="text-lg font-semibold text-emerald-400">{summary?.activeCertificates ?? 0}</span>
            <span className="text-[11px] text-slate-500">/ {summary?.totalCertificates ?? 0}</span>
          </div>
        </div>
        <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-400">{t('pki.kpi.expiringSoon')}</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-amber-400">
            {summary?.expiringSoonCount ?? 0}
          </div>
        </div>
        <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-400">{t('pki.kpi.revoked')}</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-red-400">
            {summary?.revokedCertificates ?? 0}
          </div>
        </div>
        <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-3.5 col-span-2 md:col-span-1">
          <div className="text-[11px] text-slate-400">{t('pki.kpi.boundEntities')}</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-sky-400">{totalBoundEntities}</div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 pb-3">
        {(
          [
            { id: 'certificates', labelKey: 'pki.tab.certificates', count: certificates.length },
            { id: 'cas', labelKey: 'pki.tab.cas', count: cas.length },
            { id: 'crl', labelKey: 'pki.tab.crl', count: revocations.length },
            { id: 'verify', labelKey: 'pki.tab.verify', count: undefined },
            { id: 'dn-designer', labelKey: 'pki.tab.dnDesigner', count: undefined },
          ] as Array<{ id: PkiSubTab; labelKey: I18nKey; count?: number }>
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#F6821F]/15 text-white border-[#F6821F]/50'
                  : 'bg-[#111827] text-slate-400 hover:text-slate-100 border-slate-800'
              }`}
            >
              <span>{t(tab.labelKey)}</span>
              {typeof tab.count === 'number' && (
                <span className="ml-2 px-1.5 py-0.5 text-[10px] font-mono rounded bg-[#090D16] text-slate-300">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Certificates Catalog */}
      {subTab === 'certificates' && (
        <div className="space-y-4">
          <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-4 grid grid-cols-1 md:grid-cols-5 gap-3">
            <div className="md:col-span-2 relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('pki.searchPlaceholder')}
                className="w-full bg-[#090D16] border border-slate-700/80 rounded pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
              />
            </div>

            <select
              value={filterCaId}
              onChange={(e) => setFilterCaId(e.target.value)}
              className="bg-[#090D16] border border-slate-700/80 rounded px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#F6821F]"
            >
              <option value="">{t('pki.allCas')}</option>
              {cas.map((ca) => (
                <option key={ca.id} value={ca.id}>
                  {ca.name}
                </option>
              ))}
            </select>

            <select
              value={filterProfile}
              onChange={(e) => setFilterProfile(e.target.value)}
              className="bg-[#090D16] border border-slate-700/80 rounded px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#F6821F]"
            >
              <option value="">{t('pki.allProfiles')}</option>
              {PROFILE_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {t(PKI_PROFILE_LABEL_KEYS[p])}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={filterSubjectType}
                onChange={(e) => setFilterSubjectType(e.target.value)}
                className="bg-[#090D16] border border-slate-700/80 rounded px-2 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#F6821F]"
              >
                <option value="">{t('pki.allSubjects')}</option>
                {SUBJECT_TYPE_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {t(PKI_SUBJECT_TYPE_LABEL_KEYS[st])}
                  </option>
                ))}
              </select>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="bg-[#090D16] border border-slate-700/80 rounded px-2 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#F6821F]"
              >
                <option value="">{t('pki.allStatuses')}</option>
                <option value={CertificateStatus.ACTIVE}>{t('pki.status.active')}</option>
                <option value={CertificateStatus.REVOKED}>{t('pki.status.revoked')}</option>
                <option value={CertificateStatus.EXPIRED}>{t('pki.status.expired')}</option>
              </select>
            </div>
          </div>

          <div className="bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 text-[11px] font-medium text-slate-400 bg-[#0D131F]">
                    <th className="py-3 px-4">{t('pki.col.certificate')}</th>
                    <th className="py-3 px-4">{t('pki.col.authority')}</th>
                    <th className="py-3 px-4">{t('pki.col.profile')}</th>
                    <th className="py-3 px-4">{t('pki.col.iamBinding')}</th>
                    <th className="py-3 px-4">{t('pki.col.validity')}</th>
                    <th className="py-3 px-4">{t('pki.col.status')}</th>
                    <th className="py-3 px-4 text-right">{t('pki.col.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-xs">
                  {loading && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        {t('pki.loading')}
                      </td>
                    </tr>
                  )}
                  {!loading && certificates.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        {t('pki.emptyCerts')}
                      </td>
                    </tr>
                  )}
                  {certificates.map((cert) => (
                    <tr key={cert.id} className="hover:bg-slate-800/25">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <FileKey2 className="w-3.5 h-3.5 text-[#F6821F] shrink-0" />
                          <span className="font-medium text-white">{cert.commonName}</span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5 truncate max-w-[260px]">
                          SN {cert.serialNumber.slice(0, 16)}… · {cert.keyAlgorithm}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-200">{cert.caName}</div>
                        <div className="text-[11px] font-mono text-slate-500">{cert.fingerprintSha256.slice(0, 16)}…</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-[#090D16] border border-slate-800 text-slate-200">
                          {t(PKI_PROFILE_LABEL_KEYS[cert.profile] || 'pki.profile.server_tls')}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded border text-[10px] font-medium ${getSubjectBadgeClass(
                              cert.subjectType
                            )}`}
                          >
                            {t(PKI_SUBJECT_TYPE_LABEL_KEYS[cert.subjectType] || 'pki.subject.none')}
                          </span>
                          {cert.subjectLabel && (
                            <span className="text-[11px] text-slate-300 truncate max-w-[210px]">
                              {cert.subjectLabel}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-400 tabular-nums">
                        <div>{new Date(cert.validUntil).toLocaleDateString(locale)}</div>
                        <div className="text-slate-600">{new Date(cert.validFrom).toLocaleDateString(locale)}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded border text-[11px] font-medium ${getStatusBadgeClass(cert.status)}`}>
                          {t(PKI_CERT_STATUS_KEYS[cert.status] || 'pki.status.active')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setInspectCert(cert)}
                            title={t('pki.inspectBtn')}
                            className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              triggerPemDownload(
                                `${cert.commonName.replace(/[^a-zA-Z0-9._-]/g, '_')}.crt.pem`,
                                `${cert.certificatePem.trim()}\n${cert.chainPem.trim()}\n`
                              )
                            }
                            title={t('pki.downloadCertBtn')}
                            className="p-1.5 text-slate-400 hover:text-sky-300 rounded hover:bg-slate-800 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          {canWritePki && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleRenewCertificate(cert)}
                              title={t('pki.renewBtn')}
                              className="p-1.5 text-slate-400 hover:text-emerald-300 rounded hover:bg-slate-800 cursor-pointer disabled:opacity-40"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canWritePki && cert.status === CertificateStatus.ACTIVE && (
                            <button
                              type="button"
                              onClick={() => {
                                setRevokeReason(RevocationReason.KEY_COMPROMISE);
                                setRevokeCertTarget(cert);
                              }}
                              title={t('pki.revokeBtn')}
                              className="p-1.5 text-slate-400 hover:text-red-400 rounded hover:bg-slate-800 cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Certificate Authorities */}
      {subTab === 'cas' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {cas.map((ca) => (
            <div
              key={ca.id}
              className="bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-mono uppercase rounded border ${
                          ca.caType === CertificateAuthorityType.ROOT
                            ? 'bg-[#F6821F]/15 text-[#F6821F] border-[#F6821F]/30'
                            : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                        }`}
                      >
                        {ca.caType === CertificateAuthorityType.ROOT ? t('pki.caType.root') : t('pki.caType.intermediate')}
                      </span>
                      <h3 className="font-display text-sm font-semibold text-white truncate">{ca.name}</h3>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-1 break-all">{ca.subjectDn}</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded border text-[11px] font-medium shrink-0 ${getStatusBadgeClass(ca.status)}`}>
                    {t(PKI_CA_STATUS_KEYS[ca.status] || 'pki.status.active')}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-2 text-xs bg-[#090D16] border border-slate-800 rounded p-3">
                  <div>
                    <dt className="text-[10px] text-slate-500">{t('pki.field.algorithm')}</dt>
                    <dd className="font-mono text-slate-200">{ca.keyAlgorithm}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] text-slate-500">{t('pki.field.issuedCount')}</dt>
                    <dd className="font-mono text-slate-200">
                      {ca.issuedCount} · CRL #{ca.crlNumber}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] text-slate-500">{t('pki.field.parentCa')}</dt>
                    <dd className="text-slate-300 truncate">{ca.parentCaName || t('pki.selfSignedRoot')}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] text-slate-500">{t('pki.field.validUntil')}</dt>
                    <dd className="font-mono text-slate-300">{new Date(ca.validUntil).toLocaleDateString(locale)}</dd>
                  </div>
                </dl>

                <div className="text-[11px] font-mono text-slate-500 truncate">
                  SHA-256: {ca.fingerprintSha256}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setInspectCa(ca)}
                    className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] bg-[#090D16] border border-slate-700 hover:border-slate-500 text-slate-200 rounded cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    <span>{t('pki.inspectBtn')}</span>
                  </button>
                  <a
                    href={`/api/pki/ca/${ca.id}/cert`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] bg-[#090D16] border border-slate-700 hover:border-sky-500/60 text-sky-300 rounded"
                  >
                    <Download className="w-3 h-3" />
                    <span>CA PEM</span>
                  </a>
                  <a
                    href={`/api/pki/ca/${ca.id}/crl`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] bg-[#090D16] border border-slate-700 hover:border-[#F6821F]/60 text-amber-300 rounded"
                  >
                    <Download className="w-3 h-3" />
                    <span>CRL v2</span>
                  </a>
                </div>

                {canWritePki && ca.id !== 'ca-root-g1' && ca.status === CertificateAuthorityStatus.ACTIVE && (
                  <button
                    type="button"
                    onClick={() => setRevokeCaTarget(ca)}
                    className="px-2.5 py-1.5 text-[11px] border border-red-800/60 text-red-300 hover:bg-red-950/40 rounded cursor-pointer"
                  >
                    {t('pki.revokeBtn')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 3: CRL & Revocations */}
      {subTab === 'crl' && (
        <div className="space-y-4">
          <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">{t('pki.crl.endpointsTitle')}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {cas.map((ca) => (
                <div
                  key={ca.id}
                  className="bg-[#090D16] border border-slate-800 rounded p-3 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-white truncate">{ca.name}</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      /api/pki/ca/{ca.id}/crl · CRL #{ca.crlNumber}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`/api/pki/ca/${ca.id}/crl`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 text-[11px] border border-slate-700 hover:border-slate-500 text-slate-200 rounded"
                    >
                      PEM
                    </a>
                    <a
                      href={`/api/pki/ca/${ca.id}/crl?format=der`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 text-[11px] border border-slate-700 hover:border-[#F6821F]/60 text-[#F6821F] rounded"
                    >
                      DER (.crl)
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 text-[11px] font-medium text-slate-400 bg-[#0D131F]">
                    <th className="py-3 px-4">{t('pki.col.certificate')}</th>
                    <th className="py-3 px-4">{t('pki.col.authority')}</th>
                    <th className="py-3 px-4">{t('pki.crl.reasonCol')}</th>
                    <th className="py-3 px-4">{t('pki.crl.revokedByCol')}</th>
                    <th className="py-3 px-4">{t('pki.crl.revokedAtCol')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-xs">
                  {revocations.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        {t('pki.crl.empty')}
                      </td>
                    </tr>
                  )}
                  {revocations.map((rev) => (
                    <tr key={rev.id} className="hover:bg-slate-800/25">
                      <td className="py-3 px-4">
                        <div className="font-medium text-white">{rev.commonName || rev.certificateId}</div>
                        <div className="text-[11px] font-mono text-slate-500">SN {rev.serialNumber}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-300">{rev.caName}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-red-500/15 border border-red-500/30 text-red-300 text-[11px] font-mono">
                          {t(PKI_REASON_LABEL_KEYS[rev.reason] || 'pki.reason.unspecified')}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300">{rev.revokedBy}</td>
                      <td className="py-3 px-4 font-mono text-slate-400">
                        {new Date(rev.revokedAt).toLocaleString(locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Chain & OCSP Verifier */}
      {subTab === 'verify' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <ShieldCheck className="w-4 h-4 text-[#F6821F]" />
              <h2 className="text-sm font-semibold text-white">{t('pki.verify.pemTitle')}</h2>
            </div>

            <form onSubmit={handleVerifyPem} className="space-y-3">
              <textarea
                rows={7}
                required
                value={verifyPemInput}
                onChange={(e) => setVerifyPemInput(e.target.value)}
                placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----"
                className="w-full bg-[#090D16] border border-slate-700 rounded p-3 text-[11px] font-mono text-slate-200 focus:outline-none focus:border-[#F6821F]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                {certificates[0] && (
                  <button
                    type="button"
                    onClick={() => setVerifyPemInput(certificates[0].certificatePem)}
                    className="px-2.5 py-1.5 text-[11px] bg-[#090D16] border border-slate-700 hover:border-slate-500 text-slate-300 rounded cursor-pointer"
                  >
                    {t('pki.verify.loadSample')}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={verifying}
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md cursor-pointer disabled:opacity-50"
                >
                  {verifying ? t('pki.verify.checking') : t('pki.verify.checkChainBtn')}
                </button>
              </div>
            </form>

            {verifyResult && (
              <div className="bg-[#090D16] border border-slate-800 rounded-md p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  {verifyResult.validChain && verifyResult.withinValidityWindow && !verifyResult.revoked ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t('pki.verify.trustedGood')}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-500/15 border border-red-500/30 text-red-300 font-semibold">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>
                        {verifyResult.revoked ? t('pki.status.revoked') : t('pki.verify.untrusted')}
                      </span>
                    </span>
                  )}
                  {verifyResult.subjectLabel && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 font-mono text-[11px]">
                      <Link2 className="w-3 h-3" />
                      <span>{verifyResult.subjectLabel}</span>
                    </span>
                  )}
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <dt className="text-slate-500">{t('pki.field.subject')}</dt>
                    <dd className="font-mono text-slate-200 break-all">{verifyResult.subject}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">{t('pki.field.issuer')}</dt>
                    <dd className="font-mono text-slate-200 break-all">{verifyResult.issuer}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">{t('pki.field.serial')}</dt>
                    <dd className="font-mono text-slate-300">{verifyResult.serialNumber}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">SHA-256</dt>
                    <dd className="font-mono text-slate-300 break-all">{verifyResult.fingerprintSha256}</dd>
                  </div>
                </dl>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <Search className="w-4 h-4 text-[#F6821F]" />
              <h2 className="text-sm font-semibold text-white">{t('pki.verify.ocspTitle')}</h2>
            </div>

            <form onSubmit={handleVerifySerialHttp} className="space-y-3">
              <label className="block text-xs text-slate-300">{t('pki.field.serial')}</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={verifySerialInput}
                  onChange={(e) => setVerifySerialInput(e.target.value)}
                  placeholder="HEX Serial"
                  className="flex-1 bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#F6821F]"
                />
                <button
                  type="submit"
                  disabled={verifying}
                  className="px-3.5 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded cursor-pointer"
                >
                  {t('pki.verify.queryBtn')}
                </button>
              </div>
              {certificates[0] && (
                <button
                  type="button"
                  onClick={() => setVerifySerialInput(certificates[0].serialNumber)}
                  className="text-[11px] text-[#F6821F] hover:underline cursor-pointer"
                >
                  {t('pki.verify.useFirstSerial')}: {certificates[0].serialNumber.slice(0, 16)}…
                </button>
              )}
            </form>

            {verifySerialResponse && (
              <pre className="bg-[#090D16] border border-slate-800 rounded p-3 text-[11px] font-mono text-slate-200 overflow-x-auto max-h-72">
                {JSON.stringify(verifySerialResponse, null, 2)}
              </pre>
            )}
          </div>
        </div>
      )}

      {/* Tab 5: Distinguished Name Designer */}
      {subTab === 'dn-designer' && (
        <DistinguishedNameDesigner
          initialFields={dnSeedFields}
          canWritePki={canWritePki}
          onNotify={(msg) => onNotify(msg)}
          onApplyToCertificate={(fields) => {
            if (!issueCaId && activeCas[0]) setIssueCaId(activeCas[0].id);
            setIssueCn(fields.commonName);
            if (fields.organization) setIssueOrg(fields.organization);
            if (fields.organizationalUnit) setIssueOu(fields.organizationalUnit);
            if (fields.country) setIssueCountry(fields.country);
            setIssueModalOpen(true);
          }}
          onApplyToCa={(fields) => {
            if (caType === CertificateAuthorityType.INTERMEDIATE && !caParentId && activeCas[0]) {
              setCaParentId(activeCas[0].id);
            }
            setCaCn(fields.commonName);
            if (fields.organization) setCaOrg(fields.organization);
            if (fields.organizationalUnit) setCaOu(fields.organizationalUnit);
            if (fields.country) setCaCountry(fields.country);
            setCaModalOpen(true);
          }}
        />
      )}

      {/* Modal: Issue Certificate */}
      {issueModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-2xl w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <FileKey2 className="w-4 h-4 text-[#F6821F]" />
                <h3 className="font-display text-base font-semibold text-white">{t('pki.modal.issueTitle')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setIssueModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleIssueCertificate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('pki.field.issuingCa')}</label>
                  <select
                    required
                    value={issueCaId}
                    onChange={(e) => setIssueCaId(e.target.value)}
                    className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs text-white"
                  >
                    {activeCas.map((ca) => (
                      <option key={ca.id} value={ca.id}>
                        {ca.name} ({ca.caType})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('pki.col.profile')}</label>
                  <select
                    value={issueProfile}
                    onChange={(e) => setIssueProfile(e.target.value as CertificateProfile)}
                    className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs text-white"
                  >
                    {PROFILE_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {t(PKI_PROFILE_LABEL_KEYS[p])}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* IAM Identity Binding */}
              <div className="p-3 bg-[#090D16] border border-slate-800 rounded-md space-y-3">
                <div className="text-[11px] font-semibold text-[#F6821F] flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5" />
                  <span>{t('pki.field.iamBindingSection')}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">{t('pki.field.subjectType')}</label>
                    <select
                      value={issueSubjectType}
                      onChange={(e) => {
                        const nextType = e.target.value as SubjectBindingType;
                        const defaultId =
                          nextType === SubjectBindingType.SYSTEM
                            ? systems[0]?.id || ''
                            : nextType === SubjectBindingType.USER
                              ? users[0]?.id || ''
                              : nextType === SubjectBindingType.DEVICE
                                ? devices[0]?.id || ''
                                : nextType === SubjectBindingType.SERVICE
                                  ? services[0]?.id || ''
                                  : '';
                        applyEntityBindingDefaults(nextType, defaultId);
                      }}
                      className="w-full bg-[#111827] border border-slate-700 rounded px-3 py-2 text-xs text-white"
                    >
                      {SUBJECT_TYPE_OPTIONS.map((st) => (
                        <option key={st} value={st} disabled={st === SubjectBindingType.USER && !canReadUsers}>
                          {t(PKI_SUBJECT_TYPE_LABEL_KEYS[st])}
                        </option>
                      ))}
                    </select>
                  </div>

                  {issueSubjectType !== SubjectBindingType.NONE && (
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">{t('pki.field.subjectEntity')}</label>
                      <select
                        value={issueSubjectId}
                        onChange={(e) => applyEntityBindingDefaults(issueSubjectType, e.target.value)}
                        className="w-full bg-[#111827] border border-slate-700 rounded px-3 py-2 text-xs text-white"
                      >
                        {issueSubjectType === SubjectBindingType.SYSTEM &&
                          systems.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.slug})
                            </option>
                          ))}
                        {issueSubjectType === SubjectBindingType.USER &&
                          users.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.displayName} ({u.email})
                            </option>
                          ))}
                        {issueSubjectType === SubjectBindingType.DEVICE &&
                          devices.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name} ({d.deviceIdentifier})
                            </option>
                          ))}
                        {issueSubjectType === SubjectBindingType.SERVICE &&
                          services.map((sv) => (
                            <option key={sv.id} value={sv.id}>
                              {sv.name} ({sv.clientId})
                            </option>
                          ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-300 mb-1">{t('pki.field.commonName')}</label>
                  <input
                    type="text"
                    required
                    value={issueCn}
                    onChange={(e) => {
                      setIssueCn(e.target.value);
                      setIssueDnCustom(null);
                    }}
                    placeholder="api.service.local"
                    className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('pki.field.validityDays')}</label>
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    required
                    value={issueValidityDays}
                    onChange={(e) => setIssueValidityDays(Number(e.target.value))}
                    className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('pki.field.algorithm')}</label>
                  <select
                    disabled={issueUseCsr}
                    value={issueAlgorithm}
                    onChange={(e) => setIssueAlgorithm(e.target.value as PkiKeyAlgorithm)}
                    className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs text-white disabled:opacity-50"
                  >
                    {ALGORITHM_OPTIONS.map((alg) => (
                      <option key={alg} value={alg}>
                        {alg}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('pki.field.organization')}</label>
                  <input
                    type="text"
                    value={issueOrg}
                    onChange={(e) => {
                      setIssueOrg(e.target.value);
                      setIssueDnCustom(null);
                    }}
                    className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('pki.field.country')}</label>
                  <input
                    type="text"
                    maxLength={2}
                    value={issueCountry}
                    onChange={(e) => {
                      setIssueCountry(e.target.value.toUpperCase());
                      setIssueDnCustom(null);
                    }}
                    className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                  <span>{t('dnDesigner.dnFieldLabel')}</span>
                  <InfoTooltip text={t('dnDesigner.dnFieldTooltip')} />
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={formattedIssueDn}
                    onChange={(e) => handleIssueDnChange(e.target.value)}
                    placeholder="CN=api.service.local, OU=Platform, O=Smart Target IAM Authority, C=BR"
                    className="flex-1 min-w-0 bg-[#090D16] border border-slate-700 focus:border-[#F6821F] rounded px-3 py-2 text-xs font-mono text-emerald-300 placeholder:text-slate-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setDnPopupTarget('certificate')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 rounded transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#F6821F]" />
                    <span>{t('dnDesigner.openPopupBtn')}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">SAN DNS</label>
                  <input
                    type="text"
                    value={issueSanDns}
                    onChange={(e) => setIssueSanDns(e.target.value)}
                    placeholder="host1.local, host2.local"
                    className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">SAN IP</label>
                  <input
                    type="text"
                    value={issueSanIps}
                    onChange={(e) => setIssueSanIps(e.target.value)}
                    placeholder="127.0.0.1, 10.0.0.5"
                    className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">SAN Email</label>
                  <input
                    type="text"
                    value={issueSanEmails}
                    onChange={(e) => setIssueSanEmails(e.target.value)}
                    placeholder="user@domain.com"
                    className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={issueUseCsr}
                    onChange={(e) => setIssueUseCsr(e.target.checked)}
                    className="rounded border-slate-600 bg-[#090D16] text-[#F6821F]"
                  />
                  <span>{t('pki.field.signExternalCsr')}</span>
                </label>
                {issueUseCsr && (
                  <textarea
                    rows={4}
                    required={issueUseCsr}
                    value={issueCsrPem}
                    onChange={(e) => setIssueCsrPem(e.target.value)}
                    placeholder="-----BEGIN CERTIFICATE REQUEST-----&#10;...&#10;-----END CERTIFICATE REQUEST-----"
                    className="w-full bg-[#090D16] border border-slate-700 rounded p-2.5 text-[11px] font-mono text-slate-200"
                  />
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIssueModalOpen(false)}
                  className="px-4 py-2 text-xs text-slate-300 border border-slate-700 rounded-md cursor-pointer"
                >
                  {t('pki.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md cursor-pointer disabled:opacity-50"
                >
                  {saving ? t('pki.issuing') : t('pki.issueConfirmBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Certificate Authority */}
      {caModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#F6821F]" />
                <h3 className="font-display text-base font-semibold text-white">{t('pki.modal.createCaTitle')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setCaModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCa} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('pki.field.caName')}</label>
                  <input
                    type="text"
                    required
                    value={caName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCaName(val);
                      if (!caSlug) {
                        setCaSlug(
                          val
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/^-+|-+$/g, '')
                        );
                      }
                      if (!caCn) setCaCn(val);
                    }}
                    placeholder="EdgePay Issuing CA G1"
                    className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Slug</label>
                  <input
                    type="text"
                    required
                    value={caSlug}
                    onChange={(e) => setCaSlug(e.target.value)}
                    placeholder="edgepay-issuing-g1"
                    className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('pki.field.caType')}</label>
                  <select
                    value={caType}
                    onChange={(e) => setCaType(e.target.value as CertificateAuthorityType)}
                    className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs text-white"
                  >
                    <option value={CertificateAuthorityType.INTERMEDIATE}>{t('pki.caType.intermediate')}</option>
                    <option value={CertificateAuthorityType.ROOT}>{t('pki.caType.root')}</option>
                  </select>
                </div>

                {caType === CertificateAuthorityType.INTERMEDIATE && (
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">{t('pki.field.parentCa')}</label>
                    <select
                      required
                      value={caParentId}
                      onChange={(e) => setCaParentId(e.target.value)}
                      className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs text-white"
                    >
                      {activeCas.map((ca) => (
                        <option key={ca.id} value={ca.id}>
                          {ca.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">{t('pki.field.commonName')}</label>
                <input
                  type="text"
                  required
                  value={caCn}
                  onChange={(e) => {
                    setCaCn(e.target.value);
                    setCaDnCustom(null);
                  }}
                  className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs font-mono text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('pki.field.algorithm')}</label>
                  <select
                    value={caAlgorithm}
                    onChange={(e) => setCaAlgorithm(e.target.value as PkiKeyAlgorithm)}
                    className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs text-white"
                  >
                    {ALGORITHM_OPTIONS.map((alg) => (
                      <option key={alg} value={alg}>
                        {alg}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">{t('pki.field.validityDays')}</label>
                  <input
                    type="number"
                    min={30}
                    max={7300}
                    required
                    value={caValidityDays}
                    onChange={(e) => setCaValidityDays(Number(e.target.value))}
                    className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <input
                  type="text"
                  value={caOrg}
                  onChange={(e) => {
                    setCaOrg(e.target.value);
                    setCaDnCustom(null);
                  }}
                  placeholder={t('pki.field.organization')}
                  className="bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={caOu}
                  onChange={(e) => {
                    setCaOu(e.target.value);
                    setCaDnCustom(null);
                  }}
                  placeholder="OU"
                  className="bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  maxLength={2}
                  value={caCountry}
                  onChange={(e) => {
                    setCaCountry(e.target.value.toUpperCase());
                    setCaDnCustom(null);
                  }}
                  placeholder={t('pki.field.country')}
                  className="bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs font-mono text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                  <span>{t('dnDesigner.dnFieldLabel')}</span>
                  <InfoTooltip text={t('dnDesigner.dnFieldTooltip')} />
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={formattedCaDn}
                    onChange={(e) => handleCaDnChange(e.target.value)}
                    placeholder="CN=Enterprise Root CA G1, OU=Trust Services, O=Smart Target IAM Authority, C=BR"
                    className="flex-1 min-w-0 bg-[#090D16] border border-slate-700 focus:border-[#F6821F] rounded px-3 py-2 text-xs font-mono text-emerald-300 placeholder:text-slate-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setDnPopupTarget('ca')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 rounded transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#F6821F]" />
                    <span>{t('dnDesigner.openPopupBtn')}</span>
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setCaModalOpen(false)}
                  className="px-4 py-2 text-xs text-slate-300 border border-slate-700 rounded-md cursor-pointer"
                >
                  {t('pki.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] text-slate-950 rounded-md cursor-pointer disabled:opacity-50"
                >
                  {t('pki.createCaConfirmBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: One-Time Private Key + Fullchain Download after Issuance/Renewal */}
      {issuedBundleModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-2xl w-full bg-[#111827] border border-emerald-500/40 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <h3 className="font-display text-base font-semibold text-white">
                  {t('pki.modal.issuedSuccessTitle')} — {issuedBundleModal.certificate.commonName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIssuedBundleModal(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {issuedBundleModal.privateKeyPem && (
              <div className="p-3 rounded bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                {t('pki.modal.oneTimeKeyWarning')}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>Certificate + Chain (PEM)</span>
                  <button
                    type="button"
                    onClick={() =>
                      triggerPemDownload(
                        `${issuedBundleModal.certificate.commonName}.fullchain.pem`,
                        `${issuedBundleModal.certificate.certificatePem.trim()}\n${issuedBundleModal.chainPem.trim()}\n`
                      )
                    }
                    className="text-[#F6821F] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download PEM</span>
                  </button>
                </div>
                <textarea
                  readOnly
                  rows={7}
                  value={`${issuedBundleModal.certificate.certificatePem.trim()}\n${issuedBundleModal.chainPem.trim()}`}
                  className="w-full bg-[#090D16] border border-slate-800 rounded p-2 text-[10px] font-mono text-slate-300"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>{t('pki.field.privateKeyOneTime')}</span>
                  {issuedBundleModal.privateKeyPem && (
                    <button
                      type="button"
                      onClick={() =>
                        triggerPemDownload(
                          `${issuedBundleModal.certificate.commonName}.key.pem`,
                          issuedBundleModal.privateKeyPem || ''
                        )
                      }
                      className="text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download Key</span>
                    </button>
                  )}
                </div>
                <textarea
                  readOnly
                  rows={7}
                  value={issuedBundleModal.privateKeyPem || t('pki.modal.externalCsrNoKey')}
                  className="w-full bg-[#090D16] border border-slate-800 rounded p-2 text-[10px] font-mono text-emerald-300"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setIssuedBundleModal(null)}
                className="px-4 py-2 text-xs font-semibold bg-[#F6821F] text-slate-950 rounded-md cursor-pointer"
              >
                {t('pki.closeBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Inspect Certificate */}
      {inspectCert && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-2xl w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-base font-semibold text-white">{inspectCert.commonName}</h3>
                <div className="text-[11px] font-mono text-slate-400">SN {inspectCert.serialNumber}</div>
              </div>
              <button
                type="button"
                onClick={() => setInspectCert(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-[#090D16] border border-slate-800 rounded p-3">
              <div>
                <dt className="text-[10px] text-slate-500">{t('pki.field.subject')}</dt>
                <dd className="font-mono text-slate-200 break-all">{inspectCert.subjectDn}</dd>
              </div>
              <div>
                <dt className="text-[10px] text-slate-500">{t('pki.col.iamBinding')}</dt>
                <dd className="text-slate-200">
                  {t(PKI_SUBJECT_TYPE_LABEL_KEYS[inspectCert.subjectType])}
                  {inspectCert.subjectLabel ? ` · ${inspectCert.subjectLabel}` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-slate-500">SANs</dt>
                <dd className="font-mono text-[11px] text-slate-300 break-all">
                  {[...inspectCert.sanDns, ...inspectCert.sanIps, ...inspectCert.sanEmails].join(', ') || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-slate-500">Key Usage / EKU</dt>
                <dd className="font-mono text-[11px] text-slate-300">
                  {[...inspectCert.keyUsage, ...inspectCert.extKeyUsage].join(', ')}
                </dd>
              </div>
            </dl>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>X.509 PEM</span>
                <button
                  type="button"
                  onClick={() => void handleCopyText(inspectCert.certificatePem)}
                  className="inline-flex items-center gap-1 text-[#F6821F] hover:underline cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>{t('pki.copyPemBtn')}</span>
                </button>
              </div>
              <textarea
                readOnly
                rows={8}
                value={inspectCert.certificatePem}
                className="w-full bg-[#090D16] border border-slate-800 rounded p-2.5 text-[10px] font-mono text-slate-300"
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal: Inspect CA */}
      {inspectCa && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-xl w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-base font-semibold text-white">{inspectCa.name}</h3>
                <div className="text-[11px] font-mono text-slate-400">{inspectCa.subjectDn}</div>
              </div>
              <button
                type="button"
                onClick={() => setInspectCa(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>CA X.509 PEM</span>
              <button
                type="button"
                onClick={() => void handleCopyText(inspectCa.certificatePem)}
                className="inline-flex items-center gap-1 text-[#F6821F] hover:underline cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>{t('pki.copyPemBtn')}</span>
              </button>
            </div>
            <textarea
              readOnly
              rows={9}
              value={inspectCa.certificatePem}
              className="w-full bg-[#090D16] border border-slate-800 rounded p-2.5 text-[10px] font-mono text-slate-300"
            />
          </div>
        </div>
      )}

      {/* Modal: Revoke Certificate */}
      {revokeCertTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#111827] border border-red-800/60 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-red-400">
                <Ban className="w-4 h-4" />
                <h3 className="font-display text-sm font-semibold text-white">{t('pki.modal.revokeCertTitle')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setRevokeCertTarget(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300">
              {t('pki.modal.revokeCertConfirm', {
                cn: revokeCertTarget.commonName,
                serial: revokeCertTarget.serialNumber.slice(0, 16),
              })}
            </p>
            <div>
              <label className="block text-xs text-slate-300 mb-1">{t('pki.crl.reasonCol')}</label>
              <select
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value as RevocationReason)}
                className="w-full bg-[#090D16] border border-slate-700 rounded px-3 py-2 text-xs text-white"
              >
                {REVOCATION_REASON_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {t(PKI_REASON_LABEL_KEYS[r])}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRevokeCertTarget(null)}
                className="px-3.5 py-1.5 text-xs text-slate-300 border border-slate-700 rounded cursor-pointer"
              >
                {t('pki.cancel')}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirmRevokeCert()}
                className="px-3.5 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded cursor-pointer disabled:opacity-50"
              >
                {t('pki.revokeConfirmBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Revoke CA */}
      {revokeCaTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#111827] border border-red-800/60 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-sm font-semibold text-white">{t('pki.modal.revokeCaTitle')}</h3>
              <button
                type="button"
                onClick={() => setRevokeCaTarget(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300">
              {t('pki.modal.revokeCaConfirm', { name: revokeCaTarget.name })}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRevokeCaTarget(null)}
                className="px-3.5 py-1.5 text-xs text-slate-300 border border-slate-700 rounded cursor-pointer"
              >
                {t('pki.cancel')}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirmRevokeCa()}
                className="px-3.5 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded cursor-pointer disabled:opacity-50"
              >
                {t('pki.revokeConfirmBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Popup Modal: Distinguished Name Designer */}
      <DistinguishedNameDesignerModal
        open={dnPopupTarget !== null}
        initialDnString={dnPopupTarget === 'certificate' ? formattedIssueDn : formattedCaDn}
        initialFields={
          dnPopupTarget === 'certificate'
            ? {
                commonName: issueCn,
                organization: issueOrg,
                organizationalUnit: issueOu,
                country: issueCountry,
              }
            : {
                commonName: caCn || caName,
                organization: caOrg,
                organizationalUnit: caOu,
                country: caCountry,
              }
        }
        onClose={() => setDnPopupTarget(null)}
        onNotify={(msg) => onNotify(msg)}
        onApply={(fields, formattedDn) => {
          if (dnPopupTarget === 'certificate') {
            setIssueDnCustom(formattedDn);
            if (fields.commonName) setIssueCn(fields.commonName);
            if (fields.organization) setIssueOrg(fields.organization);
            if (fields.organizationalUnit) setIssueOu(fields.organizationalUnit);
            if (fields.country) setIssueCountry(fields.country);
          } else if (dnPopupTarget === 'ca') {
            setCaDnCustom(formattedDn);
            if (fields.commonName) setCaCn(fields.commonName);
            if (fields.organization) setCaOrg(fields.organization);
            if (fields.organizationalUnit) setCaOu(fields.organizationalUnit);
            if (fields.country) setCaCountry(fields.country);
          }
        }}
      />
    </div>
  );
};
