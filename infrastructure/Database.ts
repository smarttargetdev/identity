/**
 * File: Database.ts
 * Kind: TypeScript
 * Container: /infrastructure
 * Summary: Camada de persistência SQLite WAL, esquema relacional IAM, fila de auditoria e seed inicial.
 * Version: 1.0.0
 * Created: 2026-11-24
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import 'dotenv/config';
import { AsyncLocalStorage } from 'node:async_hooks';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  AuditStatus,
  CertificateAuthorityStatus,
  CertificateAuthorityType,
  CertificateProfile,
  CertificateStatus,
  ClaimValueType,
  DeviceStatus,
  DeviceType,
  getIdentityProviderFullName,
  IdentityProviderType,
  MfaPreferredMethod,
  PkiKeyAlgorithm,
  ServiceStatus,
  ServiceType,
  SigningAlgorithm,
  SubjectBindingType,
  SystemStatus,
  UserStatus,
} from './Enums.ts';
import {
  encryptPrivateKeyPem,
  issueCaCertificateX509,
  issueLeafCertificateX509,
} from './Pki.ts';

export type DbScope = 'main' | 'test';

export interface SystemRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  client_id: string;
  client_secret_hash: string;
  redirect_uris: string; // JSON array
  allowed_grants: string; // JSON array
  allowed_idps: string; // JSON array
  jwt_ttl_seconds: number;
  signing_alg: SigningAlgorithm;
  hs256_secret: string;
  require_mfa: number;
  allowed_mfa_methods: string; // JSON array: ['totp','sms']
  password_min_length: number;
  edge_cache_ttl: number;
  policy_version: number;
  privacy_policy_version: string;
  status: SystemStatus;
  created_at: string;
  updated_at: string;
}

export interface UserRow {
  id: string;
  email: string;
  login_identifier: string | null;
  display_name: string;
  password_hash: string;
  phone_number: string | null;
  phones_json: string;
  phone_verified: number;
  mfa_preferred_method: MfaPreferredMethod;
  totp_secret_enc: string | null;
  totp_enabled: number;
  backup_codes_hash: string | null; // JSON array of sha256 hashes
  status: UserStatus;
  perm_version: number;
  last_login_at: string | null;
  anonymized_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface RoleRow {
  id: string;
  system_id: string;
  name: string;
  description: string;
  is_default: number;
  created_at: string;
}

export interface PermissionRow {
  id: string;
  system_id: string;
  code: string;
  description: string;
  created_at: string;
}

export interface CustomClaimRow {
  id: string;
  role_id: string;
  claim_key: string;
  claim_value: string;
  value_type: ClaimValueType;
}

export interface UserSystemBindingRow {
  id: string;
  user_id: string;
  system_id: string;
  role_id: string;
  created_at: string;
}

export interface IdentityProviderRow {
  id: string;
  name: string;
  full_name: string;
  provider_type: IdentityProviderType;
  issuer_url: string;
  auth_url: string;
  token_url: string;
  userinfo_url: string;
  client_id: string;
  scopes: string;
  simulation_mode: number;
  enabled: number;
  metadata_json: string;
  updated_at: string;
}

export interface AuditLogRow {
  id: string;
  trace_id: string;
  actor_hash: string;
  actor_masked: string;
  system_id: string | null;
  system_slug: string | null;
  action: string;
  resource_type: string;
  resource_id: string;
  status: AuditStatus;
  cache_status: string;
  duration_ms: number;
  ip_masked: string;
  details_json: string;
  created_at: string;
}

export interface SystemErrorLogRow {
  id: string;
  trace_id: string;
  error_name: string;
  message: string;
  stack_trace: string;
  source: string;
  operation_or_route: string;
  http_method: string;
  status_code: number;
  actor_masked: string;
  system_slug: string | null;
  metadata_json: string;
  created_at: string;
}

export interface DeviceRow {
  id: string;
  name: string;
  device_identifier: string;
  device_type: DeviceType;
  os_platform: string;
  system_id: string | null;
  user_id: string | null;
  fingerprint: string;
  ip_masked: string;
  status: DeviceStatus;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ServiceRow {
  id: string;
  name: string;
  slug: string;
  service_type: ServiceType;
  description: string;
  system_id: string;
  role_id: string | null;
  client_id: string;
  secret_hash: string;
  allowed_scopes: string;
  status: ServiceStatus;
  last_auth_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CertificateAuthorityRow {
  id: string;
  name: string;
  slug: string;
  ca_type: CertificateAuthorityType;
  parent_ca_id: string | null;
  subject_dn: string;
  common_name: string;
  organization: string;
  organizational_unit: string;
  country: string;
  serial_number: string;
  key_algorithm: PkiKeyAlgorithm;
  fingerprint_sha256: string;
  certificate_pem: string;
  private_key_enc: string;
  path_len_constraint: number | null;
  crl_distribution_url: string;
  ocsp_url: string;
  issued_count: number;
  crl_number: number;
  status: CertificateAuthorityStatus;
  valid_from: string;
  valid_until: string;
  created_at: string;
  updated_at: string;
}

export interface CertificateRow {
  id: string;
  ca_id: string;
  serial_number: string;
  common_name: string;
  subject_dn: string;
  san_dns_json: string;
  san_ips_json: string;
  san_emails_json: string;
  profile: CertificateProfile;
  key_algorithm: PkiKeyAlgorithm;
  key_usage_json: string;
  ext_key_usage_json: string;
  subject_type: SubjectBindingType;
  subject_id: string | null;
  fingerprint_sha256: string;
  public_key_pem: string;
  certificate_pem: string;
  csr_pem: string | null;
  status: CertificateStatus;
  revoked_at: string | null;
  revocation_reason: string | null;
  valid_from: string;
  valid_until: string;
  created_at: string;
  updated_at: string;
}

export interface CertificateRevocationRow {
  id: string;
  ca_id: string;
  certificate_id: string;
  serial_number: string;
  reason: string;
  revoked_by: string;
  revoked_at: string;
}

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = fs.existsSync(path.resolve(process.cwd(), 'package.json'))
  ? process.cwd()
  : path.resolve(moduleDir, '..');

function resolveSqliteFilePath(rawSqlitePath: string | undefined, defaultRelPath: string): string {
  const trimmed = rawSqlitePath?.trim();
  if (!trimmed) {
    return path.join(projectRoot, defaultRelPath);
  }
  if (trimmed === ':memory:' || trimmed.startsWith('file:')) {
    return trimmed;
  }
  return path.resolve(projectRoot, trimmed);
}

function openDatabase(rawSqlitePath: string | undefined, defaultRelPath: string, fallbackName: string): Database.Database {
  const resolved = resolveSqliteFilePath(rawSqlitePath, defaultRelPath);

  if (resolved === ':memory:' || resolved.startsWith('file:')) {
    return new Database(resolved);
  }

  try {
    const preferredDir = path.dirname(resolved);
    if (!fs.existsSync(preferredDir)) {
      fs.mkdirSync(preferredDir, { recursive: true });
    }
    if (!fs.existsSync(resolved)) {
      for (const suffix of ['-wal', '-shm']) {
        const orphan = `${resolved}${suffix}`;
        if (fs.existsSync(orphan)) {
          fs.unlinkSync(orphan);
        }
      }
    }
    return new Database(resolved);
  } catch (err) {
    const fallbackDir = path.join(os.tmpdir(), 'database');
    const fallbackPath = path.join(fallbackDir, fallbackName);
    console.warn(
      `[Database] Unable to open SQLite at "${resolved}" (${err instanceof Error ? err.message : String(err)}). Falling back to "${fallbackPath}".`
    );
    if (!fs.existsSync(fallbackDir)) {
      fs.mkdirSync(fallbackDir, { recursive: true });
    }
    return new Database(fallbackPath);
  }
}

function configurePragmas(targetDb: Database.Database): void {
  // SQLite Read-Heavy / Low-Write Edge Optimization
  targetDb.pragma('journal_mode = WAL');
  targetDb.pragma('synchronous = NORMAL');
  targetDb.pragma('cache_size = -64000'); // 64 MB page cache
  targetDb.pragma('temp_store = MEMORY');
  targetDb.pragma('mmap_size = 268435456'); // 256 MB mmap for ultra-fast reads
  targetDb.pragma('foreign_keys = ON');
}

const defaultMainRelPath = path.join('database', 'release', 'identity.db');
const defaultTestRelPath = path.join('database', 'debug', 'identity.db');
const mainPath = resolveSqliteFilePath(process.env.SQLITE_PATH, defaultMainRelPath);
let rawTestEnvPath = process.env.SQLITE_TEST_PATH?.trim();
const candidateTestPath = resolveSqliteFilePath(rawTestEnvPath, defaultTestRelPath);
if (
  mainPath !== ':memory:' &&
  !mainPath.startsWith('file:') &&
  candidateTestPath === mainPath
) {
  rawTestEnvPath = path.join(path.dirname(mainPath), 'identity-test.db');
}

export const mainDb = openDatabase(process.env.SQLITE_PATH, defaultMainRelPath, 'identity.db');
export const testDb = openDatabase(rawTestEnvPath, defaultTestRelPath, 'identity-test.db');

configurePragmas(mainDb);
configurePragmas(testDb);

const dbScopeStorage = new AsyncLocalStorage<DbScope>();

export function runWithDbScope<T>(scope: DbScope, fn: () => T): T {
  return dbScopeStorage.run(scope, fn);
}

export function getCurrentDbScope(): DbScope {
  return dbScopeStorage.getStore() ?? 'main';
}

export function getActiveDb(): Database.Database {
  return getCurrentDbScope() === 'test' ? testDb : mainDb;
}

export const db: Database.Database = new Proxy({} as Database.Database, {
  get(_target, prop) {
    const active = getActiveDb();
    const val = Reflect.get(active, prop, active);
    return typeof val === 'function' ? val.bind(active) : val;
  },
});

export const dbStats = {
  totalReads: 0,
  totalWrites: 0,
  batchedFlushes: 0,
  queuedAuditLogs: 0,
};

export const D1_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS systems (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  client_id TEXT NOT NULL UNIQUE,
  client_secret_hash TEXT NOT NULL,
  redirect_uris TEXT NOT NULL DEFAULT '[]',
  allowed_grants TEXT NOT NULL DEFAULT '["authorization_code","password","refresh_token"]',
  allowed_idps TEXT NOT NULL DEFAULT '["google","github","enterprise","microsoft"]',
  jwt_ttl_seconds INTEGER NOT NULL DEFAULT 3600,
  signing_alg TEXT NOT NULL DEFAULT 'RS256',
  hs256_secret TEXT NOT NULL,
  require_mfa INTEGER NOT NULL DEFAULT 0,
  allowed_mfa_methods TEXT NOT NULL DEFAULT '["totp","sms"]',
  password_min_length INTEGER NOT NULL DEFAULT 8,
  edge_cache_ttl INTEGER NOT NULL DEFAULT 120,
  policy_version INTEGER NOT NULL DEFAULT 1,
  privacy_policy_version TEXT NOT NULL DEFAULT '2026.1',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  login_identifier TEXT,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  phone_number TEXT,
  phones_json TEXT NOT NULL DEFAULT '[]',
  phone_verified INTEGER NOT NULL DEFAULT 0,
  mfa_preferred_method TEXT NOT NULL DEFAULT 'none',
  totp_secret_enc TEXT,
  totp_enabled INTEGER NOT NULL DEFAULT 0,
  backup_codes_hash TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  perm_version INTEGER NOT NULL DEFAULT 1,
  last_login_at TEXT,
  anonymized_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS identity_providers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  provider_type TEXT NOT NULL UNIQUE,
  issuer_url TEXT NOT NULL,
  auth_url TEXT NOT NULL,
  token_url TEXT NOT NULL,
  userinfo_url TEXT NOT NULL,
  client_id TEXT NOT NULL DEFAULT '',
  scopes TEXT NOT NULL DEFAULT 'openid email profile',
  simulation_mode INTEGER NOT NULL DEFAULT 1,
  enabled INTEGER NOT NULL DEFAULT 1,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS external_identities (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  provider_type TEXT NOT NULL,
  external_subject TEXT NOT NULL,
  external_email TEXT NOT NULL,
  linked_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE(provider_type, external_subject)
);

CREATE TABLE IF NOT EXISTS roles (
  id TEXT PRIMARY KEY,
  system_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (system_id) REFERENCES systems(id) ON DELETE CASCADE,
  UNIQUE(system_id, name)
);

CREATE TABLE IF NOT EXISTS permissions (
  id TEXT PRIMARY KEY,
  system_id TEXT NOT NULL,
  code TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (system_id) REFERENCES systems(id) ON DELETE CASCADE,
  UNIQUE(system_id, code)
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id TEXT NOT NULL,
  permission_id TEXT NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS custom_claims (
  id TEXT PRIMARY KEY,
  role_id TEXT NOT NULL,
  claim_key TEXT NOT NULL,
  claim_value TEXT NOT NULL,
  value_type TEXT NOT NULL DEFAULT 'string',
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  UNIQUE(role_id, claim_key)
);

CREATE TABLE IF NOT EXISTS user_system_bindings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  system_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (system_id) REFERENCES systems(id) ON DELETE CASCADE,
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  UNIQUE(user_id, system_id, role_id)
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  system_id TEXT NOT NULL,
  jti TEXT NOT NULL UNIQUE,
  auth_method TEXT NOT NULL,
  ip_masked TEXT NOT NULL,
  user_agent TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (system_id) REFERENCES systems(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS oauth_codes (
  code TEXT PRIMARY KEY,
  system_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  redirect_uri TEXT NOT NULL,
  scope TEXT NOT NULL,
  code_challenge TEXT,
  code_challenge_method TEXT,
  auth_method TEXT NOT NULL DEFAULT 'pwd',
  mfa_verified INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  consumed_at TEXT
);

CREATE TABLE IF NOT EXISTS mfa_challenges (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  system_id TEXT NOT NULL,
  auth_method TEXT NOT NULL,
  oauth_code TEXT,
  scope TEXT NOT NULL DEFAULT 'openid profile email offline_access',
  expires_at TEXT NOT NULL,
  verified_at TEXT
);

CREATE TABLE IF NOT EXISTS sms_otps (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'login',
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS consent_records (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  system_id TEXT NOT NULL,
  policy_version TEXT NOT NULL,
  purposes_json TEXT NOT NULL DEFAULT '["authentication","security_audit"]',
  granted INTEGER NOT NULL DEFAULT 1,
  ip_masked TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (system_id) REFERENCES systems(id) ON DELETE CASCADE,
  UNIQUE(user_id, system_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  trace_id TEXT NOT NULL,
  actor_hash TEXT NOT NULL,
  actor_masked TEXT NOT NULL,
  system_id TEXT,
  system_slug TEXT,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  status TEXT NOT NULL,
  cache_status TEXT NOT NULL DEFAULT 'BYPASS',
  duration_ms REAL NOT NULL DEFAULT 0,
  ip_masked TEXT NOT NULL DEFAULT '0.0.x.x',
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS kv_store (
  kv_key TEXT PRIMARY KEY,
  kv_value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS system_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_by TEXT NOT NULL DEFAULT 'system',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS system_health_events (
  id TEXT PRIMARY KEY,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  avg_latency_ms REAL NOT NULL DEFAULT 0,
  max_latency_ms REAL NOT NULL DEFAULT 0,
  sample_count INTEGER NOT NULL DEFAULT 0,
  error_count INTEGER NOT NULL DEFAULT 0,
  reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS system_error_logs (
  id TEXT PRIMARY KEY,
  trace_id TEXT NOT NULL,
  error_name TEXT NOT NULL,
  message TEXT NOT NULL,
  stack_trace TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'server',
  operation_or_route TEXT NOT NULL DEFAULT '',
  http_method TEXT NOT NULL DEFAULT '',
  status_code INTEGER NOT NULL DEFAULT 500,
  actor_masked TEXT NOT NULL DEFAULT 'system',
  system_slug TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  device_identifier TEXT NOT NULL UNIQUE,
  device_type TEXT NOT NULL DEFAULT 'workstation',
  os_platform TEXT NOT NULL DEFAULT '',
  system_id TEXT,
  user_id TEXT,
  fingerprint TEXT NOT NULL DEFAULT '',
  ip_masked TEXT NOT NULL DEFAULT '0.0.x.x',
  status TEXT NOT NULL DEFAULT 'pending',
  last_seen_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (system_id) REFERENCES systems(id) ON DELETE SET NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS services (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  service_type TEXT NOT NULL DEFAULT 'microservice',
  description TEXT NOT NULL DEFAULT '',
  system_id TEXT NOT NULL,
  role_id TEXT,
  client_id TEXT NOT NULL UNIQUE,
  secret_hash TEXT NOT NULL,
  allowed_scopes TEXT NOT NULL DEFAULT '["read"]',
  status TEXT NOT NULL DEFAULT 'active',
  last_auth_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (system_id) REFERENCES systems(id) ON DELETE CASCADE,
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS certificate_authorities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  ca_type TEXT NOT NULL DEFAULT 'root',
  parent_ca_id TEXT,
  subject_dn TEXT NOT NULL,
  common_name TEXT NOT NULL,
  organization TEXT NOT NULL DEFAULT '',
  organizational_unit TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'BR',
  serial_number TEXT NOT NULL UNIQUE,
  key_algorithm TEXT NOT NULL DEFAULT 'ECDSA-P256',
  fingerprint_sha256 TEXT NOT NULL,
  certificate_pem TEXT NOT NULL,
  private_key_enc TEXT NOT NULL,
  path_len_constraint INTEGER,
  crl_distribution_url TEXT NOT NULL DEFAULT '',
  ocsp_url TEXT NOT NULL DEFAULT '',
  issued_count INTEGER NOT NULL DEFAULT 0,
  crl_number INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'active',
  valid_from TEXT NOT NULL,
  valid_until TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (parent_ca_id) REFERENCES certificate_authorities(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS certificates (
  id TEXT PRIMARY KEY,
  ca_id TEXT NOT NULL,
  serial_number TEXT NOT NULL UNIQUE,
  common_name TEXT NOT NULL,
  subject_dn TEXT NOT NULL,
  san_dns_json TEXT NOT NULL DEFAULT '[]',
  san_ips_json TEXT NOT NULL DEFAULT '[]',
  san_emails_json TEXT NOT NULL DEFAULT '[]',
  profile TEXT NOT NULL DEFAULT 'server_tls',
  key_algorithm TEXT NOT NULL DEFAULT 'ECDSA-P256',
  key_usage_json TEXT NOT NULL DEFAULT '[]',
  ext_key_usage_json TEXT NOT NULL DEFAULT '[]',
  subject_type TEXT NOT NULL DEFAULT 'none',
  subject_id TEXT,
  fingerprint_sha256 TEXT NOT NULL,
  public_key_pem TEXT NOT NULL,
  certificate_pem TEXT NOT NULL,
  csr_pem TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  revoked_at TEXT,
  revocation_reason TEXT,
  valid_from TEXT NOT NULL,
  valid_until TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (ca_id) REFERENCES certificate_authorities(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS certificate_revocations (
  id TEXT PRIMARY KEY,
  ca_id TEXT NOT NULL,
  certificate_id TEXT NOT NULL,
  serial_number TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT 'unspecified',
  revoked_by TEXT NOT NULL,
  revoked_at TEXT NOT NULL,
  FOREIGN KEY (ca_id) REFERENCES certificate_authorities(id) ON DELETE CASCADE,
  FOREIGN KEY (certificate_id) REFERENCES certificates(id) ON DELETE CASCADE
);

-- Covering & Composite Indexes for Read-Heavy IAM & GraphQL Batching
CREATE INDEX IF NOT EXISTS idx_systems_slug ON systems(slug);
CREATE INDEX IF NOT EXISTS idx_systems_client ON systems(client_id);
CREATE INDEX IF NOT EXISTS idx_users_email_status ON users(email, status);
CREATE INDEX IF NOT EXISTS idx_bindings_user_sys ON user_system_bindings(user_id, system_id, role_id);
CREATE INDEX IF NOT EXISTS idx_bindings_sys_user ON user_system_bindings(system_id, user_id, role_id);
CREATE INDEX IF NOT EXISTS idx_roles_sys ON roles(system_id, id, name);
CREATE INDEX IF NOT EXISTS idx_perms_sys ON permissions(system_id, id, code);
CREATE INDEX IF NOT EXISTS idx_role_perms_role ON role_permissions(role_id, permission_id);
CREATE INDEX IF NOT EXISTS idx_claims_role ON custom_claims(role_id, claim_key, claim_value);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id, revoked_at, expires_at);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_sys ON audit_logs(system_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_consent_user_sys ON consent_records(user_id, system_id);
CREATE INDEX IF NOT EXISTS idx_health_events_created ON system_health_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_error_logs_created ON system_error_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_devices_status ON devices(status, device_type);
CREATE INDEX IF NOT EXISTS idx_devices_sys_user ON devices(system_id, user_id);
CREATE INDEX IF NOT EXISTS idx_services_sys_status ON services(system_id, status);
CREATE INDEX IF NOT EXISTS idx_services_client ON services(client_id);
CREATE INDEX IF NOT EXISTS idx_ca_type_status ON certificate_authorities(ca_type, status);
CREATE INDEX IF NOT EXISTS idx_certs_ca_status ON certificates(ca_id, status);
CREATE INDEX IF NOT EXISTS idx_certs_subject ON certificates(subject_type, subject_id);
CREATE INDEX IF NOT EXISTS idx_certs_serial ON certificates(serial_number);
CREATE INDEX IF NOT EXISTS idx_cert_revocations_ca ON certificate_revocations(ca_id, revoked_at DESC);
`;

mainDb.exec(D1_SCHEMA_SQL);
testDb.exec(D1_SCHEMA_SQL);

function ensureUserColumnsAndBackfill(targetDb: Database.Database): void {
  const cols = targetDb.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  const colNames = new Set(cols.map((c) => c.name));
  if (!colNames.has('login_identifier')) {
    targetDb.exec('ALTER TABLE users ADD COLUMN login_identifier TEXT;');
  }
  if (!colNames.has('phones_json')) {
    targetDb.exec("ALTER TABLE users ADD COLUMN phones_json TEXT NOT NULL DEFAULT '[]';");
  }
  targetDb.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_users_login_identifier ON users(login_identifier) WHERE login_identifier IS NOT NULL AND login_identifier != '';"
  );

  const rows = targetDb
    .prepare('SELECT id, email, login_identifier, phone_number, phones_json FROM users')
    .all() as Array<{
    id: string;
    email: string;
    login_identifier: string | null;
    phone_number: string | null;
    phones_json: string | null;
  }>;

  const usedLogins = new Set(
    rows
      .map((r) => (r.login_identifier || '').trim().toLowerCase())
      .filter((v) => v.length > 0)
  );

  for (const r of rows) {
    let nextLogin = (r.login_identifier || '').trim().toLowerCase();
    let changedLogin = false;
    if (!nextLogin) {
      const base = (r.email.split('@')[0] || r.id)
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '');
      let candidate = base || r.id;
      let suffix = 1;
      while (usedLogins.has(candidate)) {
        candidate = `${base || r.id}_${suffix++}`;
      }
      usedLogins.add(candidate);
      nextLogin = candidate;
      changedLogin = true;
    }

    let nextPhonesJson = r.phones_json || '[]';
    let changedPhones = false;
    if ((!r.phones_json || r.phones_json === '[]') && r.phone_number && r.phone_number.trim()) {
      nextPhonesJson = JSON.stringify([
        {
          id: `ph-${r.id}`,
          number: r.phone_number.trim(),
          types: ['Móvel'],
        },
      ]);
      changedPhones = true;
    }

    if (changedLogin || changedPhones) {
      targetDb.prepare('UPDATE users SET login_identifier = ?, phones_json = ? WHERE id = ?').run(
        nextLogin,
        nextPhonesJson,
        r.id
      );
    }
  }
}

ensureUserColumnsAndBackfill(mainDb);
ensureUserColumnsAndBackfill(testDb);

function ensureIdentityProviderColumnsAndBackfill(targetDb: Database.Database): void {
  const cols = targetDb.prepare('PRAGMA table_info(identity_providers)').all() as Array<{ name: string }>;
  const colNames = new Set(cols.map((c) => c.name));
  if (!colNames.has('full_name')) {
    targetDb.exec("ALTER TABLE identity_providers ADD COLUMN full_name TEXT NOT NULL DEFAULT '';");
  }
  const rows = targetDb
    .prepare('SELECT id, name, full_name, provider_type FROM identity_providers')
    .all() as Array<{ id: string; name: string; full_name: string | null; provider_type: string }>;
  const updateStmt = targetDb.prepare('UPDATE identity_providers SET full_name = ? WHERE id = ?');
  for (const row of rows) {
    if (!row.full_name || !row.full_name.trim()) {
      updateStmt.run(getIdentityProviderFullName(row.provider_type, row.name), row.id);
    }
  }
}

ensureIdentityProviderColumnsAndBackfill(mainDb);
ensureIdentityProviderColumnsAndBackfill(testDb);

function ensureMfaChallengeColumns(targetDb: Database.Database): void {
  const cols = targetDb.prepare('PRAGMA table_info(mfa_challenges)').all() as Array<{ name: string }>;
  const colNames = new Set(cols.map((c) => c.name));
  if (!colNames.has('scope')) {
    targetDb.exec(
      "ALTER TABLE mfa_challenges ADD COLUMN scope TEXT NOT NULL DEFAULT 'openid profile email offline_access';"
    );
  }
}

ensureMfaChallengeColumns(mainDb);
ensureMfaChallengeColumns(testDb);

function hashPasswordSync(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function sha256(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex');
}

// Batched asynchronous audit log writer to avoid blocking read-heavy paths
const auditQueue: Array<{ scope: DbScope; row: AuditLogRow }> = [];
let auditBatchSize = 20;

export function setAuditBatchSize(size: number): void {
  const normalized = Math.max(1, Math.min(100, Math.floor(size)));
  auditBatchSize = normalized;
}

const AUDIT_INSERT_SQL = `
  INSERT INTO audit_logs (
    id, trace_id, actor_hash, actor_masked, system_id, system_slug,
    action, resource_type, resource_id, status, cache_status,
    duration_ms, ip_masked, details_json, created_at
  ) VALUES (
    @id, @trace_id, @actor_hash, @actor_masked, @system_id, @system_slug,
    @action, @resource_type, @resource_id, @status, @cache_status,
    @duration_ms, @ip_masked, @details_json, @created_at
  )
`;

const insertMainAuditStmt = mainDb.prepare(AUDIT_INSERT_SQL);
const insertTestAuditStmt = testDb.prepare(AUDIT_INSERT_SQL);

const flushMainAuditTransaction = mainDb.transaction((rows: AuditLogRow[]) => {
  for (const row of rows) {
    insertMainAuditStmt.run(row);
  }
});

const flushTestAuditTransaction = testDb.transaction((rows: AuditLogRow[]) => {
  for (const row of rows) {
    insertTestAuditStmt.run(row);
  }
});

export function flushAuditQueue(): void {
  if (auditQueue.length === 0) return;
  const batch = auditQueue.splice(0, auditQueue.length);
  const mainRows: AuditLogRow[] = [];
  const testRows: AuditLogRow[] = [];
  for (const item of batch) {
    if (item.scope === 'test') {
      testRows.push(item.row);
    } else {
      mainRows.push(item.row);
    }
  }
  if (mainRows.length > 0) {
    flushMainAuditTransaction(mainRows);
  }
  if (testRows.length > 0) {
    flushTestAuditTransaction(testRows);
  }
  dbStats.totalWrites += batch.length;
  dbStats.batchedFlushes += 1;
  dbStats.queuedAuditLogs = 0;
}

export function queueAuditLog(entry: AuditLogRow): void {
  auditQueue.push({ scope: getCurrentDbScope(), row: entry });
  dbStats.queuedAuditLogs = auditQueue.length;
  if (auditQueue.length >= auditBatchSize) {
    flushAuditQueue();
  }
}

setInterval(() => {
  try {
    flushAuditQueue();
  } catch {
    // Prevent background flush errors from crashing process
  }
}, 400).unref();

export function seedInitialData(targetDb: Database.Database = mainDb): void {
  const countRow = targetDb.prepare('SELECT COUNT(*) as cnt FROM systems').get() as { cnt: number };
  if (countRow.cnt > 0) return;

  const now = new Date().toISOString();

  const insertSystem = targetDb.prepare(`
    INSERT INTO systems (
      id, name, slug, description, client_id, client_secret_hash, redirect_uris,
      allowed_grants, allowed_idps, jwt_ttl_seconds, signing_alg, hs256_secret,
      require_mfa, allowed_mfa_methods, password_min_length, edge_cache_ttl,
      policy_version, privacy_policy_version, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const sysCoreId = 'secure-identity';
  const sysPayId = 'sys-edgepay-gw';
  const sysAtlasId = 'sys-atlas-bi';

  insertSystem.run(
    sysCoreId,
    'Identity Authority',
    'secure-identity',
    'Painel principal de governanca IAM, emissao de tokens e gestao multi-sistema.',
    'secure-identity',
    sha256('csec_vektor_core_demo_secret'),
    JSON.stringify(['https://idp.edge.local/callback', 'http://localhost:3000/oauth/sandbox']),
    JSON.stringify(['authorization_code', 'password', 'refresh_token', 'client_credentials']),
    JSON.stringify(['google', 'microsoft', 'github', 'enterprise']),
    3600,
    'RS256',
    crypto.randomBytes(32).toString('hex'),
    0,
    JSON.stringify(['totp', 'sms']),
    8,
    120,
    1,
    '2026.1',
    'active',
    now,
    now
  );

  insertSystem.run(
    sysPayId,
    'EdgePay Gateway',
    'edgepay-gateway',
    'API financeira de alta criticidade com 2FA obrigatorio e TTL de token reduzido.',
    'cid_edgepay_gateway',
    sha256('csec_edgepay_gw_demo_secret'),
    JSON.stringify(['https://pay.edge.local/auth/callback']),
    JSON.stringify(['authorization_code', 'refresh_token']),
    JSON.stringify(['google', 'microsoft']),
    900,
    'RS256',
    crypto.randomBytes(32).toString('hex'),
    1,
    JSON.stringify(['totp', 'sms']),
    12,
    45,
    1,
    '2026.2',
    'active',
    now,
    now
  );

  insertSystem.run(
    sysAtlasId,
    'Atlas Analytics',
    'atlas-analytics',
    'Portal analitico distribuido na borda com cache longo e assinatura HS256.',
    'cid_atlas_analytics',
    sha256('csec_atlas_bi_demo_secret'),
    JSON.stringify(['https://atlas.edge.local/oidc/callback']),
    JSON.stringify(['authorization_code', 'password']),
    JSON.stringify(['google', 'github', 'enterprise']),
    7200,
    'HS256',
    'hs256_atlas_bi_edge_signing_key_2026_secure',
    0,
    JSON.stringify(['totp', 'sms']),
    8,
    300,
    1,
    '2026.1',
    'active',
    now,
    now
  );

  const insertIdp = targetDb.prepare(`
    INSERT INTO identity_providers (
      id, name, full_name, provider_type, issuer_url, auth_url, token_url, userinfo_url,
      client_id, scopes, simulation_mode, enabled, metadata_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertIdp.run(
    'idp-google',
    'Google',
    'Google OAuth 2.0 / OIDC',
    'google',
    'https://accounts.google.com',
    'https://accounts.google.com/o/oauth2/v2/auth',
    'https://oauth2.googleapis.com/token',
    'https://openidconnect.googleapis.com/v1/userinfo',
    process.env.GOOGLE_OAUTH_CLIENT_ID || 'google-sandbox-client-id',
    'openid email profile',
    process.env.GOOGLE_OAUTH_CLIENT_ID ? 0 : 1,
    1,
    JSON.stringify({ supportsPkce: true, protocol: 'OIDC 1.0' }),
    now
  );

  insertIdp.run(
    'idp-entra-saml',
    'Microsoft',
    'Microsoft Entra ID & SAML 2.0',
    'microsoft',
    'https://login.microsoftonline.com/common/v2.0',
    'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    'https://graph.microsoft.com/oidc/userinfo',
    'entra-saml-sim-app',
    'openid profile email User.Read',
    1,
    1,
    JSON.stringify({ samlAssertionConsumer: '/api/auth/idp/microsoft/callback', acsBinding: 'HTTP-POST' }),
    now
  );

  insertIdp.run(
    'idp-github',
    'Github',
    'GitHub OAuth 2.0',
    'github',
    'https://github.com',
    'https://github.com/login/oauth/authorize',
    'https://github.com/login/oauth/access_token',
    'https://api.github.com/user',
    process.env.GITHUB_OAUTH_CLIENT_ID || 'github-sandbox-client-id',
    'read:user user:email',
    process.env.GITHUB_OAUTH_CLIENT_ID ? 0 : 1,
    1,
    JSON.stringify({ supportsPkce: false, protocol: 'OAuth 2.0' }),
    now
  );

  insertIdp.run(
    'idp-oidc-generic',
    'Empresarial',
    'OIDC Enterprise Genérico',
    'enterprise',
    'https://idp.enterprise.internal',
    'https://idp.enterprise.internal/oauth2/authorize',
    'https://idp.enterprise.internal/oauth2/token',
    'https://idp.enterprise.internal/oauth2/userinfo',
    'oidc-custom-tenant-01',
    'openid profile email groups',
    1,
    1,
    JSON.stringify({ customizablePerSystem: true, discoveryPath: '/.well-known/openid-configuration' }),
    now
  );

  // Roles & Permissions
  const insertRole = targetDb.prepare('INSERT INTO roles (id, system_id, name, description, is_default, created_at) VALUES (?, ?, ?, ?, ?, ?)');
  const insertPerm = targetDb.prepare('INSERT INTO permissions (id, system_id, code, description, created_at) VALUES (?, ?, ?, ?, ?)');
  const insertRolePerm = targetDb.prepare('INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)');
  const insertClaim = targetDb.prepare('INSERT INTO custom_claims (id, role_id, claim_key, claim_value, value_type) VALUES (?, ?, ?, ?, ?)');

  // Identity Authority Core Roles
  insertRole.run('role-core-admin', sysCoreId, 'super_admin', 'Administrador global da plataforma IAM', 0, now);
  insertRole.run('role-core-operator', sysCoreId, 'iam_operator', 'Operador de usuarios e auditoria', 1, now);

  const corePerms = [
    ['perm-core-sys-r', 'iam:systems:read', 'Visualizar configuracoes de sistemas'],
    ['perm-core-sys-w', 'iam:systems:write', 'Criar, editar e remover sistemas OAuth 2.0'],
    ['perm-core-usr-r', 'iam:users:read', 'Consultar catalogo de usuarios e vinculos'],
    ['perm-core-usr-w', 'iam:users:write', 'Criar, editar e deletar usuarios e roles'],
    ['perm-core-role-w', 'iam:roles:write', 'Configurar roles, permissoes e claims'],
    ['perm-core-aud-r', 'iam:audit:read', 'Acessar logs estruturados e metricas de borda'],
    ['perm-core-cache-w', 'iam:cache:purge', 'Invalidar cache distribuido na borda'],
    ['perm-core-pki-r', 'iam:pki:read', 'Consultar autoridades certificadoras, certificados X.509 e CRLs'],
    ['perm-core-pki-w', 'iam:pki:write', 'Criar CAs, emitir e revogar certificados digitais X.509'],
  ];
  for (const [id, code, desc] of corePerms) {
    insertPerm.run(id, sysCoreId, code, desc, now);
    insertRolePerm.run('role-core-admin', id);
  }
  for (const id of ['perm-core-sys-r', 'perm-core-usr-r', 'perm-core-usr-w', 'perm-core-aud-r', 'perm-core-pki-r']) {
    insertRolePerm.run('role-core-operator', id);
  }
  insertClaim.run('clm-core-1', 'role-core-admin', 'clearance_level', 'tier_0_root', 'string');
  insertClaim.run('clm-core-2', 'role-core-admin', 'edge_region', 'global_anycast', 'string');
  insertClaim.run('clm-core-3', 'role-core-admin', 'can_impersonate', 'false', 'boolean');
  insertClaim.run('clm-core-4', 'role-core-operator', 'clearance_level', 'tier_2_ops', 'string');

  // EdgePay Roles
  insertRole.run('role-pay-auditor', sysPayId, 'security_auditor', 'Auditor de transacoes e conformidade PCI/LGPD', 0, now);
  insertRole.run('role-pay-dev', sysPayId, 'gateway_developer', 'Desenvolvedor de integracoes de pagamento', 1, now);
  const payPerms = [
    ['perm-pay-tx-r', 'payments:ledger:read', 'Ler ledger de transacoes'],
    ['perm-pay-ref-w', 'payments:refund:execute', 'Autorizar estornos'],
    ['perm-pay-key-w', 'payments:webhooks:manage', 'Gerenciar webhooks de borda'],
  ];
  for (const [id, code, desc] of payPerms) {
    insertPerm.run(id, sysPayId, code, desc, now);
    insertRolePerm.run('role-pay-auditor', id);
  }
  insertRolePerm.run('role-pay-dev', 'perm-pay-tx-r');
  insertRolePerm.run('role-pay-dev', 'perm-pay-key-w');
  insertClaim.run('clm-pay-1', 'role-pay-auditor', 'max_refund_brl', '50000', 'number');
  insertClaim.run('clm-pay-2', 'role-pay-auditor', 'pci_scope', 'full_read', 'string');
  insertClaim.run('clm-pay-3', 'role-pay-dev', 'sandbox_only', 'true', 'boolean');

  // Atlas BI Roles
  insertRole.run('role-atlas-owner', sysAtlasId, 'analytics_owner', 'Proprietario de paineis e exportacoes', 0, now);
  insertRole.run('role-atlas-viewer', sysAtlasId, 'analytics_viewer', 'Leitura de relatorios anonimizados', 1, now);
  const atlasPerms = [
    ['perm-atlas-r', 'analytics:dashboards:read', 'Visualizar metricas consolidadas'],
    ['perm-atlas-exp', 'analytics:datasets:export', 'Exportar datasets de leitura'],
  ];
  for (const [id, code, desc] of atlasPerms) {
    insertPerm.run(id, sysAtlasId, code, desc, now);
    insertRolePerm.run('role-atlas-owner', id);
  }
  insertRolePerm.run('role-atlas-viewer', 'perm-atlas-r');
  insertClaim.run('clm-atlas-1', 'role-atlas-owner', 'data_residency', 'sa-east-1', 'string');
  insertClaim.run('clm-atlas-2', 'role-atlas-viewer', 'pii_redacted', 'true', 'boolean');

  // Users
  const insertUser = targetDb.prepare(`
    INSERT INTO users (
      id, email, login_identifier, display_name, password_hash, phone_number, phones_json, phone_verified,
      mfa_preferred_method, totp_secret_enc, totp_enabled, backup_codes_hash,
      status, perm_version, last_login_at, anonymized_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const adminId = 'usr-admin-01';
  const claraId = 'usr-clara-02';
  const rafaelId = 'usr-rafael-03';

  insertUser.run(
    adminId,
    'administrator@smarttarget.com.br',
    'administrator',
    'Osvandir Junior',
    hashPasswordSync('Vektor@2026!'),
    '+55 11 99812-4410',
    JSON.stringify([{ id: 'ph-admin-1', number: '+55 11 99812-4410', types: ['Móvel', 'WhatsApp', 'Comercial'] }]),
    1,
    'none',
    null,
    0,
    null,
    'active',
    1,
    now,
    null,
    now,
    now
  );

  insertUser.run(
    claraId,
    'operator@smarttarget.com.br',
    'operator',
    'Clara Silva',
    hashPasswordSync('Clara@2026!'),
    '+55 21 98420-1190',
    JSON.stringify([{ id: 'ph-clara-1', number: '+55 21 98420-1190', types: ['Móvel', 'Comercial'] }]),
    1,
    'sms',
    null,
    0,
    null,
    'active',
    1,
    now,
    null,
    now,
    now
  );

  insertUser.run(
    rafaelId,
    'rafael.costa@smarttarget.com.br',
    'rafael.costa',
    'Rafael Costa',
    hashPasswordSync('Rafael@2026!'),
    null,
    '[]',
    0,
    'none',
    null,
    0,
    null,
    'active',
    1,
    null,
    null,
    now,
    now
  );

  // Multi-system user bindings
  const insertBinding = targetDb.prepare('INSERT INTO user_system_bindings (id, user_id, system_id, role_id, created_at) VALUES (?, ?, ?, ?, ?)');
  insertBinding.run('bnd-1', adminId, sysCoreId, 'role-core-admin', now);
  insertBinding.run('bnd-2', adminId, sysPayId, 'role-pay-auditor', now);
  insertBinding.run('bnd-3', adminId, sysAtlasId, 'role-atlas-owner', now);
  insertBinding.run('bnd-4', claraId, sysCoreId, 'role-core-operator', now);
  insertBinding.run('bnd-5', claraId, sysPayId, 'role-pay-dev', now);
  insertBinding.run('bnd-6', rafaelId, sysAtlasId, 'role-atlas-viewer', now);
  insertBinding.run('bnd-7', rafaelId, sysPayId, 'role-pay-dev', now);

  // Initial LGPD/GDPR Consent Records
  const insertConsent = targetDb.prepare(`
    INSERT INTO consent_records (id, user_id, system_id, policy_version, purposes_json, granted, ip_masked, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertConsent.run('cns-1', adminId, sysCoreId, '2026.1', JSON.stringify(['authentication', 'security_audit', 'rbac_claims']), 1, '177.84.x.x', now);
  insertConsent.run('cns-2', adminId, sysPayId, '2026.2', JSON.stringify(['authentication', 'fraud_prevention']), 1, '177.84.x.x', now);
  insertConsent.run('cns-3', claraId, sysCoreId, '2026.1', JSON.stringify(['authentication', 'security_audit']), 1, '200.142.x.x', now);

  seedDefaultDevicesAndServices(targetDb, now);
  seedDefaultPki(targetDb, now);

  // Initial Structured Audit Events
  const seedAudit = [
    {
      id: 'aud-seed-1',
      trace_id: 'tr-9a01f2b4',
      actor_hash: sha256(adminId).slice(0, 16),
      actor_masked: 'ad***@smarttarget.com.br',
      system_id: sysCoreId,
      system_slug: 'secure-identity',
      action: 'SYSTEM_BOOTSTRAP',
      resource_type: 'system',
      resource_id: sysCoreId,
      status: AuditStatus.SUCCESS,
      cache_status: 'BYPASS',
      duration_ms: 1.42,
      ip_masked: '127.0.x.x',
      details_json: JSON.stringify({ engine: 'sqlite-wal', d1Compatible: true, jwks: 'RS256' }),
      created_at: now,
    },
    {
      id: 'aud-seed-2',
      trace_id: 'tr-9a01f2c8',
      actor_hash: sha256(adminId).slice(0, 16),
      actor_masked: 'ad***@smarttarget.com.br',
      system_id: sysPayId,
      system_slug: 'edgepay-gateway',
      action: 'POLICY_MFA_ENFORCED',
      resource_type: 'policy',
      resource_id: sysPayId,
      status: AuditStatus.SUCCESS,
      cache_status: 'MISS',
      duration_ms: 0.64,
      ip_masked: '177.84.x.x',
      details_json: JSON.stringify({ requireMfa: true, allowedMethods: ['totp', 'sms'], jwtTtl: 900 }),
      created_at: now,
    },
  ];
  const insertSeedAuditTx = targetDb.transaction((rows: AuditLogRow[]) => {
    const stmt = targetDb.prepare(AUDIT_INSERT_SQL);
    for (const row of rows) {
      stmt.run(row);
    }
  });
  insertSeedAuditTx(seedAudit);
}

function runIdempotentMigrations(targetDb: Database.Database): void {
  // Idempotent migration: rename primary system ID from legacy IDs ('sys-vektor-core', 'identity-secure-gate', 'identity-provider', 'secure-identity-gate') to 'secure-identity'
  for (const legacyId of ['sys-vektor-core', 'identity-secure-gate', 'identity-provider', 'secure-identity-gate']) {
    const legacyCoreRow = targetDb.prepare('SELECT id FROM systems WHERE id = ?').get(legacyId);
    const newCoreRow = targetDb.prepare("SELECT id FROM systems WHERE id = 'secure-identity'").get();
    if (legacyCoreRow && !newCoreRow) {
      targetDb.pragma('foreign_keys = OFF');
      try {
        targetDb.transaction(() => {
          targetDb.prepare("UPDATE systems SET id = 'secure-identity' WHERE id = ?").run(legacyId);
          targetDb.prepare("UPDATE roles SET system_id = 'secure-identity' WHERE system_id = ?").run(legacyId);
          targetDb.prepare("UPDATE permissions SET system_id = 'secure-identity' WHERE system_id = ?").run(legacyId);
          targetDb.prepare("UPDATE user_system_bindings SET system_id = 'secure-identity' WHERE system_id = ?").run(legacyId);
          targetDb.prepare("UPDATE sessions SET system_id = 'secure-identity' WHERE system_id = ?").run(legacyId);
          targetDb.prepare("UPDATE consent_records SET system_id = 'secure-identity' WHERE system_id = ?").run(legacyId);
          targetDb.prepare("UPDATE oauth_codes SET system_id = 'secure-identity' WHERE system_id = ?").run(legacyId);
          targetDb.prepare("UPDATE mfa_challenges SET system_id = 'secure-identity' WHERE system_id = ?").run(legacyId);
          targetDb.prepare("UPDATE audit_logs SET system_id = 'secure-identity' WHERE system_id = ?").run(legacyId);
          targetDb.prepare("UPDATE audit_logs SET resource_id = 'secure-identity' WHERE resource_type = 'system' AND resource_id = ?").run(legacyId);
          targetDb.prepare("UPDATE kv_store SET kv_key = 's_ver:secure-identity' WHERE kv_key = ?").run(`s_ver:${legacyId}`);
        })();
      } finally {
        targetDb.pragma('foreign_keys = ON');
      }
    }
  }

  targetDb.prepare("UPDATE systems SET name = 'Identity Authority' WHERE id = 'secure-identity' AND name IN ('Vektor Core Console', 'Smarties Gate Core', 'Smarties Secure Gate Core', 'Secure Gate', 'Identity Secure Gate', 'Identity Provider', 'Secure Identity Gate', 'Secure Identity Platform', 'Secure Identity', 'Secure Identity Authority')").run();
  targetDb.prepare("UPDATE systems SET slug = 'secure-identity' WHERE id = 'secure-identity' AND slug IN ('vektor-core', 'secure-gate', 'identity-gate', 'identity-provider', 'secure-identity-gate')").run();
  targetDb.prepare("UPDATE systems SET client_id = 'secure-identity' WHERE id = 'secure-identity' AND client_id IN ('cid_secure_gate', 'cid_identity_provider', 'cid_secure_identity_gate')").run();
  targetDb.prepare("UPDATE systems SET slug = 'edgepay-gateway' WHERE id = 'sys-edgepay-gw' AND slug = 'edgepay-api'").run();
  targetDb.prepare("UPDATE systems SET name = 'Atlas Analytics' WHERE id = 'sys-atlas-bi' AND name = 'Atlas Analytics Portal'").run();
  targetDb.prepare("UPDATE systems SET slug = 'atlas-analytics' WHERE id = 'sys-atlas-bi' AND slug = 'atlas-bi'").run();
  targetDb.prepare("UPDATE audit_logs SET system_slug = 'secure-identity' WHERE system_id = 'secure-identity' AND system_slug IN ('vektor-core', 'secure-gate', 'identity-gate', 'identity-provider', 'secure-identity-gate')").run();
  targetDb.prepare("UPDATE audit_logs SET system_slug = 'edgepay-gateway' WHERE system_id = 'sys-edgepay-gw' AND system_slug = 'edgepay-api'").run();
  targetDb.prepare("UPDATE audit_logs SET system_slug = 'atlas-analytics' WHERE system_id = 'sys-atlas-bi' AND system_slug = 'atlas-bi'").run();
  targetDb.prepare("UPDATE users SET email = 'administrator@smarttarget.com.br' WHERE id = 'usr-admin-01' AND email = 'admin@vektor.iam'").run();
  targetDb.prepare("UPDATE users SET email = 'operator@smarttarget.com.br' WHERE id = 'usr-clara-02' AND email = 'clara.silva@vektor.iam'").run();
  targetDb.prepare("UPDATE users SET email = 'rafael.costa@smarttarget.com.br' WHERE id = 'usr-rafael-03' AND email = 'rafael.costa@vektor.iam'").run();
  targetDb.prepare("UPDATE audit_logs SET actor_masked = 'ad***@smarttarget.com.br' WHERE actor_masked = 'ad***@vektor.iam'").run();
  targetDb.prepare("UPDATE audit_logs SET actor_masked = 'op***@smarttarget.com.br' WHERE actor_masked = 'cl***@vektor.iam'").run();

  const existingSystemsForClientId = targetDb.prepare('SELECT id, slug, client_id FROM systems').all() as Array<{
    id: string;
    slug: string;
    client_id: string;
  }>;
  for (const sys of existingSystemsForClientId) {
    if (sys.id === 'secure-identity' || /^(cid|cli)_/.test(sys.client_id)) continue;
    const expectedClientId = `cid_${sys.slug.trim().replace(/-/g, '_').replace(/[^a-z0-9_]/gi, '_')}`;
    if (sys.client_id !== expectedClientId) {
      const conflict = targetDb
        .prepare('SELECT id FROM systems WHERE client_id = ? AND id != ?')
        .get(expectedClientId, sys.id);
      if (!conflict) {
        targetDb.prepare('UPDATE systems SET client_id = ? WHERE id = ?').run(expectedClientId, sys.id);
      }
    }
  }

  // Idempotent migration: rename provider types oidc_generic -> enterprise and entra_saml -> microsoft
  targetDb.prepare("UPDATE identity_providers SET provider_type = 'enterprise' WHERE provider_type = 'oidc_generic'").run();
  targetDb.prepare(
    "UPDATE identity_providers SET provider_type = 'microsoft', metadata_json = REPLACE(metadata_json, '/api/auth/idp/entra_saml/callback', '/api/auth/idp/microsoft/callback') WHERE provider_type = 'entra_saml'"
  ).run();
  targetDb.prepare("UPDATE identity_providers SET name = 'Google' WHERE provider_type = 'google' AND name != 'Google' AND name IN ('Google OAuth 2.0 / OIDC', 'Google OAuth 2.0', 'Google OAuth')").run();
  targetDb.prepare("UPDATE identity_providers SET name = 'Microsoft' WHERE provider_type = 'microsoft' AND name != 'Microsoft' AND name IN ('Microsoft Entra ID & SAML 2.0', 'Microsoft Entra ID', 'Microsoft / Entra ID')").run();
  targetDb.prepare("UPDATE identity_providers SET name = 'Github' WHERE provider_type = 'github' AND name != 'Github' AND name IN ('GitHub OAuth 2.0', 'GitHub OAuth', 'GitHub')").run();
  targetDb.prepare("UPDATE identity_providers SET name = 'Empresarial' WHERE provider_type = 'enterprise' AND name != 'Empresarial' AND name IN ('OIDC Enterprise Generico', 'OIDC Enterprise Genérico', 'Enterprise', 'Enterprise OIDC')").run();
  targetDb.prepare("UPDATE external_identities SET provider_type = 'enterprise' WHERE provider_type = 'oidc_generic'").run();
  targetDb.prepare("UPDATE external_identities SET provider_type = 'microsoft' WHERE provider_type = 'entra_saml'").run();

  const systemsForIdpMigration = targetDb.prepare('SELECT id, allowed_idps FROM systems').all() as Array<{
    id: string;
    allowed_idps: string;
  }>;
  for (const sys of systemsForIdpMigration) {
    try {
      const parsed = JSON.parse(sys.allowed_idps || '[]') as string[];
      const mapped = Array.from(
        new Set(
          parsed.map((p) => (p === 'oidc_generic' ? 'enterprise' : p === 'entra_saml' ? 'microsoft' : p))
        )
      );
      const nextJson = JSON.stringify(mapped);
      if (nextJson !== sys.allowed_idps) {
        targetDb.prepare('UPDATE systems SET allowed_idps = ? WHERE id = ?').run(nextJson, sys.id);
      }
    } catch {
      // Ignore malformed JSON
    }
  }

  if (process.env.GITHUB_OAUTH_CLIENT_ID) {
    targetDb.prepare(`
      UPDATE identity_providers
      SET client_id = ?, simulation_mode = 0, updated_at = ?
      WHERE id = 'idp-github' AND (client_id != ? OR simulation_mode != 0)
    `).run(
      process.env.GITHUB_OAUTH_CLIENT_ID,
      new Date().toISOString(),
      process.env.GITHUB_OAUTH_CLIENT_ID
    );
  }

  if (process.env.GOOGLE_OAUTH_CLIENT_ID) {
    targetDb.prepare(`
      UPDATE identity_providers
      SET client_id = ?, simulation_mode = 0, updated_at = ?
      WHERE id = 'idp-google' AND (client_id != ? OR simulation_mode != 0)
    `).run(
      process.env.GOOGLE_OAUTH_CLIENT_ID,
      new Date().toISOString(),
      process.env.GOOGLE_OAUTH_CLIENT_ID
    );
  }

  const healthEventCount = targetDb.prepare('SELECT COUNT(*) as cnt FROM system_health_events').get() as { cnt: number };
  if (healthEventCount.cnt === 0) {
    targetDb.prepare(`
      INSERT INTO system_health_events (
        id, previous_status, new_status, avg_latency_ms, max_latency_ms,
        sample_count, error_count, reason, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'hlth-seed-baseline',
      null,
      'healthy',
      1.03,
      1.42,
      2,
      0,
      'Inicialização da plataforma e monitoramento de latência ativo (< 100ms).',
      new Date().toISOString()
    );
  }

  const seededDevicesServices = targetDb
    .prepare("SELECT kv_value FROM kv_store WHERE kv_key = 'seed:devices_services_v1'")
    .get() as { kv_value: string } | undefined;
  if (!seededDevicesServices) {
    const devCount = (targetDb.prepare('SELECT COUNT(*) as cnt FROM devices').get() as { cnt: number }).cnt;
    const svcCount = (targetDb.prepare('SELECT COUNT(*) as cnt FROM services').get() as { cnt: number }).cnt;
    const now = new Date().toISOString();
    if (devCount === 0 && svcCount === 0) {
      seedDefaultDevicesAndServices(targetDb, now);
    }
    targetDb
      .prepare("INSERT OR REPLACE INTO kv_store (kv_key, kv_value, updated_at) VALUES ('seed:devices_services_v1', '1', ?)")
      .run(now);
  }

  const seededPki = targetDb
    .prepare("SELECT kv_value FROM kv_store WHERE kv_key = 'seed:pki_v1'")
    .get() as { kv_value: string } | undefined;
  if (!seededPki) {
    const now = new Date().toISOString();
    const sysCoreExists = Boolean(targetDb.prepare("SELECT id FROM systems WHERE id = 'secure-identity'").get());
    if (sysCoreExists) {
      targetDb
        .prepare('INSERT OR IGNORE INTO permissions (id, system_id, code, description, created_at) VALUES (?, ?, ?, ?, ?)')
        .run('perm-core-pki-r', 'secure-identity', 'iam:pki:read', 'Consultar autoridades certificadoras, certificados X.509 e CRLs', now);
      targetDb
        .prepare('INSERT OR IGNORE INTO permissions (id, system_id, code, description, created_at) VALUES (?, ?, ?, ?, ?)')
        .run('perm-core-pki-w', 'secure-identity', 'iam:pki:write', 'Criar CAs, emitir e revogar certificados digitais X.509', now);
      if (targetDb.prepare("SELECT id FROM roles WHERE id = 'role-core-admin'").get()) {
        targetDb.prepare('INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)').run('role-core-admin', 'perm-core-pki-r');
        targetDb.prepare('INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)').run('role-core-admin', 'perm-core-pki-w');
      }
      if (targetDb.prepare("SELECT id FROM roles WHERE id = 'role-core-operator'").get()) {
        targetDb.prepare('INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)').run('role-core-operator', 'perm-core-pki-r');
      }
    }
    const caCount = (targetDb.prepare('SELECT COUNT(*) as cnt FROM certificate_authorities').get() as { cnt: number }).cnt;
    if (caCount === 0) {
      seedDefaultPki(targetDb, now);
    }
    targetDb
      .prepare("INSERT OR REPLACE INTO kv_store (kv_key, kv_value, updated_at) VALUES ('seed:pki_v1', '1', ?)")
      .run(now);
  }
}

function seedDefaultDevicesAndServices(targetDb: Database.Database, now: string): void {
  const sysCoreExists = Boolean(targetDb.prepare("SELECT id FROM systems WHERE id = 'secure-identity'").get());
  const sysPayExists = Boolean(targetDb.prepare("SELECT id FROM systems WHERE id = 'sys-edgepay-gw'").get());
  const sysAtlasExists = Boolean(targetDb.prepare("SELECT id FROM systems WHERE id = 'sys-atlas-bi'").get());
  const adminExists = Boolean(targetDb.prepare("SELECT id FROM users WHERE id = 'usr-admin-01'").get());
  const claraExists = Boolean(targetDb.prepare("SELECT id FROM users WHERE id = 'usr-clara-02'").get());
  const roleCoreOpExists = Boolean(targetDb.prepare("SELECT id FROM roles WHERE id = 'role-core-operator'").get());
  const rolePayDevExists = Boolean(targetDb.prepare("SELECT id FROM roles WHERE id = 'role-pay-dev'").get());
  const roleAtlasViewerExists = Boolean(targetDb.prepare("SELECT id FROM roles WHERE id = 'role-atlas-viewer'").get());

  const insertDevice = targetDb.prepare(`
    INSERT OR IGNORE INTO devices (
      id, name, device_identifier, device_type, os_platform, system_id, user_id,
      fingerprint, ip_masked, status, last_seen_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertDevice.run(
    'dev-admin-wkst',
    'Workstation Admin Principal',
    'DEV-WKST-001',
    DeviceType.WORKSTATION,
    'macOS 15 / ARM64',
    sysCoreExists ? 'secure-identity' : null,
    adminExists ? 'usr-admin-01' : null,
    'fp_sha256_9c81f4a2e018',
    '177.84.x.x',
    DeviceStatus.TRUSTED,
    now,
    now,
    now
  );
  insertDevice.run(
    'dev-yubikey-root',
    'YubiKey 5C NFC Root',
    'DEV-FIDO2-002',
    DeviceType.SECURITY_KEY,
    'FIDO2 / WebAuthn',
    sysCoreExists ? 'secure-identity' : null,
    adminExists ? 'usr-admin-01' : null,
    'fp_fido2_aaguid_72b19d',
    '177.84.x.x',
    DeviceStatus.TRUSTED,
    now,
    now,
    now
  );
  insertDevice.run(
    'dev-edge-pos-03',
    'Terminal EdgePay Gateway',
    'DEV-EDGE-003',
    DeviceType.IOT,
    'Alpine Linux / Edge',
    sysPayExists ? 'sys-edgepay-gw' : null,
    claraExists ? 'usr-clara-02' : null,
    'fp_edge_44a7c01e9910',
    '200.142.x.x',
    DeviceStatus.PENDING,
    null,
    now,
    now
  );

  const insertService = targetDb.prepare(`
    INSERT OR IGNORE INTO services (
      id, name, slug, service_type, description, system_id, role_id,
      client_id, secret_hash, allowed_scopes, status, last_auth_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  if (sysCoreExists) {
    insertService.run(
      'svc-edge-telemetry',
      'Edge Telemetry Collector',
      'edge-telemetry-collector',
      ServiceType.WORKER,
      'Coletor distribuido de metricas de borda, eventos de saude e trilha de auditoria.',
      'secure-identity',
      roleCoreOpExists ? 'role-core-operator' : null,
      'svc_edge_telemetry',
      sha256('ssec_edge_telemetry_demo'),
      JSON.stringify(['iam:audit:read', 'telemetry:ingest']),
      ServiceStatus.ACTIVE,
      now,
      now,
      now
    );
  }
  if (sysPayExists) {
    insertService.run(
      'svc-edgepay-webhook',
      'EdgePay Webhook Dispatcher',
      'edgepay-webhook-dispatcher',
      ServiceType.WEBHOOK,
      'Servico M2M responsavel por assinar e despachar notificacoes financeiras.',
      'sys-edgepay-gw',
      rolePayDevExists ? 'role-pay-dev' : null,
      'svc_edgepay_webhook',
      sha256('ssec_edgepay_webhook_demo'),
      JSON.stringify(['payments:webhooks:manage', 'payments:ledger:read']),
      ServiceStatus.ACTIVE,
      now,
      now,
      now
    );
  }
  if (sysAtlasExists) {
    insertService.run(
      'svc-atlas-sync',
      'Atlas Dataset Sync Worker',
      'atlas-dataset-sync',
      ServiceType.CRON_JOB,
      'Worker agendado para sincronizacao e agregacao de datasets analiticos.',
      'sys-atlas-bi',
      roleAtlasViewerExists ? 'role-atlas-viewer' : null,
      'svc_atlas_sync',
      sha256('ssec_atlas_sync_demo'),
      JSON.stringify(['analytics:dashboards:read']),
      ServiceStatus.DISABLED,
      null,
      now,
      now
    );
  }
}

function seedDefaultPki(targetDb: Database.Database, now: string): void {
  const rootCaId = 'ca-root-g1';
  const intCaId = 'ca-int-workload-g1';

  const rootX509 = issueCaCertificateX509({
    subject: {
      commonName: 'Secure Identity Root CA G1',
      organization: 'Smart Target IAM Authority',
      organizationalUnit: 'Root Trust Anchor',
      country: 'BR',
    },
    keyAlgorithm: PkiKeyAlgorithm.ECDSA_P384,
    validityDays: 3650,
    isRoot: true,
    pathLenConstraint: 1,
    crlDistributionUrl: `/api/pki/ca/${rootCaId}/crl`,
  });

  const intX509 = issueCaCertificateX509({
    subject: {
      commonName: 'Secure Identity Issuing CA G1',
      organization: 'Smart Target IAM Authority',
      organizationalUnit: 'Workload & Identity Issuing CA',
      country: 'BR',
    },
    keyAlgorithm: PkiKeyAlgorithm.ECDSA_P256,
    validityDays: 1825,
    isRoot: false,
    pathLenConstraint: 0,
    crlDistributionUrl: `/api/pki/ca/${intCaId}/crl`,
    issuerCertPem: rootX509.certificatePem,
    issuerPrivateKeyPem: rootX509.privateKeyPem,
  });

  const insertCa = targetDb.prepare(`
    INSERT OR IGNORE INTO certificate_authorities (
      id, name, slug, ca_type, parent_ca_id, subject_dn, common_name, organization, organizational_unit,
      country, serial_number, key_algorithm, fingerprint_sha256, certificate_pem, private_key_enc,
      path_len_constraint, crl_distribution_url, ocsp_url, issued_count, crl_number, status,
      valid_from, valid_until, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertCa.run(
    rootCaId,
    'Secure Identity Root CA G1',
    'secure-identity-root-g1',
    CertificateAuthorityType.ROOT,
    null,
    rootX509.subjectDn,
    'Secure Identity Root CA G1',
    'Smart Target IAM Authority',
    'Root Trust Anchor',
    'BR',
    rootX509.serialNumber,
    PkiKeyAlgorithm.ECDSA_P384,
    rootX509.fingerprintSha256,
    rootX509.certificatePem,
    encryptPrivateKeyPem(rootX509.privateKeyPem),
    1,
    `/api/pki/ca/${rootCaId}/crl`,
    '/api/pki/verify',
    1,
    1,
    CertificateAuthorityStatus.ACTIVE,
    rootX509.validFrom,
    rootX509.validTo,
    now,
    now
  );

  insertCa.run(
    intCaId,
    'Secure Identity Issuing CA G1',
    'secure-identity-issuing-g1',
    CertificateAuthorityType.INTERMEDIATE,
    rootCaId,
    intX509.subjectDn,
    'Secure Identity Issuing CA G1',
    'Smart Target IAM Authority',
    'Workload & Identity Issuing CA',
    'BR',
    intX509.serialNumber,
    PkiKeyAlgorithm.ECDSA_P256,
    intX509.fingerprintSha256,
    intX509.certificatePem,
    encryptPrivateKeyPem(intX509.privateKeyPem),
    0,
    `/api/pki/ca/${intCaId}/crl`,
    '/api/pki/verify',
    4,
    1,
    CertificateAuthorityStatus.ACTIVE,
    intX509.validFrom,
    intX509.validTo,
    now,
    now
  );

  const sysCoreExists = Boolean(targetDb.prepare("SELECT id FROM systems WHERE id = 'secure-identity'").get());
  const svcTelemetryExists = Boolean(targetDb.prepare("SELECT id FROM services WHERE id = 'svc-edge-telemetry'").get());
  const devAdminExists = Boolean(targetDb.prepare("SELECT id FROM devices WHERE id = 'dev-admin-wkst'").get());
  const usrAdminExists = Boolean(targetDb.prepare("SELECT id FROM users WHERE id = 'usr-admin-01'").get());

  const insertCert = targetDb.prepare(`
    INSERT OR IGNORE INTO certificates (
      id, ca_id, serial_number, common_name, subject_dn, san_dns_json, san_ips_json, san_emails_json,
      profile, key_algorithm, key_usage_json, ext_key_usage_json, subject_type, subject_id,
      fingerprint_sha256, public_key_pem, certificate_pem, csr_pem, status, revoked_at, revocation_reason,
      valid_from, valid_until, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const leafSeeds: Array<{
    id: string;
    cn: string;
    ou: string;
    profile: CertificateProfile;
    validityDays: number;
    sanDns: string[];
    sanIps: string[];
    sanEmails: string[];
    subjectType: SubjectBindingType;
    subjectId: string | null;
    keyUsage: string[];
    extKeyUsage: string[];
  }> = [
    {
      id: 'cert-core-tls',
      cn: 'idp.edge.local',
      ou: 'IAM Control Plane',
      profile: CertificateProfile.SERVER_TLS,
      validityDays: 365,
      sanDns: ['idp.edge.local', 'localhost'],
      sanIps: ['127.0.0.1'],
      sanEmails: [],
      subjectType: sysCoreExists ? SubjectBindingType.SYSTEM : SubjectBindingType.NONE,
      subjectId: sysCoreExists ? 'secure-identity' : null,
      keyUsage: ['digitalSignature', 'keyEncipherment'],
      extKeyUsage: ['serverAuth', 'clientAuth'],
    },
    {
      id: 'cert-svc-telemetry',
      cn: 'svc-edge-telemetry.mesh.local',
      ou: 'Edge Telemetry Workload',
      profile: CertificateProfile.SERVICE_WORKLOAD,
      validityDays: 180,
      sanDns: ['svc-edge-telemetry.mesh.local', 'edge-telemetry-collector.internal'],
      sanIps: [],
      sanEmails: [],
      subjectType: svcTelemetryExists ? SubjectBindingType.SERVICE : SubjectBindingType.NONE,
      subjectId: svcTelemetryExists ? 'svc-edge-telemetry' : null,
      keyUsage: ['digitalSignature', 'keyEncipherment'],
      extKeyUsage: ['clientAuth', 'serverAuth'],
    },
    {
      id: 'cert-dev-admin',
      cn: 'workstation-admin-01.corp.local',
      ou: 'Hardware Device Attestation',
      profile: CertificateProfile.DEVICE_ATTESTATION,
      validityDays: 365,
      sanDns: ['workstation-admin-01.corp.local'],
      sanIps: [],
      sanEmails: [],
      subjectType: devAdminExists ? SubjectBindingType.DEVICE : SubjectBindingType.NONE,
      subjectId: devAdminExists ? 'dev-admin-wkst' : null,
      keyUsage: ['digitalSignature', 'keyAgreement'],
      extKeyUsage: ['clientAuth'],
    },
    {
      id: 'cert-usr-admin',
      cn: 'administrator@smarttarget.com.br',
      ou: 'IAM Super Admin Identity',
      profile: CertificateProfile.CLIENT_MTLS,
      validityDays: 365,
      sanDns: [],
      sanIps: [],
      sanEmails: ['administrator@smarttarget.com.br'],
      subjectType: usrAdminExists ? SubjectBindingType.USER : SubjectBindingType.NONE,
      subjectId: usrAdminExists ? 'usr-admin-01' : null,
      keyUsage: ['digitalSignature', 'keyEncipherment'],
      extKeyUsage: ['clientAuth'],
    },
  ];

  for (const seed of leafSeeds) {
    const leaf = issueLeafCertificateX509({
      subject: {
        commonName: seed.cn,
        organization: 'Smart Target IAM Authority',
        organizationalUnit: seed.ou,
        country: 'BR',
      },
      profile: seed.profile,
      keyAlgorithm: PkiKeyAlgorithm.ECDSA_P256,
      validityDays: seed.validityDays,
      sanDns: seed.sanDns,
      sanIps: seed.sanIps,
      sanEmails: seed.sanEmails,
      crlDistributionUrl: `/api/pki/ca/${intCaId}/crl`,
      issuerCertPem: intX509.certificatePem,
      issuerPrivateKeyPem: intX509.privateKeyPem,
    });

    insertCert.run(
      seed.id,
      intCaId,
      leaf.serialNumber,
      seed.cn,
      leaf.subjectDn,
      JSON.stringify(seed.sanDns),
      JSON.stringify(seed.sanIps),
      JSON.stringify(seed.sanEmails),
      seed.profile,
      PkiKeyAlgorithm.ECDSA_P256,
      JSON.stringify(seed.keyUsage),
      JSON.stringify(seed.extKeyUsage),
      seed.subjectType,
      seed.subjectId,
      leaf.fingerprintSha256,
      leaf.publicKeyPem,
      leaf.certificatePem,
      null,
      CertificateStatus.ACTIVE,
      null,
      null,
      leaf.validFrom,
      leaf.validTo,
      now,
      now
    );
  }
}

seedInitialData(mainDb);
seedInitialData(testDb);
runIdempotentMigrations(mainDb);
runIdempotentMigrations(testDb);
