/**
 * File: Server.ts
 * Kind: TypeScript
 * Container: /
 * Summary: Servidor HTTP Express principal com endpoints OAuth 2.0/OIDC, autenticação 2FA, GraphQL, SSE e integração Vite.
 * Version: 1.0.0
 * Created: 2026-11-24
 * Modified: 2026-11-24
 * Developer: Osvandir Júnior
 */

import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  db,
  dbStats,
  flushAuditQueue,
  getCurrentDbScope,
  runWithDbScope,
  type CertificateAuthorityRow,
  type CertificateRevocationRow,
  type CertificateRow,
  type DbScope,
  type IdentityProviderRow,
  type SystemRow,
  type UserRow,
} from './infrastructure/Database.ts';
import {
  AuditStatus,
  CertificateStatus,
  DEFAULT_OAUTH_SCOPE_STRING,
  EdgeCacheStatus,
  MfaChallengeMethod,
  RevocationReason,
  formatOAuthScope,
  getExecutionEnvironmentDescription,
} from './infrastructure/Enums.ts';
import {
  decryptPrivateKeyPem,
  generateCrlX509,
  verifyX509AgainstCaChain,
} from './infrastructure/Pki.ts';
import {
  decryptSecret,
  ensureRsaKeys,
  getAllPublicJwks,
  getJwtIssuer,
  hashPassword,
  issueSystemJwt,
  maskIp,
  sha256Hex,
  verifyIncomingJwt,
  verifyPassword,
  verifyTotpToken,
} from './infrastructure/CryptoAuth.ts';
import {
  buildEdgeCacheKey,
  computeEffectiveCacheTtl,
  getEdgeCached,
  getKvSystemPolicyVersion,
  getKvUserPermVersion,
  recordEdgeCacheOutcome,
  setEdgeCached,
} from './infrastructure/EdgeCache.ts';
import { graphqlHandler } from './infrastructure/Graphql.ts';
import {
  closeAllSseClients,
  recordStructuredAudit,
  recordSystemException,
  sseTelemetryHandler,
} from './infrastructure/Telemetry.ts';
import {
  createCloudflareBundleZip,
  getCloudflareBundleFiles,
  getInfraBundleFilename,
} from './infrastructure/Cloudflare.ts';
import { getPlatformSettings, getPublicPlatformConfig } from './infrastructure/Settings.ts';

const PORT = Number(process.env.PORT || 3000);
const failedLoginTracker = new Map<string, { count: number; resetAt: number }>();
const idpOAuthStateStore = new Map<
  string,
  { provider: string; redirectUri: string; systemSlug?: string; expiresAt: number }
>();
const idpOAuthTicketStore = new Map<
  string,
  {
    providerType: string;
    externalSubject: string;
    externalEmail: string;
    externalName: string;
    systemSlug?: string;
    expiresAt: number;
  }
>();

function pruneIdpStores() {
  const now = Date.now();
  for (const [k, v] of idpOAuthStateStore.entries()) {
    if (v.expiresAt <= now) idpOAuthStateStore.delete(k);
  }
  for (const [k, v] of idpOAuthTicketStore.entries()) {
    if (v.expiresAt <= now) idpOAuthTicketStore.delete(k);
  }
}

