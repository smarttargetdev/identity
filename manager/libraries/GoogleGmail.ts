/**
 * File: GoogleGmail.ts
 * Kind: TypeScript
 * Container: /manager/libraries
 * Summary: Cliente tipado Gmail API v1 (mensagens, labels, rascunhos, envio, arquivamento, lixeira) via GoogleWorkspaceAuth.
 * Version: 1.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import { workspaceFetch } from './GoogleWorkspaceAuth';

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

export interface GmailHeader {
  name: string;
  value: string;
}

export interface GmailMessagePart {
  partId?: string;
  mimeType?: string;
  filename?: string;
  headers?: GmailHeader[];
  body?: {
    size?: number;
    data?: string;
  };
  parts?: GmailMessagePart[];
}

export interface GmailMessageRaw {
  id: string;
  threadId: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: string;
  payload?: GmailMessagePart;
}

export enum GmailLabelType {
  SYSTEM = 'system',
  USER = 'user',
}

export interface GmailLabelItem {
  id: string;
  name: string;
  type?: GmailLabelType;
  messagesTotal?: number;
  messagesUnread?: number;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  labelIds: string[];
  subject: string;
  from: string;
  to: string;
  date: string;
  internalDateMs: number;
  snippet: string;
  bodyText: string;
  isUnread: boolean;
  isStarred: boolean;
}

function decodeBase64UrlUtf8(data?: string): string {
  if (!data) return '';
  try {
    const padded = data.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const base64 = padded + '='.repeat(padLen);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
}

function encodeBase64UrlUtf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeMimeHeaderWord(value: string): string {
  if (/^[\x20-\x7E]*$/.test(value)) return value;
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

function stripHtmlTagsSafe(html: string): string {
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
  }
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function extractBodyText(part?: GmailMessagePart): string {
  if (!part) return '';
  if (part.mimeType === 'text/plain' && part.body?.data) {
    return decodeBase64UrlUtf8(part.body.data);
  }
  if (part.parts && part.parts.length > 0) {
    for (const child of part.parts) {
      if (child.mimeType === 'text/plain' && child.body?.data) {
        return decodeBase64UrlUtf8(child.body.data);
      }
    }
    for (const child of part.parts) {
      const nested = extractBodyText(child);
      if (nested) return nested;
    }
  }
  if (part.mimeType === 'text/html' && part.body?.data) {
    return stripHtmlTagsSafe(decodeBase64UrlUtf8(part.body.data));
  }
  if (part.body?.data) {
    return decodeBase64UrlUtf8(part.body.data);
  }
  return '';
}

function findHeader(headers: GmailHeader[] | undefined, name: string): string {
  if (!headers) return '';
  const needle = name.toLowerCase();
  return headers.find((h) => h.name.toLowerCase() === needle)?.value || '';
}

export function normalizeGmailMessage(raw: GmailMessageRaw): GmailMessageSummary {
  const headers = raw.payload?.headers;
  const labelIds = raw.labelIds ?? [];
  const bodyText = extractBodyText(raw.payload) || raw.snippet || '';
  return {
    id: raw.id,
    threadId: raw.threadId,
    labelIds,
    subject: findHeader(headers, 'Subject') || '(Sem assunto)',
    from: findHeader(headers, 'From') || '—',
    to: findHeader(headers, 'To') || '—',
    date: findHeader(headers, 'Date') || '',
    internalDateMs: Number(raw.internalDate || 0) || Date.now(),
    snippet: raw.snippet || '',
    bodyText,
    isUnread: labelIds.includes('UNREAD'),
    isStarred: labelIds.includes('STARRED'),
  };
}

export async function listGmailLabels(): Promise<GmailLabelItem[]> {
  const data = await workspaceFetch<{ labels?: GmailLabelItem[] }>(`${GMAIL_API_BASE}/labels`);
  return data.labels ?? [];
}

export async function listGmailMessages(params: {
  labelId?: string;
  q?: string;
  maxResults?: number;
}): Promise<GmailMessageSummary[]> {
  const sp = new URLSearchParams({
    maxResults: String(params.maxResults ?? 20),
  });
  if (params.labelId && params.labelId !== 'ALL') {
    sp.set('labelIds', params.labelId);
  }
  if (params.q && params.q.trim()) {
    sp.set('q', params.q.trim());
  }

  const listData = await workspaceFetch<{ messages?: Array<{ id: string }> }>(
    `${GMAIL_API_BASE}/messages?${sp.toString()}`
  );
  const refs = listData.messages ?? [];
  if (refs.length === 0) return [];

  const details = await Promise.all(
    refs.map((ref) =>
      workspaceFetch<GmailMessageRaw>(
        `${GMAIL_API_BASE}/messages/${encodeURIComponent(ref.id)}?format=full`
      )
    )
  );
  return details.map(normalizeGmailMessage);
}

function buildRawMimeMessage(params: {
  to: string;
  cc?: string;
  subject: string;
  body: string;
}): string {
  const lines = [
    `To: ${params.to.trim()}`,
    ...(params.cc?.trim() ? [`Cc: ${params.cc.trim()}`] : []),
    `Subject: ${encodeMimeHeaderWord(params.subject.trim())}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    params.body,
  ];
  return encodeBase64UrlUtf8(lines.join('\r\n'));
}

export async function sendGmailMessage(params: {
  to: string;
  cc?: string;
  subject: string;
  body: string;
}): Promise<{ id: string; threadId: string }> {
  const raw = buildRawMimeMessage(params);
  return workspaceFetch<{ id: string; threadId: string }>(`${GMAIL_API_BASE}/messages/send`, {
    method: 'POST',
    body: JSON.stringify({ raw }),
  });
}

export async function createGmailDraft(params: {
  to: string;
  cc?: string;
  subject: string;
  body: string;
}): Promise<{ id: string }> {
  const raw = buildRawMimeMessage(params);
  return workspaceFetch<{ id: string }>(`${GMAIL_API_BASE}/drafts`, {
    method: 'POST',
    body: JSON.stringify({ message: { raw } }),
  });
}

export async function modifyGmailMessageLabels(params: {
  messageId: string;
  addLabelIds?: string[];
  removeLabelIds?: string[];
}): Promise<GmailMessageRaw> {
  const safeId = encodeURIComponent(params.messageId.trim());
  return workspaceFetch<GmailMessageRaw>(`${GMAIL_API_BASE}/messages/${safeId}/modify`, {
    method: 'POST',
    body: JSON.stringify({
      addLabelIds: params.addLabelIds ?? [],
      removeLabelIds: params.removeLabelIds ?? [],
    }),
  });
}

export async function trashGmailMessage(messageId: string): Promise<void> {
  const safeId = encodeURIComponent(messageId.trim());
  await workspaceFetch<unknown>(`${GMAIL_API_BASE}/messages/${safeId}/trash`, {
    method: 'POST',
  });
}

export async function deleteGmailMessagePermanently(messageId: string): Promise<void> {
  const safeId = encodeURIComponent(messageId.trim());
  await workspaceFetch<void>(`${GMAIL_API_BASE}/messages/${safeId}`, {
    method: 'DELETE',
  });
}
