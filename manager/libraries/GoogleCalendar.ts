/**
 * File: GoogleCalendar.ts
 * Kind: TypeScript
 * Container: /manager/libraries
 * Summary: Cliente tipado Google Calendar REST API v3 utilizando autenticação unificada GoogleWorkspaceAuth.
 * Version: 1.1.0
 * Created: 2026-12-01
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import { workspaceFetch } from './GoogleWorkspaceAuth';

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3';

export interface GoogleCalendarListItem {
  id: string;
  summary: string;
  description?: string;
  timeZone?: string;
  backgroundColor?: string;
  foregroundColor?: string;
  primary?: boolean;
  accessRole?: string;
}

export enum CalendarAttendeeResponseStatus {
  NEEDS_ACTION = 'needsAction',
  DECLINED = 'declined',
  TENTATIVE = 'tentative',
  ACCEPTED = 'accepted',
}

export interface GoogleCalendarAttendee {
  email: string;
  displayName?: string;
  responseStatus?: CalendarAttendeeResponseStatus;
  organizer?: boolean;
  self?: boolean;
}

export interface GoogleCalendarEventDateTime {
  dateTime?: string;
  date?: string;
  timeZone?: string;
}

export interface GoogleCalendarEventItem {
  id: string;
  status?: string;
  htmlLink?: string;
  hangoutLink?: string;
  summary?: string;
  description?: string;
  location?: string;
  start: GoogleCalendarEventDateTime;
  end: GoogleCalendarEventDateTime;
  attendees?: GoogleCalendarAttendee[];
  creator?: { email?: string; displayName?: string };
  organizer?: { email?: string; displayName?: string };
  updated?: string;
}

export interface CalendarEventWritePayload {
  summary: string;
  description?: string;
  location?: string;
  start: GoogleCalendarEventDateTime;
  end: GoogleCalendarEventDateTime;
  attendees?: Array<{ email: string }>;
}

export async function listGoogleCalendars(): Promise<GoogleCalendarListItem[]> {
  const data = await workspaceFetch<{ items?: GoogleCalendarListItem[] }>(
    `${CALENDAR_API_BASE}/users/me/calendarList?minAccessRole=reader&showHidden=false`
  );
  return data.items ?? [];
}

export async function listGoogleCalendarEvents(params: {
  calendarId: string;
  timeMin?: string;
  timeMax?: string;
  maxResults?: number;
  q?: string;
}): Promise<GoogleCalendarEventItem[]> {
  const sp = new URLSearchParams({
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: String(params.maxResults ?? 50),
  });
  if (params.timeMin) sp.set('timeMin', params.timeMin);
  if (params.timeMax) sp.set('timeMax', params.timeMax);
  if (params.q && params.q.trim()) sp.set('q', params.q.trim());

  const encodedId = encodeURIComponent(params.calendarId);
  const data = await workspaceFetch<{ items?: GoogleCalendarEventItem[] }>(
    `${CALENDAR_API_BASE}/calendars/${encodedId}/events?${sp.toString()}`
  );
  return data.items ?? [];
}

export async function createGoogleCalendarEvent(
  calendarId: string,
  payload: CalendarEventWritePayload
): Promise<GoogleCalendarEventItem> {
  const encodedId = encodeURIComponent(calendarId);
  return workspaceFetch<GoogleCalendarEventItem>(`${CALENDAR_API_BASE}/calendars/${encodedId}/events`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateGoogleCalendarEvent(
  calendarId: string,
  eventId: string,
  payload: CalendarEventWritePayload
): Promise<GoogleCalendarEventItem> {
  const encodedCal = encodeURIComponent(calendarId);
  const encodedEv = encodeURIComponent(eventId);
  return workspaceFetch<GoogleCalendarEventItem>(
    `${CALENDAR_API_BASE}/calendars/${encodedCal}/events/${encodedEv}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export async function deleteGoogleCalendarEvent(
  calendarId: string,
  eventId: string
): Promise<void> {
  const encodedCal = encodeURIComponent(calendarId);
  const encodedEv = encodeURIComponent(eventId);
  await workspaceFetch<void>(`${CALENDAR_API_BASE}/calendars/${encodedCal}/events/${encodedEv}`, {
    method: 'DELETE',
  });
}
