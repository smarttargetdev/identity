/**
 * File: Enums.ts
 * Kind: TypeScript
 * Container: /infrastructure
 * Summary: Enums tipados de domínio compartilhados entre infraestrutura, API GraphQL e interface web.
 * Version: 1.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

export const ExecutionEnvironment = {
  DEVELOPMENT: 0,
  STAGING: 1,
  PRODUCTION: 2,
} as const;
export type ExecutionEnvironment = (typeof ExecutionEnvironment)[keyof typeof ExecutionEnvironment];

export interface ExecutionEnvironmentDescriptor {
  value: ExecutionEnvironment;
  label: string;
  code: string;
}

export const EXECUTION_ENVIRONMENT_DESCRIPTIONS: Record<ExecutionEnvironment, string> = {
  [ExecutionEnvironment.DEVELOPMENT]: 'Desenvolvimento',
  [ExecutionEnvironment.STAGING]: 'Homologação',
  [ExecutionEnvironment.PRODUCTION]: 'Produção',
};

export const EXECUTION_ENVIRONMENT_CODES: Record<ExecutionEnvironment, string> = {
  [ExecutionEnvironment.DEVELOPMENT]: 'development',
  [ExecutionEnvironment.STAGING]: 'staging',
  [ExecutionEnvironment.PRODUCTION]: 'production',
};

export const EXECUTION_ENVIRONMENTS_META: ReadonlyArray<ExecutionEnvironmentDescriptor> = [
  {
    value: ExecutionEnvironment.DEVELOPMENT,
    label: EXECUTION_ENVIRONMENT_DESCRIPTIONS[ExecutionEnvironment.DEVELOPMENT],
    code: EXECUTION_ENVIRONMENT_CODES[ExecutionEnvironment.DEVELOPMENT],
  },
  {
    value: ExecutionEnvironment.STAGING,
    label: EXECUTION_ENVIRONMENT_DESCRIPTIONS[ExecutionEnvironment.STAGING],
    code: EXECUTION_ENVIRONMENT_CODES[ExecutionEnvironment.STAGING],
  },
  {
    value: ExecutionEnvironment.PRODUCTION,
    label: EXECUTION_ENVIRONMENT_DESCRIPTIONS[ExecutionEnvironment.PRODUCTION],
    code: EXECUTION_ENVIRONMENT_CODES[ExecutionEnvironment.PRODUCTION],
  },
];

export function getExecutionEnvironmentDescription(
  env: ExecutionEnvironment | number | string | null | undefined
): string {
  const parsed = parseExecutionEnvironment(env);
  return EXECUTION_ENVIRONMENT_DESCRIPTIONS[parsed];
}

export function parseExecutionEnvironment(val: unknown): ExecutionEnvironment {
  if (
    val === ExecutionEnvironment.PRODUCTION ||
    val === '2' ||
    val === 'Produção' ||
    val === 'Production' ||
    val === 'PRODUCTION' ||
    val === 'production'
  ) {
    return ExecutionEnvironment.PRODUCTION;
  }
  if (
    val === ExecutionEnvironment.STAGING ||
    val === '1' ||
    val === 'Homologação' ||
    val === 'Staging' ||
    val === 'STAGING' ||
    val === 'staging'
  ) {
    return ExecutionEnvironment.STAGING;
  }
  return ExecutionEnvironment.DEVELOPMENT;
}

export const SigningAlgorithm = {
  RS256: 'RS256',
  HS256: 'HS256',
} as const;
export type SigningAlgorithm = (typeof SigningAlgorithm)[keyof typeof SigningAlgorithm];

export const SystemStatus = {
  ACTIVE: 'active',
  DISABLED: 'disabled',
} as const;
export type SystemStatus = (typeof SystemStatus)[keyof typeof SystemStatus];

export const MfaPreferredMethod = {
  TOTP: 'totp',
  SMS: 'sms',
  NONE: 'none',
} as const;
export type MfaPreferredMethod = (typeof MfaPreferredMethod)[keyof typeof MfaPreferredMethod];

export const MfaChallengeMethod = {
  TOTP: 'totp',
  SMS: 'sms',
  BACKUP_CODE: 'backup_code',
} as const;
export type MfaChallengeMethod = (typeof MfaChallengeMethod)[keyof typeof MfaChallengeMethod];

export const UserStatus = {
  ACTIVE: 'active',
  LOCKED: 'locked',
  ANONYMIZED: 'anonymized',
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

export const ClaimValueType = {
  STRING: 'string',
  NUMBER: 'number',
  BOOLEAN: 'boolean',
  JSON: 'json',
} as const;
export type ClaimValueType = (typeof ClaimValueType)[keyof typeof ClaimValueType];

export const IdentityProviderType = {
  GOOGLE: 'google',
  GITHUB: 'github',
  ENTERPRISE: 'enterprise',
  MICROSOFT: 'microsoft',
} as const;
export type IdentityProviderType = (typeof IdentityProviderType)[keyof typeof IdentityProviderType];

export const AuditStatus = {
  SUCCESS: 'success',
  DENIED: 'denied',
  ERROR: 'error',
} as const;
export type AuditStatus = (typeof AuditStatus)[keyof typeof AuditStatus];

export const HealthTransitionStatus = {
  HEALTHY: 'healthy',
  DEGRADED: 'degraded',
  CRITICAL: 'critical',
} as const;
export type HealthTransitionStatus = (typeof HealthTransitionStatus)[keyof typeof HealthTransitionStatus];

export const EdgeCacheStatus = {
  HIT: 'HIT',
  MISS: 'MISS',
  BYPASS: 'BYPASS',
} as const;
export type EdgeCacheStatus = (typeof EdgeCacheStatus)[keyof typeof EdgeCacheStatus];

export const IdentifierSeparator = {
  UNDERSCORE: '_',
  HYPHEN: '-',
} as const;
export type IdentifierSeparator = (typeof IdentifierSeparator)[keyof typeof IdentifierSeparator];

export const PhoneType = {
  FIXO: 'Fixo',
  MOVEL: 'Móvel',
  WHATSAPP: 'WhatsApp',
  SKYPE: 'Skype',
  RESIDENCIAL: 'Residencial',
  COMERCIAL: 'Comercial',
} as const;
export type PhoneType = (typeof PhoneType)[keyof typeof PhoneType];

export const DeviceType = {
  WORKSTATION: 'workstation',
  MOBILE: 'mobile',
  SERVER: 'server',
  IOT: 'iot',
  SECURITY_KEY: 'security_key',
} as const;
export type DeviceType = (typeof DeviceType)[keyof typeof DeviceType];

export const DeviceStatus = {
  TRUSTED: 'trusted',
  PENDING: 'pending',
  REVOKED: 'revoked',
  BLOCKED: 'blocked',
} as const;
export type DeviceStatus = (typeof DeviceStatus)[keyof typeof DeviceStatus];

export const ServiceType = {
  MICROSERVICE: 'microservice',
  WORKER: 'worker',
  API_GATEWAY: 'api_gateway',
  WEBHOOK: 'webhook',
  CRON_JOB: 'cron_job',
} as const;
export type ServiceType = (typeof ServiceType)[keyof typeof ServiceType];

export const ServiceStatus = {
  ACTIVE: 'active',
  DISABLED: 'disabled',
  SUSPENDED: 'suspended',
} as const;
export type ServiceStatus = (typeof ServiceStatus)[keyof typeof ServiceStatus];

export const CertificateAuthorityType = {
  ROOT: 'root',
  INTERMEDIATE: 'intermediate',
} as const;
export type CertificateAuthorityType =
  (typeof CertificateAuthorityType)[keyof typeof CertificateAuthorityType];

export const CertificateAuthorityStatus = {
  ACTIVE: 'active',
  REVOKED: 'revoked',
  EXPIRED: 'expired',
  SUSPENDED: 'suspended',
} as const;
export type CertificateAuthorityStatus =
  (typeof CertificateAuthorityStatus)[keyof typeof CertificateAuthorityStatus];

export const PkiKeyAlgorithm = {
  ECDSA_P256: 'ECDSA-P256',
  ECDSA_P384: 'ECDSA-P384',
  RSA_2048: 'RSA-2048',
  RSA_4096: 'RSA-4096',
} as const;
export type PkiKeyAlgorithm = (typeof PkiKeyAlgorithm)[keyof typeof PkiKeyAlgorithm];

export const CertificateProfile = {
  SERVER_TLS: 'server_tls',
  CLIENT_MTLS: 'client_mtls',
  DEVICE_ATTESTATION: 'device_attestation',
  SERVICE_WORKLOAD: 'service_workload',
  CODE_SIGNING: 'code_signing',
  USER_SMIME: 'user_smime',
} as const;
export type CertificateProfile = (typeof CertificateProfile)[keyof typeof CertificateProfile];

export const CertificateStatus = {
  ACTIVE: 'active',
  REVOKED: 'revoked',
  EXPIRED: 'expired',
} as const;
export type CertificateStatus = (typeof CertificateStatus)[keyof typeof CertificateStatus];

export const SubjectBindingType = {
  NONE: 'none',
  SYSTEM: 'system',
  USER: 'user',
  DEVICE: 'device',
  SERVICE: 'service',
} as const;
export type SubjectBindingType = (typeof SubjectBindingType)[keyof typeof SubjectBindingType];

export const RevocationReason = {
  UNSPECIFIED: 'unspecified',
  KEY_COMPROMISE: 'key_compromise',
  CA_COMPROMISE: 'ca_compromise',
  AFFILIATION_CHANGED: 'affiliation_changed',
  SUPERSEDED: 'superseded',
  CESSATION_OF_OPERATION: 'cessation_of_operation',
} as const;
export type RevocationReason = (typeof RevocationReason)[keyof typeof RevocationReason];

