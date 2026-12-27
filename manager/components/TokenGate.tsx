/**
 * File: TokenGate.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Portal de emissão direta de tokens JWT e validação de identidade no console e na rota /obter-token.
 * Version: 1.0.0
 * Created: 2026-11-24
 * Modified: 2026-11-24
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  Globe,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import {
  DEFAULT_OAUTH_SCOPES,
  ExecutionEnvironment,
  getIdentityProviderFullName,
  getIdentityProviderProtocolLabel,
  MfaChallengeMethod,
  normalizeOAuthScopeToken,
  type PublicPlatformConfig,
  sanitizeOAuthScopes,
  SigningAlgorithm,
  sortIdentityProviders,
} from '../domains/Identity';
import { useLocale } from '../hooks/UseLocale';
import { AuthGateTrailer } from './AuthGateTrailer';
import { InfoTooltip } from './InfoTooltip';
import { BrandHeader } from './BrandHeader';
import { LanguageToggle } from './LanguageToggle';
import { ThemeToggle, ThemeTooltipAlign } from './ThemeToggle';
import { VersionBadge } from './VersionBadge';

enum TokenCopyField {
  JWT = 'jwt',
  JSON = 'json',
  URL = 'url',
}

interface PublicSystemItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  clientId: string;
  redirectUris: string[];
  jwtTtlSeconds: number;
  signingAlg: string;
  requireMfa: boolean;
  allowedMfaMethods: string[];
  allowedIdps: string[];
  edgeCacheTtl: number;
}

interface PublicIdpItem {
  id: string;
  name: string;
  full_name?: string;
  provider_type: string;
  simulation_mode: number;
}

interface MfaPendingState {
  mfaToken: string;
  availableMethods: string[];
  preferredMethod: string;
  phoneMasked: string | null;
  systemName: string;
}

interface IssuedTokenResult {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  expiresAt: string;
  scope?: string;
  system: {
    id: string;
    name: string;
    slug: string;
    signingAlg?: string;
  };
  user: {
    id: string;
    email: string;
    displayName: string;
    roles: string[];
    permissions: string[];
    claims: Record<string, unknown>;
  };
  decoded?: {
    validSignature: boolean;
    header: Record<string, unknown>;
    payload: Record<string, unknown>;
    secondsRemaining: number;
  } | null;
}

interface BootstrapParams {
  system?: string;
  redirectUri?: string;
  state?: string;
  scope?: string;
}

interface ScopeOptionItem {
  name: string;
  enabled: boolean;
}

const TOKEN_SCOPES_STORAGE_KEY = 'idp_token_default_scopes_v1';

function buildDefaultScopeItems(): ScopeOptionItem[] {
  return DEFAULT_OAUTH_SCOPES.map((name) => ({ name, enabled: true }));
}

function loadInitialScopeItems(urlScope?: string): ScopeOptionItem[] {
  let savedItems: ScopeOptionItem[] = [];
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(TOKEN_SCOPES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          const seen = new Set<string>();
          for (const entry of parsed) {
            if (
              entry &&
              typeof entry === 'object' &&
              typeof (entry as { name?: unknown }).name === 'string'
            ) {
              const normalized = normalizeOAuthScopeToken((entry as { name: string }).name);
              if (normalized && !seen.has(normalized)) {
                seen.add(normalized);
                savedItems.push({
                  name: normalized,
                  enabled: Boolean((entry as { enabled?: unknown }).enabled),
                });
              }
            }
          }
        }
      }
    } catch {
      savedItems = [];
    }
  }

  const baseItems = savedItems.length > 0 ? savedItems : buildDefaultScopeItems();

  if (urlScope && urlScope.trim()) {
    const requested = sanitizeOAuthScopes(urlScope, []);
    if (requested.length > 0) {
      const requestedSet = new Set(requested);
      const merged = baseItems.map((item) => ({
        ...item,
        enabled: requestedSet.has(item.name),
      }));
      const existingNames = new Set(merged.map((item) => item.name));
      for (const reqName of requested) {
        if (!existingNames.has(reqName)) {
          merged.push({ name: reqName, enabled: true });
        }
      }
      return merged;
    }
  }

  return baseItems;
}

interface TokenGateProps {
  standalone?: boolean;
  onNotify?: (msg: string) => void;
}

const QUICK_ACCOUNTS = [
  {
    id: 'admin',
    labelKey: 'login.roleAdmin' as const,
    displayName: 'Osvandir Junior',
    loginIdentifier: 'administrator',
    email: 'administrator@smarttarget.com.br',
    password: 'Vektor@2026!',
  },
  {
    id: 'clara',
    labelKey: 'login.roleOperator' as const,
    displayName: 'Clara Silva',
    loginIdentifier: 'operator',
    email: 'operator@smarttarget.com.br',
    password: 'Clara@2026!',
  },
] as const;

function readInitialRequestParams(): BootstrapParams {
  let postBootstrap: BootstrapParams = {};
  if (typeof document !== 'undefined') {
    const el =
      document.getElementById('idp-token-portal-bootstrap') ??
      document.getElementById('isg-token-portal-bootstrap');
    if (el?.textContent) {
      try {
        postBootstrap = JSON.parse(el.textContent) as BootstrapParams;
      } catch {
        postBootstrap = {};
      }
    }
  }

  let querySystem = '';
  let queryRedirect = '';
  let queryState = '';
  let queryScope = '';
  if (typeof window !== 'undefined') {
    const sp = new URLSearchParams(window.location.search);
    querySystem = (
      sp.get('sistema') ||
      sp.get('system') ||
      sp.get('systemSlug') ||
      sp.get('system_slug') ||
      sp.get('clientId') ||
      sp.get('client_id') ||
      ''
    ).trim();
    queryRedirect = (sp.get('redirectUri') || sp.get('redirect_uri') || sp.get('callbackUrl') || '').trim();
    queryState = (sp.get('state') || '').trim();
    queryScope = (sp.get('scope') || '').trim();
  }

  return {
    system: (postBootstrap.system || querySystem || '').trim() || undefined,
    redirectUri: (postBootstrap.redirectUri || queryRedirect || '').trim() || undefined,
    state: (postBootstrap.state || queryState || '').trim() || undefined,
    scope: (postBootstrap.scope || queryScope || '').trim() || undefined,
  };
}

export const TokenGate: React.FC<TokenGateProps> = ({ standalone = false, onNotify }) => {
  const { locale, t, formatEnvironment } = useLocale();
  const initialParams = useMemo(() => readInitialRequestParams(), []);
  const lockedSystemParam = standalone ? initialParams.system || '' : initialParams.system || '';
  const hasLockedSystem = Boolean(lockedSystemParam);

  const [systems, setSystems] = useState<PublicSystemItem[]>([]);
  const [idps, setIdps] = useState<PublicIdpItem[]>([]);
  const [systemsLoaded, setSystemsLoaded] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState('');
  const [platformName, setPlatformName] = useState('Identity Authority');
  const [platformVersion, setPlatformVersion] = useState<PublicPlatformConfig['version']>();
  const [companyName, setCompanyName] = useState('Smart Target');
  const [copyrightYear, setCopyrightYear] = useState('2026');
  const [executionEnvironment, setExecutionEnvironment] = useState<ExecutionEnvironment | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaPending, setMfaPending] = useState<MfaPendingState | null>(null);
  const [mfaMethod, setMfaMethod] = useState<MfaChallengeMethod>(MfaChallengeMethod.TOTP);
  const [mfaCode, setMfaCode] = useState('');
  const [smsPreview, setSmsPreview] = useState<string | null>(null);

  const [idpModal, setIdpModal] = useState<{ providerType: string; name: string } | null>(null);
  const [idpEmail, setIdpEmail] = useState('');
  const [idpName, setIdpName] = useState(() => t('login.federatedDefaultName'));
  const [scopeItems, setScopeItems] = useState<ScopeOptionItem[]>(() =>
    loadInitialScopeItems(initialParams.scope)
  );
  const [customScopeInput, setCustomScopeInput] = useState('');
  const [scopeInputError, setScopeInputError] = useState<string | null>(null);

  const [issuedResult, setIssuedResult] = useState<IssuedTokenResult | null>(null);
  const [copiedField, setCopiedField] = useState<TokenCopyField | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [systemDropdownOpen, setSystemDropdownOpen] = useState(false);
  const systemComboRef = useRef<HTMLDivElement>(null);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const userComboRef = useRef<HTMLDivElement>(null);
  const userInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const suppressFocusOpenRef = useRef(false);
  const selectedSlugRef = useRef(selectedSlug);
  const selectedScopeRef = useRef('');
  const finalizeTokenResultRef = useRef<(data: IssuedTokenResult) => Promise<void>>(async () => {});

  // Embedded helper state for testing autonomous GET / POST launches
  const [testSystemSlug, setTestSystemSlug] = useState('secure-identity');

  const enabledScopes = useMemo(
    () => scopeItems.filter((item) => item.enabled).map((item) => item.name),
    [scopeItems]
  );
  const selectedScopeString = useMemo(() => enabledScopes.join(' '), [enabledScopes]);
  const isDefaultScopeList = useMemo(
    () =>
      scopeItems.length === DEFAULT_OAUTH_SCOPES.length &&
      DEFAULT_OAUTH_SCOPES.every((name, idx) => scopeItems[idx]?.name === name && scopeItems[idx]?.enabled),
    [scopeItems]
  );

  useEffect(() => {
    selectedSlugRef.current = selectedSlug;
  }, [selectedSlug]);

  useEffect(() => {
    selectedScopeRef.current = selectedScopeString;
  }, [selectedScopeString]);

  useEffect(() => {
    if (typeof window === 'undefined' || initialParams.scope) return;
    try {
      window.localStorage.setItem(TOKEN_SCOPES_STORAGE_KEY, JSON.stringify(scopeItems));
    } catch {
      // Ignore storage quota or restricted browsing errors
    }
  }, [scopeItems, initialParams.scope]);

  useEffect(() => {
    const handleClickOutside = (ev: MouseEvent) => {
      if (systemComboRef.current && !systemComboRef.current.contains(ev.target as Node)) {
        setSystemDropdownOpen(false);
      }
      if (userComboRef.current && !userComboRef.current.contains(ev.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    fetch('/api/public/systems')
      .then((r) => r.json())
      .then((data: {
        platformConfig?: PublicPlatformConfig;
        systems?: PublicSystemItem[];
        identityProviders?: PublicIdpItem[];
      }) => {
        const loadedSystems = data.systems || [];
        setSystemsLoaded(true);
        setIdps(data.identityProviders || []);
        if (lockedSystemParam) {
          const needle = lockedSystemParam.toLowerCase();
          const matched = loadedSystems.find(
            (s) =>
              s.slug.toLowerCase() === needle ||
              s.id.toLowerCase() === needle ||
              s.clientId.toLowerCase() === needle ||
              s.name.toLowerCase() === needle
          );
          setSystems(matched ? [matched] : []);
          setSelectedSlug(matched ? matched.slug : '');
        } else {
          setSystems(loadedSystems);
          if (loadedSystems.length > 0) {
            setSelectedSlug((curr) =>
              loadedSystems.some((s) => s.slug === curr) ? curr : loadedSystems[0].slug
            );
            setTestSystemSlug(loadedSystems[0].slug);
          }
        }

        const cfg = data.platformConfig;
        const env: ExecutionEnvironment =
          cfg?.executionEnvironment ?? ExecutionEnvironment.DEVELOPMENT;
        setExecutionEnvironment(env);
        if (cfg?.platformName) {
          setPlatformName(cfg.platformName);
        }
        if (cfg?.version) {
          setPlatformVersion(cfg.version);
        }
        if (cfg?.companyName) {
          setCompanyName(cfg.companyName);
        }
        if (cfg?.copyrightYear) {
          setCopyrightYear(cfg.copyrightYear);
        }
        if (env === ExecutionEnvironment.DEVELOPMENT) {
          setEmail((curr) => curr || QUICK_ACCOUNTS[0].loginIdentifier);
          setPassword((curr) => curr || 'Vektor@2026!');
          setIdpEmail((curr) => curr || 'administrator@smarttarget.com.br');
        }
      })
      .catch(() => {
        setSystemsLoaded(true);
        setExecutionEnvironment(ExecutionEnvironment.DEVELOPMENT);
      });
  }, [lockedSystemParam]);

  useEffect(() => {
    const handlePopupMessage = async (ev: MessageEvent) => {
      const origin = ev.origin || '';
      if (
        origin !== window.location.origin &&
        !origin.endsWith('.run.app') &&
        !origin.includes('localhost')
      ) {
        return;
      }
      if (ev.data?.type === 'IDP_OAUTH_ERROR') {
        setError(ev.data.error || 'Falha na autenticação externa.');
        return;
      }
      if (ev.data?.type === 'IDP_OAUTH_CALLBACK' && ev.data?.ticket) {
        const targetSlug = selectedSlugRef.current;
        if (!targetSlug) {
          setError('Selecione ou informe um sistema ativo válido.');
          return;
        }
        setLoading(true);
        setError(null);
        try {
          const res = await fetch('/api/auth/idp/complete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ticket: ev.data.ticket,
              systemSlug: targetSlug,
              scope: selectedScopeRef.current,
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Falha ao concluir autenticação externa.');

          if (data.requiresMfa) {
            setMfaPending({
              mfaToken: data.mfaToken,
              availableMethods: data.availableMethods,
              preferredMethod: data.preferredMethod,
              phoneMasked: data.phoneMasked,
              systemName: data.system?.name || targetSlug,
            });
            const pref = data.preferredMethod;
            setMfaMethod(
              pref === MfaChallengeMethod.SMS ||
                pref === MfaChallengeMethod.TOTP ||
                pref === MfaChallengeMethod.BACKUP_CODE
                ? pref
                : MfaChallengeMethod.TOTP
            );
            return;
          }

          await finalizeTokenResultRef.current({
            accessToken: data.accessToken,
            tokenType: data.tokenType || 'Bearer',
            expiresIn: data.expiresIn,
            expiresAt: data.expiresAt,
            scope: data.scope,
            system: data.system,
            user: data.user,
          });
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Erro ao concluir autenticação externa.');
        } finally {
          setLoading(false);
        }
      }
    };
    const onMessage = (ev: MessageEvent) => {
      void handlePopupMessage(ev);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const currentSystem = useMemo(
    () => systems.find((s) => s.slug === selectedSlug) || null,
    [systems, selectedSlug]
  );

  const availableIdps = useMemo(
    () =>
      sortIdentityProviders(
        idps.filter((idp) => !currentSystem || currentSystem.allowedIdps.includes(idp.provider_type))
      ),
    [idps, currentSystem]
  );

  const lockedSystemInvalid = hasLockedSystem && systemsLoaded && !currentSystem;

  const findMatchedQuickAccount = (value: string) => {
    const needle = value.trim().toLowerCase();
    if (!needle) return undefined;
    return QUICK_ACCOUNTS.find(
      (acc) =>
        acc.email.toLowerCase() === needle ||
        acc.loginIdentifier.toLowerCase() === needle
    );
  };

  const matchedQuickAccount = findMatchedQuickAccount(email);
  const isQuickAccount = Boolean(matchedQuickAccount);

  const handleSelectQuickAccount = (acc: (typeof QUICK_ACCOUNTS)[number]) => {
    setMfaPending(null);
    setError(null);
    setEmail(acc.loginIdentifier);
    setPassword(acc.password);
    setUserDropdownOpen(false);
  };

  const handleEmailInputChange = (nextValue: string) => {
    const nextMatched = findMatchedQuickAccount(nextValue);
    setEmail(nextValue);
    setUserDropdownOpen(false);
    if (nextMatched) {
      setPassword(nextMatched.password);
    } else if (!nextValue.trim() || isQuickAccount) {
      setPassword('');
      if (passwordInputRef.current) {
        passwordInputRef.current.value = '';
      }
    }
  };

  const handleSwitchToManualEntry = () => {
    suppressFocusOpenRef.current = true;
    setEmail('');
    setPassword('');
    if (passwordInputRef.current) {
      passwordInputRef.current.value = '';
    }
    setError(null);
    setUserDropdownOpen(false);
    window.setTimeout(() => {
      userInputRef.current?.focus();
      window.setTimeout(() => {
        suppressFocusOpenRef.current = false;
      }, 50);
    }, 0);
  };

  const persistScopeItems = (next: ScopeOptionItem[]) => {
    setScopeItems(next);
    if (typeof window !== 'undefined' && initialParams.scope) {
      try {
        window.localStorage.setItem(TOKEN_SCOPES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
    }
  };

  const getScopeDescription = (scopeName: string): string => {
    switch (scopeName) {
      case 'openid':
        return t('token.scopeDescOpenid');
      case 'profile':
        return t('token.scopeDescProfile');
      case 'email':
        return t('token.scopeDescEmail');
      case 'offline_access':
        return t('token.scopeDescOfflineAccess');
      default:
        return t('token.scopeDescCustom');
    }
  };

  const handleToggleScope = (scopeName: string) => {
    persistScopeItems(
      scopeItems.map((item) =>
        item.name === scopeName ? { ...item, enabled: !item.enabled } : item
      )
    );
    setScopeInputError(null);
  };

  const handleAddCustomScope = () => {
    const raw = customScopeInput.trim();
    if (!raw) return;
    const normalized = normalizeOAuthScopeToken(raw);
    if (!normalized) {
      setScopeInputError(t('token.scopesInvalidErr'));
      return;
    }
    const existing = scopeItems.find((item) => item.name === normalized);
    if (existing) {
      if (!existing.enabled) {
        persistScopeItems(
          scopeItems.map((item) =>
            item.name === normalized ? { ...item, enabled: true } : item
          )
        );
        setCustomScopeInput('');
        setScopeInputError(null);
      } else {
        setScopeInputError(t('token.scopesDuplicateErr'));
      }
      return;
    }
    persistScopeItems([...scopeItems, { name: normalized, enabled: true }]);
    setCustomScopeInput('');
    setScopeInputError(null);
  };

  const handleRemoveScope = (scopeName: string) => {
    persistScopeItems(scopeItems.filter((item) => item.name !== scopeName));
    setScopeInputError(null);
  };

  const handleResetDefaultScopes = () => {
    persistScopeItems(buildDefaultScopeItems());
    setCustomScopeInput('');
    setScopeInputError(null);
  };

  const finalizeTokenResult = async (data: IssuedTokenResult) => {
    let decoded: IssuedTokenResult['decoded'] = null;
    try {
      const decRes = await fetch('/api/auth/decode-jwt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: data.accessToken }),
      });
      if (decRes.ok) {
        decoded = await decRes.json();
      }
    } catch {
      decoded = null;
    }

    const result: IssuedTokenResult = {
      ...data,
      decoded,
    };
    setIssuedResult(result);
    setMfaPending(null);
    setMfaCode('');
    onNotify?.(t('token.notifyIssued', { email: data.user.email, slug: data.system.slug }));
  };
  finalizeTokenResultRef.current = finalizeTokenResult;

  const handleTriggerIdp = async (idp: PublicIdpItem) => {
    if (lockedSystemInvalid || !selectedSlug) {
      setError(t('token.errSelectValidSystem'));
      return;
    }
    setError(null);
    try {
      const res = await fetch(
        `/api/auth/idp/${idp.provider_type}/url?systemSlug=${encodeURIComponent(selectedSlug)}`
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t('login.errIdpStart'));
      }
      if (data.simulation) {
        setIdpModal({ providerType: idp.provider_type, name: idp.name });
        return;
      }
      if (data.url) {
        const popup = window.open(data.url, 'secure_identity_gate_oauth', 'width=600,height=700');
        if (!popup) {
          setError(t('login.errPopupBlocked'));
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('login.errIdpStart'));
    }
  };

  const handleConfirmIdpSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idpModal) return;
    if (lockedSystemInvalid || !selectedSlug) {
      setError(t('token.errSelectValidSystem'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/idp/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerType: idpModal.providerType,
          externalEmail: idpEmail,
          externalName: idpName,
          systemSlug: selectedSlug,
          scope: selectedScopeString,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('login.errFederation'));
      setIdpModal(null);

      if (data.requiresMfa) {
        setMfaPending({
          mfaToken: data.mfaToken,
          availableMethods: data.availableMethods,
          preferredMethod: data.preferredMethod,
          phoneMasked: data.phoneMasked,
          systemName: data.system?.name || selectedSlug,
        });
        const pref = data.preferredMethod;
        setMfaMethod(
          pref === MfaChallengeMethod.SMS ||
            pref === MfaChallengeMethod.TOTP ||
            pref === MfaChallengeMethod.BACKUP_CODE
            ? pref
            : MfaChallengeMethod.TOTP
        );
        return;
      }

      await finalizeTokenResult({
        accessToken: data.accessToken,
        tokenType: data.tokenType || 'Bearer',
        expiresIn: data.expiresIn,
        expiresAt: data.expiresAt,
        scope: data.scope,
        system: data.system,
        user: data.user,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('login.errFederation'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockedSystemInvalid || !selectedSlug) {
      setError(t('token.errSelectValidSystem'));
      return;
    }
    if (enabledScopes.length === 0) {
      setError(t('token.scopesEmptyHint'));
      return;
    }
    setLoading(true);
    setError(null);
    setSmsPreview(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          systemSlug: selectedSlug,
          isTestAccount: isQuickAccount,
          scope: selectedScopeString,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t('login.errAuthFailed'));
      }

      if (data.requiresMfa) {
        setMfaPending({
          mfaToken: data.mfaToken,
          availableMethods: data.availableMethods,
          preferredMethod: data.preferredMethod,
          phoneMasked: data.phoneMasked,
          systemName: data.system?.name || selectedSlug,
        });
        const pref = data.preferredMethod;
        setMfaMethod(
          pref === MfaChallengeMethod.SMS ||
            pref === MfaChallengeMethod.TOTP ||
            pref === MfaChallengeMethod.BACKUP_CODE
            ? pref
            : MfaChallengeMethod.TOTP
        );
        return;
      }

      await finalizeTokenResult({
        accessToken: data.accessToken,
        tokenType: data.tokenType || 'Bearer',
        expiresIn: data.expiresIn,
        expiresAt: data.expiresAt,
        scope: data.scope,
        system: data.system,
        user: data.user,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('login.errUnexpected'));
    } finally {
      setLoading(false);
    }
  };

  const handleSendSmsOtp = async () => {
    if (!mfaPending) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/mfa/send-sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mfaToken: mfaPending.mfaToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('login.errSmsSend'));
      setSmsPreview(data.sandboxCodePreview || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('login.errSmsSend'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaPending) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/mfa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mfaToken: mfaPending.mfaToken,
          method: mfaMethod,
          code: mfaCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('login.errMfaInvalid'));

      await finalizeTokenResult({
        accessToken: data.accessToken,
        tokenType: data.tokenType || 'Bearer',
        expiresIn: data.expiresIn,
        expiresAt: data.expiresAt,
        scope: data.scope,
        system: data.system,
        user: data.user,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('login.errMfaVerify'));
    } finally {
      setLoading(false);
    }
  };

  const copyText = async (text: string, field: TokenCopyField) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((curr) => (curr === field ? null : curr));
      }, 2000);
    } catch {
      onNotify?.(t('token.errClipboard'));
    }
  };

  const authorizedRedirectUri = useMemo(() => {
    if (!initialParams.redirectUri || !currentSystem) return null;
    if (currentSystem.redirectUris.includes(initialParams.redirectUri)) {
      return initialParams.redirectUri;
    }
    return null;
  }, [initialParams.redirectUri, currentSystem]);

  const handleDeliverCallback = () => {
    if (!issuedResult || !authorizedRedirectUri) return;
    const hashParams = new URLSearchParams({
      access_token: issuedResult.accessToken,
      token_type: issuedResult.tokenType,
      expires_in: String(issuedResult.expiresIn),
    });
    if (issuedResult.scope) {
      hashParams.set('scope', issuedResult.scope);
    }
    if (initialParams.state) {
      hashParams.set('state', initialParams.state);
    }
    window.location.href = `${authorizedRedirectUri}#${hashParams.toString()}`;
  };

  const jsonReturnPayload = issuedResult
    ? JSON.stringify(
        {
          access_token: issuedResult.accessToken,
          token_type: issuedResult.tokenType,
          expires_in: issuedResult.expiresIn,
          expires_at: issuedResult.expiresAt,
          ...(issuedResult.scope ? { scope: issuedResult.scope } : {}),
          system: issuedResult.system,
          user: issuedResult.user,
          ...(initialParams.state ? { state: initialParams.state } : {}),
        },
        null,
        2
      )
    : '';

  const readonlySystemText = currentSystem ? currentSystem.name : lockedSystemParam;

  const authCard = (
    <div className="w-full bg-[#111827] border border-slate-800/90 rounded-lg p-6 sm:p-7 space-y-6">
      {issuedResult ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-800/80">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{t('token.issuedSuccess')}</span>
              </div>
              <h2 className="font-display text-xl font-semibold text-white">
                {issuedResult.system.name} ({issuedResult.system.slug})
              </h2>
              <p className="text-xs text-slate-400">
                {t('token.authenticatedAs')} <span className="font-mono text-slate-200">{issuedResult.user.email}</span> ·{' '}
                {t('token.expiresAt')}{' '}
                <span className="font-mono tabular-nums text-slate-200">
                  {new Date(issuedResult.expiresAt).toLocaleString(locale)}
                </span>
              </p>
              {issuedResult.scope && (
                <p className="text-[11px] text-slate-400">
                  {t('token.scopeClaimLabel')}:{' '}
                  <span className="font-mono text-slate-200 break-all">{issuedResult.scope}</span>
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setIssuedResult(null);
                setError(null);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t('token.generateNew')}</span>
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-300">{t('token.accessTokenLabel')}</label>
              <div className="flex items-center gap-2">
                {issuedResult.decoded && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-mono ${
                      issuedResult.decoded.validSignature
                        ? 'bg-emerald-950/60 border-emerald-800/60 text-emerald-300'
                        : 'bg-red-950/60 border-red-800/60 text-red-300'
                    }`}
                  >
                    <ShieldCheck className="w-3 h-3" />
                    <span>
                      {issuedResult.decoded.validSignature ? t('token.validSignature') : t('token.invalidSignature')} ·{' '}
                      {String(issuedResult.decoded.header.alg || issuedResult.system.signingAlg || SigningAlgorithm.RS256)}
                    </span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void copyText(issuedResult.accessToken, TokenCopyField.JWT)}
                  className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded transition-colors"
                >
                  {copiedField === TokenCopyField.JWT ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedField === TokenCopyField.JWT ? t('token.jwtCopied') : t('token.copyJwt')}</span>
                </button>
              </div>
            </div>
            <textarea
              readOnly
              rows={4}
              value={issuedResult.accessToken}
              aria-label={t('token.accessTokenAria')}
              className="w-full bg-[#090D16] border border-slate-800 rounded-md p-3 text-xs font-mono text-emerald-300 break-all focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#090D16] border border-slate-800 rounded-md overflow-hidden">
              <div className="px-3 py-2 border-b border-slate-800/80 flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span>{t('token.decodedClaims')}</span>
                <span className="tabular-nums text-slate-500">TTL {issuedResult.expiresIn}s</span>
              </div>
              <pre className="p-3 text-[11px] font-mono text-slate-200 overflow-x-auto max-h-64 overflow-y-auto">
                {JSON.stringify(issuedResult.decoded?.payload ?? issuedResult.user, null, 2)}
              </pre>
            </div>

            <div className="bg-[#090D16] border border-slate-800 rounded-md overflow-hidden">
              <div className="px-3 py-2 border-b border-slate-800/80 flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span>{t('token.jsonReturn')}</span>
                <button
                  type="button"
                  onClick={() => void copyText(jsonReturnPayload, TokenCopyField.JSON)}
                  className="inline-flex items-center gap-1 text-[#F6821F] hover:text-[#ff983f]"
                >
                  {copiedField === TokenCopyField.JSON ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedField === TokenCopyField.JSON ? t('token.copied') : t('token.copyJson')}</span>
                </button>
              </div>
              <pre className="p-3 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-64 overflow-y-auto">
                {jsonReturnPayload}
              </pre>
            </div>
          </div>

          {authorizedRedirectUri && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-md bg-[#090D16] border border-slate-800">
              <div className="min-w-0">
                <div className="text-xs font-medium text-white">{t('token.callbackDetected')}</div>
                <div className="text-[11px] font-mono text-slate-400 truncate">{authorizedRedirectUri}</div>
              </div>
              <button
                type="button"
                onClick={handleDeliverCallback}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t('token.returnTokenToApp')}</span>
              </button>
            </div>
          )}
        </div>
      ) : !mfaPending ? (
        <>
          <div className="space-y-1.5 pb-4 border-b border-slate-800/80">
            <div className="flex items-center gap-2 text-xs font-medium text-[#F6821F]">
              <KeyRound className="w-3.5 h-3.5" />
              <span>{t('token.cardKicker')}</span>
            </div>
            <h2 className="font-display text-xl font-semibold text-white">
              {t('token.cardTitle')}
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              {hasLockedSystem ? t('token.cardSubtitleLocked') : t('token.cardSubtitleSelect')}
            </p>
          </div>

          <form onSubmit={handleSubmitCredentials} autoComplete="off" className="space-y-4">
            <div ref={systemComboRef} className="relative">
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="token-system-field" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <span>{t('token.systemLabel')}</span>
                  <InfoTooltip text={t('token.systemTooltip')} />
                </label>
                {hasLockedSystem && (
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Lock className="w-3 h-3 text-[#F6821F]" />
                    <span>{t('token.systemLocked')}</span>
                  </span>
                )}
              </div>

              <button
                id="token-system-field"
                type="button"
                role="combobox"
                disabled={hasLockedSystem}
                aria-disabled={hasLockedSystem}
                aria-expanded={!hasLockedSystem && systemDropdownOpen}
                aria-haspopup="listbox"
                aria-controls="token-system-listbox"
                onClick={() => {
                  if (!hasLockedSystem) setSystemDropdownOpen((prev) => !prev);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setSystemDropdownOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 border rounded-md px-3.5 py-2.5 text-sm text-left transition-colors focus:outline-none ${
                  hasLockedSystem
                    ? 'bg-[#090D16]/60 border-slate-800 text-slate-300 cursor-not-allowed opacity-75'
                    : 'bg-[#090D16] border-slate-700/80 hover:border-slate-600 text-slate-100 focus:border-[#F6821F]'
                }`}
              >
                <span className="truncate">
                  {currentSystem
                    ? currentSystem.name
                    : hasLockedSystem && !systemsLoaded
                      ? t('token.loadingSystem')
                      : hasLockedSystem
                        ? lockedSystemParam
                        : t('token.selectSystem')}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                    !hasLockedSystem && systemDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {!hasLockedSystem && systemDropdownOpen && (
                <div
                  id="token-system-listbox"
                  role="listbox"
                  aria-labelledby="token-system-field"
                  className="absolute z-30 left-0 right-0 mt-1.5 bg-[#090D16] border border-slate-700/90 rounded-md shadow-xl overflow-hidden max-h-60 overflow-y-auto divide-y divide-slate-800/60"
                >
                  {systems.map((sys) => {
                    const isSelected = sys.slug === selectedSlug;
                    return (
                      <button
                        key={sys.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setSelectedSlug(sys.slug);
                          setError(null);
                          setSystemDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 text-left transition-colors ${
                          isSelected
                            ? 'bg-[#F6821F]/15 text-white'
                            : 'hover:bg-[#F6821F]/[0.07] text-slate-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-white truncate">{sys.name}</div>
                          <div className="text-[11px] font-mono text-[#F6821F] truncate">{sys.slug}</div>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#F6821F] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {lockedSystemInvalid && (
              <div className="flex items-start gap-2.5 p-3 rounded-md bg-amber-950/40 border border-amber-700/60 text-xs text-amber-200">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  {t('token.lockedSystemInvalidPre')} <strong className="font-mono">{lockedSystemParam}</strong>{' '}
                  {t('token.lockedSystemInvalidPost')}
                </span>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2.5 p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-200">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div ref={userComboRef} className="relative">
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="token-user-input" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <span>{t('login.userLabel')}</span>
                  <InfoTooltip text={t('login.userTooltip')} />
                </label>
                {isQuickAccount && matchedQuickAccount && (
                  <span className="text-[11px] text-[#F6821F] font-medium">{t(matchedQuickAccount.labelKey)}</span>
                )}
              </div>
              <div className="relative flex items-center">
                <input
                  ref={userInputRef}
                  id="token-user-input"
                  type="text"
                  required
                  autoComplete="off"
                  role="combobox"
                  aria-expanded={userDropdownOpen}
                  aria-autocomplete="list"
                  value={email}
                  onChange={(e) => handleEmailInputChange(e.target.value)}
                  onFocus={() => {
                    if (suppressFocusOpenRef.current) {
                      suppressFocusOpenRef.current = false;
                      return;
                    }
                    setUserDropdownOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setUserDropdownOpen(false);
                  }}
                  placeholder={t('login.userPlaceholder')}
                  className="w-full bg-[#090D16] border border-slate-700/80 rounded-md pl-3.5 pr-16 py-2.5 text-sm text-white focus:outline-none focus:border-[#F6821F]"
                />
                <div className="absolute right-2 flex items-center gap-1">
                  {email && (
                    <button
                      type="button"
                      onClick={handleSwitchToManualEntry}
                      title={t('login.clearManual')}
                      className="p-1 text-slate-400 hover:text-slate-200 rounded transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setUserDropdownOpen((prev) => !prev)}
                    aria-label={t('login.openUserOptions')}
                    className="p-1 text-slate-400 hover:text-white rounded transition-colors"
                  >
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${userDropdownOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                </div>
              </div>

              {userDropdownOpen && (
                <div className="absolute z-30 left-0 right-0 mt-1.5 bg-[#090D16] border border-slate-700/90 rounded-md shadow-xl overflow-hidden max-h-80 overflow-y-auto">
                  {availableIdps.length > 0 && (
                    <>
                      <div className="px-3 py-1 text-[11px] font-bold text-[#F6821F] bg-slate-800/80 border-b border-slate-700/80">
                        {t('login.idpHeader')}
                      </div>
                      <div className="divide-y divide-slate-800/60">
                        {availableIdps.map((idp) => {
                          const fullName = idp.full_name || getIdentityProviderFullName(idp.provider_type, idp.name);
                          const protocolLabel = getIdentityProviderProtocolLabel(idp.provider_type);
                          const isSimulated = Boolean(idp.simulation_mode);
                          const statusLabel = isSimulated ? t('idp.statusSimulated') : t('idp.statusEnabled');
                          return (
                            <button
                              key={idp.id}
                              type="button"
                              title={
                                isSimulated
                                  ? t('login.idpSimulated', { name: fullName })
                                  : t('login.idpProduction', { name: fullName })
                              }
                              onClick={() => {
                                setUserDropdownOpen(false);
                                void handleTriggerIdp(idp);
                              }}
                              className="w-full flex items-start gap-2.5 px-3 py-1 text-left text-slate-200 hover:bg-[#F6821F]/[0.07] transition-colors"
                            >
                              <Globe
                                className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                  isSimulated ? 'text-blue-400' : 'text-emerald-400'
                                }`}
                              />
                              <div className="min-w-0 leading-tight">
                                <div className="text-xs font-bold text-white leading-tight truncate">{idp.name}</div>
                                <div className="text-[11px] text-slate-400 leading-tight truncate">{protocolLabel}</div>
                                <div
                                  className={`text-[10px] font-medium leading-tight truncate ${
                                    isSimulated ? 'text-blue-400' : 'text-emerald-400'
                                  }`}
                                >
                                  {statusLabel}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}

                  <div
                    className={`px-3 py-1 text-[11px] font-bold text-[#F6821F] bg-slate-800/80 border-b border-slate-700/80 ${
                      availableIdps.length > 0 ? 'border-t border-slate-700/80' : ''
                    }`}
                  >
                    {t('login.testAccounts')}
                  </div>
                  <div className="divide-y divide-slate-800/60">
                    {QUICK_ACCOUNTS.map((acc) => {
                      const isSelected = matchedQuickAccount?.id === acc.id;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => handleSelectQuickAccount(acc)}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-1 text-left transition-colors ${
                            isSelected
                              ? 'bg-[#F6821F]/15 text-white'
                              : 'hover:bg-[#F6821F]/[0.07] text-slate-200'
                          }`}
                        >
                          <div className="min-w-0 leading-tight">
                            <div className="text-xs font-bold text-white leading-tight truncate">
                              {acc.displayName}
                            </div>
                            <div className="text-[11px] text-slate-400 leading-tight truncate">
                              {acc.loginIdentifier}
                            </div>
                            <div className="text-[9px] font-['Courier_New',Courier,monospace] text-slate-500 leading-tight truncate">
                              {acc.email}
                            </div>
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 text-[#F6821F] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={handleSwitchToManualEntry}
                    className="w-full px-3 py-1 text-left text-[11px] font-bold text-[#F6821F] bg-slate-800/80 hover:text-[#ff983f] hover:bg-slate-700/80 border-t border-slate-700/80 transition-colors"
                  >
                    {t('login.enterCredentials')}
                  </button>
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="token-password-input" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <span>{t('login.passwordLabel')}</span>
                  <InfoTooltip text={t('login.passwordTooltip')} />
                </label>
                {isQuickAccount && (
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Lock className="w-3 h-3 text-slate-500" />
                    <span>{t('login.autoFilled')}</span>
                  </span>
                )}
              </div>
              <input
                ref={passwordInputRef}
                id="token-password-input"
                type="password"
                required
                autoComplete="new-password"
                readOnly={isQuickAccount}
                value={password}
                onChange={(e) => {
                  if (!isQuickAccount) setPassword(e.target.value);
                }}
                placeholder={t('login.passwordPlaceholder')}
                className={`w-full border rounded-md px-3.5 py-2.5 text-sm focus:outline-none ${
                  isQuickAccount
                    ? 'bg-[#090D16]/60 border-slate-800 text-slate-400 cursor-not-allowed'
                    : 'bg-[#090D16] border-slate-700/80 text-white focus:border-[#F6821F]'
                }`}
              />
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="token-custom-scope-input"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300"
                >
                  <span>{t('token.scopesLabel')}</span>
                  <InfoTooltip text={t('token.scopesTooltip')} />
                </label>
                <div className="flex items-center gap-2.5">
                  <span className="text-[11px] font-mono tabular-nums text-slate-500">
                    {t('token.scopesSelectedCount', { count: String(enabledScopes.length) })}
                  </span>
                  {!isDefaultScopeList && (
                    <button
                      type="button"
                      onClick={handleResetDefaultScopes}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F6821F] hover:text-[#ff983f] transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{t('token.scopesResetBtn')}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-[#090D16] border border-slate-700/80 rounded-md p-2.5 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {scopeItems.map((item) => (
                    <div
                      key={item.name}
                      title={getScopeDescription(item.name)}
                      className={`inline-flex items-center rounded border text-[11px] font-mono transition-colors ${
                        item.enabled
                          ? 'bg-[#F6821F]/15 border-[#F6821F]/60 text-white'
                          : 'bg-slate-900/60 border-slate-700/80 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={item.enabled}
                        onClick={() => handleToggleScope(item.name)}
                        className="inline-flex items-center gap-1.5 px-2 py-1 focus:outline-none"
                      >
                        <span
                          className={`w-3 h-3 rounded-[3px] border inline-flex items-center justify-center shrink-0 ${
                            item.enabled
                              ? 'bg-[#F6821F] border-[#F6821F] text-slate-950'
                              : 'border-slate-600 bg-transparent'
                          }`}
                        >
                          {item.enabled && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </span>
                        <span>{item.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveScope(item.name)}
                        aria-label={t('token.scopesRemoveAria', { scope: item.name })}
                        className={`pr-1.5 pl-0.5 py-1 transition-colors focus:outline-none ${
                          item.enabled
                            ? 'text-slate-300 hover:text-white'
                            : 'text-slate-500 hover:text-slate-300'
                        }`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-1.5 border-t border-slate-800/80">
                  <input
                    id="token-custom-scope-input"
                    type="text"
                    value={customScopeInput}
                    onChange={(e) => {
                      setCustomScopeInput(e.target.value);
                      if (scopeInputError) setScopeInputError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomScope();
                      }
                    }}
                    placeholder={t('token.scopesCustomPlaceholder')}
                    autoComplete="off"
                    className="flex-1 min-w-0 bg-transparent border border-slate-700/80 focus:border-[#F6821F] rounded px-2.5 py-1 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomScope}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-slate-200 rounded transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#F6821F]" />
                    <span>{t('token.scopesAddBtn')}</span>
                  </button>
                </div>

                {scopeInputError && (
                  <p className="text-[11px] text-amber-400">{scopeInputError}</p>
                )}
                {!scopeInputError && enabledScopes.length === 0 && (
                  <p className="text-[11px] text-amber-400">{t('token.scopesEmptyHint')}</p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || lockedSystemInvalid || !selectedSlug || enabledScopes.length === 0}
              className="w-full flex items-center justify-center gap-2 bg-[#F6821F] hover:bg-[#e27316] disabled:opacity-50 text-slate-950 font-semibold text-sm py-2.5 px-4 rounded-md transition-colors whitespace-nowrap"
            >
              <span>{loading ? t('login.authenticating') : t('login.authenticate')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <AuthGateTrailer
            system={currentSystem}
            fallbackSlug={selectedSlug || lockedSystemParam}
            executionEnvironment={executionEnvironment}
          />
        </>
      ) : (
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800/80">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-[#F6821F]">
                <Lock className="w-3.5 h-3.5" />
                <span>{t('token.mfaRequired')}</span>
              </div>
              <h2 className="font-display text-lg font-semibold text-white">
                {t('token.mfaConfirmFor', { system: mfaPending.systemName })}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setMfaPending(null);
                setMfaCode('');
                setError(null);
              }}
              className="text-xs text-slate-400 hover:text-white"
            >
              {t('login.back')}
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {mfaPending.availableMethods.map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => {
                  setMfaMethod(method as MfaChallengeMethod);
                  setError(null);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                  mfaMethod === method
                    ? 'bg-[#F6821F]/15 border-[#F6821F] text-white'
                    : 'bg-[#090D16] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {method === MfaChallengeMethod.TOTP ? 'TOTP' : method === MfaChallengeMethod.SMS ? t('login.mfaSmsBtn') : t('login.mfaBackupBtn')}
              </button>
            ))}
          </div>

          {mfaMethod === MfaChallengeMethod.SMS && (
            <div className="p-3 rounded-md bg-[#090D16] border border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-300 flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-[#F6821F]" />
                  <span>{t('token.smsTarget', { phone: mfaPending.phoneMasked || t('token.verifiedPhone') })}</span>
                </span>
                <button
                  type="button"
                  onClick={handleSendSmsOtp}
                  disabled={loading}
                  className="px-2.5 py-1 text-xs font-medium bg-[#111827] hover:bg-slate-800 border border-slate-700 text-white rounded"
                >
                  {t('token.sendSmsShort')}
                </button>
              </div>
              {smsPreview && (
                <div className="text-xs font-mono text-emerald-400">
                  {t('token.sandboxCode')} <strong>{smsPreview}</strong>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleVerifyMfa} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">{t('token.verificationCode')}</label>
              <input
                type="text"
                required
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder={mfaMethod === MfaChallengeMethod.BACKUP_CODE ? 'XXXX-XXXX' : '000000'}
                className="w-full bg-[#090D16] border border-slate-700/80 rounded-md px-3.5 py-2.5 text-center text-base font-mono tracking-widest text-white focus:outline-none focus:border-[#F6821F]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#F6821F] hover:bg-[#e27316] disabled:opacity-50 text-slate-950 font-semibold text-sm py-2.5 px-4 rounded-md transition-colors"
            >
              {loading ? t('token.validating') : t('token.validateMfaBtn')}
            </button>
          </form>
        </div>
      )}

      {idpModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  {t('login.idpModalTitle', { name: idpModal.name })}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {t('token.idpModalDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIdpModal(null)}
                className="text-xs text-slate-400 hover:text-white"
              >
                {t('login.close')}
              </button>
            </div>
            <form onSubmit={handleConfirmIdpSimulation} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">{t('login.idpEmailLabel')}</label>
                <input
                  type="email"
                  required
                  value={idpEmail}
                  onChange={(e) => setIdpEmail(e.target.value)}
                  placeholder="usuario@empresa.com"
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">{t('login.idpDisplayNameLabel')}</label>
                <input
                  type="text"
                  required
                  value={idpName}
                  onChange={(e) => setIdpName(e.target.value)}
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIdpModal(null)}
                  className="px-4 py-2 text-xs text-slate-300 hover:text-white rounded-md border border-slate-700"
                >
                  {t('login.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] text-slate-950 rounded-md"
                >
                  {t('login.completeFederated')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );

  if (standalone) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 flex flex-col justify-between transition-colors duration-150">
        <header className="sticky top-0 z-30 min-h-14 py-1.5 px-6 border-b border-slate-200 dark:border-slate-800/80 bg-white/95 dark:bg-[#090D16]/95 backdrop-blur flex items-center justify-between gap-6 shrink-0 transition-colors duration-150">
          <BrandHeader platformName={platformName} />
          <div className="flex items-center gap-2.5 sm:gap-3 text-xs text-slate-500 dark:text-slate-400">
            <LanguageToggle />
            <ThemeToggle tooltipAlign={ThemeTooltipAlign.RIGHT} />
            <a
              href="/"
              className="px-3 py-1.5 rounded-md bg-white hover:bg-slate-100 dark:bg-[#111827] dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
            >
              {t('token.iamConsole')}
            </a>
          </div>
        </header>

        <main className="w-full px-6 my-auto py-10">
          <div className="max-w-2xl w-full mx-auto">{authCard}</div>
        </main>

        <footer className="w-full px-6 py-4 border-t border-slate-200 dark:border-slate-800/60 flex items-center justify-between gap-4 text-xs text-slate-500">
          <VersionBadge version={platformVersion} />
          <span>© {copyrightYear}, {companyName}</span>
        </footer>
      </div>
    );
  }

  const getUrlWithSystem = selectedScopeString
    ? `/obter-token?sistema=${encodeURIComponent(testSystemSlug)}&scope=${encodeURIComponent(selectedScopeString)}`
    : `/obter-token?sistema=${encodeURIComponent(testSystemSlug)}`;

  return (
    <div className="w-full flex-1 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-semibold text-white">{t('token.pageTitle')}</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {t('token.pageSubtitlePrefix')}{' '}
            <span className="font-mono text-slate-300">/obter-token</span>.
          </p>
        </div>

        <a
          href="/obter-token"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#111827] hover:bg-slate-800 border border-slate-700/80 text-slate-200 rounded-md transition-colors whitespace-nowrap"
        >
          <ExternalLink className="w-3.5 h-3.5 text-[#F6821F]" />
          <span>{t('token.openStandalone')}</span>
        </a>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7 w-full flex flex-col [&>*]:flex-1">{authCard}</div>

        <aside className="xl:col-span-5 h-full bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-semibold text-white">{t('token.integrationTitle')}</h2>
            <span className="text-[11px] font-mono text-[#F6821F]">/obter-token</span>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            {t('token.integrationDescPrefix')} <span className="font-mono text-slate-200">sistema</span> ({t('token.integrationDescOr')}{' '}
            <span className="font-mono text-slate-200">system</span>) {t('token.integrationDescSuffix')}
          </p>

          <div>
            <label htmlFor="test-launch-system" className="block text-xs font-medium text-slate-300 mb-1.5">
              {t('token.testSystemLabel')}
            </label>
            <select
              id="test-launch-system"
              value={testSystemSlug}
              onChange={(e) => setTestSystemSlug(e.target.value)}
              className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white"
            >
              {systems.map((sys) => (
                <option key={sys.id} value={sys.slug}>
                  {sys.name} ({sys.slug})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>{t('token.viaGet')}</span>
              <button
                type="button"
                onClick={() => void copyText(`${window.location.origin}${getUrlWithSystem}`, TokenCopyField.URL)}
                className="text-[#F6821F] hover:text-[#ff983f] inline-flex items-center gap-1"
              >
                {copiedField === TokenCopyField.URL ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedField === TokenCopyField.URL ? t('token.copied') : t('token.copyUrl')}</span>
              </button>
            </div>
            <div className="p-2.5 rounded bg-[#090D16] border border-slate-800 text-[11px] font-mono text-slate-300 break-all">
              GET {getUrlWithSystem}
            </div>
            <a
              href={getUrlWithSystem}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#F6821F]" />
              <span>{t('token.openViaGet')}</span>
            </a>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <div className="text-[11px] font-mono text-slate-400">{t('token.viaPost')}</div>
            <pre className="p-2.5 rounded bg-[#090D16] border border-slate-800 text-[11px] font-mono text-slate-300 overflow-x-auto">
              {selectedScopeString
                ? `POST /obter-token\n{\n  "sistema": "${testSystemSlug}",\n  "scope": "${selectedScopeString}"\n}`
                : `POST /obter-token\n{\n  "sistema": "${testSystemSlug}"\n}`}
            </pre>
            <form method="POST" action="/obter-token" target="_blank">
              <input type="hidden" name="sistema" value={testSystemSlug} />
              {selectedScopeString && (
                <input type="hidden" name="scope" value={selectedScopeString} />
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md transition-colors"
              >
                <Send className="w-3.5 h-3.5 text-[#F6821F]" />
                <span>{t('token.openViaPost')}</span>
              </button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
};