function getAppUrl(req: express.Request): string {
  const configuredBase = getPlatformSettings().appBaseUrl;
  if (configuredBase) return configuredBase.replace(/\/$/, '');
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function getSystemBySlugOrId(identifier?: string): SystemRow | undefined {
  dbStats.totalReads += 1;
  if (!identifier) {
    return db.prepare("SELECT * FROM systems WHERE slug = 'secure-identity' AND status = 'active'").get() as
      | SystemRow
      | undefined;
  }
  return db
    .prepare('SELECT * FROM systems WHERE (id = ? OR slug = ? OR client_id = ?) AND status = ?')
    .get(identifier, identifier, identifier, 'active') as SystemRow | undefined;
}

function createSessionAndAudit(params: {
  user: UserRow;
  system: SystemRow;
  jti: string;
  expiresAt: string;
  authMethod: string;
  req: express.Request;
}) {
  const { user, system, jti, expiresAt, authMethod, req } = params;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO sessions (id, user_id, system_id, jti, auth_method, ip_masked, user_agent, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    `ses_${crypto.randomBytes(6).toString('hex')}`,
    user.id,
    system.id,
    jti,
    authMethod,
    maskIp(req.ip),
    String(req.headers['user-agent'] || 'IdentityAuthorityClient/1.0').slice(0, 120),
    expiresAt,
    now
  );
  db.prepare('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?').run(now, now, user.id);
  dbStats.totalWrites += 2;
}

function resolveAvailableMfaMethods(user: UserRow, system: SystemRow): string[] {
  const sysAllowed = JSON.parse(system.allowed_mfa_methods || '["totp","sms"]') as string[];
  const available: string[] = [];
  if (user.totp_enabled && sysAllowed.includes('totp')) available.push('totp');
  if (user.phone_verified && sysAllowed.includes('sms')) available.push('sms');
  if (user.backup_codes_hash && user.totp_enabled) available.push('backup_code');
  return available;
}

async function startServer() {
  await Promise.all([ensureRsaKeys('main'), ensureRsaKeys('test')]);

  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  const SUPPORTED_I18N_LOCALES = ['en-US', 'pt-BR', 'fr-FR', 'it-IT', 'es-ES', 'de-DE'] as const;
  const PRIMARY_I18N_LOCALE = 'en-US';
  const translationsJsonPath = path.resolve(process.cwd(), 'locales', 'Translations.json');

  function readUnifiedTranslationsJson(): Record<string, Record<string, string>> {
    const raw = fs.readFileSync(translationsJsonPath, 'utf-8');
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const normalized: Record<string, Record<string, string>> = {};
    for (const [key, rawEntry] of Object.entries(parsed)) {
      if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) continue;
      const entryObj = rawEntry as Record<string, unknown>;
      const locMap: Record<string, string> = {};
      for (const loc of SUPPORTED_I18N_LOCALES) {
        if (typeof entryObj[loc] === 'string') {
          locMap[loc] = entryObj[loc] as string;
        }
      }
      for (const [loc, val] of Object.entries(entryObj)) {
        if (typeof val === 'string' && !Object.prototype.hasOwnProperty.call(locMap, loc)) {
          locMap[loc] = val;
        }
      }
      normalized[key] = locMap;
    }
    return normalized;
  }

  function entriesToLocaleDictionaries(
    entries: Record<string, Record<string, string>>
  ): Record<string, Record<string, string>> {
    const translations: Record<string, Record<string, string>> = {};
    for (const loc of SUPPORTED_I18N_LOCALES) {
      translations[loc] = {};
    }
    for (const [key, locMap] of Object.entries(entries)) {
      for (const loc of SUPPORTED_I18N_LOCALES) {
        if (typeof locMap[loc] === 'string') {
          translations[loc][key] = locMap[loc];
        }
      }
    }
    return translations;
  }

  function writeUnifiedTranslationsJson(entries: Record<string, Record<string, string>>): void {
    const orderedEntries: Record<string, Record<string, string>> = {};
    for (const [key, locMap] of Object.entries(entries)) {
      const orderedLocs: Record<string, string> = {};
      for (const loc of SUPPORTED_I18N_LOCALES) {
        if (Object.prototype.hasOwnProperty.call(locMap, loc)) {
          orderedLocs[loc] = locMap[loc];
        }
      }
      for (const [loc, val] of Object.entries(locMap)) {
        if (!Object.prototype.hasOwnProperty.call(orderedLocs, loc)) {
          orderedLocs[loc] = val;
        }
      }
      orderedEntries[key] = orderedLocs;
    }
    const tempPath = `${translationsJsonPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tempPath, `${JSON.stringify(orderedEntries, null, 2)}\n`, 'utf-8');
    fs.renameSync(tempPath, translationsJsonPath);
  }

  // Health Check
  app.get('/api/health', (_req, res) => {
    const settings = getPlatformSettings();
    res.json({
      status: 'ok',
      engine: 'sqlite-wal',
      d1Ready: true,
      testDbConfigured: Boolean(process.env.SQLITE_TEST_PATH?.trim()),
      environment: settings.executionEnvironment,
      environmentLabel: getExecutionEnvironmentDescription(settings.executionEnvironment),
      platformName: settings.platformName,
      namespace: settings.platformNamespace,
      timestamp: new Date().toISOString(),
    });
  });

  const MANAGER_FILE_CONTEXT_MAP: Record<string, string> = {
    'Application.tsx': 'shell',
    'Loader.tsx': 'shell',
    'components/BrandHeader.tsx': 'shell',
    'components/ConsoleHeader.tsx': 'shell',
    'components/DashboardLayout.tsx': 'shell',
    'components/InfoTooltip.tsx': 'shell',
    'components/LanguageCombo.tsx': 'shell',
    'components/LanguageToggle.tsx': 'shell',
    'components/SidebarCollapsedTooltip.tsx': 'shell',
    'components/SidebarMenu.tsx': 'shell',
    'components/SidebarProfileTrailer.tsx': 'shell',
    'components/ThemeToggle.tsx': 'shell',
    'components/VersionBadge.tsx': 'shell',
    'domains/Identity.ts': 'shell',
    'hooks/UseLocale.ts': 'shell',
    'hooks/UseSessionExpiration.ts': 'shell',
    'hooks/UseSystemHealth.ts': 'shell',
    'hooks/UseTheme.ts': 'shell',
    'libraries/GraphqlClient.ts': 'shell',
    'libraries/HealthAlertAudio.ts': 'shell',
    'libraries/I18n.ts': 'shell',
    'components/LoginGate.tsx': 'login',
    'components/AuthGateTrailer.tsx': 'login',
    'components/TokenGate.tsx': 'token',
    'components/OverviewTelemetry.tsx': 'overview',
    'components/HealthHistoryPanel.tsx': 'overview',
    'components/LatencySparkline.tsx': 'overview',
    'components/SystemsManager.tsx': 'systems',
    'components/UsersManager.tsx': 'users',
    'components/DevicesManager.tsx': 'devices',
    'components/ServicesManager.tsx': 'services',
    'components/RbacClaimsManager.tsx': 'rbac',
    'components/AuditLogs.tsx': 'audit',
    'components/AuditLogManager.tsx': 'audit',
    'components/SystemSettings.tsx': 'settings',
    'components/settings/SettingsHeader.tsx': 'settings',
    'components/settings/SettingsRuntimeBar.tsx': 'settings',
    'components/settings/SettingsConfirmModals.tsx': 'settings',
    'components/settings/SettingsCombo.tsx': 'settings',
    'hooks/UseSystemSettings.ts': 'settings',
    'components/settings/SettingsEnvironmentSection.tsx': 'settings_env',
    'components/settings/EnvironmentModeConfig.tsx': 'settings_env',
    'components/settings/IdentifierPrefixesConfig.tsx': 'settings_env',
    'components/settings/SettingsPlatformSection.tsx': 'settings_authority',
    'components/settings/PlatformIdentityConfig.tsx': 'settings_authority',
    'components/settings/PlatformVersionConfig.tsx': 'settings_authority',
    'components/settings/PlatformCopyrightConfig.tsx': 'settings_authority',
    'components/settings/SettingsInfrastructureSection.tsx': 'settings_infra',
    'components/settings/WorkerWranglerConfig.tsx': 'settings_infra',
    'components/settings/CloudflareStorageBindingsConfig.tsx': 'settings_infra',
    'components/settings/DeployBundleConfig.tsx': 'settings_infra',
    'components/settings/SettingsAuthSection.tsx': 'settings_auth',
    'components/settings/TokensSessionConfig.tsx': 'settings_auth',
    'components/settings/SecurityPoliciesConfig.tsx': 'settings_auth',
    'components/settings/SettingsEdgeSection.tsx': 'settings_edge',
    'components/settings/EdgeAuditConfig.tsx': 'settings_edge',
    'components/settings/HealthAlertSoundConfig.tsx': 'settings_edge',
    'components/settings/SettingsComplianceSection.tsx': 'settings_compliance',
    'components/settings/ComplianceLgpdConfig.tsx': 'settings_compliance',
    'components/settings/SettingsErrorsSection.tsx': 'settings_errors',
    'components/DetailedErrorLog.tsx': 'settings_errors',
    'components/settings/SettingsTranslationsSection.tsx': 'settings_translations',
    'components/settings/TranslationKeyGroup.tsx': 'settings_translations',
    'components/IdpAndOAuthSandbox.tsx': 'idps',
    'components/PkiManager.tsx': 'pki',
    'components/GraphqlAndCloudflare.tsx': 'graphql',
    'components/GoogleWorkspacePanel.tsx': 'workspace',
    'components/GoogleSignInButton.tsx': 'workspace',
    'components/WorkspaceConfirmModal.tsx': 'workspace',
    'components/GoogleCalendarView.tsx': 'calendar',
    'components/GoogleGmailView.tsx': 'gmail',
    'components/GoogleFormsView.tsx': 'forms',
    'components/GoogleContactsView.tsx': 'contacts',
    'components/GooglePickerView.tsx': 'picker',
    'components/GoogleSheetsView.tsx': 'sheets',
    'components/GoogleTasksView.tsx': 'tasks',
    'components/GoogleChatView.tsx': 'chat',
    'components/GoogleKeepView.tsx': 'keep',
    'components/ProfileAndCompliance.tsx': 'profile_compliance',
  };

  function computeTranslationKeyContexts(keys: string[]): Record<string, string> {
    const keySet = new Set(keys);
    const keyContextsMap = new Map<string, Set<string>>();
    for (const key of keys) {
      keyContextsMap.set(key, new Set<string>());
    }

    const managerRoot = path.resolve(process.cwd(), 'manager');
    if (fs.existsSync(managerRoot)) {
      const literalRegex = /['"`]([a-zA-Z0-9_.-]+)['"`]/g;
      for (const [relPath, contextId] of Object.entries(MANAGER_FILE_CONTEXT_MAP)) {
        const fullPath = path.join(managerRoot, relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, 'utf-8');
        let match: RegExpExecArray | null;
        literalRegex.lastIndex = 0;
        while ((match = literalRegex.exec(content)) !== null) {
          const candidate = match[1];
          if (keySet.has(candidate)) {
            keyContextsMap.get(candidate)?.add(contextId);
          }
        }
      }
    }

    const result: Record<string, string> = {};
    for (const key of keys) {
      const ctxs = keyContextsMap.get(key);
      if (!ctxs || ctxs.size === 0) {
        result[key] = 'general';
      } else if (ctxs.size === 1) {
        result[key] = Array.from(ctxs)[0];
      } else {
        result[key] = 'shared';
      }
    }
    return result;
  }

  // JSON-Backed i18n Unified Translations (English primary/neutral)
  app.get('/api/i18n', (_req, res) => {
    const entries = readUnifiedTranslationsJson();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      primaryLocale: PRIMARY_I18N_LOCALE,
      locales: [...SUPPORTED_I18N_LOCALES],
      entries,
      translations: entriesToLocaleDictionaries(entries),
      keyContexts: computeTranslationKeyContexts(Object.keys(entries)),
    });
  });

  app.put('/api/i18n', async (req, res) => {
    const started = performance.now();
    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const jwt = bearer ? await verifyIncomingJwt(bearer) : null;
    if (!jwt) {
      res.status(401).json({ error: 'UNAUTHENTICATED: Bearer JWT valido requerido.' });
      return;
    }
    if (!jwt.roles.includes('super_admin')) {
      res.status(403).json({ error: 'FORBIDDEN: Acesso restrito exclusivamente ao administrador (super_admin).' });
      return;
    }

    return runWithDbScope(jwt.dbScope, () => {
      const body = (req.body || {}) as {
        updates?: Array<{ key?: unknown; locale?: unknown; value?: unknown }>;
        removals?: Array<{ key?: unknown; locale?: unknown }>;
        entries?: Record<string, Record<string, unknown>>;
        translations?: Record<string, Record<string, unknown>>;
      };

      const entries = readUnifiedTranslationsJson();
      const validKeySet = new Set(Object.keys(entries));
      const validLocaleSet = new Set<string>(SUPPORTED_I18N_LOCALES);
      const touchedLocales = new Set<string>();
      let updatedCount = 0;

      if (Array.isArray(body.updates) || Array.isArray(body.removals)) {
        if (Array.isArray(body.updates)) {
          for (const item of body.updates) {
            const key = typeof item?.key === 'string' ? item.key.trim() : '';
            const locale = typeof item?.locale === 'string' ? item.locale.trim() : '';
            const value = typeof item?.value === 'string' ? item.value : null;
            if (!key || !validKeySet.has(key) || !validLocaleSet.has(locale) || value === null) {
              continue;
            }
            if (entries[key][locale] !== value) {
              entries[key][locale] = value;
              touchedLocales.add(locale);
              updatedCount += 1;
            }
          }
        }
        if (Array.isArray(body.removals)) {
          for (const item of body.removals) {
            const key = typeof item?.key === 'string' ? item.key.trim() : '';
            const locale = typeof item?.locale === 'string' ? item.locale.trim() : '';
            if (
              !key ||
              !validKeySet.has(key) ||
              !validLocaleSet.has(locale) ||
              locale === PRIMARY_I18N_LOCALE
            ) {
              continue;
            }
            if (Object.prototype.hasOwnProperty.call(entries[key], locale) && Object.keys(entries[key]).length > 1) {
              delete entries[key][locale];
              touchedLocales.add(locale);
              updatedCount += 1;
            }
          }
        }
      } else if (body.entries && typeof body.entries === 'object') {
        for (const [key, locMap] of Object.entries(body.entries)) {
          if (!validKeySet.has(key) || !locMap || typeof locMap !== 'object') continue;
          for (const [locale, rawValue] of Object.entries(locMap)) {
            if (!validLocaleSet.has(locale) || typeof rawValue !== 'string') continue;
            if (entries[key][locale] !== rawValue) {
              entries[key][locale] = rawValue;
              touchedLocales.add(locale);
              updatedCount += 1;
            }
          }
        }
      } else if (body.translations && typeof body.translations === 'object') {
        for (const [locale, dict] of Object.entries(body.translations)) {
          if (!validLocaleSet.has(locale) || !dict || typeof dict !== 'object') continue;
          for (const [key, rawValue] of Object.entries(dict)) {
            if (!validKeySet.has(key) || typeof rawValue !== 'string') continue;
            if (entries[key][locale] !== rawValue) {
              entries[key][locale] = rawValue;
              touchedLocales.add(locale);
              updatedCount += 1;
            }
          }
        }
      } else {
        res.status(400).json({ error: 'Payload de traducoes invalido.' });
        return;
      }

      if (updatedCount > 0) {
        writeUnifiedTranslationsJson(entries);
        recordStructuredAudit({
          actorId: jwt.sub,
          actorEmail: jwt.email,
          systemId: jwt.systemId,
          systemSlug: jwt.sys,
          action: 'I18N_TRANSLATIONS_UPDATED',
          resourceType: 'i18n',
          resourceId: Array.from(touchedLocales).join(','),
          status: AuditStatus.SUCCESS,
          durationMs: performance.now() - started,
          ip: req.ip,
          details: {
            updatedCount,
            locales: Array.from(touchedLocales),
          },
        });
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        success: true,
        primaryLocale: PRIMARY_I18N_LOCALE,
        locales: [...SUPPORTED_I18N_LOCALES],
        updatedCount,
        entries,
        translations: entriesToLocaleDictionaries(entries),
        keyContexts: computeTranslationKeyContexts(Object.keys(entries)),
      });
    });
  });

  // Public Runtime Config (Safe subset for Login UI & Session Hooks)
  app.get('/api/public/config', (_req, res) => {
    res.json(getPublicPlatformConfig());
  });

  // OIDC Discovery & JWKS
  app.get('/.well-known/openid-configuration', (req, res) => {
    const base = getAppUrl(req);
    res.json({
      issuer: getJwtIssuer(),
      authorization_endpoint: `${base}/api/oauth/authorize`,
      token_endpoint: `${base}/api/oauth/token`,
      userinfo_endpoint: `${base}/api/oauth/userinfo`,
      jwks_uri: `${base}/.well-known/jwks.json`,
      response_types_supported: ['code'],
      subject_types_supported: ['public'],
      id_token_signing_alg_values_supported: ['RS256', 'HS256'],
      code_challenge_methods_supported: ['S256', 'plain'],
      claims_supported: ['sub', 'email', 'name', 'sys', 'roles', 'permissions', 'claims', 'amr'],
    });
  });

  app.get('/.well-known/jwks.json', async (_req, res) => {
    const keys = await getAllPublicJwks();
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.json({ keys });
  });

  // Public PKI Trust Bundle, CA Certificates, RFC 5280 CRLs & OCSP-Style Status Endpoints
  app.get('/api/pki/ca-bundle', (_req, res) => {
    dbStats.totalReads += 1;
    const rows = db
      .prepare(
        `SELECT certificate_pem FROM certificate_authorities
         WHERE status = 'active'
         ORDER BY CASE WHEN ca_type = 'root' THEN 0 ELSE 1 END, created_at ASC`
      )
      .all() as Array<{ certificate_pem: string }>;
    const bundlePem = rows.map((r) => r.certificate_pem.trim()).join('\n') + (rows.length > 0 ? '\n' : '');
    res.setHeader('Content-Type', 'application/x-pem-file; charset=utf-8');
    res.setHeader('Content-Disposition', 'inline; filename="secure-identity-ca-bundle.pem"');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(bundlePem);
  });

  app.get('/api/pki/ca/:caId/cert', (req, res) => {
    dbStats.totalReads += 1;
    const ca = db
      .prepare('SELECT id, slug, certificate_pem FROM certificate_authorities WHERE id = ? OR slug = ?')
      .get(req.params.caId, req.params.caId) as
      | { id: string; slug: string; certificate_pem: string }
      | undefined;
    if (!ca) {
      res.status(404).json({ error: 'Autoridade Certificadora nao encontrada.' });
      return;
    }
    res.setHeader('Content-Type', 'application/x-pem-file; charset=utf-8');
    res.setHeader('Content-Disposition', `inline; filename="${ca.slug}.crt.pem"`);
    res.send(ca.certificate_pem);
  });

  app.get('/api/pki/ca/:caId/crl', (req, res) => {
    dbStats.totalReads += 2;
    const ca = db
      .prepare('SELECT * FROM certificate_authorities WHERE id = ? OR slug = ?')
      .get(req.params.caId, req.params.caId) as CertificateAuthorityRow | undefined;
    if (!ca) {
      res.status(404).json({ error: 'Autoridade Certificadora nao encontrada.' });
      return;
    }
    const revRows = db
      .prepare(
        `SELECT serial_number, reason, revoked_at
         FROM certificate_revocations
         WHERE ca_id = ?
         ORDER BY revoked_at ASC`
      )
      .all(ca.id) as Array<Pick<CertificateRevocationRow, 'serial_number' | 'reason' | 'revoked_at'>>;

    const caPrivateKeyPem = decryptPrivateKeyPem(ca.private_key_enc);
    const { crlPem, crlDer } = generateCrlX509({
      caCertPem: ca.certificate_pem,
      caPrivateKeyPem,
      crlNumber: ca.crl_number,
      revokedEntries: revRows.map((r) => ({
        serialNumber: r.serial_number,
        revokedAt: r.revoked_at,
        reason: (Object.values(RevocationReason).includes(r.reason as RevocationReason)
          ? r.reason
          : RevocationReason.UNSPECIFIED) as RevocationReason,
      })),
    });

    if (String(req.query.format || '').toLowerCase() === 'der') {
      res.setHeader('Content-Type', 'application/pkix-crl');
      res.setHeader('Content-Disposition', `inline; filename="${ca.slug}.crl"`);
      res.send(crlDer);
      return;
    }
    res.setHeader('Content-Type', 'application/x-pem-file; charset=utf-8');
    res.setHeader('Content-Disposition', `inline; filename="${ca.slug}.crl.pem"`);
    res.send(crlPem);
  });

  app.get('/api/pki/verify/:serial', (req, res) => {
    dbStats.totalReads += 2;
    const cleanSerial = String(req.params.serial || '').replace(/[^0-9a-fA-F]/g, '').toUpperCase();
    const cert = db
      .prepare('SELECT * FROM certificates WHERE UPPER(serial_number) = ?')
      .get(cleanSerial) as CertificateRow | undefined;

    if (!cert) {
      res.status(404).json({
        status: 'unknown',
        serialNumber: cleanSerial,
        valid: false,
      });
      return;
    }

    const rev = db
      .prepare('SELECT reason, revoked_at FROM certificate_revocations WHERE certificate_id = ? ORDER BY revoked_at DESC LIMIT 1')
      .get(cert.id) as { reason: string; revoked_at: string } | undefined;

    const nowMs = Date.now();
    const isExpired = new Date(cert.valid_until).getTime() < nowMs || new Date(cert.valid_from).getTime() > nowMs;
    const isRevoked = Boolean(rev || cert.status === CertificateStatus.REVOKED);
    const status = isRevoked ? 'revoked' : isExpired ? 'expired' : 'good';

    res.json({
      status,
      valid: status === 'good',
      serialNumber: cert.serial_number,
      commonName: cert.common_name,
      fingerprintSha256: cert.fingerprint_sha256,
      profile: cert.profile,
      subjectType: cert.subject_type,
      subjectId: cert.subject_id,
      validFrom: cert.valid_from,
      validUntil: cert.valid_until,
      revokedAt: rev?.revoked_at || cert.revoked_at,
      revocationReason: rev?.reason || cert.revocation_reason,
    });
  });

  app.post('/api/pki/verify', (req, res) => {
    const { certificatePem } = (req.body || {}) as { certificatePem?: string };
    if (!certificatePem || typeof certificatePem !== 'string') {
      res.status(400).json({ error: 'certificatePem obrigatorio.' });
      return;
    }
    try {
      dbStats.totalReads += 2;
      const cas = db
        .prepare("SELECT certificate_pem FROM certificate_authorities WHERE status = 'active'")
        .all() as Array<{ certificate_pem: string }>;
      const verification = verifyX509AgainstCaChain({
        certificatePem,
        caChainPems: cas.map((c) => c.certificate_pem),
      });
      const rev = db
        .prepare('SELECT reason, revoked_at FROM certificate_revocations WHERE serial_number = ? ORDER BY revoked_at DESC LIMIT 1')
        .get(verification.serialNumber) as { reason: string; revoked_at: string } | undefined;
      const catalog = db
        .prepare('SELECT id, ca_id, status, subject_type, subject_id FROM certificates WHERE serial_number = ?')
        .get(verification.serialNumber) as
        | { id: string; ca_id: string; status: string; subject_type: string; subject_id: string | null }
        | undefined;
      const revoked = Boolean(rev || catalog?.status === CertificateStatus.REVOKED);
      const valid = verification.validSignature && verification.withinValidityWindow && !revoked;
      res.json({
        status: revoked ? 'revoked' : !verification.withinValidityWindow ? 'expired' : valid ? 'good' : 'untrusted',
        valid,
        revoked,
        revocationReason: rev?.reason || null,
        knownInCatalog: Boolean(catalog),
        subjectType: catalog?.subject_type || null,
        subjectId: catalog?.subject_id || null,
        ...verification,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Certificado X.509 PEM invalido.',
      });
    }
  });

  // Public Systems & IdPs list for Login UI & Sandbox
  app.get('/api/public/systems', (_req, res) => {
    dbStats.totalReads += 2;
    const systems = db
      .prepare(
        `SELECT id, name, slug, description, client_id, redirect_uris, allowed_grants,
                allowed_idps, jwt_ttl_seconds, signing_alg, require_mfa, allowed_mfa_methods,
                edge_cache_ttl, privacy_policy_version
         FROM systems WHERE status = 'active' ORDER BY created_at ASC`
      )
      .all() as SystemRow[];

    const idps = db
      .prepare(
        `SELECT id, name, full_name, provider_type, issuer_url, scopes, simulation_mode, enabled
         FROM identity_providers
         WHERE enabled = 1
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
      .all();

    res.json({
      platformConfig: getPublicPlatformConfig(),
      systems: systems.map((s) => ({
        id: s.id,
        name: s.name,
        slug: s.slug,
        description: s.description,
        clientId: s.client_id,
        redirectUris: JSON.parse(s.redirect_uris || '[]'),
        allowedGrants: JSON.parse(s.allowed_grants || '[]'),
        allowedIdps: JSON.parse(s.allowed_idps || '[]'),
        jwtTtlSeconds: s.jwt_ttl_seconds,
        signingAlg: s.signing_alg,
        requireMfa: Boolean(s.require_mfa),
        allowedMfaMethods: JSON.parse(s.allowed_mfa_methods || '["totp","sms"]'),
        edgeCacheTtl: s.edge_cache_ttl,
        privacyPolicyVersion: s.privacy_policy_version,
      })),
      identityProviders: idps,
    });
  });

  // Primary Login Endpoint (Password -> Conditional 2FA Challenge -> Scoped System JWT)
  app.post('/api/auth/login', async (req, res) => {
    const started = performance.now();
    const settings = getPlatformSettings();
    const { email, password, systemSlug, isTestAccount, scope } = (req.body || {}) as {
      email?: string;
      password?: string;
      systemSlug?: string;
      isTestAccount?: boolean;
      scope?: string;
    };
    const resolvedScope = formatOAuthScope(scope);

    if (!email || !password) {
      res.status(400).json({ error: 'E-mail e senha são obrigatórios.' });
      return;
    }

    const dbScope: DbScope = isTestAccount === true ? 'test' : 'main';

    return runWithDbScope(dbScope, async () => {
      const normalizedEmail = email.trim().toLowerCase();
      const trackerKey = `${dbScope}:${normalizedEmail}`;
      const failureState = failedLoginTracker.get(trackerKey);
      if (failureState && failureState.resetAt > Date.now() && failureState.count >= settings.maxLoginAttempts) {
        recordStructuredAudit({
          actorId: 'anonymous',
          actorEmail: normalizedEmail,
          systemSlug: systemSlug || 'global',
          action: 'AUTH_RATE_LIMIT_EXCEEDED',
          resourceType: 'session',
          resourceId: normalizedEmail,
          status: AuditStatus.DENIED,
          durationMs: performance.now() - started,
          ip: req.ip,
          details: { maxLoginAttempts: settings.maxLoginAttempts, dbScope },
        });
        res.status(429).json({
          error: `Limite de ${settings.maxLoginAttempts} tentativas de login atingido. Aguarde alguns minutos antes de tentar novamente.`,
        });
        return;
      }

      const system = getSystemBySlugOrId(systemSlug);
      if (!system) {
        res.status(404).json({ error: 'Sistema alvo não encontrado ou desativado.' });
        return;
      }

      dbStats.totalReads += 1;
      const user = db
        .prepare('SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(login_identifier) = ?')
        .get(normalizedEmail, normalizedEmail) as UserRow | undefined;

      if (!user || user.status !== 'active' || !verifyPassword(password, user.password_hash)) {
        const nextCount = failureState && failureState.resetAt > Date.now() ? failureState.count + 1 : 1;
        failedLoginTracker.set(trackerKey, {
          count: nextCount,
          resetAt: Date.now() + 5 * 60 * 1000,
        });

        recordStructuredAudit({
          actorId: user?.id || 'anonymous',
          actorEmail: email,
          systemId: system.id,
          systemSlug: system.slug,
          action: 'AUTH_LOGIN_FAILED',
          resourceType: 'session',
          resourceId: system.slug,
          status: AuditStatus.DENIED,
          durationMs: performance.now() - started,
          ip: req.ip,
          details: { attempt: nextCount, maxAttempts: settings.maxLoginAttempts, dbScope },
        });
        res.status(401).json({ error: 'Credenciais inválidas ou conta indisponível.' });
        return;
      }

      failedLoginTracker.delete(trackerKey);

      // Ensure user has a binding in target system
      const bindingCount = db
        .prepare('SELECT COUNT(*) as cnt FROM user_system_bindings WHERE user_id = ? AND system_id = ?')
        .get(user.id, system.id) as { cnt: number };
      if (bindingCount.cnt === 0) {
        res.status(403).json({
          error: `Usuário não possui vínculo de acesso ao sistema ${system.name}.`,
        });
        return;
      }

      // Check 2FA requirement (global policy OR system policy OR user has active 2FA configured)
      const availableMethods = resolveAvailableMfaMethods(user, system);
      const mustChallengeMfa =
        Boolean(settings.globalRequireMfa) ||
        Boolean(system.require_mfa) ||
        Boolean(user.totp_enabled) ||
        (Boolean(user.phone_verified) && user.mfa_preferred_method === 'sms');

      if (mustChallengeMfa) {
        if (availableMethods.length === 0) {
          res.status(403).json({
            error: `O sistema ${system.name} exige 2FA obrigatório. Ative TOTP ou SMS no seu perfil acessando pelo ${settings.platformName} Core primeiro.`,
            code: 'MFA_ENROLLMENT_REQUIRED',
          });
          return;
        }

        const mfaPrefix = dbScope === 'test' ? 'mfa_test_' : 'mfa_';
        const mfaToken = `${mfaPrefix}${crypto.randomBytes(24).toString('hex')}`;
        const expiresAt = new Date(Date.now() + settings.oauthCodeTtlSeconds * 1000).toISOString();
        db.prepare(
          'INSERT INTO mfa_challenges (token, user_id, system_id, auth_method, scope, expires_at) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(mfaToken, user.id, system.id, 'pwd', resolvedScope, expiresAt);
        dbStats.totalWrites += 1;

        recordStructuredAudit({
          actorId: user.id,
          actorEmail: user.email,
          systemId: system.id,
          systemSlug: system.slug,
          action: 'AUTH_MFA_CHALLENGE_ISSUED',
          resourceType: 'mfa_challenge',
          resourceId: mfaToken.slice(0, 12),
          status: AuditStatus.SUCCESS,
          durationMs: performance.now() - started,
          ip: req.ip,
          details: { availableMethods, dbScope },
        });

        res.json({
          requiresMfa: true,
          mfaToken,
          availableMethods,
          preferredMethod: user.mfa_preferred_method !== 'none' ? user.mfa_preferred_method : availableMethods[0],
          phoneMasked: user.phone_number ? `${user.phone_number.slice(0, 4)}****${user.phone_number.slice(-3)}` : null,
          system: { id: system.id, name: system.name, slug: system.slug },
        });
        return;
      }

      const issued = await issueSystemJwt({ user, system, amr: ['pwd'], scope: resolvedScope });
      createSessionAndAudit({
        user,
        system,
        jti: issued.jti,
        expiresAt: issued.expiresAt,
        authMethod: 'pwd',
        req,
      });

      recordStructuredAudit({
        actorId: user.id,
        actorEmail: user.email,
        systemId: system.id,
        systemSlug: system.slug,
        action: 'AUTH_JWT_ISSUED',
        resourceType: 'session',
        resourceId: issued.jti,
        status: AuditStatus.SUCCESS,
        durationMs: performance.now() - started,
        ip: req.ip,
        details: { ttlSeconds: system.jwt_ttl_seconds, alg: system.signing_alg, roles: issued.resolved.roles, scope: issued.scope, dbScope },
      });

      res.json({
        requiresMfa: false,
        accessToken: issued.token,
        tokenType: 'Bearer',
        expiresIn: system.jwt_ttl_seconds,
        expiresAt: issued.expiresAt,
        scope: issued.scope,
        system: { id: system.id, name: system.name, slug: system.slug, signingAlg: system.signing_alg },
        user: {
          id: user.id,
          email: user.email,
          loginIdentifier: user.login_identifier || user.email.split('@')[0] || user.email,
          displayName: user.display_name,
          roles: issued.resolved.roles,
          permissions: issued.resolved.permissions,
          claims: issued.resolved.customClaims,
        },
      });
    });
  });

  // Self-Service User Registration (Controlled by allowSelfRegistration parameter; disabled by default)
  app.post('/api/auth/register', (req, res) => {
    const started = performance.now();
    const settings = getPlatformSettings();
    const { email, displayName, password, systemSlug } = (req.body || {}) as {
      email?: string;
      displayName?: string;
      password?: string;
      systemSlug?: string;
    };

    if (!settings.allowSelfRegistration) {
      recordStructuredAudit({
        actorId: 'anonymous',
        actorEmail: email || 'unknown',
        systemSlug: systemSlug || 'global',
        action: 'AUTH_SELF_REGISTER_BLOCKED',
        resourceType: 'user',
        resourceId: 'self-register',
        status: AuditStatus.DENIED,
        durationMs: performance.now() - started,
        ip: req.ip,
        details: { reason: 'Public user registration is disabled on login' },
      });

      res.status(403).json({
        error: 'O registro de novos usuários no login não é permitido. Solicite a criação da conta ao administrador.',
      });
      return;
    }

    if (!email || !password || !displayName) {
      res.status(400).json({ error: 'E-mail, nome e senha são obrigatórios.' });
      return;
    }

    if (password.length < settings.globalPasswordMinLength) {
      res.status(400).json({
        error: `A senha deve ter pelo menos ${settings.globalPasswordMinLength} caracteres.`,
      });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (exists) {
      res.status(409).json({ error: 'E-mail já cadastrado.' });
      return;
    }

    const system = getSystemBySlugOrId(systemSlug);
    if (!system) {
      res.status(404).json({ error: 'Sistema alvo não encontrado.' });
      return;
    }

    const defaultRole = db
      .prepare('SELECT id FROM roles WHERE system_id = ? ORDER BY is_default DESC, created_at ASC LIMIT 1')
      .get(system.id) as { id: string } | undefined;

    const userId = `usr-${crypto.randomBytes(4).toString('hex')}`;
    const loginBase = (cleanEmail.split('@')[0] || userId).replace(/[^a-z0-9._-]/g, '') || userId;
    const loginTaken = db.prepare('SELECT id FROM users WHERE LOWER(login_identifier) = ?').get(loginBase);
    const cleanLogin = loginTaken ? `${loginBase}_${userId.slice(-4)}` : loginBase;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO users (
        id, email, login_identifier, display_name, password_hash, phone_number, phones_json, phone_verified,
        mfa_preferred_method, totp_secret_enc, totp_enabled, backup_codes_hash,
        status, perm_version, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, NULL, '[]', 0, 'none', NULL, 0, NULL, 'active', 1, ?, ?)
    `).run(userId, cleanEmail, cleanLogin, displayName.trim(), hashPassword(password), now, now);

    if (defaultRole) {
      db.prepare('INSERT INTO user_system_bindings (id, user_id, system_id, role_id, created_at) VALUES (?, ?, ?, ?, ?)').run(
        `bnd-${crypto.randomBytes(4).toString('hex')}`,
        userId,
        system.id,
        defaultRole.id,
        now
      );
    }
    dbStats.totalWrites += defaultRole ? 2 : 1;

    recordStructuredAudit({
      actorId: userId,
      actorEmail: cleanEmail,
      systemId: system.id,
      systemSlug: system.slug,
      action: 'AUTH_SELF_REGISTERED',
      resourceType: 'user',
      resourceId: userId,
      status: AuditStatus.SUCCESS,
      durationMs: performance.now() - started,
      ip: req.ip,
    });

    res.status(201).json({ registered: true, userId, email: cleanEmail });
  });

  // Dispatch Login SMS OTP
  app.post('/api/auth/mfa/send-sms', (req, res) => {
    const settings = getPlatformSettings();
    const { mfaToken } = (req.body || {}) as { mfaToken?: string };
    if (!mfaToken) {
      res.status(400).json({ error: 'mfaToken obrigatório.' });
      return;
    }

    const dbScope: DbScope = mfaToken.startsWith('mfa_test_') ? 'test' : 'main';

    return runWithDbScope(dbScope, () => {
      const challenge = db
        .prepare('SELECT * FROM mfa_challenges WHERE token = ? AND verified_at IS NULL')
        .get(mfaToken) as { user_id: string; system_id: string; expires_at: string } | undefined;

      if (!challenge || new Date(challenge.expires_at).getTime() < Date.now()) {
        res.status(401).json({ error: 'Desafio 2FA expirado ou inválido.' });
        return;
      }

      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(challenge.user_id) as UserRow | undefined;
      if (!user || !user.phone_number || !user.phone_verified) {
        res.status(400).json({ error: 'Telefone verificado não encontrado para envio de SMS.' });
        return;
      }

      const code = String(crypto.randomInt(100000, 999999));
      const now = new Date().toISOString();
      const expiresAt = new Date(Date.now() + settings.smsOtpTtlSeconds * 1000).toISOString();
      db.prepare(
        'INSERT INTO sms_otps (id, user_id, phone_number, code_hash, purpose, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(`sms-${crypto.randomBytes(4).toString('hex')}`, user.id, user.phone_number, sha256Hex(code), 'login', expiresAt, now);
      dbStats.totalWrites += 1;

      recordStructuredAudit({
        actorId: user.id,
        actorEmail: user.email,
        systemId: challenge.system_id,
        action: 'MFA_LOGIN_SMS_SENT',
        resourceType: 'mfa_challenge',
        resourceId: mfaToken.slice(0, 12),
        status: AuditStatus.SUCCESS,
        ip: req.ip,
      });

      res.json({
        sent: true,
        maskedPhone: `${user.phone_number.slice(0, 4)}****${user.phone_number.slice(-3)}`,
        expiresInSeconds: settings.smsOtpTtlSeconds,
        sandboxCodePreview: settings.smsSandboxPreview ? code : '',
      });
    });
  });

  // Verify 2FA Challenge (TOTP, SMS OTP, or Backup Code) & Issue Final JWT (or unlock OAuth code)
  app.post('/api/auth/mfa/verify', async (req, res) => {
    const started = performance.now();
    const { mfaToken, method, code } = (req.body || {}) as {
      mfaToken?: string;
      method?: MfaChallengeMethod;
      code?: string;
    };

    if (!mfaToken || !method || !code) {
      res.status(400).json({ error: 'mfaToken, method e code sao obrigatorios.' });
      return;
    }

    const dbScope: DbScope = mfaToken.startsWith('mfa_test_') ? 'test' : 'main';

    return runWithDbScope(dbScope, async () => {
      const challenge = db
        .prepare('SELECT * FROM mfa_challenges WHERE token = ? AND verified_at IS NULL')
        .get(mfaToken) as
        | { token: string; user_id: string; system_id: string; auth_method: string; oauth_code: string | null; scope?: string | null; expires_at: string }
        | undefined;

      if (!challenge || new Date(challenge.expires_at).getTime() < Date.now()) {
        res.status(401).json({ error: 'Desafio 2FA expirado ou ja utilizado.' });
        return;
      }

      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(challenge.user_id) as UserRow | undefined;
      const system = db.prepare('SELECT * FROM systems WHERE id = ?').get(challenge.system_id) as SystemRow | undefined;
      if (!user || !system) {
        res.status(404).json({ error: 'Contexto de usuario/sistema nao encontrado.' });
        return;
      }

      let valid = false;
      if (method === 'totp') {
        if (!user.totp_enabled || !user.totp_secret_enc) {
          res.status(400).json({ error: 'TOTP nao habilitado para este usuario.' });
          return;
        }
        const secret = decryptSecret(user.totp_secret_enc);
        valid = verifyTotpToken(secret, code);
      } else if (method === 'sms') {
        const otpRow = db
          .prepare(
            `SELECT * FROM sms_otps
             WHERE user_id = ? AND purpose = 'login' AND consumed_at IS NULL
             ORDER BY created_at DESC LIMIT 1`
          )
          .get(user.id) as { id: string; code_hash: string; expires_at: string } | undefined;
        if (otpRow && new Date(otpRow.expires_at).getTime() >= Date.now() && otpRow.code_hash === sha256Hex(code.trim())) {
          valid = true;
          db.prepare('UPDATE sms_otps SET consumed_at = ? WHERE id = ?').run(new Date().toISOString(), otpRow.id);
        }
      } else if (method === 'backup_code') {
        const hashes = JSON.parse(user.backup_codes_hash || '[]') as string[];
        const targetHash = sha256Hex(code.trim().toUpperCase());
        const idx = hashes.indexOf(targetHash);
        if (idx !== -1) {
          valid = true;
          hashes.splice(idx, 1);
          db.prepare('UPDATE users SET backup_codes_hash = ? WHERE id = ?').run(JSON.stringify(hashes), user.id);
        }
      }

      if (!valid) {
        recordStructuredAudit({
          actorId: user.id,
          actorEmail: user.email,
          systemId: system.id,
          systemSlug: system.slug,
          action: 'AUTH_MFA_VERIFY_FAILED',
          resourceType: 'mfa_challenge',
          resourceId: mfaToken.slice(0, 12),
          status: AuditStatus.DENIED,
          durationMs: performance.now() - started,
          ip: req.ip,
          details: { method, dbScope },
        });
        res.status(401).json({ error: 'Codigo de verificacao 2FA invalido.' });
        return;
      }

      const now = new Date().toISOString();
      db.prepare('UPDATE mfa_challenges SET verified_at = ? WHERE token = ?').run(now, mfaToken);
      if (challenge.oauth_code) {
        db.prepare('UPDATE oauth_codes SET mfa_verified = 1 WHERE code = ?').run(challenge.oauth_code);
      }
      dbStats.totalWrites += 1;

      const amr = [challenge.auth_method, `mfa:${method}`];
      const issued = await issueSystemJwt({ user, system, amr, scope: challenge.scope ?? undefined });
      createSessionAndAudit({ user, system, jti: issued.jti, expiresAt: issued.expiresAt, authMethod: amr.join('+'), req });

      recordStructuredAudit({
        actorId: user.id,
        actorEmail: user.email,
        systemId: system.id,
        systemSlug: system.slug,
        action: 'AUTH_MFA_VERIFIED_JWT_ISSUED',
        resourceType: 'session',
        resourceId: issued.jti,
        status: AuditStatus.SUCCESS,
        durationMs: performance.now() - started,
        ip: req.ip,
        details: { method, amr, ttlSeconds: system.jwt_ttl_seconds, scope: issued.scope, dbScope },
      });

      res.json({
        verified: true,
        oauthCode: challenge.oauth_code,
        accessToken: issued.token,
        tokenType: 'Bearer',
        expiresIn: system.jwt_ttl_seconds,
        expiresAt: issued.expiresAt,
        scope: issued.scope,
        system: { id: system.id, name: system.name, slug: system.slug, signingAlg: system.signing_alg },
        user: {
          id: user.id,
          email: user.email,
          loginIdentifier: user.login_identifier || user.email.split('@')[0] || user.email,
          displayName: user.display_name,
          roles: issued.resolved.roles,
          permissions: issued.resolved.permissions,
          claims: issued.resolved.customClaims,
        },
      });
    });
  });

  // OAuth 2.0 Authorization Endpoint (PKCE + Conditional 2FA)
  app.post('/api/oauth/authorize', (req, res) => {
    const started = performance.now();
    const settings = getPlatformSettings();
    const {
      clientId,
      redirectUri,
      scope = DEFAULT_OAUTH_SCOPE_STRING,
      codeChallenge,
      codeChallengeMethod = 'S256',
      email,
      password,
      isTestAccount,
    } = (req.body || {}) as {
      clientId?: string;
      redirectUri?: string;
      scope?: string;
      codeChallenge?: string;
      codeChallengeMethod?: string;
      email?: string;
      password?: string;
      isTestAccount?: boolean;
    };
    const resolvedScope = formatOAuthScope(scope);

    if (!clientId || !email || !password) {
      res.status(400).json({ error: 'clientId, email e password são obrigatórios no fluxo OAuth.' });
      return;
    }

    if (settings.pkceRequired && !codeChallenge) {
      res.status(400).json({ error: 'Política global exige PKCE (codeChallenge) neste fluxo OAuth 2.0.' });
      return;
    }

    const dbScope: DbScope = isTestAccount === true ? 'test' : 'main';

    return runWithDbScope(dbScope, () => {
      const system = getSystemBySlugOrId(clientId);
      if (!system) {
        res.status(404).json({ error: 'Sistema OAuth (client_id) não encontrado.' });
        return;
      }

      const allowedUris = JSON.parse(system.redirect_uris || '[]') as string[];
      const finalRedirect = redirectUri || allowedUris[0] || 'http://localhost:3000/oauth/sandbox';
      if (redirectUri && allowedUris.length > 0 && !allowedUris.includes(redirectUri)) {
        res.status(400).json({ error: 'redirect_uri não autorizada na política do sistema.' });
        return;
      }

      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase()) as UserRow | undefined;
      if (!user || user.status !== 'active' || !verifyPassword(password, user.password_hash)) {
        res.status(401).json({ error: 'Credenciais inválidas para autorização OAuth 2.0.' });
        return;
      }

      const bindingCount = db
        .prepare('SELECT COUNT(*) as cnt FROM user_system_bindings WHERE user_id = ? AND system_id = ?')
        .get(user.id, system.id) as { cnt: number };
      if (bindingCount.cnt === 0) {
        res.status(403).json({ error: `Usuário não autorizado no sistema ${system.name}.` });
        return;
      }

      const codePrefix = dbScope === 'test' ? 'ac_test_' : 'ac_';
      const code = `${codePrefix}${crypto.randomBytes(20).toString('hex')}`;
      const expiresAt = new Date(Date.now() + settings.oauthCodeTtlSeconds * 1000).toISOString();
      const availableMethods = resolveAvailableMfaMethods(user, system);
      const mustChallengeMfa =
        Boolean(settings.globalRequireMfa) ||
        Boolean(system.require_mfa) ||
        Boolean(user.totp_enabled) ||
        (Boolean(user.phone_verified) && user.mfa_preferred_method === 'sms');

      db.prepare(`
        INSERT INTO oauth_codes (
          code, system_id, user_id, redirect_uri, scope, code_challenge, code_challenge_method,
          auth_method, mfa_verified, expires_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'oauth_code', ?, ?)
      `).run(
        code,
        system.id,
        user.id,
        finalRedirect,
        resolvedScope,
        codeChallenge || null,
        codeChallengeMethod,
        mustChallengeMfa ? 0 : 1,
        expiresAt
      );
      dbStats.totalWrites += 1;

      if (mustChallengeMfa && availableMethods.length > 0) {
        const mfaPrefix = dbScope === 'test' ? 'mfa_test_' : 'mfa_';
        const mfaToken = `${mfaPrefix}${crypto.randomBytes(24).toString('hex')}`;
        db.prepare(
          'INSERT INTO mfa_challenges (token, user_id, system_id, auth_method, oauth_code, scope, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        ).run(mfaToken, user.id, system.id, 'oauth_code', code, resolvedScope, expiresAt);

        res.json({
          requiresMfa: true,
          mfaToken,
          availableMethods,
          preferredMethod: user.mfa_preferred_method !== 'none' ? user.mfa_preferred_method : availableMethods[0],
          code,
          redirectUri: finalRedirect,
        });
        return;
      }

      recordStructuredAudit({
        actorId: user.id,
        actorEmail: user.email,
        systemId: system.id,
        systemSlug: system.slug,
        action: 'OAUTH_AUTHORIZATION_CODE_ISSUED',
        resourceType: 'oauth_code',
        resourceId: code.slice(0, 12),
        status: AuditStatus.SUCCESS,
        durationMs: performance.now() - started,
        ip: req.ip,
        details: { pkce: Boolean(codeChallenge), scope: resolvedScope, dbScope },
      });

      res.json({
        requiresMfa: false,
        code,
        redirectUri: finalRedirect,
        expiresIn: settings.oauthCodeTtlSeconds,
      });
    });
  });

  // OAuth 2.0 Token Exchange Endpoint
  app.post('/api/oauth/token', async (req, res) => {
    const started = performance.now();
    const body = (req.body || {}) as {
      grant_type?: string;
      code?: string;
      client_id?: string;
      code_verifier?: string;
      username?: string;
      password?: string;
      scope?: string;
      isTestAccount?: boolean;
    };
    const {
      grant_type,
      code,
      client_id,
      code_verifier,
      username,
      password,
      scope,
      isTestAccount,
    } = body;

    const dbScope: DbScope =
      (typeof code === 'string' && code.startsWith('ac_test_')) || isTestAccount === true ? 'test' : 'main';

    return runWithDbScope(dbScope, async () => {
      const system = getSystemBySlugOrId(client_id);
      if (!system) {
        res.status(400).json({ error: 'invalid_client', error_description: 'client_id invalido.' });
        return;
      }

      if (grant_type === 'authorization_code') {
        const codeRow = db
          .prepare('SELECT * FROM oauth_codes WHERE code = ? AND system_id = ? AND consumed_at IS NULL')
          .get(code, system.id) as
          | {
              code: string;
              user_id: string;
              scope?: string | null;
              code_challenge: string | null;
              code_challenge_method: string | null;
              mfa_verified: number;
              expires_at: string;
            }
          | undefined;

        if (!codeRow || new Date(codeRow.expires_at).getTime() < Date.now()) {
          res.status(400).json({ error: 'invalid_grant', error_description: 'Codigo de autorizacao invalido ou expirado.' });
          return;
        }

        if (!codeRow.mfa_verified) {
          res.status(403).json({ error: 'mfa_required', error_description: 'Desafio 2FA pendente para este codigo OAuth.' });
          return;
        }

        if (codeRow.code_challenge) {
          if (!code_verifier) {
            res.status(400).json({ error: 'invalid_grant', error_description: 'code_verifier PKCE ausente.' });
            return;
          }
          const computed =
            codeRow.code_challenge_method === 'S256'
              ? crypto.createHash('sha256').update(code_verifier).digest('base64url')
              : code_verifier;
          if (computed !== codeRow.code_challenge) {
            res.status(400).json({ error: 'invalid_grant', error_description: 'Falha na verificacao PKCE code_verifier.' });
            return;
          }
        }

        db.prepare('UPDATE oauth_codes SET consumed_at = ? WHERE code = ?').run(new Date().toISOString(), code);
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(codeRow.user_id) as UserRow;
        const resolvedScope = formatOAuthScope(codeRow.scope ?? scope);
        const issued = await issueSystemJwt({
          user,
          system,
          amr: ['oauth_code', ...(user.totp_enabled || user.phone_verified ? ['mfa'] : [])],
          scope: resolvedScope,
        });
        createSessionAndAudit({ user, system, jti: issued.jti, expiresAt: issued.expiresAt, authMethod: 'oauth_code', req });

        recordStructuredAudit({
          actorId: user.id,
          actorEmail: user.email,
          systemId: system.id,
          systemSlug: system.slug,
          action: 'OAUTH_TOKEN_EXCHANGED',
          resourceType: 'token',
          resourceId: issued.jti,
          status: AuditStatus.SUCCESS,
          durationMs: performance.now() - started,
          ip: req.ip,
          details: { grantType: grant_type, alg: system.signing_alg, ttl: system.jwt_ttl_seconds, scope: issued.scope, dbScope },
        });

        res.json({
          access_token: issued.token,
          token_type: 'Bearer',
          expires_in: system.jwt_ttl_seconds,
          scope: issued.scope,
        });
        return;
      }

      if (grant_type === 'password') {
        const loginKey = (username || '').trim().toLowerCase();
        const user = db
          .prepare('SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(login_identifier) = ?')
          .get(loginKey, loginKey) as UserRow | undefined;
        if (!user || !verifyPassword(password || '', user.password_hash)) {
          res.status(401).json({ error: 'invalid_grant', error_description: 'Credenciais invalidas.' });
          return;
        }
        if (system.require_mfa || user.totp_enabled) {
          res.status(403).json({
            error: 'mfa_required',
            error_description: 'Sistema ou usuario exige 2FA. Utilize fluxo authorization_code ou /api/auth/login.',
          });
          return;
        }
        const resolvedScope = formatOAuthScope(scope);
        const issued = await issueSystemJwt({ user, system, amr: ['pwd'], scope: resolvedScope });
        createSessionAndAudit({ user, system, jti: issued.jti, expiresAt: issued.expiresAt, authMethod: 'oauth_password', req });
        res.json({
          access_token: issued.token,
          token_type: 'Bearer',
          expires_in: system.jwt_ttl_seconds,
          scope: issued.scope,
        });
        return;
      }

      res.status(400).json({ error: 'unsupported_grant_type' });
    });
  });

  // OIDC UserInfo Endpoint with Edge Cache respecting JWT Expiry
  app.get('/api/oauth/userinfo', async (req, res) => {
    const started = performance.now();
    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const jwt = bearer ? await verifyIncomingJwt(bearer) : null;
    if (!jwt) {
      res.status(401).json({ error: 'invalid_token' });
      return;
    }

    return runWithDbScope(jwt.dbScope, () => {
      const settings = getPlatformSettings();
      const sysRow = db.prepare('SELECT edge_cache_ttl FROM systems WHERE id = ?').get(jwt.systemId) as
        | { edge_cache_ttl: number }
        | undefined;
      const effectiveTtl = settings.edgeCacheEnabled
        ? computeEffectiveCacheTtl(sysRow?.edge_cache_ttl ?? settings.defaultEdgeCacheTtl, jwt.exp)
        : 0;
      const cacheKey = buildEdgeCacheKey({
        operation: 'oidc:userinfo',
        variablesJson: '{}',
        systemId: jwt.systemId,
        subjectId: jwt.sub,
        roleScopeHash: jwt.jti,
        userPermVer: getKvUserPermVersion(jwt.sub),
        sysPolVer: getKvSystemPolicyVersion(jwt.systemId),
      });

      if (effectiveTtl > 0) {
        const hit = getEdgeCached(cacheKey);
        if (hit.hit) {
          const ms = performance.now() - started;
          recordEdgeCacheOutcome(EdgeCacheStatus.HIT, ms);
          res.setHeader('CF-Cache-Status', EdgeCacheStatus.HIT);
          res.setHeader('X-Cache-TTL-Remaining', String(hit.remainingTtlSeconds ?? effectiveTtl));
          res.setHeader('X-Query-Duration-Ms', ms.toFixed(2));
          res.json(hit.payload);
          return;
        }
      }

      dbStats.totalReads += 1;
      const user = db.prepare('SELECT id, email, display_name, totp_enabled, phone_verified FROM users WHERE id = ?').get(jwt.sub) as
        | { id: string; email: string; display_name: string; totp_enabled: number; phone_verified: number }
        | undefined;
      if (!user) {
        res.status(404).json({ error: 'user_not_found' });
        return;
      }

      const payload = {
        sub: user.id,
        email: user.email,
        name: user.display_name,
        system: jwt.sys,
        roles: jwt.roles,
        permissions: jwt.permissions,
        claims: jwt.claims,
        mfa_enabled: Boolean(user.totp_enabled || user.phone_verified),
      };

      const ms = performance.now() - started;
      if (effectiveTtl > 0) {
        setEdgeCached({ key: cacheKey, payload, systemId: jwt.systemId, subjectId: jwt.sub, ttlSeconds: effectiveTtl });
        recordEdgeCacheOutcome(EdgeCacheStatus.MISS, ms);
        res.setHeader('CF-Cache-Status', EdgeCacheStatus.MISS);
      } else {
        recordEdgeCacheOutcome(EdgeCacheStatus.BYPASS, ms);
        res.setHeader('CF-Cache-Status', EdgeCacheStatus.BYPASS);
      }
      res.setHeader('X-Cache-TTL-Remaining', String(effectiveTtl));
      res.setHeader('X-Query-Duration-Ms', ms.toFixed(2));
      res.json(payload);
    });
  });

  // Decode & Verify JWT for OAuth Sandbox
  app.post('/api/auth/decode-jwt', async (req, res) => {
    const { token } = (req.body || {}) as { token?: string };
    if (!token) {
      res.status(400).json({ error: 'Token obrigatorio.' });
      return;
    }
    const parts = token.split('.');
    if (parts.length !== 3) {
      res.status(400).json({ error: 'Formato JWT invalido.' });
      return;
    }
    try {
      const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
      const verified = await verifyIncomingJwt(token);
      res.json({
        validSignature: Boolean(verified),
        header,
        payload,
        secondsRemaining: Math.max(0, Number(payload.exp || 0) - Math.floor(Date.now() / 1000)),
      });
    } catch {
      res.status(400).json({ error: 'Falha ao decodificar JWT.' });
    }
  });

  async function completeFederatedLogin(params: {
    providerType: string;
    externalSubject?: string;
    externalEmail: string;
    externalName?: string;
    systemSlug?: string;
    scope?: string;
    isSimulation: boolean;
    req: express.Request;
    started: number;
  }): Promise<{ status: number; body: Record<string, unknown> }> {
    const { providerType, externalSubject, externalEmail, externalName, systemSlug, scope, isSimulation, req, started } = params;
    const resolvedScope = formatOAuthScope(scope);
    const system = getSystemBySlugOrId(systemSlug);
    if (!system) {
      return { status: 404, body: { error: 'Sistema nao encontrado.' } };
    }

    const allowedIdps = JSON.parse(system.allowed_idps || '[]') as string[];
    if (!allowedIdps.includes(providerType)) {
      return { status: 403, body: { error: `Provedor ${providerType} nao esta habilitado na politica de ${system.name}.` } };
    }

    const settings = getPlatformSettings();
    const cleanEmail = externalEmail.trim().toLowerCase();
    const subjectKey = (externalSubject || sha256Hex(`${providerType}:${cleanEmail}`).slice(0, 16)).trim();
    const linkedIdentity = db
      .prepare('SELECT user_id FROM external_identities WHERE provider_type = ? AND external_subject = ?')
      .get(providerType, subjectKey) as { user_id: string } | undefined;

    let user = (linkedIdentity
      ? db.prepare('SELECT * FROM users WHERE id = ?').get(linkedIdentity.user_id)
      : db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail)) as UserRow | undefined;
    const now = new Date().toISOString();
    let jitProvisioned = false;

    if (!user) {
      if (!settings.jitProvisioningEnabled) {
        return {
          status: 403,
          body: {
            error: 'Provisionamento automático (JIT) para provedores externos está desativado nas configurações globais.',
          },
        };
      }
      const userId = `usr-${crypto.randomBytes(4).toString('hex')}`;
      const defaultRole = db
        .prepare('SELECT id FROM roles WHERE system_id = ? ORDER BY is_default DESC, created_at ASC LIMIT 1')
        .get(system.id) as { id: string } | undefined;
      if (!defaultRole) {
        return { status: 400, body: { error: 'Sistema não possui role padrão para provisionamento JIT.' } };
      }

      db.prepare(`
        INSERT INTO users (
          id, email, display_name, password_hash, phone_number, phone_verified,
          mfa_preferred_method, totp_secret_enc, totp_enabled, backup_codes_hash,
          status, perm_version, created_at, updated_at
        ) VALUES (?, ?, ?, ?, NULL, 0, 'none', NULL, 0, NULL, 'active', 1, ?, ?)
      `).run(
        userId,
        cleanEmail,
        externalName?.trim() || cleanEmail.split('@')[0],
        hashPassword(crypto.randomBytes(16).toString('hex')),
        now,
        now
      );
      const jitBase = (cleanEmail.split('@')[0] || userId).replace(/[^a-z0-9._-]/g, '') || userId;
      const jitTaken = db.prepare('SELECT id FROM users WHERE LOWER(login_identifier) = ?').get(jitBase);
      db.prepare('UPDATE users SET login_identifier = ? WHERE id = ?').run(
        jitTaken ? `${jitBase}_${userId.slice(-4)}` : jitBase,
        userId
      );

      db.prepare('INSERT INTO user_system_bindings (id, user_id, system_id, role_id, created_at) VALUES (?, ?, ?, ?, ?)').run(
        `bnd-${crypto.randomBytes(4).toString('hex')}`,
        userId,
        system.id,
        defaultRole.id,
        now
      );
      dbStats.totalWrites += 2;
      jitProvisioned = true;
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as UserRow;
    }

    if (user.status !== 'active') {
      return { status: 403, body: { error: 'Usuário suspenso ou inativo.' } };
    }

    // Link external identity idempotently
    db.prepare(`
      INSERT OR IGNORE INTO external_identities (id, user_id, provider_type, external_subject, external_email, linked_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(`ext-${crypto.randomBytes(4).toString('hex')}`, user.id, providerType, subjectKey, cleanEmail, now);

    const availableMethods = resolveAvailableMfaMethods(user, system);
    const mustChallengeMfa =
      Boolean(settings.globalRequireMfa) ||
      Boolean(system.require_mfa) ||
      Boolean(user.totp_enabled) ||
      (Boolean(user.phone_verified) && user.mfa_preferred_method === 'sms');

    if (mustChallengeMfa && availableMethods.length > 0) {
      const mfaToken = `mfa_${crypto.randomBytes(24).toString('hex')}`;
      const expiresAt = new Date(Date.now() + settings.oauthCodeTtlSeconds * 1000).toISOString();
      db.prepare(
        'INSERT INTO mfa_challenges (token, user_id, system_id, auth_method, scope, expires_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(mfaToken, user.id, system.id, `idp:${providerType}`, resolvedScope, expiresAt);

      return {
        status: 200,
        body: {
          requiresMfa: true,
          mfaToken,
          availableMethods,
          preferredMethod: user.mfa_preferred_method !== 'none' ? user.mfa_preferred_method : availableMethods[0],
          phoneMasked: user.phone_number ? `${user.phone_number.slice(0, 4)}****${user.phone_number.slice(-3)}` : null,
          system: { id: system.id, name: system.name, slug: system.slug },
        },
      };
    }

    const issued = await issueSystemJwt({ user, system, amr: [`idp:${providerType}`], scope: resolvedScope });
    createSessionAndAudit({ user, system, jti: issued.jti, expiresAt: issued.expiresAt, authMethod: `idp:${providerType}`, req });

    recordStructuredAudit({
      actorId: user.id,
      actorEmail: user.email,
      systemId: system.id,
      systemSlug: system.slug,
      action: 'IDP_FEDERATED_LOGIN',
      resourceType: 'idp',
      resourceId: providerType,
      status: AuditStatus.SUCCESS,
      durationMs: performance.now() - started,
      ip: req.ip,
      details: { providerType, jitProvisioned, simulation: isSimulation, scope: issued.scope },
    });

    return {
      status: 200,
      body: {
        requiresMfa: false,
        accessToken: issued.token,
        tokenType: 'Bearer',
        expiresIn: system.jwt_ttl_seconds,
        expiresAt: issued.expiresAt,
        scope: issued.scope,
        system: { id: system.id, name: system.name, slug: system.slug, signingAlg: system.signing_alg },
        user: {
          id: user.id,
          email: user.email,
          loginIdentifier: user.login_identifier || user.email.split('@')[0] || user.email,
          displayName: user.display_name,
          roles: issued.resolved.roles,
          permissions: issued.resolved.permissions,
          claims: issued.resolved.customClaims,
        },
      },
    };
  }

  // External IdP OAuth / Simulation Routes
  app.get('/api/auth/idp/:provider/url', (req, res) => {
    const { provider } = req.params;
    const idp = db.prepare('SELECT * FROM identity_providers WHERE provider_type = ? AND enabled = 1').get(provider) as
      | IdentityProviderRow
      | undefined;

    if (!idp) {
      res.status(404).json({ error: 'Provedor externo nao habilitado.' });
      return;
    }

    if (idp.simulation_mode) {
      res.json({ simulation: true, provider: idp.provider_type, name: idp.name });
      return;
    }

    const clientId =
      provider === 'github'
        ? process.env.GITHUB_OAUTH_CLIENT_ID || idp.client_id
        : provider === 'google'
          ? process.env.GOOGLE_OAUTH_CLIENT_ID || idp.client_id
          : idp.client_id;

    if (provider === 'github' && !process.env.GITHUB_OAUTH_CLIENT_SECRET) {
      res.status(400).json({ error: 'GITHUB_OAUTH_CLIENT_SECRET nao configurado no servidor.' });
      return;
    }
    if (provider === 'google' && !process.env.GOOGLE_OAUTH_CLIENT_SECRET) {
      res.status(400).json({ error: 'GOOGLE_OAUTH_CLIENT_SECRET nao configurado no servidor.' });
      return;
    }

    pruneIdpStores();
    const redirectUri = `${getAppUrl(req)}/api/auth/idp/${provider}/callback`;
    const state = crypto.randomBytes(24).toString('hex');
    const systemSlug = typeof req.query.systemSlug === 'string' ? req.query.systemSlug : undefined;

    idpOAuthStateStore.set(state, {
      provider,
      redirectUri,
      systemSlug,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: idp.scopes,
      state,
    });
    res.json({ simulation: false, url: `${idp.auth_url}?${params.toString()}`, redirectUri });
  });

  app.get(['/api/auth/idp/:provider/callback', '/api/auth/idp/:provider/callback/'], async (req, res) => {
    const { provider } = req.params;
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const oauthError = typeof req.query.error === 'string' ? req.query.error : '';
    const oauthErrorDesc = typeof req.query.error_description === 'string' ? req.query.error_description : '';

    const renderPopupPage = (payload: Record<string, unknown>, message: string) => {
      const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
      const safeMessage = message.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      res.send(`
        <html>
          <body style="background:#090D16;color:#F1F5F9;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
            <script>
              if (window.opener) {
                window.opener.postMessage(${safeJson}, '*');
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
            <p>${safeMessage}</p>
          </body>
        </html>
      `);
    };

    if (oauthError) {
      renderPopupPage(
        { type: 'IDP_OAUTH_ERROR', provider, error: oauthErrorDesc || oauthError },
        'Falha na autenticacao externa. Esta janela fechara automaticamente.'
      );
      return;
    }

    pruneIdpStores();
    const stateEntry = state ? idpOAuthStateStore.get(state) : undefined;
    if (state) idpOAuthStateStore.delete(state);

    if (!code || !stateEntry || stateEntry.provider !== provider || stateEntry.expiresAt <= Date.now()) {
      renderPopupPage(
        { type: 'IDP_OAUTH_ERROR', provider, error: 'Sessao OAuth invalida ou expirada. Tente novamente.' },
        'Sessao OAuth expirada. Esta janela fechara automaticamente.'
      );
      return;
    }

    const idp = db.prepare('SELECT * FROM identity_providers WHERE provider_type = ? AND enabled = 1').get(provider) as
      | IdentityProviderRow
      | undefined;

    if (!idp) {
      renderPopupPage(
        { type: 'IDP_OAUTH_ERROR', provider, error: 'Provedor externo nao habilitado.' },
        'Provedor nao habilitado.'
      );
      return;
    }

    try {
      let externalSubject = '';
      let externalEmail = '';
      let externalName = '';

      if (provider === 'github') {
        const clientId = process.env.GITHUB_OAUTH_CLIENT_ID || idp.client_id;
        const clientSecret = process.env.GITHUB_OAUTH_CLIENT_SECRET;
        if (!clientSecret) {
          throw new Error('GITHUB_OAUTH_CLIENT_SECRET nao configurado no servidor.');
        }

        const tokenResp = await fetch(idp.token_url, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            client_id: clientId,
            client_secret: clientSecret,
            code,
            redirect_uri: stateEntry.redirectUri,
          }),
        });

        const tokenJson = (await tokenResp.json()) as { access_token?: string; error_description?: string; error?: string };
        if (!tokenResp.ok || !tokenJson.access_token) {
          throw new Error(tokenJson.error_description || tokenJson.error || 'Falha ao trocar codigo OAuth do GitHub.');
        }

        const userResp = await fetch(idp.userinfo_url, {
          headers: {
            Authorization: `Bearer ${tokenJson.access_token}`,
            Accept: 'application/vnd.github+json',
            'User-Agent': 'Identity-Provider',
          },
        });
        if (!userResp.ok) {
          throw new Error('Falha ao obter perfil do usuario no GitHub.');
        }
        const ghUser = (await userResp.json()) as { id: number | string; login: string; name?: string | null; email?: string | null };
        externalSubject = String(ghUser.id);
        externalName = (ghUser.name || ghUser.login || '').trim();
        externalEmail = (ghUser.email || '').trim().toLowerCase();

        if (!externalEmail) {
          const emailsResp = await fetch('https://api.github.com/user/emails', {
            headers: {
              Authorization: `Bearer ${tokenJson.access_token}`,
              Accept: 'application/vnd.github+json',
              'User-Agent': 'Identity-Provider',
            },
          });
          if (emailsResp.ok) {
            const emails = (await emailsResp.json()) as Array<{ email: string; primary: boolean; verified: boolean }>;
            const preferred =
              emails.find((e) => e.primary && e.verified) ||
              emails.find((e) => e.verified) ||
              emails[0];
            if (preferred?.email) {
              externalEmail = preferred.email.trim().toLowerCase();
            }
          }
        }

        if (!externalEmail && ghUser.login) {
          externalEmail = `${ghUser.login.toLowerCase()}@users.noreply.github.com`;
        }
      } else if (provider === 'google') {
        const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID || idp.client_id;
        const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
        if (!clientSecret) {
          throw new Error('GOOGLE_OAUTH_CLIENT_SECRET nao configurado no servidor.');
        }

        const tokenResp = await fetch(idp.token_url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            client_id: clientId,
            client_secret: clientSecret,
            code,
            redirect_uri: stateEntry.redirectUri,
            grant_type: 'authorization_code',
          }),
        });
        const tokenJson = (await tokenResp.json()) as { access_token?: string; error_description?: string; error?: string };
        if (!tokenResp.ok || !tokenJson.access_token) {
          throw new Error(tokenJson.error_description || tokenJson.error || 'Falha ao trocar codigo OAuth do Google.');
        }

        const userResp = await fetch(idp.userinfo_url, {
          headers: { Authorization: `Bearer ${tokenJson.access_token}` },
        });
        if (!userResp.ok) {
          throw new Error('Falha ao obter perfil do usuario no Google.');
        }
        const gUser = (await userResp.json()) as { sub: string; email?: string; name?: string };
        externalSubject = String(gUser.sub || '');
        externalEmail = String(gUser.email || '').trim().toLowerCase();
        externalName = String(gUser.name || externalEmail.split('@')[0] || '').trim();
      } else {
        throw new Error(`Troca de codigo OAuth nao implementada para ${provider}.`);
      }

      if (!externalEmail) {
        throw new Error('Provedor nao retornou um e-mail valido.');
      }

      const ticket = crypto.randomBytes(24).toString('hex');
      idpOAuthTicketStore.set(ticket, {
        providerType: provider,
        externalSubject,
        externalEmail,
        externalName: externalName || externalEmail.split('@')[0],
        systemSlug: stateEntry.systemSlug,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });

      renderPopupPage(
        { type: 'IDP_OAUTH_CALLBACK', provider, ticket },
        'Autenticacao externa concluida. Esta janela fechara automaticamente.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao concluir autenticacao externa.';
      renderPopupPage(
        { type: 'IDP_OAUTH_ERROR', provider, error: msg },
        'Erro na autenticacao externa. Esta janela fechara automaticamente.'
      );
    }
  });

  app.post('/api/auth/idp/complete', async (req, res) => {
    const started = performance.now();
    const { ticket, systemSlug, scope } = (req.body || {}) as { ticket?: string; systemSlug?: string; scope?: string };
    if (!ticket) {
      res.status(400).json({ error: 'Ticket OAuth obrigatorio.' });
      return;
    }

    pruneIdpStores();
    const ticketData = idpOAuthTicketStore.get(ticket);
    idpOAuthTicketStore.delete(ticket);

    if (!ticketData || ticketData.expiresAt <= Date.now()) {
      res.status(401).json({ error: 'Ticket OAuth invalido ou expirado.' });
      return;
    }

    const result = await completeFederatedLogin({
      providerType: ticketData.providerType,
      externalSubject: ticketData.externalSubject,
      externalEmail: ticketData.externalEmail,
      externalName: ticketData.externalName,
      systemSlug: systemSlug || ticketData.systemSlug,
      scope,
      isSimulation: false,
      req,
      started,
    });
    res.status(result.status).json(result.body);
  });

  app.post('/api/auth/idp/simulate', async (req, res) => {
    const started = performance.now();
    const { providerType, externalEmail, externalName, systemSlug, scope } = (req.body || {}) as {
      providerType?: string;
      externalEmail?: string;
      externalName?: string;
      systemSlug?: string;
      scope?: string;
    };

    if (!providerType || !externalEmail) {
      res.status(400).json({ error: 'Provedor e e-mail externo sao obrigatorios.' });
      return;
    }

    const idp = db.prepare('SELECT * FROM identity_providers WHERE provider_type = ? AND enabled = 1').get(providerType) as
      | IdentityProviderRow
      | undefined;
    if (!idp) {
      res.status(404).json({ error: 'Provedor externo nao habilitado.' });
      return;
    }
    if (!idp.simulation_mode) {
      res.status(403).json({ error: `Provedor ${providerType} opera em modo OAuth real (simulacao desabilitada).` });
      return;
    }

    const result = await completeFederatedLogin({
      providerType,
      externalEmail,
      externalName,
      systemSlug,
      scope,
      isSimulation: true,
      req,
      started,
    });
    res.status(result.status).json(result.body);
  });

  // GraphQL Endpoint (All Admin CRUD + User Self-Service + Edge Cache)
  app.post('/graphql', (req, res) => {
    void graphqlHandler(req, res);
  });

  // Real-Time Activity & Telemetry SSE Stream
  app.get('/api/telemetry/stream', sseTelemetryHandler);

  // Cloudflare Workers + D1 + KV Deployment Bundle
  app.get('/api/cloudflare/bundle', (_req, res) => {
    res.json({
      files: getCloudflareBundleFiles(),
      bundleFilename: getInfraBundleFilename(),
    });
  });

  app.get('/api/cloudflare/download', async (_req, res) => {
    const zipBuffer = await createCloudflareBundleZip();
    const filename = getInfraBundleFilename();
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.zip"`);
    res.send(zipBuffer);
  });

  // Vite Dev Middleware or Production Static Serving
  const httpServer = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist'));
  const distPath = path.resolve(process.cwd(), 'dist');
  const vite = isProd
    ? null
    : await createViteServer({
        server: {
          middlewareMode: true,
          hmr: process.env.ENABLE_HMR === 'true' ? { server: httpServer } : false,
        },
        appType: 'spa',
      });

  // Autonomous Token Portal POST entry (renders SPA with system bootstrap payload)
  app.post(['/obter-token', '/obter-token/'], async (req, res, next) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const query = (req.query && typeof req.query === 'object' ? req.query : {}) as Record<string, unknown>;
      const pickStr = (...keys: string[]): string => {
        for (const k of keys) {
          const bVal = body[k];
          if (typeof bVal === 'string' && bVal.trim()) return bVal.trim();
          const qVal = query[k];
          if (typeof qVal === 'string' && qVal.trim()) return qVal.trim();
        }
        return '';
      };

      const bootstrapPayload = {
        system: pickStr('sistema', 'system', 'systemSlug', 'system_slug', 'clientId', 'client_id') || undefined,
        redirectUri: pickStr('redirectUri', 'redirect_uri', 'callbackUrl') || undefined,
        state: pickStr('state') || undefined,
        scope: pickStr('scope') || undefined,
      };
      const safeJson = JSON.stringify(bootstrapPayload)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/&/g, '\\u0026');
      const bootstrapTag = `<script id="idp-token-portal-bootstrap" type="application/json">${safeJson}</script>`;

      const templatePath = isProd
        ? path.join(distPath, 'index.html')
        : path.resolve(process.cwd(), 'index.html');
      let html = fs.readFileSync(templatePath, 'utf-8');
      if (vite) {
        html = await vite.transformIndexHtml(req.originalUrl || '/obter-token', html);
      }
      html = html.replace('</head>', `  ${bootstrapTag}\n  </head>`);
      res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
    } catch (err) {
      next(err);
    }
  });

  // Express API Error Middleware (Captures unhandled route exceptions with full stack trace)
  app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const recorded = recordSystemException(err, {
      source: 'express',
      operationOrRoute: req.originalUrl || req.path,
      httpMethod: req.method,
      statusCode: 500,
    });
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Erro interno no servidor.',
        traceId: recorded?.trace_id,
      });
    }
  });

  if (isProd) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else if (vite) {
    app.use(vite.middlewares);
  }

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    const forceExitTimer = setTimeout(() => process.exit(0), 500);
    forceExitTimer.unref();
    try {
      closeAllSseClients();
      flushAuditQueue();
      if (vite) {
        await vite.close();
      }
      httpServer.closeAllConnections?.();
      httpServer.close(() => {
        clearTimeout(forceExitTimer);
        process.exit(0);
      });
    } catch {
      console.warn(`Shutdown error on ${signal}`);
      process.exit(0);
    }
  };

  process.once('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
  process.once('SIGINT', () => {
    void shutdown('SIGINT');
  });

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    recordSystemException(err, {
      source: 'bootstrap',
      operationOrRoute: 'httpServer.listen',
      statusCode: 500,
    });
    console.error('HTTP server listen error:', err);
    process.exit(1);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      JSON.stringify({
        level: 'info',
        event: 'server.listening',
        port: PORT,
        engine: 'sqlite-wal',
        edgeCache: 'active',
        timestamp: new Date().toISOString(),
      })
    );
  });
}

process.on('unhandledRejection', (reason) => {
  recordSystemException(reason, {
    source: 'process:unhandledRejection',
    operationOrRoute: 'Node.unhandledRejection',
    statusCode: 500,
  });
});

process.on('uncaughtException', (err: NodeJS.ErrnoException) => {
  recordSystemException(err, {
    source: 'process:uncaughtException',
    operationOrRoute: 'Node.uncaughtException',
    statusCode: 500,
  });
  if (err?.code === 'EADDRINUSE') {
    process.exit(1);
  }
});

startServer().catch((err) => {
  recordSystemException(err, {
    source: 'bootstrap',
    operationOrRoute: 'startServer',
    statusCode: 500,
  });
  console.error('Failed to start Identity Authority server:', err);
  process.exit(1);
});
