/**
 * File: LoginGate.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Portal de autenticação unificado com seleção de sistema, credenciais, desafio 2FA e provedores IdP.
 * Version: 1.0.0
 * Created: 2026-11-24
 * Modified: 2026-11-24
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useRef, useState } from 'react';
import { KeyRound, Smartphone, Lock, ArrowRight, Globe, AlertCircle, CheckCircle2, ChevronDown, X, Check } from 'lucide-react';
import {
  type AuthSessionState,
  ExecutionEnvironment,
  getIdentityProviderFullName,
  getIdentityProviderProtocolLabel,
  MfaChallengeMethod,
  type PublicPlatformConfig,
  sortIdentityProviders,
} from '../domains/Identity';
import { useLocale } from '../hooks/UseLocale';
import { AuthGateTrailer } from './AuthGateTrailer';
import { InfoTooltip } from './InfoTooltip';
import { BrandHeader } from './BrandHeader';
import { LanguageToggle } from './LanguageToggle';
import { ThemeToggle, ThemeTooltipAlign } from './ThemeToggle';
import { VersionBadge } from './VersionBadge';

interface PublicSystemItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  clientId: string;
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

interface LoginGateProps {
  onAuthenticated: (session: AuthSessionState) => void;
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

const LOGIN_SYSTEM_SLUG = 'secure-identity';

export const LoginGate: React.FC<LoginGateProps> = ({ onAuthenticated }) => {
  const { t, formatEnvironment } = useLocale();
  const [systems, setSystems] = useState<PublicSystemItem[]>([]);
  const [idps, setIdps] = useState<PublicIdpItem[]>([]);
  const selectedSlug = LOGIN_SYSTEM_SLUG;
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

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const userComboRef = useRef<HTMLDivElement>(null);
  const userInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const suppressFocusOpenRef = useRef(false);
  const selectedSlugRef = useRef(selectedSlug);
  const onAuthenticatedRef = useRef(onAuthenticated);

  useEffect(() => {
    selectedSlugRef.current = selectedSlug;
  }, [selectedSlug]);

  useEffect(() => {
    onAuthenticatedRef.current = onAuthenticated;
  }, [onAuthenticated]);

  useEffect(() => {
    const handleClickOutside = (ev: MouseEvent) => {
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
        setSystems(loadedSystems);
        setIdps(data.identityProviders || []);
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
        } else {
          setEmail('');
          setPassword('');
          setIdpEmail('');
        }
      })
      .catch(() => {
        setExecutionEnvironment(ExecutionEnvironment.DEVELOPMENT);
      });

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
        setLoading(true);
        setError(null);
        try {
          const res = await fetch('/api/auth/idp/complete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ticket: ev.data.ticket,
              systemSlug: selectedSlugRef.current,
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
              systemName: data.system?.name || selectedSlugRef.current,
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

          onAuthenticatedRef.current({
            token: data.accessToken,
            expiresAt: data.expiresAt,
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

  const currentSystem = systems.find((s) => s.slug === selectedSlug);
  const availableIdps = sortIdentityProviders(
    idps.filter((idp) => !currentSystem || currentSystem.allowedIdps.includes(idp.provider_type))
  );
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

  const handleSubmitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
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

      onAuthenticated({
        token: data.accessToken,
        expiresAt: data.expiresAt,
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

      onAuthenticated({
        token: data.accessToken,
        expiresAt: data.expiresAt,
        system: data.system,
        user: data.user,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('login.errMfaVerify'));
    } finally {
      setLoading(false);
    }
  };

  const handleTriggerIdp = async (idp: PublicIdpItem) => {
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
        return;
      }

      onAuthenticated({
        token: data.accessToken,
        expiresAt: data.expiresAt,
        system: data.system,
        user: data.user,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('login.errFederation'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 flex flex-col justify-between transition-colors duration-150">
      <header className="sticky top-0 z-30 min-h-14 py-1.5 px-6 border-b border-slate-200 dark:border-slate-800/80 bg-white/95 dark:bg-[#090D16]/95 backdrop-blur flex items-center justify-between gap-6 shrink-0 transition-colors duration-150">
        <BrandHeader platformName={platformName} />
        <div className="flex items-center gap-2.5 sm:gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="hidden sm:flex items-center gap-3">
            <span>{t('login.headerProtocols')}</span>
            <span aria-hidden="true">·</span>
            <span>{t('login.headerStorage')}</span>
            <span aria-hidden="true">·</span>
            <span>{t('login.headerCompliance')}</span>
            {executionEnvironment !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className={executionEnvironment === ExecutionEnvironment.PRODUCTION ? 'text-amber-600 dark:text-amber-400 font-medium' : 'text-slate-700 dark:text-slate-300'}>
                  {formatEnvironment(executionEnvironment)}
                </span>
              </>
            )}
          </div>
          <LanguageToggle />
          <ThemeToggle tooltipAlign={ThemeTooltipAlign.RIGHT} />
        </div>
      </header>

      <main className="w-full px-6 my-auto py-10">
        <div className="max-w-xl w-full mx-auto">
        {/* Unified Identidade Digital Panel */}
        <div className="w-full bg-[#111827] border border-slate-800/90 rounded-lg p-7 sm:p-8 space-y-6">
          {!mfaPending ? (
            <>
              <div className="space-y-2 pb-5 border-b border-slate-800/80">
                <p className="text-xs font-medium text-[#F6821F]">{t('login.kicker')}</p>
                <h1 className="font-display text-2xl font-semibold text-white leading-tight [text-wrap:balance]">
                  {t('login.title')}
                </h1>
                <p className="text-sm text-slate-400 leading-relaxed">
                  {t('login.subtitle')}
                </p>
              </div>

              <form onSubmit={handleSubmitCredentials} autoComplete="off" className="space-y-4">

                {error && (
                  <div className="flex items-start gap-2.5 p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-200">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <div ref={userComboRef} className="relative">
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="login-user-input" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                      <span>{t('login.userLabel')}</span>
                      <InfoTooltip text={t('login.userTooltip')} />
                    </label>
                    {isQuickAccount && matchedQuickAccount && (
                      <span className="text-[11px] text-[#F6821F] font-medium">
                        {t(matchedQuickAccount.labelKey)}
                      </span>
                    )}
                  </div>
                  <div className="relative flex items-center">
                    <input
                      ref={userInputRef}
                      id="login-user-input"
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
                    <label htmlFor="login-password-input" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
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
                    id="login-password-input"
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

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 bg-[#F6821F] hover:bg-[#e27316] disabled:opacity-50 text-slate-950 font-semibold text-sm py-2.5 px-4 rounded-md transition-colors whitespace-nowrap"
                >
                  <span>{loading ? t('login.authenticating') : t('login.authenticate')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <AuthGateTrailer
                system={currentSystem ?? null}
                fallbackSlug={selectedSlug}
                executionEnvironment={executionEnvironment}
              />
            </>
          ) : (
            /* Post-Login 2FA Gate */
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-800/80">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#F6821F]">
                    <Lock className="w-3.5 h-3.5" />
                    <span>{t('login.mfaKicker')}</span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-white">
                    {t('login.mfaTitle', { system: mfaPending.systemName })}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {t('login.mfaSubtitle')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMfaPending(null);
                    setMfaCode('');
                    setSmsPreview(null);
                    setError(null);
                  }}
                  className="text-xs text-slate-400 hover:text-white underline whitespace-nowrap shrink-0"
                >
                  {t('login.back')}
                </button>
              </div>

              {error && (
                <div className="flex items-start gap-2.5 p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-200">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {mfaPending.availableMethods.includes(MfaChallengeMethod.TOTP) && (
                  <button
                    type="button"
                    onClick={() => setMfaMethod(MfaChallengeMethod.TOTP)}
                    className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md border transition-colors ${
                      mfaMethod === MfaChallengeMethod.TOTP
                        ? 'bg-[#F6821F]/15 border-[#F6821F] text-white'
                        : 'bg-[#090D16] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{t('login.mfaTotpBtn')}</span>
                  </button>
                )}
                {mfaPending.availableMethods.includes(MfaChallengeMethod.SMS) && (
                  <button
                    type="button"
                    onClick={() => setMfaMethod(MfaChallengeMethod.SMS)}
                    className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md border transition-colors ${
                      mfaMethod === MfaChallengeMethod.SMS
                        ? 'bg-[#F6821F]/15 border-[#F6821F] text-white'
                        : 'bg-[#090D16] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>{t('login.mfaSmsBtn')} {mfaPending.phoneMasked ? `(${mfaPending.phoneMasked})` : ''}</span>
                  </button>
                )}
                {mfaPending.availableMethods.includes(MfaChallengeMethod.BACKUP_CODE) && (
                  <button
                    type="button"
                    onClick={() => setMfaMethod(MfaChallengeMethod.BACKUP_CODE)}
                    className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md border transition-colors ${
                      mfaMethod === MfaChallengeMethod.BACKUP_CODE
                        ? 'bg-[#F6821F]/15 border-[#F6821F] text-white'
                        : 'bg-[#090D16] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span>{t('login.mfaBackupBtn')}</span>
                  </button>
                )}
              </div>

              {mfaMethod === MfaChallengeMethod.SMS && (
                <div className="p-4 rounded-md bg-[#090D16] border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-xs text-slate-300">
                      {t('login.smsHint', { phone: mfaPending.phoneMasked || t('login.yourPhone') })}
                    </span>
                    <button
                      type="button"
                      onClick={handleSendSmsOtp}
                      disabled={loading}
                      className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded whitespace-nowrap shrink-0"
                    >
                      {t('login.sendSms')}
                    </button>
                  </div>
                  {smsPreview && (
                    <div className="flex items-center gap-2 text-xs text-emerald-400 font-mono tabular-nums">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('login.smsPreview', { code: smsPreview })}</span>
                    </div>
                  )}
                </div>
              )}

              <form onSubmit={handleVerifyMfa} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {mfaMethod === MfaChallengeMethod.BACKUP_CODE ? t('login.backupCodeLabel') : t('login.totpCodeLabel')}
                  </label>
                  <input
                    type="text"
                    required
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder={mfaMethod === MfaChallengeMethod.BACKUP_CODE ? 'A1B2-C3D4' : '000000'}
                    className="w-full bg-[#090D16] border border-slate-700/80 rounded-md px-3.5 py-2.5 text-base font-mono tabular-nums tracking-widest text-white focus:outline-none focus:border-[#F6821F]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#F6821F] hover:bg-[#e27316] disabled:opacity-50 text-slate-950 font-semibold text-sm py-2.5 px-4 rounded-md transition-colors"
                >
                  {loading ? t('login.validatingMfa') : t('login.confirmMfaJwt')}
                </button>
              </form>
            </div>
          )}
        </div>
        </div>
      </main>

      {/* External IdP Simulation Modal */}
      {idpModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  {t('login.idpModalTitle', { name: idpModal.name })}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {t('login.idpModalDesc')}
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

      <footer className="w-full px-6 py-4 border-t border-slate-800/60 flex items-center justify-between gap-4 text-xs text-slate-500">
        <VersionBadge version={platformVersion} />
        <span>© {copyrightYear}, {companyName}</span>
      </footer>
    </div>
  );
};

