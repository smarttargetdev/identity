/**
 * File: Identity.ts
 * Kind: TypeScript
 * Container: /manager/domains
 * Summary: Definições de tipos TypeScript e re-exportação de enums tipados para entidades IAM, sessões, RBAC, auditoria, borda e configurações.
 * Version: 1.1.0
 * Created: 2026-11-24
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import {
  AuditStatus,
  CertificateAuthorityStatus,
  CertificateAuthorityType,
  CertificateProfile,
  CertificateStatus,
  ClaimValueType,
  DEFAULT_OAUTH_SCOPE_STRING,
  DEFAULT_OAUTH_SCOPES,
  DeviceStatus,
  DeviceType,
  EdgeCacheStatus,
  EXECUTION_ENVIRONMENT_CODES,
  EXECUTION_ENVIRONMENT_DESCRIPTIONS,
  EXECUTION_ENVIRONMENTS_META,
  ExecutionEnvironment,
  formatOAuthScope,
  getExecutionEnvironmentDescription,
  getIdentityProviderClientConsoleUrl,
  getIdentityProviderFullName,
  getIdentityProviderProtocolLabel,
  HealthTransitionStatus,
  IdentifierSeparator,
  IDENTITY_PROVIDER_CLIENT_CONSOLE_URLS,
  IDENTITY_PROVIDER_FULL_NAMES,
  IDENTITY_PROVIDER_PROTOCOL_LABELS,
  IDENTITY_PROVIDER_SORT_ORDER,
  IdentityProviderType,
  sortIdentityProviders,
  MfaChallengeMethod,
  MfaPreferredMethod,
  normalizeOAuthScopeToken,
  parseExecutionEnvironment,
  PhoneType,
  PkiKeyAlgorithm,
  RevocationReason,
  sanitizeOAuthScopes,
  ServiceStatus,
  ServiceType,
  SigningAlgorithm,
  SubjectBindingType,
  SystemStatus,
  UserStatus,
} from '../../infrastructure/Enums';

export {
  AuditStatus,
  CertificateAuthorityStatus,
  CertificateAuthorityType,
  CertificateProfile,
  CertificateStatus,
  ClaimValueType,
  DEFAULT_OAUTH_SCOPE_STRING,
  DEFAULT_OAUTH_SCOPES,
  DeviceStatus,
  DeviceType,
  EdgeCacheStatus,
  EXECUTION_ENVIRONMENT_CODES,
  EXECUTION_ENVIRONMENT_DESCRIPTIONS,
  EXECUTION_ENVIRONMENTS_META,
  ExecutionEnvironment,
  formatOAuthScope,
  getExecutionEnvironmentDescription,
  getIdentityProviderClientConsoleUrl,
  getIdentityProviderFullName,
  getIdentityProviderProtocolLabel,
  HealthTransitionStatus,
  IdentifierSeparator,
  IDENTITY_PROVIDER_CLIENT_CONSOLE_URLS,
  IDENTITY_PROVIDER_FULL_NAMES,
  IDENTITY_PROVIDER_PROTOCOL_LABELS,
  IDENTITY_PROVIDER_SORT_ORDER,
  IdentityProviderType,
  sortIdentityProviders,
  MfaChallengeMethod,
  MfaPreferredMethod,
  normalizeOAuthScopeToken,
  parseExecutionEnvironment,
  PhoneType,
  PkiKeyAlgorithm,
  RevocationReason,
  sanitizeOAuthScopes,
  ServiceStatus,
  ServiceType,
  SigningAlgorithm,
  SubjectBindingType,
  SystemStatus,
  UserStatus,
};

export enum NavTab {
  OVERVIEW = 'overview',
  OVERVIEW_STATS = 'overview-stats',
  OVERVIEW_TREND = 'overview-trend',
  OVERVIEW_HTTP = 'overview-http',
  OVERVIEW_EDGE = 'overview-edge',
  OVERVIEW_HEALTH = 'overview-health',
  OVERVIEW_ALERTS = 'overview-alerts',
  OVERVIEW_AUDIT = 'overview-audit',
  IDENTITIES = 'identities',
  SYSTEMS = 'systems',
  USERS = 'users',
  DEVICES = 'devices',
  SERVICES = 'services',
  RBAC = 'rbac',
  AUDIT_LOGS = 'audit-logs',
  SETTINGS = 'settings',
  SETTINGS_ENVIRONMENT = 'settings-environment',
  SETTINGS_PLATFORM = 'settings-platform',
  SETTINGS_INFRA = 'settings-infra',
  SETTINGS_AUTH = 'settings-auth',
  SETTINGS_EDGE = 'settings-edge',
  SETTINGS_COMPLIANCE = 'settings-compliance',
  SETTINGS_ERRORS = 'settings-errors',
  SETTINGS_TRANSLATIONS = 'settings-translations',
  IDPS = 'idps',
  PKI = 'pki',
  GRAPHQL = 'graphql',
  GET_TOKEN = 'get-token',
  CALENDAR = 'calendar',
  GMAIL = 'gmail',
  FORMS = 'forms',
  CONTACTS = 'contacts',
  PICKER = 'picker',
  SHEETS = 'sheets',
  TASKS = 'tasks',
  CHAT = 'chat',
  KEEP = 'keep',
  COMPLIANCE = 'compliance',
  PROFILE = 'profile',
}

export enum IdentitySubTab {
  SYSTEMS = 'systems',
  USERS = 'users',
  DEVICES = 'devices',
  SERVICES = 'services',
}

export enum ToastVariant {
  SUCCESS = 'success',
  ERROR = 'error',
  WARNING = 'warning',
}

export enum OverviewSection {
  OVERVIEW = 'overview',
  OVERVIEW_STATS = 'overview-stats',
  OVERVIEW_TREND = 'overview-trend',
  OVERVIEW_HTTP = 'overview-http',
  OVERVIEW_EDGE = 'overview-edge',
  OVERVIEW_HEALTH = 'overview-health',
  OVERVIEW_ALERTS = 'overview-alerts',
  OVERVIEW_AUDIT = 'overview-audit',
}

export enum SettingsSection {
  SETTINGS = 'settings',
  SETTINGS_ENVIRONMENT = 'settings-environment',
  SETTINGS_PLATFORM = 'settings-platform',
  SETTINGS_INFRA = 'settings-infra',
  SETTINGS_AUTH = 'settings-auth',
  SETTINGS_EDGE = 'settings-edge',
  SETTINGS_COMPLIANCE = 'settings-compliance',
  SETTINGS_ERRORS = 'settings-errors',
  SETTINGS_TRANSLATIONS = 'settings-translations',
}

export interface DiagnosticHeaders {
  cacheStatus: string;
  cacheKey: string;
  ttlRemaining: number;
  durationMs: number;
  sqliteQueriesCount: number;
  operation: string;
  timestamp: string;
}

export interface CustomClaim {
  id: string;
  roleId: string;
  claimKey: string;
  claimValue: string;
  valueType: ClaimValueType;
}

export interface Permission {
  id: string;
  systemId: string;
  code: string;
  description: string;
}

export interface Role {
  id: string;
  systemId: string;
  name: string;
  description: string;
  isDefault: boolean;
  permissions: Permission[];
  claims: CustomClaim[];
}

export interface IamSystem {
  id: string;
  name: string;
  slug: string;
  description: string;
  clientId: string;
  redirectUris: string[];
  allowedGrants: string[];
  allowedIdps: string[];
  jwtTtlSeconds: number;
  signingAlg: SigningAlgorithm;
  requireMfa: boolean;
  allowedMfaMethods: string[];
  passwordMinLength: number;
  edgeCacheTtl: number;
  policyVersion: number;
  privacyPolicyVersion: string;
  status: SystemStatus;
  createdAt?: string;
  updatedAt?: string;
  roles?: Role[];
  permissions?: Permission[];
  userCount?: number;
}

export interface UserBinding {
  id: string;
  userId: string;
  systemId: string;
  systemName: string;
  systemSlug: string;
  roleId: string;
  roleName: string;
  permissions: string[];
  createdAt: string;
}

export interface UserSession {
  id: string;
  systemId: string;
  systemName: string;
  jti: string;
  authMethod: string;
  ipMasked: string;
  userAgent: string;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface ConsentRecord {
  id: string;
  userId: string;
  systemId: string;
  systemName: string;
  policyVersion: string;
  purposes: string[];
  granted: boolean;
  ipMasked: string;
  updatedAt: string;
}

export interface ExternalIdentity {
  id: string;
  providerType: string;
  externalEmail: string;
  linkedAt: string;
}

export interface UserPhone {
  id: string;
  number: string;
  types: PhoneType[];
}

export interface IamUser {
  id: string;
  email: string;
  loginIdentifier: string;
  displayName: string;
  phoneNumber: string | null;
  phones: UserPhone[];
  phoneVerified: boolean;
  mfaPreferredMethod: MfaPreferredMethod;
  totpEnabled: boolean;
  status: UserStatus;
  permVersion: number;
  lastLoginAt: string | null;
  anonymizedAt: string | null;
  createdAt: string;
  updatedAt: string;
  bindings: UserBinding[];
  sessions?: UserSession[];
  consents?: ConsentRecord[];
  externalIdentities?: ExternalIdentity[];
}

export interface IamDevice {
  id: string;
  name: string;
  deviceIdentifier: string;
  deviceType: DeviceType;
  osPlatform: string;
  systemId: string | null;
  systemName: string | null;
  systemSlug: string | null;
  userId: string | null;
  userDisplayName: string | null;
  userEmail: string | null;
  fingerprint: string;
  ipMasked: string;
  status: DeviceStatus;
  lastSeenAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IamService {
  id: string;
  name: string;
  slug: string;
  serviceType: ServiceType;
  description: string;
  systemId: string;
  systemName: string;
  systemSlug: string;
  roleId: string | null;
  roleName: string | null;
  clientId: string;
  allowedScopes: string[];
  status: ServiceStatus;
  lastAuthAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceSecretRotation {
  serviceId: string;
  clientId: string;
  newServiceSecret: string;
}

export interface CertificateAuthority {
  id: string;
  name: string;
  slug: string;
  caType: CertificateAuthorityType;
  parentCaId: string | null;
  parentCaName: string | null;
  subjectDn: string;
  commonName: string;
  organization: string;
  organizationalUnit: string;
  country: string;
  serialNumber: string;
  keyAlgorithm: PkiKeyAlgorithm;
  fingerprintSha256: string;
  certificatePem: string;
  pathLenConstraint: number | null;
  crlDistributionUrl: string;
  ocspUrl: string;
  issuedCount: number;
  crlNumber: number;
  status: CertificateAuthorityStatus;
  validFrom: string;
  validUntil: string;
  createdAt: string;
  updatedAt: string;
}

export interface PkiCertificate {
  id: string;
  caId: string;
  caName: string;
  caType: string;
  serialNumber: string;
  commonName: string;
  subjectDn: string;
  sanDns: string[];
  sanIps: string[];
  sanEmails: string[];
  profile: CertificateProfile;
  keyAlgorithm: PkiKeyAlgorithm;
  keyUsage: string[];
  extKeyUsage: string[];
  subjectType: SubjectBindingType;
  subjectId: string | null;
  subjectLabel: string | null;
  fingerprintSha256: string;
  publicKeyPem: string;
  certificatePem: string;
  chainPem: string;
  csrPem: string | null;
  status: CertificateStatus;
  revokedAt: string | null;
  revocationReason: string | null;
  validFrom: string;
  validUntil: string;
  createdAt: string;
  updatedAt: string;
}

export interface IssuedCertificatePayload {
  certificate: PkiCertificate;
  privateKeyPem: string | null;
  chainPem: string;
}

export interface CertificateRevocation {
  id: string;
  caId: string;
  caName: string;
  certificateId: string;
  commonName: string | null;
  serialNumber: string;
  reason: RevocationReason;
  revokedBy: string;
  revokedAt: string;
}

export interface PkiSummary {
  totalCas: number;
  activeCas: number;
  totalCertificates: number;
  activeCertificates: number;
  expiringSoonCount: number;
  revokedCertificates: number;
  boundToSystems: number;
  boundToUsers: number;
  boundToDevices: number;
  boundToServices: number;
}

export interface CertificateVerificationResult {
  validChain: boolean;
  withinValidityWindow: boolean;
  revoked: boolean;
  revocationReason: string | null;
  knownInCatalog: boolean;
  certificateId: string | null;
  caId: string | null;
  subject: string;
  issuer: string;
  serialNumber: string;
  fingerprintSha256: string;
  validFrom: string;
  validTo: string;
  isCa: boolean;
  matchedIssuerSubject: string | null;
  subjectType: string | null;
  subjectId: string | null;
  subjectLabel: string | null;
}

export interface IdentityProvider {
  id: string;
  name: string;
  fullName: string;
  providerType: IdentityProviderType;
  issuerUrl: string;
  authUrl: string;
  tokenUrl: string;
  userinfoUrl: string;
  clientId: string;
  scopes: string;
  simulationMode: boolean;
  enabled: boolean;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  traceId: string;
  actorHash: string;
  actorMasked: string;
  systemId: string | null;
  systemSlug: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  status: AuditStatus;
  cacheStatus: string;
  durationMs: number;
  ipMasked: string;
  detailsJson: string;
  createdAt: string;
}

export interface EdgeMetrics {
  cacheHits: number;
  cacheMisses: number;
  cacheBypasses: number;
  cachePurges: number;
  cachedEntriesCount: number;
  cacheHitRatioPct: number;
  kvVersionReads: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  avgHitLatencyMs: number;
  avgMissLatencyMs: number;
  sqliteTotalReads: number;
  sqliteTotalWrites: number;
  sqliteReadRatioPct: number;
  batchedAuditFlushes: number;
  queuedAuditLogs: number;
  activeSseStreams: number;
}

export interface ComplianceSummary {
  totalUsers: number;
  anonymizedUsers: number;
  activeConsents: number;
  revokedConsents: number;
  mfaAdoptedUsers: number;
  totpUsers: number;
  smsUsers: number;
  piiMaskedLogsCount: number;
}

export interface AuthSessionState {
  token: string;
  expiresAt: string;
  system: {
    id: string;
    name: string;
    slug: string;
    signingAlg?: string;
  };
  user: {
    id: string;
    email: string;
    loginIdentifier?: string;
    displayName: string;
    roles: string[];
    permissions: string[];
    claims: Record<string, unknown>;
  };
}

export interface LatencyTrendPoint {
  minuteIso: string;
  avgLatencyMs: number;
  maxLatencyMs: number;
  sampleCount: number;
}

export interface SystemHealthEvent {
  id: string;
  previousStatus: HealthTransitionStatus | null;
  newStatus: HealthTransitionStatus;
  avgLatencyMs: number;
  maxLatencyMs: number;
  sampleCount: number;
  errorCount: number;
  reason: string;
  createdAt: string;
}

export interface PlatformVersionInfo {
  code: number;
  release: number;
  revision: number;
  build: number;
  name: string;
}

export interface PublicPlatformConfig {
  executionEnvironment: ExecutionEnvironment;
  executionEnvironmentLabel?: string;
  platformName: string;
  platformNamespace?: string;
  platformDescription?: string;
  version?: PlatformVersionInfo;
  companyName: string;
  copyrightYear: string;
  allowSelfRegistration: boolean;
  sessionWarningSeconds: number;
  telemetryStreamEnabled: boolean;
  healthAlertSoundEnabled?: boolean;
  defaultJwtTtlSeconds: number;
  defaultSigningAlg: SigningAlgorithm;
  defaultEdgeCacheTtl: number;
  defaultPrivacyPolicyVersion: string;
  pkceRequired: boolean;
  systemIdPrefix: string;
  clientIdPrefix: string;
  normalizeIdentifiers: boolean;
  systemIdSeparator: IdentifierSeparator;
  clientIdSeparator: IdentifierSeparator;
  googleOAuthClientId?: string;
}

export interface PlatformSystemSettings {
  executionEnvironment: ExecutionEnvironment;
  executionEnvironmentLabel?: string;
  platformName: string;
  platformNamespace: string;
  platformDescription: string;
  versionCode: number;
  versionRelease: number;
  versionRevision: number;
  versionBuild: number;
  versionName: string;
  companyName: string;
  copyrightYear: string;
  jwtIssuer: string;
  appBaseUrl: string;
  defaultJwtTtlSeconds: number;
  defaultSigningAlg: SigningAlgorithm;
  sessionWarningSeconds: number;
  oauthCodeTtlSeconds: number;
  pkceRequired: boolean;
  allowSelfRegistration: boolean;
  globalRequireMfa: boolean;
  globalPasswordMinLength: number;
  maxLoginAttempts: number;
  smsOtpTtlSeconds: number;
  smsSandboxPreview: boolean;
  jitProvisioningEnabled: boolean;
  edgeCacheEnabled: boolean;
  defaultEdgeCacheTtl: number;
  auditFlushBatchSize: number;
  auditRetentionDays: number;
  piiMaskingEnabled: boolean;
  telemetryStreamEnabled: boolean;
  healthAlertSoundEnabled: boolean;
  defaultPrivacyPolicyVersion: string;
  requireExplicitConsent: boolean;
  allowDataPortabilityExport: boolean;
  allowSelfErasure: boolean;
  systemIdPrefix: string;
  clientIdPrefix: string;
  normalizeIdentifiers: boolean;
  systemIdSeparator: IdentifierSeparator;
  clientIdSeparator: IdentifierSeparator;
  infraWorkerName: string;
  infraAccountId: string;
  infraCompatibilityDate: string;
  infraCompatibilityFlags: string;
  infraCustomRoute: string;
  infraWorkersDev: boolean;
  infraWorkerJwtIssuer: string;
  infraD1Binding: string;
  infraD1DatabaseName: string;
  infraD1DatabaseId: string;
  infraKvBinding: string;
  infraKvNamespaceId: string;
  infraBundleFilename: string;
  infraWranglerEnv: string;
  infraIncludeDeployScript: boolean;
  infraIncludeReadme: boolean;
  updatedAt: string;
  updatedBy: string;
  runtime?: {
    sqliteJournalMode: string;
    d1Compatible: boolean;
    rsaKeyId: string;
    activeSystemsCount: number;
    activeUsersCount: number;
  };
}

export interface SystemErrorLog {
  id: string;
  traceId: string;
  errorName: string;
  message: string;
  stackTrace: string;
  source: string;
  operationOrRoute: string;
  httpMethod: string;
  statusCode: number;
  actorMasked: string;
  systemSlug: string | null;
  metadataJson: string;
  createdAt: string;
}
