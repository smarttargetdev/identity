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

export enum ExecutionEnvironment {
  DEVELOPMENT = 0,
  STAGING = 1,
  PRODUCTION = 2,
}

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

export enum SigningAlgorithm {
  RS256 = 'RS256',
  HS256 = 'HS256',
}

export enum SystemStatus {
  ACTIVE = 'active',
  DISABLED = 'disabled',
}

export enum MfaPreferredMethod {
  TOTP = 'totp',
  SMS = 'sms',
  NONE = 'none',
}

export enum MfaChallengeMethod {
  TOTP = 'totp',
  SMS = 'sms',
  BACKUP_CODE = 'backup_code',
}

export enum UserStatus {
  ACTIVE = 'active',
  LOCKED = 'locked',
  ANONYMIZED = 'anonymized',
}

export enum ClaimValueType {
  STRING = 'string',
  NUMBER = 'number',
  BOOLEAN = 'boolean',
  JSON = 'json',
}

export enum IdentityProviderType {
  GOOGLE = 'google',
  GITHUB = 'github',
  OIDC_GENERIC = 'oidc_generic',
  ENTRA_SAML = 'entra_saml',
}

export enum AuditStatus {
  SUCCESS = 'success',
  DENIED = 'denied',
  ERROR = 'error',
}

export enum HealthTransitionStatus {
  HEALTHY = 'healthy',
  DEGRADED = 'degraded',
  CRITICAL = 'critical',
}

export enum EdgeCacheStatus {
  HIT = 'HIT',
  MISS = 'MISS',
  BYPASS = 'BYPASS',
}

export enum IdentifierSeparator {
  UNDERSCORE = '_',
  HYPHEN = '-',
}

export enum PhoneType {
  FIXO = 'Fixo',
  MOVEL = 'Móvel',
  WHATSAPP = 'WhatsApp',
  SKYPE = 'Skype',
  RESIDENCIAL = 'Residencial',
  COMERCIAL = 'Comercial',
}
