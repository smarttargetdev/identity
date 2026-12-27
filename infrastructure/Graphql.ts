/**
 * File: Graphql.ts
 * Kind: TypeScript
 * Container: /infrastructure
 * Summary: Schema e resolvers GraphQL administrativos com DataLoader, RBAC, auditoria, conformidade e métricas.
 * Version: 1.0.0
 * Created: 2026-11-24
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import DataLoader from 'dataloader';
import { buildSchema, graphql, parse } from 'graphql';
import {
  db,
  dbStats,
  flushAuditQueue,
  runWithDbScope,
  type AuditLogRow,
  type CertificateAuthorityRow,
  type CertificateRevocationRow,
  type CertificateRow,
  type CustomClaimRow,
  type DeviceRow,
  type IdentityProviderRow,
  type PermissionRow,
  type RoleRow,
  type ServiceRow,
  type SystemRow,
  type SystemErrorLogRow,
  type UserRow,
} from './Database.ts';
import {
  AuditStatus,
  CertificateAuthorityStatus,
  CertificateAuthorityType,
  CertificateProfile,
  CertificateStatus,
  DeviceStatus,
  DeviceType,
  EdgeCacheStatus,
  getIdentityProviderFullName,
  HealthTransitionStatus,
  PkiKeyAlgorithm,
  RevocationReason,
  ServiceStatus,
  ServiceType,
  SubjectBindingType,
  getExecutionEnvironmentDescription,
} from './Enums.ts';
import {
  decryptPrivateKeyPem,
  encryptPrivateKeyPem,
  getProfileUsageMetadata,
  issueCaCertificateX509,
  issueLeafCertificateX509,
  verifyX509AgainstCaChain,
} from './Pki.ts';
import {
  decryptSecret,
  encryptSecret,
  ensureRsaKeys,
  generateBackupCodes,
  generateTotpEnrollment,
  hashPassword,
  maskEmail,
  maskIp,
  resolveUserSystemClaims,
  sha256Hex,
  verifyIncomingJwt,
  verifyPassword,
  verifyTotpToken,
  type VerifiedJwtContext,
} from './CryptoAuth.ts';
import {
  buildEdgeCacheKey,
  bumpSystemPolicyVersion,
  bumpUserPermVersion,
  computeEffectiveCacheTtl,
  getEdgeCached,
  getEdgeMetricsSnapshot,
  getKvSystemPolicyVersion,
  getKvUserPermVersion,
  purgeAllEdgeCache,
  purgeSystemEdgeCache,
  recordEdgeCacheOutcome,
  setEdgeCached,
} from './EdgeCache.ts';
import {
  clearSystemErrors,
  evaluateSystemHealthTransition,
  getActiveSseCount,
  getRecentSystemErrors,
  recordStructuredAudit,
  recordSystemException,
  type SystemHealthEventRow,
} from './Telemetry.ts';
import {
  buildIdentifierValue,
  getPlatformSettings,
  resetPlatformSettings,
  updatePlatformSettings,
  type PlatformSettings,
} from './Settings.ts';

const schema = buildSchema(`
  type CustomClaim {
    id: ID!
    roleId: ID!
    claimKey: String!
    claimValue: String!
    valueType: String!
  }

  type Permission {
    id: ID!
    systemId: ID!
    code: String!
    description: String!
  }

  type Role {
    id: ID!
    systemId: ID!
    name: String!
    description: String!
    isDefault: Boolean!
    permissions: [Permission!]!
    claims: [CustomClaim!]!
  }

  type System {
    id: ID!
    name: String!
    slug: String!
    description: String!
    clientId: String!
    redirectUris: [String!]!
    allowedGrants: [String!]!
    allowedIdps: [String!]!
    jwtTtlSeconds: Int!
    signingAlg: String!
    requireMfa: Boolean!
    allowedMfaMethods: [String!]!
    passwordMinLength: Int!
    edgeCacheTtl: Int!
    policyVersion: Int!
    privacyPolicyVersion: String!
    status: String!
    createdAt: String!
    updatedAt: String!
    roles: [Role!]!
    permissions: [Permission!]!
    userCount: Int!
  }

  type UserBinding {
    id: ID!
    userId: ID!
    systemId: ID!
    systemName: String!
    systemSlug: String!
    roleId: ID!
    roleName: String!
    permissions: [String!]!
    createdAt: String!
  }

  type UserSession {
    id: ID!
    systemId: ID!
    systemName: String!
    jti: String!
    authMethod: String!
    ipMasked: String!
    userAgent: String!
    expiresAt: String!
    revokedAt: String
    createdAt: String!
  }

  type ConsentRecord {
    id: ID!
    userId: ID!
    systemId: ID!
    systemName: String!
    policyVersion: String!
    purposes: [String!]!
    granted: Boolean!
    ipMasked: String!
    updatedAt: String!
  }

  type ExternalIdentity {
    id: ID!
    providerType: String!
    externalEmail: String!
    linkedAt: String!
  }

  type UserPhone {
    id: ID!
    number: String!
    types: [String!]!
  }

  type User {
    id: ID!
    email: String!
    loginIdentifier: String!
    displayName: String!
    phoneNumber: String
    phones: [UserPhone!]!
    phoneVerified: Boolean!
    mfaPreferredMethod: String!
    totpEnabled: Boolean!
    status: String!
    permVersion: Int!
    lastLoginAt: String
    anonymizedAt: String
    createdAt: String!
    updatedAt: String!
    bindings: [UserBinding!]!
    sessions: [UserSession!]!
    consents: [ConsentRecord!]!
    externalIdentities: [ExternalIdentity!]!
  }

  type IdentityProvider {
    id: ID!
    name: String!
    fullName: String!
    providerType: String!
    issuerUrl: String!
    authUrl: String!
    tokenUrl: String!
    userinfoUrl: String!
    clientId: String!
    scopes: String!
    simulationMode: Boolean!
    enabled: Boolean!
    updatedAt: String!
  }

  type Device {
    id: ID!
    name: String!
    deviceIdentifier: String!
    deviceType: String!
    osPlatform: String!
    systemId: ID
    systemName: String
    systemSlug: String
    userId: ID
    userDisplayName: String
    userEmail: String
    fingerprint: String!
    ipMasked: String!
    status: String!
    lastSeenAt: String
    createdAt: String!
    updatedAt: String!
  }

  type Service {
    id: ID!
    name: String!
    slug: String!
    serviceType: String!
    description: String!
    systemId: ID!
    systemName: String!
    systemSlug: String!
    roleId: ID
    roleName: String
    clientId: String!
    allowedScopes: [String!]!
    status: String!
    lastAuthAt: String
    createdAt: String!
    updatedAt: String!
  }

  type ServiceSecretRotationPayload {
    serviceId: ID!
    clientId: String!
    newServiceSecret: String!
  }

  type AuditLog {
    id: ID!
    traceId: String!
    actorHash: String!
    actorMasked: String!
    systemId: ID
    systemSlug: String
    action: String!
    resourceType: String!
    resourceId: String!
    status: String!
    cacheStatus: String!
    durationMs: Float!
    ipMasked: String!
    detailsJson: String!
    createdAt: String!
  }

  type EdgeMetrics {
    cacheHits: Int!
    cacheMisses: Int!
    cacheBypasses: Int!
    cachePurges: Int!
    cachedEntriesCount: Int!
    cacheHitRatioPct: Float!
    kvVersionReads: Int!
    p50LatencyMs: Float!
    p95LatencyMs: Float!
    avgHitLatencyMs: Float!
    avgMissLatencyMs: Float!
    sqliteTotalReads: Int!
    sqliteTotalWrites: Int!
    sqliteReadRatioPct: Float!
    batchedAuditFlushes: Int!
    queuedAuditLogs: Int!
    activeSseStreams: Int!
  }

  type LatencyTrendBucket {
    minuteIso: String!
    avgLatencyMs: Float!
    maxLatencyMs: Float!
    sampleCount: Int!
  }

  type SystemHealth {
    status: String!
    avgLatencyMs: Float!
    maxLatencyMs: Float!
    sampleCount: Int!
    errorCount: Int!
    measuredAt: String!
    latencyTrend: [LatencyTrendBucket!]!
  }

  type SystemHealthEvent {
    id: ID!
    previousStatus: String
    newStatus: String!
    avgLatencyMs: Float!
    maxLatencyMs: Float!
    sampleCount: Int!
    errorCount: Int!
    reason: String!
    createdAt: String!
  }

  type SystemErrorLog {
    id: ID!
    traceId: String!
    errorName: String!
    message: String!
    stackTrace: String!
    source: String!
    operationOrRoute: String!
    httpMethod: String!
    statusCode: Int!
    actorMasked: String!
    systemSlug: String
    metadataJson: String!
    createdAt: String!
  }

  type ComplianceSummary {
    totalUsers: Int!
    anonymizedUsers: Int!
    activeConsents: Int!
    revokedConsents: Int!
    mfaAdoptedUsers: Int!
    totpUsers: Int!
    smsUsers: Int!
    piiMaskedLogsCount: Int!
  }

  type TotpSetupPayload {
    secretBase32: String!
    otpauthUri: String!
    qrSvg: String!
  }

  type TotpVerifyPayload {
    enabled: Boolean!
    backupCodes: [String!]!
  }

  type SmsOtpPayload {
    sent: Boolean!
    maskedPhone: String!
    expiresInSeconds: Int!
    sandboxCodePreview: String!
  }

  type SecretRotationPayload {
    systemId: ID!
    clientId: String!
    newClientSecret: String!
  }

  type MutationResult {
    success: Boolean!
    message: String!
  }

  type RuntimeSettingsInfo {
    sqliteJournalMode: String!
    d1Compatible: Boolean!
    rsaKeyId: String!
    activeSystemsCount: Int!
    activeUsersCount: Int!
  }

  type SystemSettings {
    executionEnvironment: Int!
    executionEnvironmentLabel: String!
    platformName: String!
    platformNamespace: String!
    platformDescription: String!
    versionCode: Int!
    versionRelease: Int!
    versionRevision: Int!
    versionBuild: Int!
    versionName: String!
    companyName: String!
    copyrightYear: String!
    jwtIssuer: String!
    appBaseUrl: String!
    defaultJwtTtlSeconds: Int!
    defaultSigningAlg: String!
    sessionWarningSeconds: Int!
    oauthCodeTtlSeconds: Int!
    pkceRequired: Boolean!
    allowSelfRegistration: Boolean!
    globalRequireMfa: Boolean!
    globalPasswordMinLength: Int!
    maxLoginAttempts: Int!
    smsOtpTtlSeconds: Int!
    smsSandboxPreview: Boolean!
    jitProvisioningEnabled: Boolean!
    edgeCacheEnabled: Boolean!
    defaultEdgeCacheTtl: Int!
    auditFlushBatchSize: Int!
    auditRetentionDays: Int!
    piiMaskingEnabled: Boolean!
    telemetryStreamEnabled: Boolean!
    healthAlertSoundEnabled: Boolean!
    defaultPrivacyPolicyVersion: String!
    requireExplicitConsent: Boolean!
    allowDataPortabilityExport: Boolean!
    allowSelfErasure: Boolean!
    systemIdPrefix: String!
    clientIdPrefix: String!
    normalizeIdentifiers: Boolean!
    systemIdSeparator: String!
    clientIdSeparator: String!
    infraWorkerName: String!
    infraAccountId: String!
    infraCompatibilityDate: String!
    infraCompatibilityFlags: String!
    infraCustomRoute: String!
    infraWorkersDev: Boolean!
    infraWorkerJwtIssuer: String!
    infraD1Binding: String!
    infraD1DatabaseName: String!
    infraD1DatabaseId: String!
    infraKvBinding: String!
    infraKvNamespaceId: String!
    infraBundleFilename: String!
    infraWranglerEnv: String!
    infraIncludeDeployScript: Boolean!
    infraIncludeReadme: Boolean!
    updatedAt: String!
    updatedBy: String!
    runtime: RuntimeSettingsInfo!
  }

  input SystemSettingsInput {
    executionEnvironment: Int!
    platformName: String!
    platformNamespace: String
    platformDescription: String
    versionCode: Int
    versionRelease: Int
    versionRevision: Int
    versionBuild: Int
    versionName: String
    companyName: String
    copyrightYear: String
    jwtIssuer: String!
    appBaseUrl: String
    defaultJwtTtlSeconds: Int!
    defaultSigningAlg: String!
    sessionWarningSeconds: Int!
    oauthCodeTtlSeconds: Int!
    pkceRequired: Boolean!
    allowSelfRegistration: Boolean!
    globalRequireMfa: Boolean!
    globalPasswordMinLength: Int!
    maxLoginAttempts: Int!
    smsOtpTtlSeconds: Int!
    smsSandboxPreview: Boolean!
    jitProvisioningEnabled: Boolean!
    edgeCacheEnabled: Boolean!
    defaultEdgeCacheTtl: Int!
    auditFlushBatchSize: Int!
    auditRetentionDays: Int!
    piiMaskingEnabled: Boolean!
    telemetryStreamEnabled: Boolean!
    healthAlertSoundEnabled: Boolean
    defaultPrivacyPolicyVersion: String!
    requireExplicitConsent: Boolean!
    allowDataPortabilityExport: Boolean!
    allowSelfErasure: Boolean!
    systemIdPrefix: String
    clientIdPrefix: String
    normalizeIdentifiers: Boolean
    systemIdSeparator: String
    clientIdSeparator: String
    infraWorkerName: String
    infraAccountId: String
    infraCompatibilityDate: String
    infraCompatibilityFlags: String
    infraCustomRoute: String
    infraWorkersDev: Boolean
    infraWorkerJwtIssuer: String
    infraD1Binding: String
    infraD1DatabaseName: String
    infraD1DatabaseId: String
    infraKvBinding: String
    infraKvNamespaceId: String
    infraBundleFilename: String
    infraWranglerEnv: String
    infraIncludeDeployScript: Boolean
    infraIncludeReadme: Boolean
  }

  input SystemInput {
    id: String
    clientId: String
    name: String!
    slug: String!
    description: String
    redirectUris: [String!]
    allowedGrants: [String!]
    allowedIdps: [String!]
    jwtTtlSeconds: Int!
    signingAlg: String!
    requireMfa: Boolean!
    allowedMfaMethods: [String!]
    passwordMinLength: Int
    edgeCacheTtl: Int!
    privacyPolicyVersion: String
    status: String
  }

  input UserPhoneInput {
    id: ID
    number: String!
    types: [String!]!
  }

  input CreateUserInput {
    email: String!
    loginIdentifier: String
    displayName: String!
    password: String!
    status: String
    phoneNumber: String
    phones: [UserPhoneInput!]
    systemId: ID
    roleId: ID
  }

  input UpdateUserInput {
    displayName: String
    loginIdentifier: String
    email: String
    phoneNumber: String
    phones: [UserPhoneInput!]
    status: String
  }

  input ClaimInput {
    claimKey: String!
    claimValue: String!
    valueType: String!
  }

  input RoleInput {
    systemId: ID!
    name: String!
    description: String
    isDefault: Boolean
    permissionIds: [ID!]
    claims: [ClaimInput!]
  }

  input IdpUpdateInput {
    name: String
    fullName: String
    issuerUrl: String
    authUrl: String
    tokenUrl: String
    userinfoUrl: String
    clientId: String
    scopes: String
    simulationMode: Boolean
    enabled: Boolean
  }

  input DeviceInput {
    name: String!
    deviceIdentifier: String!
    deviceType: String!
    osPlatform: String
    systemId: ID
    userId: ID
    fingerprint: String
    ipMasked: String
    status: String
  }

  input ServiceInput {
    name: String!
    slug: String!
    serviceType: String!
    description: String
    systemId: ID!
    roleId: ID
    allowedScopes: [String!]
    status: String
  }

  type CertificateAuthority {
    id: ID!
    name: String!
    slug: String!
    caType: String!
    parentCaId: ID
    parentCaName: String
    subjectDn: String!
    commonName: String!
    organization: String!
    organizationalUnit: String!
    country: String!
    serialNumber: String!
    keyAlgorithm: String!
    fingerprintSha256: String!
    certificatePem: String!
    pathLenConstraint: Int
    crlDistributionUrl: String!
    ocspUrl: String!
    issuedCount: Int!
    crlNumber: Int!
    status: String!
    validFrom: String!
    validUntil: String!
    createdAt: String!
    updatedAt: String!
  }

  type Certificate {
    id: ID!
    caId: ID!
    caName: String!
    caType: String!
    serialNumber: String!
    commonName: String!
    subjectDn: String!
    sanDns: [String!]!
    sanIps: [String!]!
    sanEmails: [String!]!
    profile: String!
    keyAlgorithm: String!
    keyUsage: [String!]!
    extKeyUsage: [String!]!
    subjectType: String!
    subjectId: ID
    subjectLabel: String
    fingerprintSha256: String!
    publicKeyPem: String!
    certificatePem: String!
    chainPem: String!
    csrPem: String
    status: String!
    revokedAt: String
    revocationReason: String
    validFrom: String!
    validUntil: String!
    createdAt: String!
    updatedAt: String!
  }

  type IssuedCertificatePayload {
    certificate: Certificate!
    privateKeyPem: String
    chainPem: String!
  }

  type CertificateRevocation {
    id: ID!
    caId: ID!
    caName: String!
    certificateId: ID!
    commonName: String
    serialNumber: String!
    reason: String!
    revokedBy: String!
    revokedAt: String!
  }

  type PkiSummary {
    totalCas: Int!
    activeCas: Int!
    totalCertificates: Int!
    activeCertificates: Int!
    expiringSoonCount: Int!
    revokedCertificates: Int!
    boundToSystems: Int!
    boundToUsers: Int!
    boundToDevices: Int!
    boundToServices: Int!
  }

  type CertificateVerificationResult {
    validChain: Boolean!
    withinValidityWindow: Boolean!
    revoked: Boolean!
    revocationReason: String
    knownInCatalog: Boolean!
    certificateId: ID
    caId: ID
    subject: String!
    issuer: String!
    serialNumber: String!
    fingerprintSha256: String!
    validFrom: String!
    validTo: String!
    isCa: Boolean!
    matchedIssuerSubject: String
    subjectType: String
    subjectId: ID
    subjectLabel: String
  }

  input CertificateAuthorityInput {
    name: String!
    slug: String!
    caType: String!
    parentCaId: ID
    commonName: String!
    organization: String
    organizationalUnit: String
    country: String
    keyAlgorithm: String
    validityDays: Int
    pathLenConstraint: Int
  }

  input IssueCertificateInput {
    caId: ID!
    commonName: String!
    organization: String
    organizationalUnit: String
    country: String
    profile: String!
    keyAlgorithm: String
    validityDays: Int
    sanDns: [String!]
    sanIps: [String!]
    sanEmails: [String!]
    csrPem: String
    subjectType: String
    subjectId: ID
  }

  type Query {
    me: User
    systems: [System!]!
    system(id: ID!): System
    users(search: String, systemId: ID, status: String, limit: Int): [User!]!
    user(id: ID!): User
    devices(search: String, systemId: ID, status: String, deviceType: String, limit: Int): [Device!]!
    device(id: ID!): Device
    services(search: String, systemId: ID, status: String, serviceType: String, limit: Int): [Service!]!
    service(id: ID!): Service
    rolesBySystem(systemId: ID!): [Role!]!
    permissionsBySystem(systemId: ID!): [Permission!]!
    identityProviders: [IdentityProvider!]!
    auditLogs(systemId: ID, action: String, limit: Int): [AuditLog!]!
    edgeMetrics: EdgeMetrics!
    systemHealth(limit: Int): SystemHealth!
    systemHealthHistory(limit: Int): [SystemHealthEvent!]!
    complianceSummary: ComplianceSummary!
    exportMyDataJson: String!
    systemSettings: SystemSettings!
    systemErrorLogs(limit: Int): [SystemErrorLog!]!
    pkiSummary: PkiSummary!
    certificateAuthorities: [CertificateAuthority!]!
    certificates(caId: ID, status: String, profile: String, subjectType: String, subjectId: ID, search: String, limit: Int): [Certificate!]!
    certificate(id: ID!): Certificate
    certificateRevocations(caId: ID, limit: Int): [CertificateRevocation!]!
    verifyCertificatePem(certificatePem: String!): CertificateVerificationResult!
  }

  type Mutation {
    createSystem(input: SystemInput!): System!
    updateSystem(id: ID!, input: SystemInput!): System!
    deleteSystem(id: ID!): MutationResult!
    rotateSystemSecret(id: ID!): SecretRotationPayload!

    createUser(input: CreateUserInput!): User!
    updateUser(id: ID!, input: UpdateUserInput!): User!
    deleteUser(id: ID!): MutationResult!

    createDevice(input: DeviceInput!): Device!
    updateDevice(id: ID!, input: DeviceInput!): Device!
    deleteDevice(id: ID!): MutationResult!

    createService(input: ServiceInput!): Service!
    updateService(id: ID!, input: ServiceInput!): Service!
    deleteService(id: ID!): MutationResult!
    rotateServiceSecret(id: ID!): ServiceSecretRotationPayload!

    assignUserSystemRole(userId: ID!, systemId: ID!, roleId: ID!): MutationResult!
    removeUserSystemBinding(bindingId: ID!): MutationResult!

    createRole(input: RoleInput!): Role!
    updateRole(id: ID!, name: String!, description: String, isDefault: Boolean, permissionIds: [ID!], claims: [ClaimInput!]): Role!
    deleteRole(id: ID!): MutationResult!
    createPermission(systemId: ID!, code: String!, description: String): Permission!

    updateIdentityProvider(id: ID!, input: IdpUpdateInput!): IdentityProvider!

    setupTotp: TotpSetupPayload!
    verifyAndEnableTotp(code: String!): TotpVerifyPayload!
    disableTotp: MutationResult!
    requestSmsSetup(phoneNumber: String!): SmsOtpPayload!
    verifyAndEnableSms(phoneNumber: String!, code: String!): MutationResult!
    disableSms: MutationResult!
    setPreferredMfaMethod(method: String!): MutationResult!

    updateProfile(displayName: String!, phoneNumber: String): User!
    changePassword(currentPassword: String!, newPassword: String!): MutationResult!
    revokeSession(sessionId: ID!): MutationResult!

    recordConsent(systemId: ID!, granted: Boolean!, purposes: [String!]): MutationResult!
    anonymizeUserAccount(userId: ID!): MutationResult!
    purgeEdgeCache(systemId: ID): Int!

    updateSystemSettings(input: SystemSettingsInput!): SystemSettings!
    resetSystemSettings: SystemSettings!
    triggerDiagnosticException(message: String): SystemErrorLog!
    clearSystemErrorLogs: Int!

    createCertificateAuthority(input: CertificateAuthorityInput!): CertificateAuthority!
    revokeCertificateAuthority(id: ID!, reason: String): MutationResult!
    issueCertificate(input: IssueCertificateInput!): IssuedCertificatePayload!
    revokeCertificate(id: ID!, reason: String): MutationResult!
    renewCertificate(id: ID!, validityDays: Int): IssuedCertificatePayload!
  }
`);

interface GraphQLRequestContext {
  jwt: VerifiedJwtContext | null;
  ip: string;
  sqlQueriesCount: number;
  trackRead: () => void;
  loaders: {
    bindingsByUser: DataLoader<string, Array<{
      id: string;
      user_id: string;
      system_id: string;
      system_name: string;
      system_slug: string;
      role_id: string;
      role_name: string;
      created_at: string;
    }>>;
    rolesBySystem: DataLoader<string, RoleRow[]>;
    permsBySystem: DataLoader<string, PermissionRow[]>;
    permsByRole: DataLoader<string, PermissionRow[]>;
    claimsByRole: DataLoader<string, CustomClaimRow[]>;
    userCountBySystem: DataLoader<string, number>;
    sessionsByUser: DataLoader<string, Array<{
      id: string;
      user_id: string;
      system_id: string;
      system_name: string;
      jti: string;
      auth_method: string;
      ip_masked: string;
      user_agent: string;
      expires_at: string;
      revoked_at: string | null;
      created_at: string;
    }>>;
    consentsByUser: DataLoader<string, Array<{
      id: string;
      user_id: string;
      system_id: string;
      system_name: string;
      policy_version: string;
      purposes_json: string;
      granted: number;
      ip_masked: string;
      updated_at: string;
    }>>;
    externalIdsByUser: DataLoader<string, Array<{
      id: string;
      user_id: string;
      provider_type: string;
      external_email: string;
      linked_at: string;
    }>>;
  };
}

function createLoaders(trackRead: () => void): GraphQLRequestContext['loaders'] {
  return {
    bindingsByUser: new DataLoader(async (userIds) => {
      trackRead();
      const placeholders = userIds.map(() => '?').join(',');
      const rows = db
        .prepare(
          `SELECT usb.id, usb.user_id, usb.system_id, s.name as system_name, s.slug as system_slug,
                  usb.role_id, r.name as role_name, usb.created_at
           FROM user_system_bindings usb
           JOIN systems s ON s.id = usb.system_id
           JOIN roles r ON r.id = usb.role_id
           WHERE usb.user_id IN (${placeholders})
           ORDER BY s.name ASC`
        )
        .all(...userIds) as Array<{
          id: string;
          user_id: string;
          system_id: string;
          system_name: string;
          system_slug: string;
          role_id: string;
          role_name: string;
          created_at: string;
        }>;
      const map = new Map<string, typeof rows>();
      for (const r of rows) {
        const list = map.get(r.user_id) || [];
        list.push(r);
        map.set(r.user_id, list);
      }
      return userIds.map((id) => map.get(id) || []);
    }),

    rolesBySystem: new DataLoader(async (systemIds) => {
      trackRead();
      const placeholders = systemIds.map(() => '?').join(',');
      const rows = db
        .prepare(`SELECT * FROM roles WHERE system_id IN (${placeholders}) ORDER BY name ASC`)
        .all(...systemIds) as RoleRow[];
      const map = new Map<string, RoleRow[]>();
      for (const r of rows) {
        const list = map.get(r.system_id) || [];
        list.push(r);
        map.set(r.system_id, list);
      }
      return systemIds.map((id) => map.get(id) || []);
    }),

    permsBySystem: new DataLoader(async (systemIds) => {
      trackRead();
      const placeholders = systemIds.map(() => '?').join(',');
      const rows = db
        .prepare(`SELECT * FROM permissions WHERE system_id IN (${placeholders}) ORDER BY code ASC`)
        .all(...systemIds) as PermissionRow[];
      const map = new Map<string, PermissionRow[]>();
      for (const r of rows) {
        const list = map.get(r.system_id) || [];
        list.push(r);
        map.set(r.system_id, list);
      }
      return systemIds.map((id) => map.get(id) || []);
    }),

    permsByRole: new DataLoader(async (roleIds) => {
      trackRead();
      const placeholders = roleIds.map(() => '?').join(',');
      const rows = db
        .prepare(
          `SELECT rp.role_id, p.*
           FROM role_permissions rp
           JOIN permissions p ON p.id = rp.permission_id
           WHERE rp.role_id IN (${placeholders})
           ORDER BY p.code ASC`
        )
        .all(...roleIds) as Array<PermissionRow & { role_id: string }>;
      const map = new Map<string, PermissionRow[]>();
      for (const r of rows) {
        const list = map.get(r.role_id) || [];
        list.push(r);
        map.set(r.role_id, list);
      }
      return roleIds.map((id) => map.get(id) || []);
    }),

    claimsByRole: new DataLoader(async (roleIds) => {
      trackRead();
      const placeholders = roleIds.map(() => '?').join(',');
      const rows = db
        .prepare(`SELECT * FROM custom_claims WHERE role_id IN (${placeholders}) ORDER BY claim_key ASC`)
        .all(...roleIds) as CustomClaimRow[];
      const map = new Map<string, CustomClaimRow[]>();
      for (const r of rows) {
        const list = map.get(r.role_id) || [];
        list.push(r);
        map.set(r.role_id, list);
      }
      return roleIds.map((id) => map.get(id) || []);
    }),

    userCountBySystem: new DataLoader(async (systemIds) => {
      trackRead();
      const placeholders = systemIds.map(() => '?').join(',');
      const rows = db
        .prepare(
          `SELECT system_id, COUNT(DISTINCT user_id) as cnt
           FROM user_system_bindings
           WHERE system_id IN (${placeholders})
           GROUP BY system_id`
        )
        .all(...systemIds) as Array<{ system_id: string; cnt: number }>;
      const map = new Map(rows.map((r) => [r.system_id, r.cnt]));
      return systemIds.map((id) => map.get(id) ?? 0);
    }),

    sessionsByUser: new DataLoader(async (userIds) => {
      trackRead();
      const placeholders = userIds.map(() => '?').join(',');
      const rows = db
        .prepare(
          `SELECT ses.*, s.name as system_name
           FROM sessions ses
           JOIN systems s ON s.id = ses.system_id
           WHERE ses.user_id IN (${placeholders})
           ORDER BY ses.created_at DESC
           LIMIT 30`
        )
        .all(...userIds) as Array<{
          id: string;
          user_id: string;
          system_id: string;
          system_name: string;
          jti: string;
          auth_method: string;
          ip_masked: string;
          user_agent: string;
          expires_at: string;
          revoked_at: string | null;
          created_at: string;
        }>;
      const map = new Map<string, typeof rows>();
      for (const r of rows) {
        const list = map.get(r.user_id) || [];
        list.push(r);
        map.set(r.user_id, list);
      }
      return userIds.map((id) => map.get(id) || []);
    }),

    consentsByUser: new DataLoader(async (userIds) => {
      trackRead();
      const placeholders = userIds.map(() => '?').join(',');
      const rows = db
        .prepare(
          `SELECT cr.*, s.name as system_name
           FROM consent_records cr
           JOIN systems s ON s.id = cr.system_id
           WHERE cr.user_id IN (${placeholders})
           ORDER BY cr.updated_at DESC`
        )
        .all(...userIds) as Array<{
          id: string;
          user_id: string;
          system_id: string;
          system_name: string;
          policy_version: string;
          purposes_json: string;
          granted: number;
          ip_masked: string;
          updated_at: string;
        }>;
      const map = new Map<string, typeof rows>();
      for (const r of rows) {
        const list = map.get(r.user_id) || [];
        list.push(r);
        map.set(r.user_id, list);
      }
      return userIds.map((id) => map.get(id) || []);
    }),

    externalIdsByUser: new DataLoader(async (userIds) => {
      trackRead();
      const placeholders = userIds.map(() => '?').join(',');
      const rows = db
        .prepare(
          `SELECT id, user_id, provider_type, external_email, linked_at
           FROM external_identities
           WHERE user_id IN (${placeholders})`
        )
        .all(...userIds) as Array<{
          id: string;
          user_id: string;
          provider_type: string;
          external_email: string;
          linked_at: string;
        }>;
      const map = new Map<string, typeof rows>();
      for (const r of rows) {
        const list = map.get(r.user_id) || [];
        list.push(r);
        map.set(r.user_id, list);
      }
      return userIds.map((id) => map.get(id) || []);
    }),
  };
}

function requireAuth(ctx: GraphQLRequestContext): VerifiedJwtContext {
  if (!ctx.jwt) {
    throw new Error('UNAUTHENTICATED: Token JWT ausente, invalido ou expirado.');
  }
  return ctx.jwt;
}

function requirePermission(ctx: GraphQLRequestContext, perm: string): VerifiedJwtContext {
  const jwt = requireAuth(ctx);
  const isSuperAdmin = jwt.roles.includes('super_admin');
  if (!isSuperAdmin && !jwt.permissions.includes(perm)) {
    throw new Error(`FORBIDDEN: Permissao necessaria (${perm}).`);
  }
  return jwt;
}

function requireSuperAdmin(ctx: GraphQLRequestContext): VerifiedJwtContext {
  const jwt = requireAuth(ctx);
  if (!jwt.roles.includes('super_admin')) {
    throw new Error('FORBIDDEN: Acesso restrito exclusivamente ao administrador (super_admin).');
  }
  return jwt;
}

function requirePkiWrite(ctx: GraphQLRequestContext): VerifiedJwtContext {
  const jwt = requireAuth(ctx);
  const allowed =
    jwt.roles.includes('super_admin') ||
    jwt.permissions.includes('iam:pki:write') ||
    jwt.permissions.includes('iam:systems:write');
  if (!allowed) {
    throw new Error('FORBIDDEN: Permissao necessaria (iam:pki:write).');
  }
  return jwt;
}

async function buildSystemSettingsPayload(settings: PlatformSettings, ctx: GraphQLRequestContext) {
  ctx.trackRead();
  const rsa = await ensureRsaKeys();
  const sysCount = (db.prepare("SELECT COUNT(*) as cnt FROM systems WHERE status = 'active'").get() as { cnt: number }).cnt;
  const usrCount = (db.prepare("SELECT COUNT(*) as cnt FROM users WHERE status = 'active'").get() as { cnt: number }).cnt;
  return {
    ...settings,
    executionEnvironmentLabel: getExecutionEnvironmentDescription(settings.executionEnvironment),
    runtime: {
      sqliteJournalMode: 'WAL',
      d1Compatible: true,
      rsaKeyId: rsa.kid,
      activeSystemsCount: sysCount,
      activeUsersCount: usrCount,
    },
  };
}

function mapSystemErrorLog(row: SystemErrorLogRow) {
  return {
    id: row.id,
    traceId: row.trace_id,
    errorName: row.error_name,
    message: row.message,
    stackTrace: row.stack_trace,
    source: row.source,
    operationOrRoute: row.operation_or_route,
    httpMethod: row.http_method,
    statusCode: row.status_code,
    actorMasked: row.actor_masked,
    systemSlug: row.system_slug,
    metadataJson: row.metadata_json,
    createdAt: row.created_at,
  };
}

function mapRole(row: RoleRow, ctx: GraphQLRequestContext) {
  return {
    id: row.id,
    systemId: row.system_id,
    name: row.name,
    description: row.description,
    isDefault: Boolean(row.is_default),
    permissions: async () => {
      const perms = await ctx.loaders.permsByRole.load(row.id);
      return perms.map((p) => ({
        id: p.id,
        systemId: p.system_id,
        code: p.code,
        description: p.description,
      }));
    },
    claims: async () => {
      const claims = await ctx.loaders.claimsByRole.load(row.id);
      return claims.map((c) => ({
        id: c.id,
        roleId: c.role_id,
        claimKey: c.claim_key,
        claimValue: c.claim_value,
        valueType: c.value_type,
      }));
    },
  };
}

function mapSystem(row: SystemRow, ctx: GraphQLRequestContext) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    clientId: row.client_id,
    redirectUris: JSON.parse(row.redirect_uris || '[]') as string[],
    allowedGrants: JSON.parse(row.allowed_grants || '[]') as string[],
    allowedIdps: JSON.parse(row.allowed_idps || '[]') as string[],
    jwtTtlSeconds: row.jwt_ttl_seconds,
    signingAlg: row.signing_alg,
    requireMfa: Boolean(row.require_mfa),
    allowedMfaMethods: JSON.parse(row.allowed_mfa_methods || '["totp","sms"]') as string[],
    passwordMinLength: row.password_min_length,
    edgeCacheTtl: row.edge_cache_ttl,
    policyVersion: row.policy_version,
    privacyPolicyVersion: row.privacy_policy_version,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    roles: async () => {
      const roles = await ctx.loaders.rolesBySystem.load(row.id);
      return roles.map((r) => mapRole(r, ctx));
    },
    permissions: async () => {
      const perms = await ctx.loaders.permsBySystem.load(row.id);
      return perms.map((p) => ({
        id: p.id,
        systemId: p.system_id,
        code: p.code,
        description: p.description,
      }));
    },
    userCount: () => ctx.loaders.userCountBySystem.load(row.id),
  };
}

const ALLOWED_PHONE_TYPES = ['Fixo', 'Móvel', 'WhatsApp', 'Skype', 'Residencial', 'Comercial'] as const;

interface StoredUserPhone {
  id: string;
  number: string;
  types: string[];
}

function parseStoredUserPhones(row: UserRow): StoredUserPhone[] {
  try {
    const parsed = JSON.parse(row.phones_json || '[]') as unknown;
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed
        .map((item, idx) => {
          const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
          const num = String(obj.number ?? '').trim();
          const rawTypes = Array.isArray(obj.types) ? obj.types.map((t) => String(t).trim()) : [];
          const validTypes = rawTypes.filter((t) =>
            (ALLOWED_PHONE_TYPES as readonly string[]).includes(t)
          );
          return {
            id: String(obj.id || `ph-${row.id}-${idx + 1}`),
            number: num,
            types: validTypes.length > 0 ? validTypes : ['Móvel'],
          };
        })
        .filter((p) => p.number.length > 0);
    }
  } catch {
    // fallback below
  }
  if (row.phone_number && row.phone_number.trim()) {
    return [{ id: `ph-${row.id}`, number: row.phone_number.trim(), types: ['Móvel'] }];
  }
  return [];
}

function normalizePhoneInputs(rawPhones: unknown): StoredUserPhone[] {
  if (!Array.isArray(rawPhones)) return [];
  const normalized: StoredUserPhone[] = [];
  for (const entry of rawPhones) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const number = String(obj.number ?? '').trim();
    if (!number) continue;
    const rawTypes = Array.isArray(obj.types) ? obj.types.map((t) => String(t).trim()) : [];
    const dedupTypes = Array.from(
      new Set(rawTypes.filter((t) => (ALLOWED_PHONE_TYPES as readonly string[]).includes(t)))
    );
    normalized.push({
      id: obj.id ? String(obj.id) : `ph-${crypto.randomBytes(4).toString('hex')}`,
      number,
      types: dedupTypes.length > 0 ? dedupTypes : ['Móvel'],
    });
  }
  return normalized;
}

function derivePrimaryPhoneNumber(phones: StoredUserPhone[], fallback?: string | null): string | null {
  if (phones.length > 0) {
    const mobile = phones.find((p) => p.types.includes('Móvel') || p.types.includes('WhatsApp'));
    return (mobile || phones[0]).number;
  }
  return fallback ? fallback.trim() || null : null;
}

function mapUser(row: UserRow, ctx: GraphQLRequestContext) {
  const phones = parseStoredUserPhones(row);
  return {
    id: row.id,
    email: row.email,
    loginIdentifier: row.login_identifier || row.email.split('@')[0] || row.email,
    displayName: row.display_name,
    phoneNumber: row.phone_number ?? phones[0]?.number ?? null,
    phones,
    phoneVerified: Boolean(row.phone_verified),
    mfaPreferredMethod: row.mfa_preferred_method,
    totpEnabled: Boolean(row.totp_enabled),
    status: row.status,
    permVersion: row.perm_version,
    lastLoginAt: row.last_login_at,
    anonymizedAt: row.anonymized_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    bindings: async () => {
      const bindings = await ctx.loaders.bindingsByUser.load(row.id);
      return Promise.all(
        bindings.map(async (b) => {
          const perms = await ctx.loaders.permsByRole.load(b.role_id);
          return {
            id: b.id,
            userId: b.user_id,
            systemId: b.system_id,
            systemName: b.system_name,
            systemSlug: b.system_slug,
            roleId: b.role_id,
            roleName: b.role_name,
            permissions: perms.map((p) => p.code),
            createdAt: b.created_at,
          };
        })
      );
    },
    sessions: async () => {
      const sessions = await ctx.loaders.sessionsByUser.load(row.id);
      return sessions.map((s) => ({
        id: s.id,
        systemId: s.system_id,
        systemName: s.system_name,
        jti: s.jti,
        authMethod: s.auth_method,
        ipMasked: s.ip_masked,
        userAgent: s.user_agent,
        expiresAt: s.expires_at,
        revokedAt: s.revoked_at,
        createdAt: s.created_at,
      }));
    },
    consents: async () => {
      const consents = await ctx.loaders.consentsByUser.load(row.id);
      return consents.map((c) => ({
        id: c.id,
        userId: c.user_id,
        systemId: c.system_id,
        systemName: c.system_name,
        policyVersion: c.policy_version,
        purposes: JSON.parse(c.purposes_json || '[]') as string[],
        granted: Boolean(c.granted),
        ipMasked: c.ip_masked,
        updatedAt: c.updated_at,
      }));
    },
    externalIdentities: async () => {
      const ids = await ctx.loaders.externalIdsByUser.load(row.id);
      return ids.map((e) => ({
        id: e.id,
        providerType: e.provider_type,
        externalEmail: e.external_email,
        linkedAt: e.linked_at,
      }));
    },
  };
}

function mapIdp(row: IdentityProviderRow) {
  return {
    id: row.id,
    name: row.name,
    fullName: row.full_name || getIdentityProviderFullName(row.provider_type, row.name),
    providerType: row.provider_type,
    issuerUrl: row.issuer_url,
    authUrl: row.auth_url,
    tokenUrl: row.token_url,
    userinfoUrl: row.userinfo_url,
    clientId: row.client_id,
    scopes: row.scopes,
    simulationMode: Boolean(row.simulation_mode),
    enabled: Boolean(row.enabled),
    updatedAt: row.updated_at,
  };
}

function mapAudit(row: AuditLogRow) {
  return {
    id: row.id,
    traceId: row.trace_id,
    actorHash: row.actor_hash,
    actorMasked: row.actor_masked,
    systemId: row.system_id,
    systemSlug: row.system_slug,
    action: row.action,
    resourceType: row.resource_type,
    resourceId: row.resource_id,
    status: row.status,
    cacheStatus: row.cache_status,
    durationMs: row.duration_ms,
    ipMasked: row.ip_masked,
    detailsJson: row.details_json,
    createdAt: row.created_at,
  };
}

interface JoinedDeviceRow extends DeviceRow {
  system_name: string | null;
  system_slug: string | null;
  user_display_name: string | null;
  user_email: string | null;
}

function mapDevice(row: JoinedDeviceRow) {
  return {
    id: row.id,
    name: row.name,
    deviceIdentifier: row.device_identifier,
    deviceType: row.device_type,
    osPlatform: row.os_platform,
    systemId: row.system_id,
    systemName: row.system_name,
    systemSlug: row.system_slug,
    userId: row.user_id,
    userDisplayName: row.user_display_name,
    userEmail: row.user_email,
    fingerprint: row.fingerprint,
    ipMasked: row.ip_masked,
    status: row.status,
    lastSeenAt: row.last_seen_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

interface JoinedServiceRow extends ServiceRow {
  system_name: string | null;
  system_slug: string | null;
  role_name: string | null;
}

function mapService(row: JoinedServiceRow) {
  let scopes: string[] = [];
  try {
    const parsed = JSON.parse(row.allowed_scopes || '[]') as unknown;
    if (Array.isArray(parsed)) {
      scopes = parsed.map((s) => String(s).trim()).filter(Boolean);
    }
  } catch {
    scopes = [];
  }
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    serviceType: row.service_type,
    description: row.description,
    systemId: row.system_id,
    systemName: row.system_name || row.system_id,
    systemSlug: row.system_slug || row.system_id,
    roleId: row.role_id,
    roleName: row.role_name,
    clientId: row.client_id,
    allowedScopes: scopes,
    status: row.status,
    lastAuthAt: row.last_auth_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const DEVICE_SELECT_SQL = `
  SELECT d.*, s.name as system_name, s.slug as system_slug,
         u.display_name as user_display_name, u.email as user_email
  FROM devices d
  LEFT JOIN systems s ON s.id = d.system_id
  LEFT JOIN users u ON u.id = d.user_id
`;

const SERVICE_SELECT_SQL = `
  SELECT sv.*, s.name as system_name, s.slug as system_slug,
         r.name as role_name
  FROM services sv
  LEFT JOIN systems s ON s.id = sv.system_id
  LEFT JOIN roles r ON r.id = sv.role_id
`;

const ALLOWED_DEVICE_TYPES = Object.values(DeviceType) as string[];
const ALLOWED_DEVICE_STATUSES = Object.values(DeviceStatus) as string[];
const ALLOWED_SERVICE_TYPES = Object.values(ServiceType) as string[];
const ALLOWED_SERVICE_STATUSES = Object.values(ServiceStatus) as string[];
const ALLOWED_PKI_ALGORITHMS = Object.values(PkiKeyAlgorithm) as string[];
const ALLOWED_CERT_PROFILES = Object.values(CertificateProfile) as string[];
const ALLOWED_SUBJECT_TYPES = Object.values(SubjectBindingType) as string[];
const ALLOWED_REVOCATION_REASONS = Object.values(RevocationReason) as string[];

function parseJsonStringList(raw: string | null | undefined): string[] {
  try {
    const parsed = JSON.parse(raw || '[]') as unknown;
    return Array.isArray(parsed) ? parsed.map((v) => String(v).trim()).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function buildCaChainPem(startCaId: string): string {
  const pems: string[] = [];
  const visited = new Set<string>();
  let currId: string | null = startCaId;
  while (currId && !visited.has(currId)) {
    visited.add(currId);
    const ca = db.prepare('SELECT id, parent_ca_id, certificate_pem FROM certificate_authorities WHERE id = ?').get(currId) as
      | { id: string; parent_ca_id: string | null; certificate_pem: string }
      | undefined;
    if (!ca) break;
    pems.push(ca.certificate_pem.trim());
    currId = ca.parent_ca_id;
  }
  return pems.join('\n');
}

function resolveSubjectBindingLabel(subjectType: string, subjectId: string | null): string | null {
  if (!subjectId || subjectType === SubjectBindingType.NONE) return null;
  if (subjectType === SubjectBindingType.SYSTEM) {
    const s = db.prepare('SELECT name, slug FROM systems WHERE id = ?').get(subjectId) as
      | { name: string; slug: string }
      | undefined;
    return s ? `${s.name} (${s.slug})` : subjectId;
  }
  if (subjectType === SubjectBindingType.USER) {
    const u = db.prepare('SELECT display_name, email FROM users WHERE id = ?').get(subjectId) as
      | { display_name: string; email: string }
      | undefined;
    return u ? `${u.display_name} (${u.email})` : subjectId;
  }
  if (subjectType === SubjectBindingType.DEVICE) {
    const d = db.prepare('SELECT name, device_identifier FROM devices WHERE id = ?').get(subjectId) as
      | { name: string; device_identifier: string }
      | undefined;
    return d ? `${d.name} (${d.device_identifier})` : subjectId;
  }
  if (subjectType === SubjectBindingType.SERVICE) {
    const sv = db.prepare('SELECT name, client_id FROM services WHERE id = ?').get(subjectId) as
      | { name: string; client_id: string }
      | undefined;
    return sv ? `${sv.name} (${sv.client_id})` : subjectId;
  }
  return subjectId;
}

function assertValidSubjectBinding(subjectType: string, subjectId: string | null): void {
  if (subjectType === SubjectBindingType.NONE || !subjectId) return;
  if (subjectType === SubjectBindingType.SYSTEM) {
    if (!db.prepare('SELECT id FROM systems WHERE id = ?').get(subjectId)) {
      throw new Error('NOT_FOUND: Sistema vinculado ao certificado nao encontrado.');
    }
  } else if (subjectType === SubjectBindingType.USER) {
    if (!db.prepare('SELECT id FROM users WHERE id = ?').get(subjectId)) {
      throw new Error('NOT_FOUND: Usuario vinculado ao certificado nao encontrado.');
    }
  } else if (subjectType === SubjectBindingType.DEVICE) {
    if (!db.prepare('SELECT id FROM devices WHERE id = ?').get(subjectId)) {
      throw new Error('NOT_FOUND: Dispositivo vinculado ao certificado nao encontrado.');
    }
  } else if (subjectType === SubjectBindingType.SERVICE) {
    if (!db.prepare('SELECT id FROM services WHERE id = ?').get(subjectId)) {
      throw new Error('NOT_FOUND: Servico vinculado ao certificado nao encontrado.');
    }
  }
}

interface JoinedCaRow extends CertificateAuthorityRow {
  parent_ca_name: string | null;
}

function mapCertificateAuthority(row: JoinedCaRow) {
  let effectiveStatus = row.status;
  if (effectiveStatus === CertificateAuthorityStatus.ACTIVE && new Date(row.valid_until).getTime() < Date.now()) {
    effectiveStatus = CertificateAuthorityStatus.EXPIRED;
  }
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    caType: row.ca_type,
    parentCaId: row.parent_ca_id,
    parentCaName: row.parent_ca_name,
    subjectDn: row.subject_dn,
    commonName: row.common_name,
    organization: row.organization,
    organizationalUnit: row.organizational_unit,
    country: row.country,
    serialNumber: row.serial_number,
    keyAlgorithm: row.key_algorithm,
    fingerprintSha256: row.fingerprint_sha256,
    certificatePem: row.certificate_pem,
    pathLenConstraint: row.path_len_constraint,
    crlDistributionUrl: row.crl_distribution_url,
    ocspUrl: row.ocsp_url,
    issuedCount: row.issued_count,
    crlNumber: row.crl_number,
    status: effectiveStatus,
    validFrom: row.valid_from,
    validUntil: row.valid_until,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

interface JoinedCertificateRow extends CertificateRow {
  ca_name: string | null;
  ca_type: string | null;
}

function mapCertificate(row: JoinedCertificateRow) {
  let effectiveStatus = row.status;
  if (effectiveStatus === CertificateStatus.ACTIVE && new Date(row.valid_until).getTime() < Date.now()) {
    effectiveStatus = CertificateStatus.EXPIRED;
  }
  return {
    id: row.id,
    caId: row.ca_id,
    caName: row.ca_name || row.ca_id,
    caType: row.ca_type || CertificateAuthorityType.INTERMEDIATE,
    serialNumber: row.serial_number,
    commonName: row.common_name,
    subjectDn: row.subject_dn,
    sanDns: parseJsonStringList(row.san_dns_json),
    sanIps: parseJsonStringList(row.san_ips_json),
    sanEmails: parseJsonStringList(row.san_emails_json),
    profile: row.profile,
    keyAlgorithm: row.key_algorithm,
    keyUsage: parseJsonStringList(row.key_usage_json),
    extKeyUsage: parseJsonStringList(row.ext_key_usage_json),
    subjectType: row.subject_type,
    subjectId: row.subject_id,
    subjectLabel: resolveSubjectBindingLabel(row.subject_type, row.subject_id),
    fingerprintSha256: row.fingerprint_sha256,
    publicKeyPem: row.public_key_pem,
    certificatePem: row.certificate_pem,
    chainPem: buildCaChainPem(row.ca_id),
    csrPem: row.csr_pem,
    status: effectiveStatus,
    revokedAt: row.revoked_at,
    revocationReason: row.revocation_reason,
    validFrom: row.valid_from,
    validUntil: row.valid_until,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const CERT_SELECT_SQL = `
  SELECT c.*, ca.name as ca_name, ca.ca_type as ca_type
  FROM certificates c
  LEFT JOIN certificate_authorities ca ON ca.id = c.ca_id
`;

const rootValue = {
  me: (_args: unknown, ctx: GraphQLRequestContext) => {
    const jwt = requireAuth(ctx);
    ctx.trackRead();
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(jwt.sub) as UserRow | undefined;
    return row ? mapUser(row, ctx) : null;
  },

  systems: (_args: unknown, ctx: GraphQLRequestContext) => {
    requireAuth(ctx);
    ctx.trackRead();
    const rows = db.prepare('SELECT * FROM systems ORDER BY created_at ASC').all() as SystemRow[];
    return rows.map((r) => mapSystem(r, ctx));
  },

  system: ({ id }: { id: string }, ctx: GraphQLRequestContext) => {
    requireAuth(ctx);
    ctx.trackRead();
    const row = db.prepare('SELECT * FROM systems WHERE id = ?').get(id) as SystemRow | undefined;
    return row ? mapSystem(row, ctx) : null;
  },

  users: (
    { search, systemId, status, limit }: { search?: string; systemId?: string; status?: string; limit?: number },
    ctx: GraphQLRequestContext
  ) => {
    requirePermission(ctx, 'iam:users:read');
    ctx.trackRead();
    const clauses: string[] = [];
    const params: unknown[] = [];

    if (systemId) {
      clauses.push('EXISTS (SELECT 1 FROM user_system_bindings usb WHERE usb.user_id = u.id AND usb.system_id = ?)');
      params.push(systemId);
    }
    if (status) {
      clauses.push('u.status = ?');
      params.push(status);
    }
    if (search && search.trim()) {
      clauses.push('(u.email LIKE ? OR u.display_name LIKE ? OR u.login_identifier LIKE ?)');
      const q = `%${search.trim()}%`;
      params.push(q, q, q);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const lim = Math.min(200, Math.max(1, limit ?? 100));
    const rows = db
      .prepare(`SELECT u.* FROM users u ${whereSql} ORDER BY u.created_at DESC LIMIT ?`)
      .all(...params, lim) as UserRow[];
    return rows.map((r) => mapUser(r, ctx));
  },

  user: ({ id }: { id: string }, ctx: GraphQLRequestContext) => {
    const jwt = requireAuth(ctx);
    if (jwt.sub !== id) {
      requirePermission(ctx, 'iam:users:read');
    }
    ctx.trackRead();
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
    return row ? mapUser(row, ctx) : null;
  },

  devices: (
    {
      search,
      systemId,
      status,
      deviceType,
      limit,
    }: { search?: string; systemId?: string; status?: string; deviceType?: string; limit?: number },
    ctx: GraphQLRequestContext
  ) => {
    requireAuth(ctx);
    ctx.trackRead();
    const clauses: string[] = [];
    const params: unknown[] = [];

    if (systemId) {
      clauses.push('d.system_id = ?');
      params.push(systemId);
    }
    if (status) {
      clauses.push('d.status = ?');
      params.push(status);
    }
    if (deviceType) {
      clauses.push('d.device_type = ?');
      params.push(deviceType);
    }
    if (search && search.trim()) {
      clauses.push('(d.name LIKE ? OR d.device_identifier LIKE ? OR d.os_platform LIKE ? OR d.fingerprint LIKE ?)');
      const q = `%${search.trim()}%`;
      params.push(q, q, q, q);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const lim = Math.min(200, Math.max(1, limit ?? 100));
    const rows = db
      .prepare(`${DEVICE_SELECT_SQL} ${whereSql} ORDER BY d.created_at DESC LIMIT ?`)
      .all(...params, lim) as JoinedDeviceRow[];
    return rows.map(mapDevice);
  },

  device: ({ id }: { id: string }, ctx: GraphQLRequestContext) => {
    requireAuth(ctx);
    ctx.trackRead();
    const row = db.prepare(`${DEVICE_SELECT_SQL} WHERE d.id = ?`).get(id) as JoinedDeviceRow | undefined;
    return row ? mapDevice(row) : null;
  },

  services: (
    {
      search,
      systemId,
      status,
      serviceType,
      limit,
    }: { search?: string; systemId?: string; status?: string; serviceType?: string; limit?: number },
    ctx: GraphQLRequestContext
  ) => {
    requireAuth(ctx);
    ctx.trackRead();
    const clauses: string[] = [];
    const params: unknown[] = [];

    if (systemId) {
      clauses.push('sv.system_id = ?');
      params.push(systemId);
    }
    if (status) {
      clauses.push('sv.status = ?');
      params.push(status);
    }
    if (serviceType) {
      clauses.push('sv.service_type = ?');
      params.push(serviceType);
    }
    if (search && search.trim()) {
      clauses.push('(sv.name LIKE ? OR sv.slug LIKE ? OR sv.client_id LIKE ? OR sv.description LIKE ?)');
      const q = `%${search.trim()}%`;
      params.push(q, q, q, q);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const lim = Math.min(200, Math.max(1, limit ?? 100));
    const rows = db
      .prepare(`${SERVICE_SELECT_SQL} ${whereSql} ORDER BY sv.created_at DESC LIMIT ?`)
      .all(...params, lim) as JoinedServiceRow[];
    return rows.map(mapService);
  },

  service: ({ id }: { id: string }, ctx: GraphQLRequestContext) => {
    requireAuth(ctx);
    ctx.trackRead();
    const row = db.prepare(`${SERVICE_SELECT_SQL} WHERE sv.id = ?`).get(id) as JoinedServiceRow | undefined;
    return row ? mapService(row) : null;
  },

  rolesBySystem: ({ systemId }: { systemId: string }, ctx: GraphQLRequestContext) => {
    requireAuth(ctx);
    ctx.trackRead();
    const rows = db
      .prepare('SELECT * FROM roles WHERE system_id = ? ORDER BY name ASC')
      .all(systemId) as RoleRow[];
    return rows.map((r) => mapRole(r, ctx));
  },

  permissionsBySystem: ({ systemId }: { systemId: string }, ctx: GraphQLRequestContext) => {
    requireAuth(ctx);
    ctx.trackRead();
    const rows = db
      .prepare('SELECT * FROM permissions WHERE system_id = ? ORDER BY code ASC')
      .all(systemId) as PermissionRow[];
    return rows.map((p) => ({
      id: p.id,
      systemId: p.system_id,
      code: p.code,
      description: p.description,
    }));
  },

  identityProviders: (_args: unknown, ctx: GraphQLRequestContext) => {
    requireAuth(ctx);
    ctx.trackRead();
    const rows = db
      .prepare(
        `SELECT * FROM identity_providers
         ORDER BY enabled DESC,
           simulation_mode ASC,
           CASE provider_type
             WHEN 'google' THEN 1
             WHEN 'microsoft' THEN 2
             WHEN 'github' THEN 3
             WHEN 'enterprise' THEN 4
             ELSE 5
           END, name ASC`
      )
      .all() as IdentityProviderRow[];
    return rows.map(mapIdp);
  },

  auditLogs: (
    { systemId, action, limit }: { systemId?: string; action?: string; limit?: number },
    ctx: GraphQLRequestContext
  ) => {
    requirePermission(ctx, 'iam:audit:read');
    flushAuditQueue();
    ctx.trackRead();
    const clauses: string[] = [];
    const params: unknown[] = [];
    if (systemId) {
      clauses.push('system_id = ?');
      params.push(systemId);
    }
    if (action && action.trim()) {
      clauses.push('action LIKE ?');
      params.push(`%${action.trim()}%`);
    }
    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const lim = Math.min(200, Math.max(1, limit ?? 50));
    const rows = db
      .prepare(`SELECT * FROM audit_logs ${whereSql} ORDER BY created_at DESC LIMIT ?`)
      .all(...params, lim) as AuditLogRow[];
    return rows.map(mapAudit);
  },

  edgeMetrics: (_args: unknown, ctx: GraphQLRequestContext) => {
    requireAuth(ctx);
    return {
      ...getEdgeMetricsSnapshot(),
      activeSseStreams: getActiveSseCount(),
    };
  },

  systemHealth: ({ limit }: { limit?: number }, ctx: GraphQLRequestContext) => {
    requireAuth(ctx);
    flushAuditQueue();
    ctx.trackRead();
    const lim = Math.min(200, Math.max(1, limit ?? 50));
    const rows = db
      .prepare('SELECT duration_ms, status FROM audit_logs ORDER BY created_at DESC LIMIT ?')
      .all(lim) as Array<{ duration_ms: number; status: string }>;

    const sampleCount = rows.length;
    let total = 0;
    let maxLatencyMs = 0;
    let errorCount = 0;
    for (const r of rows) {
      const d = Number(r.duration_ms || 0);
      total += d;
      if (d > maxLatencyMs) maxLatencyMs = d;
      if (r.status === 'error') errorCount += 1;
    }
    const avgLatencyMs = sampleCount > 0 ? Number((total / sampleCount).toFixed(2)) : 0;
    const status =
      avgLatencyMs >= 300
        ? HealthTransitionStatus.CRITICAL
        : avgLatencyMs >= 100
          ? HealthTransitionStatus.DEGRADED
          : HealthTransitionStatus.HEALTHY;

    evaluateSystemHealthTransition({
      avgLatencyMs,
      maxLatencyMs: Number(maxLatencyMs.toFixed(2)),
      sampleCount,
      errorCount,
      status,
    });

    const currentMinuteMs = Math.floor(Date.now() / 60000) * 60000;
    const windowStartIso = new Date(currentMinuteMs - 9 * 60000).toISOString();
    ctx.trackRead();
    const trendRows = db
      .prepare('SELECT duration_ms, created_at FROM audit_logs WHERE created_at >= ? ORDER BY created_at ASC')
      .all(windowStartIso) as Array<{ duration_ms: number; created_at: string }>;

    const buckets = Array.from({ length: 10 }, (_, idx) => {
      const startMs = currentMinuteMs - (9 - idx) * 60000;
      return {
        startMs,
        minuteIso: new Date(startMs).toISOString(),
        sum: 0,
        maxLatencyMs: 0,
        sampleCount: 0,
      };
    });

    for (const row of trendRows) {
      const ts = new Date(row.created_at).getTime();
      if (!Number.isFinite(ts)) continue;
      const idx = Math.floor((ts - buckets[0].startMs) / 60000);
      if (idx >= 0 && idx < 10) {
        const d = Number(row.duration_ms || 0);
        buckets[idx].sum += d;
        if (d > buckets[idx].maxLatencyMs) buckets[idx].maxLatencyMs = d;
        buckets[idx].sampleCount += 1;
      }
    }

    const latencyTrend = buckets.map((b) => ({
      minuteIso: b.minuteIso,
      avgLatencyMs: b.sampleCount > 0 ? Number((b.sum / b.sampleCount).toFixed(2)) : 0,
      maxLatencyMs: Number(b.maxLatencyMs.toFixed(2)),
      sampleCount: b.sampleCount,
    }));

    return {
      status,
      avgLatencyMs,
      maxLatencyMs: Number(maxLatencyMs.toFixed(2)),
      sampleCount,
      errorCount,
      measuredAt: new Date().toISOString(),
      latencyTrend,
    };
  },

  systemHealthHistory: ({ limit }: { limit?: number }, ctx: GraphQLRequestContext) => {
    requireAuth(ctx);
    ctx.trackRead();
    const lim = Math.min(200, Math.max(1, limit ?? 50));
    const rows = db
      .prepare('SELECT * FROM system_health_events ORDER BY created_at DESC, rowid DESC LIMIT ?')
      .all(lim) as SystemHealthEventRow[];

    return rows.map((row) => ({
      id: row.id,
      previousStatus: row.previous_status,
      newStatus: row.new_status,
      avgLatencyMs: row.avg_latency_ms,
      maxLatencyMs: row.max_latency_ms,
      sampleCount: row.sample_count,
      errorCount: row.error_count,
      reason: row.reason,
      createdAt: row.created_at,
    }));
  },

  complianceSummary: (_args: unknown, ctx: GraphQLRequestContext) => {
    requireAuth(ctx);
    ctx.trackRead();
    const userTotals = db
      .prepare(
        `SELECT
          COUNT(*) as totalUsers,
          SUM(CASE WHEN status = 'anonymized' THEN 1 ELSE 0 END) as anonymizedUsers,
          SUM(CASE WHEN totp_enabled = 1 THEN 1 ELSE 0 END) as totpUsers,
          SUM(CASE WHEN phone_verified = 1 THEN 1 ELSE 0 END) as smsUsers,
          SUM(CASE WHEN totp_enabled = 1 OR phone_verified = 1 THEN 1 ELSE 0 END) as mfaAdoptedUsers
         FROM users`
      )
      .get() as {
      totalUsers: number;
      anonymizedUsers: number;
      totpUsers: number;
      smsUsers: number;
      mfaAdoptedUsers: number;
    };
    ctx.trackRead();
    const consentTotals = db
      .prepare(
        `SELECT
          SUM(CASE WHEN granted = 1 THEN 1 ELSE 0 END) as activeConsents,
          SUM(CASE WHEN granted = 0 THEN 1 ELSE 0 END) as revokedConsents
         FROM consent_records`
      )
      .get() as { activeConsents: number | null; revokedConsents: number | null };
    ctx.trackRead();
    const logsCount = db.prepare('SELECT COUNT(*) as cnt FROM audit_logs').get() as { cnt: number };

    return {
      totalUsers: userTotals.totalUsers || 0,
      anonymizedUsers: userTotals.anonymizedUsers || 0,
      activeConsents: consentTotals.activeConsents || 0,
      revokedConsents: consentTotals.revokedConsents || 0,
      mfaAdoptedUsers: userTotals.mfaAdoptedUsers || 0,
      totpUsers: userTotals.totpUsers || 0,
      smsUsers: userTotals.smsUsers || 0,
      piiMaskedLogsCount: logsCount.cnt || 0,
    };
  },

  exportMyDataJson: (_args: unknown, ctx: GraphQLRequestContext) => {
    const jwt = requireAuth(ctx);
    const settings = getPlatformSettings();
    if (!settings.allowDataPortabilityExport && !jwt.roles.includes('super_admin')) {
      throw new Error('FORBIDDEN: A exportação de portabilidade JSON pelo titular está desativada pela política global.');
    }
    ctx.trackRead();
    const user = db.prepare('SELECT id, email, display_name, phone_number, phone_verified, mfa_preferred_method, totp_enabled, status, created_at, updated_at FROM users WHERE id = ?').get(jwt.sub);
    const bindings = db.prepare('SELECT s.name as system, s.slug, r.name as role, usb.created_at FROM user_system_bindings usb JOIN systems s ON s.id = usb.system_id JOIN roles r ON r.id = usb.role_id WHERE usb.user_id = ?').all(jwt.sub);
    const consents = db.prepare('SELECT s.name as system, cr.policy_version, cr.purposes_json, cr.granted, cr.updated_at FROM consent_records cr JOIN systems s ON s.id = cr.system_id WHERE cr.user_id = ?').all(jwt.sub);
    const externalIdentities = db.prepare('SELECT provider_type, external_email, linked_at FROM external_identities WHERE user_id = ?').all(jwt.sub);

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'LGPD_SAR_DATA_EXPORT',
      resourceType: 'user',
      resourceId: jwt.sub,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
    });

    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        regulation: 'LGPD (Art. 18) / GDPR (Art. 20 Data Portability)',
        subject: user,
        systemBindings: bindings,
        consents,
        externalIdentities,
      },
      null,
      2
    );
  },

  systemSettings: (_args: unknown, ctx: GraphQLRequestContext) => {
    requireSuperAdmin(ctx);
    return buildSystemSettingsPayload(getPlatformSettings(), ctx);
  },

  systemErrorLogs: ({ limit }: { limit?: number }, ctx: GraphQLRequestContext) => {
    requireSuperAdmin(ctx);
    ctx.trackRead();
    const safeLimit = Math.min(10, Math.max(1, limit ?? 10));
    return getRecentSystemErrors(safeLimit).map(mapSystemErrorLog);
  },

  pkiSummary: (_args: unknown, ctx: GraphQLRequestContext) => {
    requireAuth(ctx);
    ctx.trackRead();
    const caTotals = db
      .prepare(
        `SELECT
           COUNT(*) as totalCas,
           SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as activeCas
         FROM certificate_authorities`
      )
      .get() as { totalCas: number; activeCas: number | null };
    ctx.trackRead();
    const soonIso = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
    const nowIso = new Date().toISOString();
    const certTotals = db
      .prepare(
        `SELECT
           COUNT(*) as totalCertificates,
           SUM(CASE WHEN status = 'active' AND valid_until > ? THEN 1 ELSE 0 END) as activeCertificates,
           SUM(CASE WHEN status = 'active' AND valid_until > ? AND valid_until <= ? THEN 1 ELSE 0 END) as expiringSoonCount,
           SUM(CASE WHEN status = 'revoked' THEN 1 ELSE 0 END) as revokedCertificates,
           SUM(CASE WHEN subject_type = 'system' THEN 1 ELSE 0 END) as boundToSystems,
           SUM(CASE WHEN subject_type = 'user' THEN 1 ELSE 0 END) as boundToUsers,
           SUM(CASE WHEN subject_type = 'device' THEN 1 ELSE 0 END) as boundToDevices,
           SUM(CASE WHEN subject_type = 'service' THEN 1 ELSE 0 END) as boundToServices
         FROM certificates`
      )
      .get(nowIso, nowIso, soonIso) as {
      totalCertificates: number;
      activeCertificates: number | null;
      expiringSoonCount: number | null;
      revokedCertificates: number | null;
      boundToSystems: number | null;
      boundToUsers: number | null;
      boundToDevices: number | null;
      boundToServices: number | null;
    };

    return {
      totalCas: caTotals.totalCas || 0,
      activeCas: caTotals.activeCas || 0,
      totalCertificates: certTotals.totalCertificates || 0,
      activeCertificates: certTotals.activeCertificates || 0,
      expiringSoonCount: certTotals.expiringSoonCount || 0,
      revokedCertificates: certTotals.revokedCertificates || 0,
      boundToSystems: certTotals.boundToSystems || 0,
      boundToUsers: certTotals.boundToUsers || 0,
      boundToDevices: certTotals.boundToDevices || 0,
      boundToServices: certTotals.boundToServices || 0,
    };
  },

  certificateAuthorities: (_args: unknown, ctx: GraphQLRequestContext) => {
    requireAuth(ctx);
    ctx.trackRead();
    const rows = db
      .prepare(
        `SELECT ca.*, p.name as parent_ca_name
         FROM certificate_authorities ca
         LEFT JOIN certificate_authorities p ON p.id = ca.parent_ca_id
         ORDER BY CASE WHEN ca.ca_type = 'root' THEN 0 ELSE 1 END, ca.created_at ASC`
      )
      .all() as JoinedCaRow[];
    return rows.map(mapCertificateAuthority);
  },

  certificates: (
    {
      caId,
      status,
      profile,
      subjectType,
      subjectId,
      search,
      limit,
    }: {
      caId?: string;
      status?: string;
      profile?: string;
      subjectType?: string;
      subjectId?: string;
      search?: string;
      limit?: number;
    },
    ctx: GraphQLRequestContext
  ) => {
    requireAuth(ctx);
    ctx.trackRead();
    const clauses: string[] = [];
    const params: unknown[] = [];
    if (caId) {
      clauses.push('c.ca_id = ?');
      params.push(caId);
    }
    if (status) {
      clauses.push('c.status = ?');
      params.push(status);
    }
    if (profile) {
      clauses.push('c.profile = ?');
      params.push(profile);
    }
    if (subjectType) {
      clauses.push('c.subject_type = ?');
      params.push(subjectType);
    }
    if (subjectId) {
      clauses.push('c.subject_id = ?');
      params.push(subjectId);
    }
    if (search && search.trim()) {
      clauses.push('(c.common_name LIKE ? OR c.serial_number LIKE ? OR c.subject_dn LIKE ? OR c.fingerprint_sha256 LIKE ?)');
      const q = `%${search.trim()}%`;
      params.push(q, q, q, q);
    }
    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const lim = Math.min(200, Math.max(1, limit ?? 100));
    const rows = db
      .prepare(`${CERT_SELECT_SQL} ${whereSql} ORDER BY c.created_at DESC LIMIT ?`)
      .all(...params, lim) as JoinedCertificateRow[];
    return rows.map(mapCertificate);
  },

  certificate: ({ id }: { id: string }, ctx: GraphQLRequestContext) => {
    requireAuth(ctx);
    ctx.trackRead();
    const row = db.prepare(`${CERT_SELECT_SQL} WHERE c.id = ?`).get(id) as JoinedCertificateRow | undefined;
    return row ? mapCertificate(row) : null;
  },

  certificateRevocations: ({ caId, limit }: { caId?: string; limit?: number }, ctx: GraphQLRequestContext) => {
    requireAuth(ctx);
    ctx.trackRead();
    const clauses: string[] = [];
    const params: unknown[] = [];
    if (caId) {
      clauses.push('cr.ca_id = ?');
      params.push(caId);
    }
    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const lim = Math.min(200, Math.max(1, limit ?? 100));
    const rows = db
      .prepare(
        `SELECT cr.*, ca.name as ca_name, cert.common_name as common_name
         FROM certificate_revocations cr
         LEFT JOIN certificate_authorities ca ON ca.id = cr.ca_id
         LEFT JOIN certificates cert ON cert.id = cr.certificate_id
         ${whereSql}
         ORDER BY cr.revoked_at DESC
         LIMIT ?`
      )
      .all(...params, lim) as Array<CertificateRevocationRow & { ca_name: string | null; common_name: string | null }>;

    return rows.map((r) => ({
      id: r.id,
      caId: r.ca_id,
      caName: r.ca_name || r.ca_id,
      certificateId: r.certificate_id,
      commonName: r.common_name,
      serialNumber: r.serial_number,
      reason: r.reason,
      revokedBy: r.revoked_by,
      revokedAt: r.revoked_at,
    }));
  },

  verifyCertificatePem: ({ certificatePem }: { certificatePem: string }, ctx: GraphQLRequestContext) => {
    requireAuth(ctx);
    ctx.trackRead();
    const cas = db
      .prepare("SELECT certificate_pem FROM certificate_authorities WHERE status = 'active'")
      .all() as Array<{ certificate_pem: string }>;
    const parsed = verifyX509AgainstCaChain({
      certificatePem,
      caChainPems: cas.map((c) => c.certificate_pem),
    });

    const catalogCert = db
      .prepare('SELECT id, ca_id, status, revocation_reason, subject_type, subject_id FROM certificates WHERE serial_number = ?')
      .get(parsed.serialNumber) as
      | {
          id: string;
          ca_id: string;
          status: string;
          revocation_reason: string | null;
          subject_type: string;
          subject_id: string | null;
        }
      | undefined;

    const revocationEntry = db
      .prepare('SELECT reason FROM certificate_revocations WHERE serial_number = ? ORDER BY revoked_at DESC LIMIT 1')
      .get(parsed.serialNumber) as { reason: string } | undefined;

    const revoked = Boolean(revocationEntry || catalogCert?.status === CertificateStatus.REVOKED);

    return {
      validChain: parsed.validSignature,
      withinValidityWindow: parsed.withinValidityWindow,
      revoked,
      revocationReason: revocationEntry?.reason || catalogCert?.revocation_reason || null,
      knownInCatalog: Boolean(catalogCert),
      certificateId: catalogCert?.id || null,
      caId: catalogCert?.ca_id || null,
      subject: parsed.subject,
      issuer: parsed.issuer,
      serialNumber: parsed.serialNumber,
      fingerprintSha256: parsed.fingerprintSha256,
      validFrom: parsed.validFrom,
      validTo: parsed.validTo,
      isCa: parsed.isCa,
      matchedIssuerSubject: parsed.matchedIssuerSubject,
      subjectType: catalogCert?.subject_type || null,
      subjectId: catalogCert?.subject_id || null,
      subjectLabel: catalogCert ? resolveSubjectBindingLabel(catalogCert.subject_type, catalogCert.subject_id) : null,
    };
  },

  // ================== MUTATIONS ==================
  createSystem: ({ input }: { input: Record<string, unknown> }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:systems:write');
    const settings = getPlatformSettings();
    const started = performance.now();
    const cleanSlug = String(input.slug).trim();
    if (!/^[a-zA-Z0-9_-]+$/.test(cleanSlug)) {
      throw new Error('INVALID_CODE: O identificador deve conter apenas caracteres alfanumericos, "-" e "_".');
    }
    const id = buildIdentifierValue(
      settings.systemIdPrefix,
      cleanSlug,
      settings.normalizeIdentifiers,
      settings.systemIdSeparator
    );
    const clientId = buildIdentifierValue(
      settings.clientIdPrefix,
      cleanSlug,
      settings.normalizeIdentifiers,
      settings.clientIdSeparator
    );
    const existingDup = db
      .prepare('SELECT id FROM systems WHERE id = ? OR slug = ? OR client_id = ?')
      .get(id, cleanSlug, clientId) as { id: string } | undefined;
    if (existingDup) {
      throw new Error('CONFLICT: Ja existe um sistema com esta identidade, slug ou cliente.');
    }
    const rawSecret = `csec_${crypto.randomBytes(20).toString('hex')}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO systems (
        id, name, slug, description, client_id, client_secret_hash, redirect_uris,
        allowed_grants, allowed_idps, jwt_ttl_seconds, signing_alg, hs256_secret,
        require_mfa, allowed_mfa_methods, password_min_length, edge_cache_ttl,
        policy_version, privacy_policy_version, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      String(input.name),
      cleanSlug,
      String(input.description || ''),
      clientId,
      sha256Hex(rawSecret),
      JSON.stringify(input.redirectUris || ['http://localhost:3000/oauth/sandbox']),
      JSON.stringify(input.allowedGrants || ['authorization_code', 'password', 'refresh_token']),
      JSON.stringify(input.allowedIdps || ['google', 'github', 'enterprise']),
      Number(input.jwtTtlSeconds || settings.defaultJwtTtlSeconds),
      String(input.signingAlg || settings.defaultSigningAlg),
      crypto.randomBytes(32).toString('hex'),
      input.requireMfa ? 1 : 0,
      JSON.stringify(input.allowedMfaMethods || ['totp', 'sms']),
      Number(input.passwordMinLength || settings.globalPasswordMinLength),
      Number(input.edgeCacheTtl ?? settings.defaultEdgeCacheTtl),
      1,
      String(input.privacyPolicyVersion || settings.defaultPrivacyPolicyVersion),
      String(input.status || 'active'),
      now,
      now
    );

    // Bootstrap default member role & permission
    const defaultRoleId = `role-${crypto.randomBytes(4).toString('hex')}`;
    const defaultPermId = `perm-${crypto.randomBytes(4).toString('hex')}`;
    db.prepare('INSERT INTO roles (id, system_id, name, description, is_default, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      defaultRoleId,
      id,
      'member',
      'Funcao padrao para usuarios vinculados ao sistema',
      1,
      now
    );
    db.prepare('INSERT INTO permissions (id, system_id, code, description, created_at) VALUES (?, ?, ?, ?, ?)').run(
      defaultPermId,
      id,
      `${cleanSlug}:read`,
      'Acesso basico de leitura',
      now
    );
    db.prepare('INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)').run(defaultRoleId, defaultPermId);
    dbStats.totalWrites += 4;
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: id,
      systemSlug: cleanSlug,
      action: 'SYSTEM_CREATED',
      resourceType: 'system',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      durationMs: performance.now() - started,
      ip: ctx.ip,
      details: { slug: cleanSlug, clientId, signingAlg: input.signingAlg, jwtTtlSeconds: input.jwtTtlSeconds },
    });

    const row = db.prepare('SELECT * FROM systems WHERE id = ?').get(id) as SystemRow;
    return mapSystem(row, ctx);
  },

  updateSystem: ({ id, input }: { id: string; input: Record<string, unknown> }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:systems:write');
    const started = performance.now();
    const existing = db.prepare('SELECT * FROM systems WHERE id = ?').get(id) as SystemRow | undefined;
    if (!existing) throw new Error('NOT_FOUND: Sistema nao encontrado.');

    const nextSlug = String(input.slug ?? existing.slug).trim();
    if (!/^[a-zA-Z0-9_-]+$/.test(nextSlug)) {
      throw new Error('INVALID_CODE: O identificador deve conter apenas caracteres alfanumericos, "-" e "_".');
    }
    const nextClientId = existing.client_id;
    const nextName = String(input.name ?? existing.name).trim() || existing.name;
    const nextDescription =
      input.description !== undefined ? String(input.description).trim() : existing.description;
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE systems SET
        name = ?, slug = ?, client_id = ?, description = ?, redirect_uris = ?, allowed_grants = ?,
        allowed_idps = ?, jwt_ttl_seconds = ?, signing_alg = ?, require_mfa = ?,
        allowed_mfa_methods = ?, password_min_length = ?, edge_cache_ttl = ?,
        privacy_policy_version = ?, status = ?, updated_at = ?
      WHERE id = ?
    `).run(
      nextName,
      nextSlug,
      nextClientId,
      nextDescription,
      JSON.stringify(input.redirectUris ?? JSON.parse(existing.redirect_uris)),
      JSON.stringify(input.allowedGrants ?? JSON.parse(existing.allowed_grants)),
      JSON.stringify(input.allowedIdps ?? JSON.parse(existing.allowed_idps)),
      Number(input.jwtTtlSeconds ?? existing.jwt_ttl_seconds),
      String(input.signingAlg ?? existing.signing_alg),
      input.requireMfa !== undefined ? (input.requireMfa ? 1 : 0) : existing.require_mfa,
      JSON.stringify(input.allowedMfaMethods ?? JSON.parse(existing.allowed_mfa_methods)),
      Number(input.passwordMinLength ?? existing.password_min_length),
      Number(input.edgeCacheTtl ?? existing.edge_cache_ttl),
      String(input.privacyPolicyVersion ?? existing.privacy_policy_version),
      String(input.status ?? existing.status),
      now,
      id
    );
    dbStats.totalWrites += 1;
    bumpSystemPolicyVersion(id);
    if (id === 'secure-identity') {
      updatePlatformSettings(
        {
          platformName: nextName,
          platformDescription: nextDescription,
        },
        jwt.email
      );
    }
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: id,
      systemSlug: nextSlug,
      action: 'SYSTEM_UPDATED',
      resourceType: 'system',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      durationMs: performance.now() - started,
      ip: ctx.ip,
      details: { clientId: nextClientId, jwtTtlSeconds: input.jwtTtlSeconds, requireMfa: input.requireMfa, edgeCacheTtl: input.edgeCacheTtl },
    });

    const row = db.prepare('SELECT * FROM systems WHERE id = ?').get(id) as SystemRow;
    return mapSystem(row, ctx);
  },

  deleteSystem: ({ id }: { id: string }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:systems:write');
    if (id === 'secure-identity') {
      throw new Error('PROTECTED_RESOURCE: O sistema principal Identity Authority nao pode ser removido.');
    }
    const existing = db.prepare('SELECT * FROM systems WHERE id = ?').get(id) as SystemRow | undefined;
    if (!existing) throw new Error('NOT_FOUND: Sistema nao encontrado.');

    db.prepare('DELETE FROM systems WHERE id = ?').run(id);
    dbStats.totalWrites += 1;
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: id,
      systemSlug: existing.slug,
      action: 'SYSTEM_DELETED',
      resourceType: 'system',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
    });

    return { success: true, message: `Sistema ${existing.name} removido e cache purgado.` };
  },

  rotateSystemSecret: ({ id }: { id: string }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:systems:write');
    const existing = db.prepare('SELECT * FROM systems WHERE id = ?').get(id) as SystemRow | undefined;
    if (!existing) throw new Error('NOT_FOUND: Sistema nao encontrado.');
    const newClientSecret = `csec_${crypto.randomBytes(24).toString('hex')}`;
    db.prepare('UPDATE systems SET client_secret_hash = ?, updated_at = ? WHERE id = ?').run(
      sha256Hex(newClientSecret),
      new Date().toISOString(),
      id
    );
    dbStats.totalWrites += 1;
    bumpSystemPolicyVersion(id);

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: id,
      systemSlug: existing.slug,
      action: 'SYSTEM_SECRET_ROTATED',
      resourceType: 'system',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
    });

    return { systemId: id, clientId: existing.client_id, newClientSecret };
  },

  createDevice: ({ input }: { input: Record<string, unknown> }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:systems:write');
    const started = performance.now();
    const name = String(input.name ?? '').trim();
    const deviceIdentifier = String(input.deviceIdentifier ?? '').trim();
    if (!name || !deviceIdentifier) {
      throw new Error('INVALID_CODE: Nome e identificador do dispositivo sao obrigatorios.');
    }
    if (!/^[a-zA-Z0-9._:-]+$/.test(deviceIdentifier)) {
      throw new Error('INVALID_CODE: O identificador do dispositivo deve conter apenas caracteres alfanumericos, ".", ":", "-" ou "_".');
    }
    const existingDup = db
      .prepare('SELECT id FROM devices WHERE UPPER(device_identifier) = UPPER(?)')
      .get(deviceIdentifier) as { id: string } | undefined;
    if (existingDup) {
      throw new Error('CONFLICT: Ja existe um dispositivo com este identificador.');
    }

    const deviceType = ALLOWED_DEVICE_TYPES.includes(String(input.deviceType || ''))
      ? String(input.deviceType)
      : DeviceType.WORKSTATION;
    const status = ALLOWED_DEVICE_STATUSES.includes(String(input.status || ''))
      ? String(input.status)
      : DeviceStatus.TRUSTED;
    const systemId = input.systemId ? String(input.systemId).trim() || null : null;
    if (systemId && !db.prepare('SELECT id FROM systems WHERE id = ?').get(systemId)) {
      throw new Error('NOT_FOUND: Sistema vinculado nao encontrado.');
    }
    const userId = input.userId ? String(input.userId).trim() || null : null;
    if (userId && !db.prepare('SELECT id FROM users WHERE id = ?').get(userId)) {
      throw new Error('NOT_FOUND: Usuario vinculado nao encontrado.');
    }

    const id = `dev-${crypto.randomBytes(4).toString('hex')}`;
    const fingerprint =
      String(input.fingerprint || '').trim() || `fp_${crypto.randomBytes(8).toString('hex')}`;
    const ipMasked = String(input.ipMasked || '').trim() || maskIp(ctx.ip);
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO devices (
        id, name, device_identifier, device_type, os_platform, system_id, user_id,
        fingerprint, ip_masked, status, last_seen_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      name,
      deviceIdentifier,
      deviceType,
      String(input.osPlatform || '').trim(),
      systemId,
      userId,
      fingerprint,
      ipMasked,
      status,
      status === DeviceStatus.TRUSTED ? now : null,
      now,
      now
    );
    dbStats.totalWrites += 1;
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: systemId || jwt.systemId,
      systemSlug: jwt.sys,
      action: 'DEVICE_CREATED',
      resourceType: 'device',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      durationMs: performance.now() - started,
      ip: ctx.ip,
      details: { deviceIdentifier, deviceType, status, systemId, userId },
    });

    const row = db.prepare(`${DEVICE_SELECT_SQL} WHERE d.id = ?`).get(id) as JoinedDeviceRow;
    return mapDevice(row);
  },

  updateDevice: ({ id, input }: { id: string; input: Record<string, unknown> }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:systems:write');
    const started = performance.now();
    const existing = db.prepare('SELECT * FROM devices WHERE id = ?').get(id) as DeviceRow | undefined;
    if (!existing) throw new Error('NOT_FOUND: Dispositivo nao encontrado.');

    const name = String(input.name ?? existing.name).trim() || existing.name;
    const deviceIdentifier = String(input.deviceIdentifier ?? existing.device_identifier).trim();
    if (!/^[a-zA-Z0-9._:-]+$/.test(deviceIdentifier)) {
      throw new Error('INVALID_CODE: O identificador do dispositivo deve conter apenas caracteres alfanumericos, ".", ":", "-" ou "_".');
    }
    const dup = db
      .prepare('SELECT id FROM devices WHERE UPPER(device_identifier) = UPPER(?) AND id != ?')
      .get(deviceIdentifier, id) as { id: string } | undefined;
    if (dup) {
      throw new Error('CONFLICT: Ja existe outro dispositivo com este identificador.');
    }

    const deviceType = ALLOWED_DEVICE_TYPES.includes(String(input.deviceType || ''))
      ? String(input.deviceType)
      : existing.device_type;
    const status = ALLOWED_DEVICE_STATUSES.includes(String(input.status || ''))
      ? String(input.status)
      : existing.status;
    const systemId =
      input.systemId !== undefined ? (String(input.systemId || '').trim() || null) : existing.system_id;
    if (systemId && !db.prepare('SELECT id FROM systems WHERE id = ?').get(systemId)) {
      throw new Error('NOT_FOUND: Sistema vinculado nao encontrado.');
    }
    const userId = input.userId !== undefined ? (String(input.userId || '').trim() || null) : existing.user_id;
    if (userId && !db.prepare('SELECT id FROM users WHERE id = ?').get(userId)) {
      throw new Error('NOT_FOUND: Usuario vinculado nao encontrado.');
    }

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE devices SET
        name = ?, device_identifier = ?, device_type = ?, os_platform = ?,
        system_id = ?, user_id = ?, fingerprint = ?, ip_masked = ?, status = ?, updated_at = ?
      WHERE id = ?
    `).run(
      name,
      deviceIdentifier,
      deviceType,
      input.osPlatform !== undefined ? String(input.osPlatform).trim() : existing.os_platform,
      systemId,
      userId,
      input.fingerprint !== undefined ? String(input.fingerprint).trim() || existing.fingerprint : existing.fingerprint,
      input.ipMasked !== undefined ? String(input.ipMasked).trim() || existing.ip_masked : existing.ip_masked,
      status,
      now,
      id
    );
    dbStats.totalWrites += 1;
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: systemId || jwt.systemId,
      systemSlug: jwt.sys,
      action: 'DEVICE_UPDATED',
      resourceType: 'device',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      durationMs: performance.now() - started,
      ip: ctx.ip,
      details: { deviceIdentifier, deviceType, status, systemId, userId },
    });

    const row = db.prepare(`${DEVICE_SELECT_SQL} WHERE d.id = ?`).get(id) as JoinedDeviceRow;
    return mapDevice(row);
  },

  deleteDevice: ({ id }: { id: string }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:systems:write');
    const existing = db.prepare('SELECT * FROM devices WHERE id = ?').get(id) as DeviceRow | undefined;
    if (!existing) throw new Error('NOT_FOUND: Dispositivo nao encontrado.');

    db.prepare('DELETE FROM devices WHERE id = ?').run(id);
    dbStats.totalWrites += 1;
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: existing.system_id || jwt.systemId,
      systemSlug: jwt.sys,
      action: 'DEVICE_DELETED',
      resourceType: 'device',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
      details: { deviceIdentifier: existing.device_identifier },
    });

    return { success: true, message: `Dispositivo ${existing.name} removido.` };
  },

  createService: ({ input }: { input: Record<string, unknown> }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:systems:write');
    const started = performance.now();
    const name = String(input.name ?? '').trim();
    const cleanSlug = String(input.slug ?? '').trim();
    if (!name || !cleanSlug) {
      throw new Error('INVALID_CODE: Nome e slug do servico sao obrigatorios.');
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(cleanSlug)) {
      throw new Error('INVALID_CODE: O slug deve conter apenas caracteres alfanumericos, "-" e "_".');
    }

    const systemId = String(input.systemId ?? '').trim();
    const systemRow = db.prepare('SELECT id, slug FROM systems WHERE id = ?').get(systemId) as
      | { id: string; slug: string }
      | undefined;
    if (!systemRow) {
      throw new Error('NOT_FOUND: Sistema vinculado nao encontrado.');
    }

    const roleId = input.roleId ? String(input.roleId).trim() || null : null;
    if (roleId) {
      const roleRow = db.prepare('SELECT id FROM roles WHERE id = ? AND system_id = ?').get(roleId, systemId);
      if (!roleRow) {
        throw new Error('NOT_FOUND: Role selecionada nao pertence ao sistema vinculado.');
      }
    }

    const clientId = `svc_${cleanSlug.replace(/-/g, '_')}`;
    const existingDup = db
      .prepare('SELECT id FROM services WHERE slug = ? OR client_id = ?')
      .get(cleanSlug, clientId) as { id: string } | undefined;
    if (existingDup) {
      throw new Error('CONFLICT: Ja existe um servico com este slug ou client_id.');
    }

    const serviceType = ALLOWED_SERVICE_TYPES.includes(String(input.serviceType || ''))
      ? String(input.serviceType)
      : ServiceType.MICROSERVICE;
    const status = ALLOWED_SERVICE_STATUSES.includes(String(input.status || ''))
      ? String(input.status)
      : ServiceStatus.ACTIVE;
    const allowedScopes = Array.isArray(input.allowedScopes)
      ? input.allowedScopes.map((s) => String(s).trim()).filter(Boolean)
      : ['read'];

    const id = `svc-${crypto.randomBytes(4).toString('hex')}`;
    const rawSecret = `ssec_${crypto.randomBytes(20).toString('hex')}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO services (
        id, name, slug, service_type, description, system_id, role_id,
        client_id, secret_hash, allowed_scopes, status, last_auth_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      name,
      cleanSlug,
      serviceType,
      String(input.description || '').trim(),
      systemId,
      roleId,
      clientId,
      sha256Hex(rawSecret),
      JSON.stringify(allowedScopes),
      status,
      null,
      now,
      now
    );
    dbStats.totalWrites += 1;
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId,
      systemSlug: systemRow.slug,
      action: 'SERVICE_CREATED',
      resourceType: 'service',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      durationMs: performance.now() - started,
      ip: ctx.ip,
      details: { slug: cleanSlug, clientId, serviceType, status },
    });

    const row = db.prepare(`${SERVICE_SELECT_SQL} WHERE sv.id = ?`).get(id) as JoinedServiceRow;
    return mapService(row);
  },

  updateService: ({ id, input }: { id: string; input: Record<string, unknown> }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:systems:write');
    const started = performance.now();
    const existing = db.prepare('SELECT * FROM services WHERE id = ?').get(id) as ServiceRow | undefined;
    if (!existing) throw new Error('NOT_FOUND: Servico nao encontrado.');

    const name = String(input.name ?? existing.name).trim() || existing.name;
    const cleanSlug = String(input.slug ?? existing.slug).trim();
    if (!/^[a-zA-Z0-9_-]+$/.test(cleanSlug)) {
      throw new Error('INVALID_CODE: O slug deve conter apenas caracteres alfanumericos, "-" e "_".');
    }
    const dupSlug = db
      .prepare('SELECT id FROM services WHERE slug = ? AND id != ?')
      .get(cleanSlug, id) as { id: string } | undefined;
    if (dupSlug) {
      throw new Error('CONFLICT: Ja existe outro servico com este slug.');
    }

    const systemId = String(input.systemId ?? existing.system_id).trim();
    const systemRow = db.prepare('SELECT id, slug FROM systems WHERE id = ?').get(systemId) as
      | { id: string; slug: string }
      | undefined;
    if (!systemRow) {
      throw new Error('NOT_FOUND: Sistema vinculado nao encontrado.');
    }

    const roleId =
      input.roleId !== undefined ? (String(input.roleId || '').trim() || null) : existing.role_id;
    if (roleId) {
      const roleRow = db.prepare('SELECT id FROM roles WHERE id = ? AND system_id = ?').get(roleId, systemId);
      if (!roleRow) {
        throw new Error('NOT_FOUND: Role selecionada nao pertence ao sistema vinculado.');
      }
    }

    const serviceType = ALLOWED_SERVICE_TYPES.includes(String(input.serviceType || ''))
      ? String(input.serviceType)
      : existing.service_type;
    const status = ALLOWED_SERVICE_STATUSES.includes(String(input.status || ''))
      ? String(input.status)
      : existing.status;
    const allowedScopes = Array.isArray(input.allowedScopes)
      ? input.allowedScopes.map((s) => String(s).trim()).filter(Boolean)
      : (JSON.parse(existing.allowed_scopes || '[]') as string[]);

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE services SET
        name = ?, slug = ?, service_type = ?, description = ?, system_id = ?, role_id = ?,
        allowed_scopes = ?, status = ?, updated_at = ?
      WHERE id = ?
    `).run(
      name,
      cleanSlug,
      serviceType,
      input.description !== undefined ? String(input.description).trim() : existing.description,
      systemId,
      roleId,
      JSON.stringify(allowedScopes),
      status,
      now,
      id
    );
    dbStats.totalWrites += 1;
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId,
      systemSlug: systemRow.slug,
      action: 'SERVICE_UPDATED',
      resourceType: 'service',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      durationMs: performance.now() - started,
      ip: ctx.ip,
      details: { slug: cleanSlug, serviceType, status, roleId },
    });

    const row = db.prepare(`${SERVICE_SELECT_SQL} WHERE sv.id = ?`).get(id) as JoinedServiceRow;
    return mapService(row);
  },

  deleteService: ({ id }: { id: string }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:systems:write');
    const existing = db.prepare('SELECT * FROM services WHERE id = ?').get(id) as ServiceRow | undefined;
    if (!existing) throw new Error('NOT_FOUND: Servico nao encontrado.');

    db.prepare('DELETE FROM services WHERE id = ?').run(id);
    dbStats.totalWrites += 1;
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: existing.system_id,
      systemSlug: jwt.sys,
      action: 'SERVICE_DELETED',
      resourceType: 'service',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
      details: { slug: existing.slug, clientId: existing.client_id },
    });

    return { success: true, message: `Servico ${existing.name} removido e cache purgado.` };
  },

  rotateServiceSecret: ({ id }: { id: string }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:systems:write');
    const existing = db.prepare('SELECT * FROM services WHERE id = ?').get(id) as ServiceRow | undefined;
    if (!existing) throw new Error('NOT_FOUND: Servico nao encontrado.');

    const newServiceSecret = `ssec_${crypto.randomBytes(24).toString('hex')}`;
    db.prepare('UPDATE services SET secret_hash = ?, updated_at = ? WHERE id = ?').run(
      sha256Hex(newServiceSecret),
      new Date().toISOString(),
      id
    );
    dbStats.totalWrites += 1;
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: existing.system_id,
      systemSlug: jwt.sys,
      action: 'SERVICE_SECRET_ROTATED',
      resourceType: 'service',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
      details: { clientId: existing.client_id },
    });

    return { serviceId: id, clientId: existing.client_id, newServiceSecret };
  },

  createUser: ({ input }: { input: Record<string, unknown> }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:users:write');
    const settings = getPlatformSettings();
    const started = performance.now();
    const email = String(input.email).trim().toLowerCase();
    const rawLogin =
      input.loginIdentifier !== undefined && input.loginIdentifier !== null
        ? String(input.loginIdentifier).trim().toLowerCase()
        : (email.split('@')[0] || email).toLowerCase();
    if (!rawLogin) {
      throw new Error('VALIDATION_ERROR: Identificador de Login obrigatorio.');
    }
    const password = String(input.password || '');
    if (password.length < settings.globalPasswordMinLength) {
      throw new Error(`WEAK_PASSWORD: A senha deve ter no mínimo ${settings.globalPasswordMinLength} caracteres.`);
    }
    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(email);
    if (existing) throw new Error('CONFLICT: E-mail ja cadastrado.');
    const existingLogin = db
      .prepare('SELECT id FROM users WHERE LOWER(login_identifier) = ?')
      .get(rawLogin);
    if (existingLogin) throw new Error('CONFLICT: Identificador de Login ja esta em uso.');

    const phones =
      input.phones !== undefined
        ? normalizePhoneInputs(input.phones)
        : input.phoneNumber && String(input.phoneNumber).trim()
          ? [{ id: `ph-${crypto.randomBytes(4).toString('hex')}`, number: String(input.phoneNumber).trim(), types: ['Móvel'] }]
          : [];
    const primaryPhone = derivePrimaryPhoneNumber(phones, input.phoneNumber ? String(input.phoneNumber) : null);
    const initialStatus = input.status === 'locked' ? 'locked' : 'active';

    const id = `usr-${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO users (
        id, email, login_identifier, display_name, password_hash, phone_number, phones_json, phone_verified,
        mfa_preferred_method, totp_secret_enc, totp_enabled, backup_codes_hash,
        status, perm_version, last_login_at, anonymized_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'none', NULL, 0, NULL, ?, 1, NULL, NULL, ?, ?)
    `).run(
      id,
      email,
      rawLogin,
      String(input.displayName).trim(),
      hashPassword(String(input.password)),
      primaryPhone,
      JSON.stringify(phones),
      initialStatus,
      now,
      now
    );
    dbStats.totalWrites += 1;

    if (input.systemId && input.roleId) {
      db.prepare('INSERT INTO user_system_bindings (id, user_id, system_id, role_id, created_at) VALUES (?, ?, ?, ?, ?)').run(
        `bnd-${crypto.randomBytes(4).toString('hex')}`,
        id,
        String(input.systemId),
        String(input.roleId),
        now
      );
      dbStats.totalWrites += 1;
    }

    purgeAllEdgeCache();
    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: input.systemId ? String(input.systemId) : jwt.systemId,
      systemSlug: jwt.sys,
      action: 'USER_CREATED',
      resourceType: 'user',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      durationMs: performance.now() - started,
      ip: ctx.ip,
      details: { targetEmailMasked: maskEmail(email), loginIdentifier: rawLogin },
    });

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow;
    return mapUser(row, ctx);
  },

  updateUser: ({ id, input }: { id: string; input: Record<string, unknown> }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:users:write');
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
    if (!existing) throw new Error('NOT_FOUND: Usuario nao encontrado.');

    const nextEmail = String(input.email ?? existing.email).trim().toLowerCase();
    const emailConflict = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ?')
      .get(nextEmail, id);
    if (emailConflict) throw new Error('CONFLICT: E-mail ja cadastrado em outra conta.');

    const nextLogin = (
      input.loginIdentifier !== undefined && input.loginIdentifier !== null
        ? String(input.loginIdentifier)
        : existing.login_identifier || nextEmail.split('@')[0] || nextEmail
    )
      .trim()
      .toLowerCase();
    if (!nextLogin) {
      throw new Error('VALIDATION_ERROR: Identificador de Login obrigatorio.');
    }
    const loginConflict = db
      .prepare('SELECT id FROM users WHERE LOWER(login_identifier) = ? AND id != ?')
      .get(nextLogin, id);
    if (loginConflict) throw new Error('CONFLICT: Identificador de Login ja esta em uso.');

    let nextPhones: StoredUserPhone[];
    if (input.phones !== undefined) {
      nextPhones = normalizePhoneInputs(input.phones);
    } else if (input.phoneNumber !== undefined) {
      nextPhones = input.phoneNumber && String(input.phoneNumber).trim()
        ? [{ id: `ph-${id}`, number: String(input.phoneNumber).trim(), types: ['Móvel'] }]
        : [];
    } else {
      nextPhones = parseStoredUserPhones(existing);
    }
    const nextPrimaryPhone = derivePrimaryPhoneNumber(
      nextPhones,
      input.phoneNumber !== undefined ? (input.phoneNumber ? String(input.phoneNumber) : null) : existing.phone_number
    );

    const now = new Date().toISOString();
    db.prepare(
      'UPDATE users SET display_name = ?, login_identifier = ?, email = ?, phone_number = ?, phones_json = ?, status = ?, updated_at = ? WHERE id = ?'
    ).run(
      String(input.displayName ?? existing.display_name).trim(),
      nextLogin,
      nextEmail,
      nextPrimaryPhone,
      JSON.stringify(nextPhones),
      String(input.status ?? existing.status),
      now,
      id
    );
    dbStats.totalWrites += 1;
    bumpUserPermVersion(id);
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'USER_UPDATED',
      resourceType: 'user',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
      details: { status: input.status ?? existing.status, phonesCount: nextPhones.length },
    });

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow;
    return mapUser(row, ctx);
  },

  deleteUser: ({ id }: { id: string }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:users:write');
    if (jwt.sub === id) {
      throw new Error('SELF_DELETE_FORBIDDEN: Voce nao pode excluir a propria conta ativa pelo painel admin.');
    }
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
    if (!existing) throw new Error('NOT_FOUND: Usuario nao encontrado.');

    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    dbStats.totalWrites += 1;
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'USER_DELETED',
      resourceType: 'user',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
    });

    return { success: true, message: 'Usuario removido permanentemente e cache invalidado.' };
  },

  assignUserSystemRole: (
    { userId, systemId, roleId }: { userId: string; systemId: string; roleId: string },
    ctx: GraphQLRequestContext
  ) => {
    const jwt = requirePermission(ctx, 'iam:users:write');
    const now = new Date().toISOString();
    const exists = db
      .prepare('SELECT id FROM user_system_bindings WHERE user_id = ? AND system_id = ? AND role_id = ?')
      .get(userId, systemId, roleId);
    if (!exists) {
      db.prepare('INSERT INTO user_system_bindings (id, user_id, system_id, role_id, created_at) VALUES (?, ?, ?, ?, ?)').run(
        `bnd-${crypto.randomBytes(4).toString('hex')}`,
        userId,
        systemId,
        roleId,
        now
      );
      dbStats.totalWrites += 1;
    }
    bumpUserPermVersion(userId);
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId,
      action: 'USER_ROLE_ASSIGNED',
      resourceType: 'binding',
      resourceId: `${userId}:${systemId}:${roleId}`,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
    });

    return { success: true, message: 'Vinculo de sistema e role aplicado com sucesso.' };
  },

  removeUserSystemBinding: ({ bindingId }: { bindingId: string }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:users:write');
    const row = db.prepare('SELECT * FROM user_system_bindings WHERE id = ?').get(bindingId) as
      | { user_id: string; system_id: string }
      | undefined;
    if (!row) throw new Error('NOT_FOUND: Vinculo nao encontrado.');

    db.prepare('DELETE FROM user_system_bindings WHERE id = ?').run(bindingId);
    dbStats.totalWrites += 1;
    bumpUserPermVersion(row.user_id);
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: row.system_id,
      action: 'USER_BINDING_REMOVED',
      resourceType: 'binding',
      resourceId: bindingId,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
    });

    return { success: true, message: 'Vinculo removido e versao de permissoes atualizada na borda.' };
  },

  createRole: ({ input }: { input: Record<string, unknown> }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:roles:write');
    const roleId = `role-${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();
    const systemId = String(input.systemId);

    db.prepare('INSERT INTO roles (id, system_id, name, description, is_default, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      roleId,
      systemId,
      String(input.name),
      String(input.description || ''),
      input.isDefault ? 1 : 0,
      now
    );

    const permIds = (input.permissionIds as string[]) || [];
    for (const pid of permIds) {
      db.prepare('INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)').run(roleId, pid);
    }

    const claims = (input.claims as Array<{ claimKey: string; claimValue: string; valueType: string }>) || [];
    for (const c of claims) {
      db.prepare('INSERT OR REPLACE INTO custom_claims (id, role_id, claim_key, claim_value, value_type) VALUES (?, ?, ?, ?, ?)').run(
        `clm-${crypto.randomBytes(4).toString('hex')}`,
        roleId,
        c.claimKey,
        c.claimValue,
        c.valueType || 'string'
      );
    }
    dbStats.totalWrites += 1 + permIds.length + claims.length;
    bumpSystemPolicyVersion(systemId);
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId,
      action: 'ROLE_CREATED',
      resourceType: 'role',
      resourceId: roleId,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
      details: { name: input.name, permissionsCount: permIds.length, claimsCount: claims.length },
    });

    const row = db.prepare('SELECT * FROM roles WHERE id = ?').get(roleId) as RoleRow;
    return mapRole(row, ctx);
  },

  updateRole: (
    {
      id,
      name,
      description,
      isDefault,
      permissionIds,
      claims,
    }: {
      id: string;
      name: string;
      description?: string;
      isDefault?: boolean;
      permissionIds?: string[];
      claims?: Array<{ claimKey: string; claimValue: string; valueType: string }>;
    },
    ctx: GraphQLRequestContext
  ) => {
    const jwt = requirePermission(ctx, 'iam:roles:write');
    const existing = db.prepare('SELECT * FROM roles WHERE id = ?').get(id) as RoleRow | undefined;
    if (!existing) throw new Error('NOT_FOUND: Role nao encontrada.');

    const tx = db.transaction(() => {
      db.prepare('UPDATE roles SET name = ?, description = ?, is_default = ? WHERE id = ?').run(
        name,
        description ?? existing.description,
        isDefault !== undefined ? (isDefault ? 1 : 0) : existing.is_default,
        id
      );

      if (permissionIds) {
        db.prepare('DELETE FROM role_permissions WHERE role_id = ?').run(id);
        for (const pid of permissionIds) {
          db.prepare('INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)').run(id, pid);
        }
      }

      if (claims) {
        db.prepare('DELETE FROM custom_claims WHERE role_id = ?').run(id);
        for (const c of claims) {
          db.prepare('INSERT INTO custom_claims (id, role_id, claim_key, claim_value, value_type) VALUES (?, ?, ?, ?, ?)').run(
            `clm-${crypto.randomBytes(4).toString('hex')}`,
            id,
            c.claimKey,
            c.claimValue,
            c.valueType || 'string'
          );
        }
      }
    });
    tx();
    dbStats.totalWrites += 1;
    bumpSystemPolicyVersion(existing.system_id);
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: existing.system_id,
      action: 'ROLE_UPDATED',
      resourceType: 'role',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
      details: { name, permissionsCount: permissionIds?.length, claimsCount: claims?.length },
    });

    const row = db.prepare('SELECT * FROM roles WHERE id = ?').get(id) as RoleRow;
    return mapRole(row, ctx);
  },

  deleteRole: ({ id }: { id: string }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:roles:write');
    const existing = db.prepare('SELECT * FROM roles WHERE id = ?').get(id) as RoleRow | undefined;
    if (!existing) throw new Error('NOT_FOUND: Role nao encontrada.');

    db.prepare('DELETE FROM roles WHERE id = ?').run(id);
    dbStats.totalWrites += 1;
    bumpSystemPolicyVersion(existing.system_id);
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: existing.system_id,
      action: 'ROLE_DELETED',
      resourceType: 'role',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
    });

    return { success: true, message: `Role ${existing.name} removida.` };
  },

  createPermission: (
    { systemId, code, description }: { systemId: string; code: string; description?: string },
    ctx: GraphQLRequestContext
  ) => {
    const jwt = requirePermission(ctx, 'iam:roles:write');
    const id = `perm-${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();
    db.prepare('INSERT INTO permissions (id, system_id, code, description, created_at) VALUES (?, ?, ?, ?, ?)').run(
      id,
      systemId,
      code.trim(),
      description || '',
      now
    );
    dbStats.totalWrites += 1;
    purgeSystemEdgeCache(systemId);

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId,
      action: 'PERMISSION_CREATED',
      resourceType: 'permission',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
      details: { code },
    });

    return { id, systemId, code: code.trim(), description: description || '' };
  },

  updateIdentityProvider: (
    { id, input }: { id: string; input: Record<string, unknown> },
    ctx: GraphQLRequestContext
  ) => {
    const jwt = requirePermission(ctx, 'iam:systems:write');
    const existing = db.prepare('SELECT * FROM identity_providers WHERE id = ?').get(id) as IdentityProviderRow | undefined;
    if (!existing) throw new Error('NOT_FOUND: Provedor IdP nao encontrado.');

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE identity_providers SET
        name = ?, full_name = ?, issuer_url = ?, auth_url = ?, token_url = ?, userinfo_url = ?,
        client_id = ?, scopes = ?, simulation_mode = ?, enabled = ?, updated_at = ?
      WHERE id = ?
    `).run(
      String(input.name ?? existing.name),
      String(input.fullName ?? (existing.full_name || getIdentityProviderFullName(existing.provider_type, existing.name))),
      String(input.issuerUrl ?? existing.issuer_url),
      String(input.authUrl ?? existing.auth_url),
      String(input.tokenUrl ?? existing.token_url),
      String(input.userinfoUrl ?? existing.userinfo_url),
      String(input.clientId ?? existing.client_id),
      String(input.scopes ?? existing.scopes),
      input.simulationMode !== undefined ? (input.simulationMode ? 1 : 0) : existing.simulation_mode,
      input.enabled !== undefined ? (input.enabled ? 1 : 0) : existing.enabled,
      now,
      id
    );
    dbStats.totalWrites += 1;
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      action: 'IDP_UPDATED',
      resourceType: 'idp',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
      details: { providerType: existing.provider_type, enabled: input.enabled },
    });

    const updated = db.prepare('SELECT * FROM identity_providers WHERE id = ?').get(id) as IdentityProviderRow;
    return mapIdp(updated);
  },

  // 2FA Self-Service Mutations (TOTP & SMS)
  setupTotp: async (_args: unknown, ctx: GraphQLRequestContext) => {
    const jwt = requireAuth(ctx);
    const enrollment = await generateTotpEnrollment(jwt.email);
    const encrypted = encryptSecret(enrollment.secretBase32);
    db.prepare('UPDATE users SET totp_secret_enc = ?, updated_at = ? WHERE id = ?').run(
      encrypted,
      new Date().toISOString(),
      jwt.sub
    );
    dbStats.totalWrites += 1;
    return enrollment;
  },

  verifyAndEnableTotp: ({ code }: { code: string }, ctx: GraphQLRequestContext) => {
    const jwt = requireAuth(ctx);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(jwt.sub) as UserRow | undefined;
    if (!user || !user.totp_secret_enc) {
      throw new Error('PRECONDITION_FAILED: Inicie a configuracao do TOTP primeiro.');
    }
    const secret = decryptSecret(user.totp_secret_enc);
    if (!verifyTotpToken(secret, code)) {
      throw new Error('INVALID_CODE: Codigo TOTP de 6 digitos invalido.');
    }

    const { plainCodes, hashedCodes } = generateBackupCodes();
    const nextPref = user.mfa_preferred_method === 'none' ? 'totp' : user.mfa_preferred_method;
    db.prepare(
      'UPDATE users SET totp_enabled = 1, mfa_preferred_method = ?, backup_codes_hash = ?, updated_at = ? WHERE id = ?'
    ).run(nextPref, JSON.stringify(hashedCodes), new Date().toISOString(), jwt.sub);
    dbStats.totalWrites += 1;
    bumpUserPermVersion(jwt.sub);

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'MFA_TOTP_ENABLED',
      resourceType: 'user',
      resourceId: jwt.sub,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
    });

    return { enabled: true, backupCodes: plainCodes };
  },

  disableTotp: (_args: unknown, ctx: GraphQLRequestContext) => {
    const jwt = requireAuth(ctx);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(jwt.sub) as UserRow | undefined;
    const nextPref = user?.phone_verified ? 'sms' : 'none';
    db.prepare(
      'UPDATE users SET totp_enabled = 0, totp_secret_enc = NULL, backup_codes_hash = NULL, mfa_preferred_method = ?, updated_at = ? WHERE id = ?'
    ).run(nextPref, new Date().toISOString(), jwt.sub);
    dbStats.totalWrites += 1;
    bumpUserPermVersion(jwt.sub);

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'MFA_TOTP_DISABLED',
      resourceType: 'user',
      resourceId: jwt.sub,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
    });

    return { success: true, message: 'Autenticador TOTP desativado.' };
  },

  requestSmsSetup: ({ phoneNumber }: { phoneNumber: string }, ctx: GraphQLRequestContext) => {
    const jwt = requireAuth(ctx);
    const settings = getPlatformSettings();
    const cleanPhone = phoneNumber.trim();
    if (cleanPhone.length < 8) {
      throw new Error('INVALID_PHONE: Informe um numero de telefone valido com DDI/DDD.');
    }
    const code = String(crypto.randomInt(100000, 999999));
    const expiresAt = new Date(Date.now() + settings.smsOtpTtlSeconds * 1000).toISOString();
    const now = new Date().toISOString();

    db.prepare(
      'INSERT INTO sms_otps (id, user_id, phone_number, code_hash, purpose, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(`sms-${crypto.randomBytes(4).toString('hex')}`, jwt.sub, cleanPhone, sha256Hex(code), 'enroll', expiresAt, now);
    dbStats.totalWrites += 1;

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'MFA_SMS_OTP_DISPATCHED',
      resourceType: 'user',
      resourceId: jwt.sub,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
      details: { purpose: 'enroll' },
    });

    const maskedPhone = `${cleanPhone.slice(0, 4)}****${cleanPhone.slice(-3)}`;
    return {
      sent: true,
      maskedPhone,
      expiresInSeconds: settings.smsOtpTtlSeconds,
      sandboxCodePreview: settings.smsSandboxPreview ? code : '',
    };
  },

  verifyAndEnableSms: ({ phoneNumber, code }: { phoneNumber: string; code: string }, ctx: GraphQLRequestContext) => {
    const jwt = requireAuth(ctx);
    const cleanPhone = phoneNumber.trim();
    const row = db
      .prepare(
        `SELECT * FROM sms_otps
         WHERE user_id = ? AND phone_number = ? AND purpose = 'enroll' AND consumed_at IS NULL
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(jwt.sub, cleanPhone) as { id: string; code_hash: string; expires_at: string } | undefined;

    if (!row || new Date(row.expires_at).getTime() < Date.now() || row.code_hash !== sha256Hex(code.trim())) {
      throw new Error('INVALID_CODE: Codigo SMS invalido ou expirado.');
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE sms_otps SET consumed_at = ? WHERE id = ?').run(now, row.id);
    const user = db.prepare('SELECT mfa_preferred_method FROM users WHERE id = ?').get(jwt.sub) as
      | { mfa_preferred_method: string }
      | undefined;
    const nextPref = user?.mfa_preferred_method === 'none' ? 'sms' : user?.mfa_preferred_method || 'sms';

    db.prepare(
      'UPDATE users SET phone_number = ?, phone_verified = 1, mfa_preferred_method = ?, updated_at = ? WHERE id = ?'
    ).run(cleanPhone, nextPref, now, jwt.sub);
    dbStats.totalWrites += 2;
    bumpUserPermVersion(jwt.sub);

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'MFA_SMS_ENABLED',
      resourceType: 'user',
      resourceId: jwt.sub,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
    });

    return { success: true, message: 'Verificacao por SMS ativada com sucesso.' };
  },

  disableSms: (_args: unknown, ctx: GraphQLRequestContext) => {
    const jwt = requireAuth(ctx);
    const user = db.prepare('SELECT totp_enabled FROM users WHERE id = ?').get(jwt.sub) as
      | { totp_enabled: number }
      | undefined;
    const nextPref = user?.totp_enabled ? 'totp' : 'none';
    db.prepare('UPDATE users SET phone_verified = 0, mfa_preferred_method = ?, updated_at = ? WHERE id = ?').run(
      nextPref,
      new Date().toISOString(),
      jwt.sub
    );
    dbStats.totalWrites += 1;
    bumpUserPermVersion(jwt.sub);

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'MFA_SMS_DISABLED',
      resourceType: 'user',
      resourceId: jwt.sub,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
    });

    return { success: true, message: 'Verificacao por SMS desativada.' };
  },

  setPreferredMfaMethod: ({ method }: { method: string }, ctx: GraphQLRequestContext) => {
    const jwt = requireAuth(ctx);
    if (!['totp', 'sms', 'none'].includes(method)) {
      throw new Error('INVALID_METHOD: Metodo 2FA invalido.');
    }
    db.prepare('UPDATE users SET mfa_preferred_method = ?, updated_at = ? WHERE id = ?').run(
      method,
      new Date().toISOString(),
      jwt.sub
    );
    dbStats.totalWrites += 1;
    return { success: true, message: `Metodo 2FA preferencial atualizado para ${method}.` };
  },

  updateProfile: ({ displayName, phoneNumber }: { displayName: string; phoneNumber?: string }, ctx: GraphQLRequestContext) => {
    const jwt = requireAuth(ctx);
    db.prepare('UPDATE users SET display_name = ?, phone_number = ?, updated_at = ? WHERE id = ?').run(
      displayName.trim(),
      phoneNumber ? phoneNumber.trim() : null,
      new Date().toISOString(),
      jwt.sub
    );
    dbStats.totalWrites += 1;
    bumpUserPermVersion(jwt.sub);

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'PROFILE_UPDATED',
      resourceType: 'user',
      resourceId: jwt.sub,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
    });

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(jwt.sub) as UserRow;
    return mapUser(row, ctx);
  },

  changePassword: ({ currentPassword, newPassword }: { currentPassword: string; newPassword: string }, ctx: GraphQLRequestContext) => {
    const jwt = requireAuth(ctx);
    const settings = getPlatformSettings();
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(jwt.sub) as UserRow | undefined;
    if (!user || !verifyPassword(currentPassword, user.password_hash)) {
      throw new Error('INVALID_CREDENTIALS: Senha atual incorreta.');
    }
    if (newPassword.length < settings.globalPasswordMinLength) {
      throw new Error(`WEAK_PASSWORD: A nova senha deve ter no minimo ${settings.globalPasswordMinLength} caracteres.`);
    }
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      hashPassword(newPassword),
      new Date().toISOString(),
      jwt.sub
    );
    dbStats.totalWrites += 1;

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'PASSWORD_CHANGED',
      resourceType: 'user',
      resourceId: jwt.sub,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
    });

    return { success: true, message: 'Senha alterada com seguranca.' };
  },

  revokeSession: ({ sessionId }: { sessionId: string }, ctx: GraphQLRequestContext) => {
    const jwt = requireAuth(ctx);
    const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId) as
      | { id: string; user_id: string; jti: string }
      | undefined;
    if (!session) throw new Error('NOT_FOUND: Sessao nao encontrada.');
    if (session.user_id !== jwt.sub) {
      requirePermission(ctx, 'iam:users:write');
    }
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(new Date().toISOString(), sessionId);
    dbStats.totalWrites += 1;
    bumpUserPermVersion(session.user_id);

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'SESSION_REVOKED',
      resourceType: 'session',
      resourceId: sessionId,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
    });

    return { success: true, message: 'Sessao revogada na borda.' };
  },

  recordConsent: (
    { systemId, granted, purposes }: { systemId: string; granted: boolean; purposes?: string[] },
    ctx: GraphQLRequestContext
  ) => {
    const jwt = requireAuth(ctx);
    const system = db.prepare('SELECT * FROM systems WHERE id = ?').get(systemId) as SystemRow | undefined;
    if (!system) throw new Error('NOT_FOUND: Sistema nao encontrado.');

    const now = new Date().toISOString();
    const purposesJson = JSON.stringify(purposes || ['authentication', 'security_audit']);
    db.prepare(`
      INSERT INTO consent_records (id, user_id, system_id, policy_version, purposes_json, granted, ip_masked, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, system_id) DO UPDATE SET
        policy_version = excluded.policy_version,
        purposes_json = excluded.purposes_json,
        granted = excluded.granted,
        ip_masked = excluded.ip_masked,
        updated_at = excluded.updated_at
    `).run(
      `cns-${crypto.randomBytes(4).toString('hex')}`,
      jwt.sub,
      systemId,
      system.privacy_policy_version,
      purposesJson,
      granted ? 1 : 0,
      maskIp(ctx.ip),
      now
    );
    dbStats.totalWrites += 1;

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId,
      systemSlug: system.slug,
      action: granted ? 'LGPD_CONSENT_GRANTED' : 'LGPD_CONSENT_REVOKED',
      resourceType: 'consent',
      resourceId: `${jwt.sub}:${systemId}`,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
      details: { policyVersion: system.privacy_policy_version },
    });

    return { success: true, message: granted ? 'Consentimento registrado.' : 'Consentimento revogado.' };
  },

  anonymizeUserAccount: ({ userId }: { userId: string }, ctx: GraphQLRequestContext) => {
    const jwt = requireAuth(ctx);
    const settings = getPlatformSettings();
    if (jwt.sub !== userId) {
      requirePermission(ctx, 'iam:users:write');
    } else if (!settings.allowSelfErasure && !jwt.roles.includes('super_admin')) {
      throw new Error('FORBIDDEN: Solicitação de anonimização direta pelo titular está desativada pela política global.');
    }
    const now = new Date().toISOString();
    const anonHash = sha256Hex(`anon:${userId}:${now}`).slice(0, 12);
    db.prepare(`
      UPDATE users SET
        email = ?, display_name = ?, phone_number = NULL, phone_verified = 0,
        totp_secret_enc = NULL, totp_enabled = 0, backup_codes_hash = NULL,
        mfa_preferred_method = 'none', status = 'anonymized', anonymized_at = ?, updated_at = ?
      WHERE id = ?
    `).run(`anon_${anonHash}@redacted.lgpd`, `Titular Anonimizado #${anonHash.slice(0, 6)}`, now, now, userId);
    db.prepare('DELETE FROM external_identities WHERE user_id = ?').run(userId);
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, userId);
    dbStats.totalWrites += 3;
    bumpUserPermVersion(userId);
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'LGPD_RIGHT_TO_ERASURE_EXECUTED',
      resourceType: 'user',
      resourceId: userId,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
      details: { auditIntegrityPreserved: true },
    });

    return { success: true, message: 'Dados pessoais anonimizados conforme LGPD/GDPR mantendo integridade de auditoria.' };
  },

  purgeEdgeCache: ({ systemId }: { systemId?: string }, ctx: GraphQLRequestContext) => {
    const jwt = requirePermission(ctx, 'iam:cache:purge');
    const purged = systemId ? purgeSystemEdgeCache(systemId) : purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: systemId || jwt.systemId,
      action: 'EDGE_CACHE_PURGED',
      resourceType: 'cache',
      resourceId: systemId || 'global',
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
      details: { purgedEntries: purged },
    });

    return purged;
  },

  updateSystemSettings: (
    { input }: { input: Partial<PlatformSettings> },
    ctx: GraphQLRequestContext
  ) => {
    const jwt = requireSuperAdmin(ctx);
    const started = performance.now();
    const prevEnv = getPlatformSettings().executionEnvironment;
    const updated = updatePlatformSettings(input, jwt.email);
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action:
        prevEnv !== updated.executionEnvironment
          ? 'PLATFORM_ENVIRONMENT_CHANGED'
          : 'PLATFORM_SETTINGS_UPDATED',
      resourceType: 'system_settings',
      resourceId: 'platform_config',
      status: AuditStatus.SUCCESS,
      durationMs: performance.now() - started,
      ip: ctx.ip,
      details: {
        previousEnvironment: prevEnv,
        executionEnvironment: updated.executionEnvironment,
        edgeCacheEnabled: updated.edgeCacheEnabled,
        globalRequireMfa: updated.globalRequireMfa,
        allowSelfRegistration: updated.allowSelfRegistration,
      },
    });

    return buildSystemSettingsPayload(updated, ctx);
  },

  resetSystemSettings: (_args: unknown, ctx: GraphQLRequestContext) => {
    const jwt = requireSuperAdmin(ctx);
    const started = performance.now();
    const reset = resetPlatformSettings(jwt.email);
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'PLATFORM_SETTINGS_RESET',
      resourceType: 'system_settings',
      resourceId: 'platform_config',
      status: AuditStatus.SUCCESS,
      durationMs: performance.now() - started,
      ip: ctx.ip,
      details: { executionEnvironment: reset.executionEnvironment },
    });

    return buildSystemSettingsPayload(reset, ctx);
  },

  triggerDiagnosticException: ({ message }: { message?: string }, ctx: GraphQLRequestContext) => {
    const jwt = requireSuperAdmin(ctx);
    const reason =
      message?.trim() || 'Exceção de diagnóstico gerada manualmente pelo administrador na aba Configurações.';
    try {
      throw new Error(reason);
    } catch (capturedErr) {
      const recorded = recordSystemException(capturedErr, {
        source: 'diagnostic',
        operationOrRoute: 'Mutation.triggerDiagnosticException',
        httpMethod: 'POST',
        statusCode: 500,
        actorEmail: jwt.email,
        systemSlug: jwt.sys,
        metadata: { triggeredBy: jwt.sub, diagnostic: true },
      });
      if (!recorded) {
        throw new Error('Falha ao persistir exceção de diagnóstico.');
      }
      return mapSystemErrorLog(recorded);
    }
  },

  clearSystemErrorLogs: (_args: unknown, ctx: GraphQLRequestContext) => {
    const jwt = requireSuperAdmin(ctx);
    const removed = clearSystemErrors();
    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'SYSTEM_ERROR_LOGS_CLEARED',
      resourceType: 'system_error_logs',
      resourceId: 'all',
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
      details: { removedCount: removed },
    });
    return removed;
  },

  createCertificateAuthority: ({ input }: { input: Record<string, unknown> }, ctx: GraphQLRequestContext) => {
    const jwt = requirePkiWrite(ctx);
    const started = performance.now();
    const name = String(input.name ?? '').trim();
    const cleanSlug = String(input.slug ?? '').trim();
    const commonName = String(input.commonName ?? '').trim() || name;
    if (!name || !cleanSlug || !commonName) {
      throw new Error('INVALID_CODE: Nome, slug e Common Name (CN) sao obrigatorios.');
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(cleanSlug)) {
      throw new Error('INVALID_CODE: O slug da CA deve conter apenas caracteres alfanumericos, "-" e "_".');
    }
    if (db.prepare('SELECT id FROM certificate_authorities WHERE slug = ?').get(cleanSlug)) {
      throw new Error('CONFLICT: Ja existe uma Autoridade Certificadora com este slug.');
    }

    const caType =
      String(input.caType) === CertificateAuthorityType.INTERMEDIATE
        ? CertificateAuthorityType.INTERMEDIATE
        : CertificateAuthorityType.ROOT;
    const isRoot = caType === CertificateAuthorityType.ROOT;
    const parentCaId = isRoot ? null : String(input.parentCaId ?? '').trim() || null;

    let issuerCertPem: string | undefined;
    let issuerPrivateKeyPem: string | undefined;
    if (!isRoot) {
      if (!parentCaId) {
        throw new Error('PRECONDITION_FAILED: CA Intermediaria exige uma CA Raiz/Superior ativa.');
      }
      const parentCa = db
        .prepare('SELECT * FROM certificate_authorities WHERE id = ?')
        .get(parentCaId) as CertificateAuthorityRow | undefined;
      if (!parentCa || parentCa.status !== CertificateAuthorityStatus.ACTIVE) {
        throw new Error('PRECONDITION_FAILED: A CA emissora selecionada nao esta ativa.');
      }
      issuerCertPem = parentCa.certificate_pem;
      issuerPrivateKeyPem = decryptPrivateKeyPem(parentCa.private_key_enc);
    }

    const keyAlgorithm = ALLOWED_PKI_ALGORITHMS.includes(String(input.keyAlgorithm || ''))
      ? (String(input.keyAlgorithm) as PkiKeyAlgorithm)
      : isRoot
        ? PkiKeyAlgorithm.ECDSA_P384
        : PkiKeyAlgorithm.ECDSA_P256;
    const validityDays = Math.min(7300, Math.max(30, Number(input.validityDays ?? (isRoot ? 3650 : 1825))));
    const pathLenConstraint =
      typeof input.pathLenConstraint === 'number'
        ? Math.max(0, Math.min(4, input.pathLenConstraint))
        : isRoot
          ? 1
          : 0;
    const organization = String(input.organization ?? 'Smart Target IAM Authority').trim();
    const organizationalUnit = String(input.organizationalUnit ?? 'Enterprise PKI').trim();
    const country = String(input.country ?? 'BR').trim().slice(0, 2).toUpperCase() || 'BR';

    const caId = `ca-${crypto.randomBytes(4).toString('hex')}`;
    const crlUrl = `/api/pki/ca/${caId}/crl`;
    const x509 = issueCaCertificateX509({
      subject: {
        commonName,
        organization,
        organizationalUnit,
        country,
      },
      keyAlgorithm,
      validityDays,
      isRoot,
      pathLenConstraint,
      crlDistributionUrl: crlUrl,
      issuerCertPem,
      issuerPrivateKeyPem,
    });

    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO certificate_authorities (
        id, name, slug, ca_type, parent_ca_id, subject_dn, common_name, organization, organizational_unit,
        country, serial_number, key_algorithm, fingerprint_sha256, certificate_pem, private_key_enc,
        path_len_constraint, crl_distribution_url, ocsp_url, issued_count, crl_number, status,
        valid_from, valid_until, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      caId,
      name,
      cleanSlug,
      caType,
      parentCaId,
      x509.subjectDn,
      commonName,
      organization,
      organizationalUnit,
      country,
      x509.serialNumber,
      keyAlgorithm,
      x509.fingerprintSha256,
      x509.certificatePem,
      encryptPrivateKeyPem(x509.privateKeyPem),
      pathLenConstraint,
      crlUrl,
      '/api/pki/verify',
      0,
      1,
      CertificateAuthorityStatus.ACTIVE,
      x509.validFrom,
      x509.validTo,
      now,
      now
    );

    if (parentCaId) {
      db.prepare('UPDATE certificate_authorities SET issued_count = issued_count + 1, updated_at = ? WHERE id = ?').run(
        now,
        parentCaId
      );
    }
    dbStats.totalWrites += parentCaId ? 2 : 1;
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'PKI_CA_CREATED',
      resourceType: 'certificate_authority',
      resourceId: caId,
      status: AuditStatus.SUCCESS,
      durationMs: performance.now() - started,
      ip: ctx.ip,
      details: { caType, commonName, keyAlgorithm, parentCaId, serialNumber: x509.serialNumber },
    });

    const row = db
      .prepare(
        `SELECT ca.*, p.name as parent_ca_name
         FROM certificate_authorities ca
         LEFT JOIN certificate_authorities p ON p.id = ca.parent_ca_id
         WHERE ca.id = ?`
      )
      .get(caId) as JoinedCaRow;
    return mapCertificateAuthority(row);
  },

  revokeCertificateAuthority: ({ id, reason }: { id: string; reason?: string }, ctx: GraphQLRequestContext) => {
    const jwt = requirePkiWrite(ctx);
    const ca = db.prepare('SELECT * FROM certificate_authorities WHERE id = ?').get(id) as
      | CertificateAuthorityRow
      | undefined;
    if (!ca) throw new Error('NOT_FOUND: Autoridade Certificadora nao encontrada.');
    if (id === 'ca-root-g1') {
      throw new Error('PROTECTED_RESOURCE: A CA Raiz primaria da plataforma nao pode ser revogada.');
    }

    const now = new Date().toISOString();
    const safeReason = ALLOWED_REVOCATION_REASONS.includes(String(reason || ''))
      ? String(reason)
      : RevocationReason.CA_COMPROMISE;

    db.prepare(
      'UPDATE certificate_authorities SET status = ?, crl_number = crl_number + 1, updated_at = ? WHERE id = ?'
    ).run(CertificateAuthorityStatus.REVOKED, now, id);
    dbStats.totalWrites += 1;
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'PKI_CA_REVOKED',
      resourceType: 'certificate_authority',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
      details: { name: ca.name, serialNumber: ca.serial_number, reason: safeReason },
    });

    return { success: true, message: `CA ${ca.name} revogada.` };
  },

  issueCertificate: ({ input }: { input: Record<string, unknown> }, ctx: GraphQLRequestContext) => {
    const jwt = requirePkiWrite(ctx);
    const started = performance.now();
    const caId = String(input.caId ?? '').trim();
    const ca = db.prepare('SELECT * FROM certificate_authorities WHERE id = ?').get(caId) as
      | CertificateAuthorityRow
      | undefined;
    if (!ca || ca.status !== CertificateAuthorityStatus.ACTIVE) {
      throw new Error('PRECONDITION_FAILED: Selecione uma Autoridade Certificadora ativa.');
    }

    const commonName = String(input.commonName ?? '').trim();
    if (!commonName) {
      throw new Error('INVALID_CODE: Common Name (CN) obrigatorio para emissao do certificado.');
    }

    const profile = ALLOWED_CERT_PROFILES.includes(String(input.profile || ''))
      ? (String(input.profile) as CertificateProfile)
      : CertificateProfile.SERVER_TLS;
    const keyAlgorithm = ALLOWED_PKI_ALGORITHMS.includes(String(input.keyAlgorithm || ''))
      ? (String(input.keyAlgorithm) as PkiKeyAlgorithm)
      : PkiKeyAlgorithm.ECDSA_P256;
    const validityDays = Math.min(3650, Math.max(1, Number(input.validityDays ?? 365)));

    const sanDns = Array.isArray(input.sanDns) ? input.sanDns.map((s) => String(s).trim()).filter(Boolean) : [];
    const sanIps = Array.isArray(input.sanIps) ? input.sanIps.map((s) => String(s).trim()).filter(Boolean) : [];
    const sanEmails = Array.isArray(input.sanEmails) ? input.sanEmails.map((s) => String(s).trim()).filter(Boolean) : [];
    const csrPem = input.csrPem ? String(input.csrPem).trim() : undefined;

    const subjectType = ALLOWED_SUBJECT_TYPES.includes(String(input.subjectType || ''))
      ? String(input.subjectType)
      : SubjectBindingType.NONE;
    const subjectId =
      subjectType === SubjectBindingType.NONE
        ? null
        : input.subjectId
          ? String(input.subjectId).trim() || null
          : null;
    assertValidSubjectBinding(subjectType, subjectId);

    const issuerPrivateKeyPem = decryptPrivateKeyPem(ca.private_key_enc);
    const issued = issueLeafCertificateX509({
      subject: {
        commonName,
        organization: String(input.organization ?? (ca.organization || 'Smart Target IAM Authority')).trim(),
        organizationalUnit: String(input.organizationalUnit ?? 'IAM Workloads & Identities').trim(),
        country: String(input.country ?? (ca.country || 'BR')).trim().slice(0, 2).toUpperCase() || 'BR',
      },
      profile,
      keyAlgorithm,
      validityDays,
      sanDns,
      sanIps,
      sanEmails,
      csrPem,
      crlDistributionUrl: ca.crl_distribution_url || `/api/pki/ca/${ca.id}/crl`,
      issuerCertPem: ca.certificate_pem,
      issuerPrivateKeyPem,
    });

    const usageMeta = getProfileUsageMetadata(profile);
    const certId = `cert-${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO certificates (
        id, ca_id, serial_number, common_name, subject_dn, san_dns_json, san_ips_json, san_emails_json,
        profile, key_algorithm, key_usage_json, ext_key_usage_json, subject_type, subject_id,
        fingerprint_sha256, public_key_pem, certificate_pem, csr_pem, status, revoked_at, revocation_reason,
        valid_from, valid_until, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      certId,
      ca.id,
      issued.serialNumber,
      commonName,
      issued.subjectDn,
      JSON.stringify(sanDns),
      JSON.stringify(sanIps),
      JSON.stringify(sanEmails),
      profile,
      keyAlgorithm,
      JSON.stringify(usageMeta.keyUsageNames),
      JSON.stringify(usageMeta.extKeyUsageNames),
      subjectType,
      subjectId,
      issued.fingerprintSha256,
      issued.publicKeyPem,
      issued.certificatePem,
      csrPem || null,
      CertificateStatus.ACTIVE,
      null,
      null,
      issued.validFrom,
      issued.validTo,
      now,
      now
    );

    db.prepare('UPDATE certificate_authorities SET issued_count = issued_count + 1, updated_at = ? WHERE id = ?').run(
      now,
      ca.id
    );
    dbStats.totalWrites += 2;
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: subjectType === SubjectBindingType.SYSTEM && subjectId ? subjectId : jwt.systemId,
      systemSlug: jwt.sys,
      action: 'PKI_CERT_ISSUED',
      resourceType: 'certificate',
      resourceId: certId,
      status: AuditStatus.SUCCESS,
      durationMs: performance.now() - started,
      ip: ctx.ip,
      details: {
        caId: ca.id,
        commonName,
        serialNumber: issued.serialNumber,
        profile,
        keyAlgorithm,
        subjectType,
        subjectId,
        viaCsr: Boolean(csrPem),
      },
    });

    const row = db.prepare(`${CERT_SELECT_SQL} WHERE c.id = ?`).get(certId) as JoinedCertificateRow;
    const mappedCert = mapCertificate(row);
    return {
      certificate: mappedCert,
      privateKeyPem: issued.privateKeyPem,
      chainPem: mappedCert.chainPem,
    };
  },

  revokeCertificate: ({ id, reason }: { id: string; reason?: string }, ctx: GraphQLRequestContext) => {
    const jwt = requirePkiWrite(ctx);
    const cert = db.prepare('SELECT * FROM certificates WHERE id = ?').get(id) as CertificateRow | undefined;
    if (!cert) throw new Error('NOT_FOUND: Certificado nao encontrado.');
    if (cert.status === CertificateStatus.REVOKED) {
      throw new Error('CONFLICT: Certificado ja foi revogado anteriormente.');
    }

    const revReason = ALLOWED_REVOCATION_REASONS.includes(String(reason || ''))
      ? String(reason)
      : RevocationReason.UNSPECIFIED;
    const now = new Date().toISOString();

    db.transaction(() => {
      db.prepare('UPDATE certificates SET status = ?, revoked_at = ?, revocation_reason = ?, updated_at = ? WHERE id = ?').run(
        CertificateStatus.REVOKED,
        now,
        revReason,
        now,
        id
      );
      db.prepare(
        'INSERT INTO certificate_revocations (id, ca_id, certificate_id, serial_number, reason, revoked_by, revoked_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(`rev-${crypto.randomBytes(4).toString('hex')}`, cert.ca_id, id, cert.serial_number, revReason, jwt.email, now);
      db.prepare('UPDATE certificate_authorities SET crl_number = crl_number + 1, updated_at = ? WHERE id = ?').run(
        now,
        cert.ca_id
      );
    })();
    dbStats.totalWrites += 3;
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: jwt.systemId,
      systemSlug: jwt.sys,
      action: 'PKI_CERT_REVOKED',
      resourceType: 'certificate',
      resourceId: id,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
      details: { serialNumber: cert.serial_number, commonName: cert.common_name, reason: revReason },
    });

    return { success: true, message: `Certificado ${cert.common_name} revogado e CRL atualizada.` };
  },

  renewCertificate: ({ id, validityDays }: { id: string; validityDays?: number }, ctx: GraphQLRequestContext) => {
    const jwt = requirePkiWrite(ctx);
    const prev = db.prepare('SELECT * FROM certificates WHERE id = ?').get(id) as CertificateRow | undefined;
    if (!prev) throw new Error('NOT_FOUND: Certificado original nao encontrado.');

    const ca = db.prepare('SELECT * FROM certificate_authorities WHERE id = ?').get(prev.ca_id) as
      | CertificateAuthorityRow
      | undefined;
    if (!ca || ca.status !== CertificateAuthorityStatus.ACTIVE) {
      throw new Error('PRECONDITION_FAILED: A CA emissora do certificado nao esta mais ativa.');
    }

    const days = Math.min(3650, Math.max(1, validityDays ?? 365));
    const sanDns = parseJsonStringList(prev.san_dns_json);
    const sanIps = parseJsonStringList(prev.san_ips_json);
    const sanEmails = parseJsonStringList(prev.san_emails_json);
    const issuerPrivateKeyPem = decryptPrivateKeyPem(ca.private_key_enc);

    const dnMatch = (prefix: string) => {
      const m = prev.subject_dn.match(new RegExp(`${prefix}=([^,]+)`));
      return m?.[1]?.trim() || undefined;
    };

    const renewed = issueLeafCertificateX509({
      subject: {
        commonName: prev.common_name,
        organization: dnMatch('O') || ca.organization || 'Smart Target IAM Authority',
        organizationalUnit: dnMatch('OU') || 'IAM Workloads & Identities',
        country: dnMatch('C') || ca.country || 'BR',
      },
      profile: prev.profile,
      keyAlgorithm: prev.key_algorithm,
      validityDays: days,
      sanDns,
      sanIps,
      sanEmails,
      csrPem: prev.csr_pem || undefined,
      crlDistributionUrl: ca.crl_distribution_url || `/api/pki/ca/${ca.id}/crl`,
      issuerCertPem: ca.certificate_pem,
      issuerPrivateKeyPem,
    });

    const newId = `cert-${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();

    db.transaction(() => {
      if (prev.status === CertificateStatus.ACTIVE) {
        db.prepare('UPDATE certificates SET status = ?, revoked_at = ?, revocation_reason = ?, updated_at = ? WHERE id = ?').run(
          CertificateStatus.REVOKED,
          now,
          RevocationReason.SUPERSEDED,
          now,
          prev.id
        );
        db.prepare(
          'INSERT INTO certificate_revocations (id, ca_id, certificate_id, serial_number, reason, revoked_by, revoked_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        ).run(
          `rev-${crypto.randomBytes(4).toString('hex')}`,
          prev.ca_id,
          prev.id,
          prev.serial_number,
          RevocationReason.SUPERSEDED,
          jwt.email,
          now
        );
      }
      db.prepare(`
        INSERT INTO certificates (
          id, ca_id, serial_number, common_name, subject_dn, san_dns_json, san_ips_json, san_emails_json,
          profile, key_algorithm, key_usage_json, ext_key_usage_json, subject_type, subject_id,
          fingerprint_sha256, public_key_pem, certificate_pem, csr_pem, status, revoked_at, revocation_reason,
          valid_from, valid_until, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        newId,
        ca.id,
        renewed.serialNumber,
        prev.common_name,
        renewed.subjectDn,
        prev.san_dns_json,
        prev.san_ips_json,
        prev.san_emails_json,
        prev.profile,
        prev.key_algorithm,
        prev.key_usage_json,
        prev.ext_key_usage_json,
        prev.subject_type,
        prev.subject_id,
        renewed.fingerprintSha256,
        renewed.publicKeyPem,
        renewed.certificatePem,
        prev.csr_pem,
        CertificateStatus.ACTIVE,
        null,
        null,
        renewed.validFrom,
        renewed.validTo,
        now,
        now
      );
      db.prepare(
        'UPDATE certificate_authorities SET issued_count = issued_count + 1, crl_number = crl_number + 1, updated_at = ? WHERE id = ?'
      ).run(now, ca.id);
    })();
    dbStats.totalWrites += 4;
    purgeAllEdgeCache();

    recordStructuredAudit({
      actorId: jwt.sub,
      actorEmail: jwt.email,
      systemId: prev.subject_type === SubjectBindingType.SYSTEM && prev.subject_id ? prev.subject_id : jwt.systemId,
      systemSlug: jwt.sys,
      action: 'PKI_CERT_RENEWED',
      resourceType: 'certificate',
      resourceId: newId,
      status: AuditStatus.SUCCESS,
      ip: ctx.ip,
      details: { previousCertId: prev.id, previousSerial: prev.serial_number, newSerial: renewed.serialNumber, validityDays: days },
    });

    const row = db.prepare(`${CERT_SELECT_SQL} WHERE c.id = ?`).get(newId) as JoinedCertificateRow;
    const mappedCert = mapCertificate(row);
    return {
      certificate: mappedCert,
      privateKeyPem: renewed.privateKeyPem,
      chainPem: mappedCert.chainPem,
    };
  },
};

export async function graphqlHandler(req: Request, res: Response): Promise<void> {
  const started = performance.now();
  const { query, variables, operationName } = (req.body || {}) as {
    query?: string;
    variables?: Record<string, unknown>;
    operationName?: string;
  };

  if (!query || typeof query !== 'string') {
    res.status(400).json({ errors: [{ message: 'Query GraphQL obrigatoria.' }] });
    return;
  }

  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const jwt = bearer ? await verifyIncomingJwt(bearer) : null;

  if (!jwt) {
    res.status(401).json({ errors: [{ message: 'UNAUTHENTICATED: Bearer JWT valido requerido.' }] });
    return;
  }

  return runWithDbScope(jwt.dbScope, async () => {
    // Inspect operation type via GraphQL AST
    let isMutation = false;
    let opLabel = operationName || 'anonymous';
    try {
      const doc = parse(query);
      for (const def of doc.definitions) {
        if (def.kind === 'OperationDefinition') {
          if (def.operation === 'mutation') isMutation = true;
          if (def.name?.value) opLabel = def.name.value;
        }
      }
    } catch {
      // Let graphql() return syntax error
    }

    const settings = getPlatformSettings();
    const bypassCache =
      !settings.edgeCacheEnabled ||
      req.headers['x-bypass-cache'] === 'true' ||
      query.includes('edgeMetrics') ||
      query.includes('exportMyDataJson') ||
      query.includes('systemSettings') ||
      query.includes('systemErrorLogs');

    // Distributed Edge Cache Lookup for read queries (respecting JWT expiry & permission version)
    let cacheKey = '';
    let effectiveTtl = 0;

    if (!isMutation && !bypassCache) {
      const systemRow = db
        .prepare('SELECT edge_cache_ttl FROM systems WHERE id = ?')
        .get(jwt.systemId) as { edge_cache_ttl: number } | undefined;
      const policyTtl = systemRow?.edge_cache_ttl ?? settings.defaultEdgeCacheTtl;
      effectiveTtl = computeEffectiveCacheTtl(policyTtl, jwt.exp);

      if (effectiveTtl > 0) {
        const kvUserVer = getKvUserPermVersion(jwt.sub);
        const kvSysVer = getKvSystemPolicyVersion(jwt.systemId);
        const claimsResolved = resolveUserSystemClaims(jwt.sub, jwt.systemId);

        cacheKey = buildEdgeCacheKey({
          operation: query,
          variablesJson: JSON.stringify(variables || {}),
          systemId: jwt.systemId,
          subjectId: jwt.sub,
          roleScopeHash: claimsResolved.roleScopeHash,
          userPermVer: kvUserVer,
          sysPolVer: kvSysVer,
        });

        const cached = getEdgeCached(cacheKey);
        if (cached.hit) {
          const durationMs = performance.now() - started;
          recordEdgeCacheOutcome(EdgeCacheStatus.HIT, durationMs);
          res.setHeader('CF-Cache-Status', EdgeCacheStatus.HIT);
          res.setHeader('Cache-Control', `private, max-age=${cached.remainingTtlSeconds ?? effectiveTtl}`);
          res.setHeader('X-Cache-Key', cacheKey);
          res.setHeader('X-Cache-TTL-Remaining', String(cached.remainingTtlSeconds ?? effectiveTtl));
          res.setHeader('X-Query-Duration-Ms', durationMs.toFixed(2));
          res.setHeader('X-SQLite-Queries-Count', '0');
          res.json(cached.payload);
          return;
        }
      }
    }

    let sqlQueriesCount = 0;
    const trackRead = () => {
      sqlQueriesCount += 1;
      dbStats.totalReads += 1;
    };

    const ctx: GraphQLRequestContext = {
      jwt,
      ip: req.ip || '0.0.0.0',
      sqlQueriesCount: 0,
      trackRead,
      loaders: createLoaders(trackRead),
    };

    const result = await graphql({
      schema,
      source: query,
      rootValue,
      contextValue: ctx,
      variableValues: variables,
      operationName,
    });

    if (result.errors && result.errors.length > 0) {
      const EXPECTED_DOMAIN_PREFIXES = [
        'UNAUTHENTICATED:',
        'FORBIDDEN:',
        'NOT_FOUND:',
        'CONFLICT:',
        'PROTECTED_RESOURCE:',
        'SELF_DELETE_FORBIDDEN:',
        'WEAK_PASSWORD:',
        'PRECONDITION_FAILED:',
        'INVALID_CODE:',
        'INVALID_PHONE:',
        'INVALID_METHOD:',
        'INVALID_CREDENTIALS:',
      ];
      for (const gqlErr of result.errors) {
        const msg = gqlErr.message || '';
        const isForbidden = msg.startsWith('FORBIDDEN:');
        const isExpectedDomain = EXPECTED_DOMAIN_PREFIXES.some((prefix) => msg.startsWith(prefix));
        if (isForbidden) {
          recordStructuredAudit({
            actorId: jwt.sub,
            actorEmail: jwt.email,
            systemId: jwt.systemId,
            systemSlug: jwt.sys,
            action: 'GRAPHQL_ACCESS_DENIED',
            resourceType: 'graphql',
            resourceId: opLabel,
            status: AuditStatus.DENIED,
            ip: req.ip || '0.0.0.0',
            details: {
              message: msg,
              path: gqlErr.path,
            },
          });
          continue;
        }
        if (!gqlErr.originalError || isExpectedDomain) {
          continue;
        }
        recordSystemException(gqlErr.originalError ?? gqlErr, {
          source: 'graphql',
          operationOrRoute: opLabel,
          httpMethod: req.method,
          statusCode: 500,
          actorEmail: jwt.email,
          systemSlug: jwt.sys,
          metadata: {
            path: gqlErr.path,
            locations: gqlErr.locations,
          },
        });
      }
    }

    const durationMs = performance.now() - started;
    const cacheStatus: EdgeCacheStatus =
      !isMutation && !bypassCache && effectiveTtl > 0 && !result.errors ? EdgeCacheStatus.MISS : EdgeCacheStatus.BYPASS;

    if (cacheStatus === EdgeCacheStatus.MISS && cacheKey) {
      setEdgeCached({
        key: cacheKey,
        payload: result,
        systemId: jwt.systemId,
        subjectId: jwt.sub,
        ttlSeconds: effectiveTtl,
      });
    }
    recordEdgeCacheOutcome(cacheStatus, durationMs);

    res.setHeader('CF-Cache-Status', cacheStatus);
    res.setHeader('Cache-Control', cacheStatus === EdgeCacheStatus.MISS ? `private, max-age=${effectiveTtl}` : 'no-store');
    if (cacheKey) res.setHeader('X-Cache-Key', cacheKey);
    res.setHeader('X-Cache-TTL-Remaining', String(effectiveTtl));
    res.setHeader('X-Query-Duration-Ms', durationMs.toFixed(2));
    res.setHeader('X-SQLite-Queries-Count', String(sqlQueriesCount));
    res.setHeader('X-GraphQL-Operation', opLabel);

    res.json(result);
  });
}
