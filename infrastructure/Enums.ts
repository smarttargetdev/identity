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
