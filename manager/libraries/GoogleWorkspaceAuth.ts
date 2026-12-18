/**
 * File: GoogleWorkspaceAuth.ts
 * Kind: TypeScript
 * Container: /manager/libraries
 * Summary: Gerenciador unificado de autenticação OAuth 2.0 Google Workspace via Google Identity Services (GIS) com token exclusivamente em memória.
 * Version: 2.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

export const WORKSPACE_SCOPES = [
  // OpenID profile/email for display label
  'openid',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  // Google Calendar
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.acls',
  'https://www.googleapis.com/auth/calendar.acls.readonly',
  'https://www.googleapis.com/auth/calendar.app.created',
  'https://www.googleapis.com/auth/calendar.calendarlist',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.calendars',
  'https://www.googleapis.com/auth/calendar.calendars.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.events.freebusy',
  'https://www.googleapis.com/auth/calendar.events.owned',
  'https://www.googleapis.com/auth/calendar.events.owned.readonly',
  'https://www.googleapis.com/auth/calendar.events.public.readonly',
  'https://www.googleapis.com/auth/calendar.events.readonly',
  'https://www.googleapis.com/auth/calendar.freebusy',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/calendar.settings.readonly',
  // Gmail
  'https://mail.google.com/',
  'https://www.googleapis.com/auth/gmail.addons.current.action.compose',
  'https://www.googleapis.com/auth/gmail.addons.current.message.action',
  'https://www.googleapis.com/auth/gmail.addons.current.message.metadata',
  'https://www.googleapis.com/auth/gmail.addons.current.message.readonly',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.insert',
  'https://www.googleapis.com/auth/gmail.labels',
  'https://www.googleapis.com/auth/gmail.metadata',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.settings.basic',
  'https://www.googleapis.com/auth/gmail.settings.sharing',
  // Google Drive, Picker & Forms
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/forms.body',
  'https://www.googleapis.com/auth/forms.body.readonly',
  'https://www.googleapis.com/auth/forms.responses.readonly',
  // Google Contacts / People API
  'https://www.googleapis.com/auth/contacts',
  'https://www.googleapis.com/auth/contacts.other.readonly',
  'https://www.googleapis.com/auth/contacts.readonly',
  'https://www.googleapis.com/auth/directory.readonly',
  'https://www.googleapis.com/auth/user.addresses.read',
  'https://www.googleapis.com/auth/user.birthday.read',
  'https://www.googleapis.com/auth/user.emails.read',
  'https://www.googleapis.com/auth/user.gender.read',
  'https://www.googleapis.com/auth/user.organization.read',
  'https://www.googleapis.com/auth/user.phonenumbers.read',
  // Google Sheets
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
  // Google Tasks
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/tasks.readonly',
  // Google Chat (interactive user scopes)
  'https://www.googleapis.com/auth/chat.customemojis',
  'https://www.googleapis.com/auth/chat.customemojis.readonly',
  'https://www.googleapis.com/auth/chat.delete',
  'https://www.googleapis.com/auth/chat.memberships',
  'https://www.googleapis.com/auth/chat.memberships.app',
  'https://www.googleapis.com/auth/chat.memberships.readonly',
  'https://www.googleapis.com/auth/chat.messages',
  'https://www.googleapis.com/auth/chat.messages.create',
  'https://www.googleapis.com/auth/chat.messages.reactions',
  'https://www.googleapis.com/auth/chat.messages.reactions.create',
  'https://www.googleapis.com/auth/chat.messages.reactions.readonly',
  'https://www.googleapis.com/auth/chat.messages.readonly',
  'https://www.googleapis.com/auth/chat.spaces',
  'https://www.googleapis.com/auth/chat.spaces.create',
  'https://www.googleapis.com/auth/chat.spaces.readonly',
  'https://www.googleapis.com/auth/chat.users.readstate',
  'https://www.googleapis.com/auth/chat.users.readstate.readonly',
  'https://www.googleapis.com/auth/chat.users.sections',
  'https://www.googleapis.com/auth/chat.users.sections.readonly',
  'https://www.googleapis.com/auth/chat.users.spacesettings',
] as const;

export interface GoogleWorkspaceUser {
  email?: string;
  displayName?: string;
  picture?: string;
}

interface GisTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleIdentityGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (response: GisTokenResponse) => void;
        error_callback?: (error: { type?: string; message?: string }) => void;
      }) => GisTokenClient;
      revoke?: (accessToken: string, done?: () => void) => void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentityGlobal;
  }
}

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

// In-memory only OAuth access token & user profile cache (NEVER persisted to localStorage or sessionStorage)
let cachedWorkspaceToken: string | null = null;
let cachedWorkspaceUser: GoogleWorkspaceUser | null = null;
let gisLoadPromise: Promise<void> | null = null;
const tokenListeners = new Set<(token: string | null) => void>();

function notifyTokenChange(token: string | null): void {
  cachedWorkspaceToken = token;
  if (!token) {
    cachedWorkspaceUser = null;
  }
  for (const listener of tokenListeners) {
    listener(token);
  }
}

export function subscribeWorkspaceToken(listener: (token: string | null) => void): () => void {
  tokenListeners.add(listener);
  return () => {
    tokenListeners.delete(listener);
  };
}

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceToken;
}

export function getWorkspaceUser(): GoogleWorkspaceUser | null {
  return cachedWorkspaceUser;
}

export function clearWorkspaceAccessToken(): void {
  notifyTokenChange(null);
}

function loadGoogleIdentityServices(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('GIS_UNAVAILABLE_IN_ENV'));
  }
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisLoadPromise) {
    return gisLoadPromise;
  }

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SCRIPT_URL}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('GIS_SCRIPT_LOAD_FAILED')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error('GIS_SCRIPT_LOAD_FAILED'));
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

function isValidGoogleOAuthClientId(candidate?: string | null): candidate is string {
  const trimmed = candidate?.trim();
  if (!trimmed) return false;
  const upper = trimmed.toUpperCase();
  if (
    upper === 'GOOGLE_OAUTH_CLIENT_ID' ||
    upper === 'VITE_GOOGLE_OAUTH_CLIENT_ID' ||
    upper === 'YOUR_GOOGLE_OAUTH_CLIENT_ID' ||
    trimmed === 'google-sandbox-client-id' ||
    trimmed === 'undefined' ||
    trimmed === 'null'
  ) {
    return false;
  }
  return true;
}

async function resolveGoogleOAuthClientId(): Promise<string> {
  const envClientId =
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_GOOGLE_OAUTH_CLIENT_ID || '';
  if (isValidGoogleOAuthClientId(envClientId)) return envClientId.trim();

  try {
    const res = await fetch('/api/public/config');
    if (res.ok) {
      const cfg = (await res.json()) as { googleOAuthClientId?: string };
      if (isValidGoogleOAuthClientId(cfg.googleOAuthClientId)) {
        return cfg.googleOAuthClientId.trim();
      }
    }
  } catch {
    // Ignore config fetch failure and fall through to missing client ID error
  }

  throw new Error('GOOGLE_OAUTH_CLIENT_ID_MISSING');
}

async function fetchGoogleUserInfo(accessToken: string): Promise<GoogleWorkspaceUser> {
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return {};
    const profile = (await res.json()) as {
      email?: string;
      name?: string;
      picture?: string;
    };
    return {
      email: profile.email,
      displayName: profile.name,
      picture: profile.picture,
    };
  } catch {
    return {};
  }
}

export async function signInWithGoogleWorkspace(): Promise<{
  user: GoogleWorkspaceUser;
  accessToken: string;
}> {
  const clientId = await resolveGoogleOAuthClientId();
  await loadGoogleIdentityServices();

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('GIS_SCRIPT_LOAD_FAILED');
  }

  const accessToken = await new Promise<string>((resolve, reject) => {
    const tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: WORKSPACE_SCOPES.join(' '),
      callback: (response: GisTokenResponse) => {
        if (response.error) {
          reject(new Error(response.error_description || response.error));
          return;
        }
        if (!response.access_token) {
          reject(new Error('GOOGLE_WORKSPACE_TOKEN_MISSING'));
          return;
        }
        resolve(response.access_token);
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'GOOGLE_WORKSPACE_AUTH_CANCELLED'));
      },
    });
    tokenClient.requestAccessToken({ prompt: 'select_account' });
  });

  const user = await fetchGoogleUserInfo(accessToken);
  cachedWorkspaceUser = user;
  notifyTokenChange(accessToken);
  return { user, accessToken };
}

export async function signOutGoogleWorkspace(): Promise<void> {
  const tokenToRevoke = cachedWorkspaceToken;
  notifyTokenChange(null);
  if (tokenToRevoke && typeof window !== 'undefined' && window.google?.accounts?.oauth2?.revoke) {
    await new Promise<void>((resolve) => {
      window.google?.accounts?.oauth2?.revoke?.(tokenToRevoke, () => resolve());
    });
  }
}

export class GoogleWorkspaceAuthError extends Error {
  constructor(message = 'GOOGLE_WORKSPACE_UNAUTHORIZED') {
    super(message);
    this.name = 'GoogleWorkspaceAuthError';
  }
}

export async function workspaceFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = cachedWorkspaceToken;
  if (!token) {
    throw new GoogleWorkspaceAuthError('GOOGLE_WORKSPACE_TOKEN_MISSING');
  }

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...init,
    headers,
  });

  if (res.status === 401) {
    notifyTokenChange(null);
    throw new GoogleWorkspaceAuthError('GOOGLE_WORKSPACE_UNAUTHORIZED');
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const apiMessage =
      (data as { error?: { message?: string } } | null)?.error?.message ||
      `Google Workspace API HTTP ${res.status}`;
    throw new Error(apiMessage);
  }

  return data as T;
}
