/**
 * File: GoogleCalendarView.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Painel interativo do Google Calendar (listagem de agendas, eventos, criação, edição e exclusão com confirmação explícita).
 * Version: 1.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Clock,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useLocale } from '../hooks/UseLocale';
import {
  createGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
  listGoogleCalendarEvents,
  listGoogleCalendars,
  updateGoogleCalendarEvent,
  type CalendarEventWritePayload,
  type GoogleCalendarEventItem,
  type GoogleCalendarListItem,
} from '../libraries/GoogleCalendar';
import { GoogleWorkspaceAuthError } from '../libraries/GoogleWorkspaceAuth';
import type { WorkspaceConfirmRequest } from './WorkspaceConfirmModal';

enum TimeWindowPreset {
  UPCOMING_30 = 'upcoming30',
  NEXT_7 = 'next7',
  PAST_7 = 'past7',
  ALL = 'all',
}

interface EventDraftState {
  editingEventId: string | null;
  summary: string;
  allDay: boolean;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  location: string;
  attendeesRaw: string;
  description: string;
}

function toLocalDateInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toLocalTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function createEmptyEventDraft(): EventDraftState {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  const start = new Date(now.getTime() + 60 * 60 * 1000);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return {
    editingEventId: null,
    summary: '',
    allDay: false,
    startDate: toLocalDateInput(start),
    startTime: toLocalTimeInput(start),
    endDate: toLocalDateInput(end),
    endTime: toLocalTimeInput(end),
    location: '',
    attendeesRaw: '',
    description: '',
  };
}

function draftFromEvent(ev: GoogleCalendarEventItem): EventDraftState {
  if (ev.start.date) {
    return {
      editingEventId: ev.id,
      summary: ev.summary || '',
      allDay: true,
      startDate: ev.start.date,
      startTime: '09:00',
      endDate: ev.end.date || ev.start.date,
      endTime: '10:00',
      location: ev.location || '',
      attendeesRaw: (ev.attendees || []).map((a) => a.email).filter(Boolean).join(', '),
      description: ev.description || '',
    };
  }
  const startDt = ev.start.dateTime ? new Date(ev.start.dateTime) : new Date();
  const endDt = ev.end.dateTime ? new Date(ev.end.dateTime) : new Date(startDt.getTime() + 3600000);
  return {
    editingEventId: ev.id,
    summary: ev.summary || '',
    allDay: false,
    startDate: toLocalDateInput(startDt),
    startTime: toLocalTimeInput(startDt),
    endDate: toLocalDateInput(endDt),
    endTime: toLocalTimeInput(endDt),
    location: ev.location || '',
    attendeesRaw: (ev.attendees || []).map((a) => a.email).filter(Boolean).join(', '),
    description: ev.description || '',
  };
}

interface GoogleCalendarViewProps {
  onNotify: (msg: string) => void;
  onAuthRequired: () => void;
  onRequestConfirm: (req: WorkspaceConfirmRequest) => void;
}

export const GoogleCalendarView: React.FC<GoogleCalendarViewProps> = ({
  onNotify,
  onAuthRequired,
  onRequestConfirm,
}) => {
  const { locale, t } = useLocale();
  const [calendars, setCalendars] = useState<GoogleCalendarListItem[]>([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState<string>('primary');
  const [windowPreset, setWindowPreset] = useState<TimeWindowPreset>(TimeWindowPreset.UPCOMING_30);
  const [searchQuery, setSearchQuery] = useState('');
  const [events, setEvents] = useState<GoogleCalendarEventItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [eventModalDraft, setEventModalDraft] = useState<EventDraftState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(
    async (targetCalendarId?: string) => {
      setLoading(true);
      setError(null);
      try {
        const calList = await listGoogleCalendars();
        setCalendars(calList);
        const resolvedId =
          targetCalendarId ||
          (calList.some((c) => c.id === selectedCalendarId)
            ? selectedCalendarId
            : calList.find((c) => c.primary)?.id || calList[0]?.id || 'primary');
        if (resolvedId !== selectedCalendarId) {
          setSelectedCalendarId(resolvedId);
        }

        const now = Date.now();
        let timeMin: string | undefined;
        let timeMax: string | undefined;
        if (windowPreset === TimeWindowPreset.UPCOMING_30) {
          timeMin = new Date(now - 3600000).toISOString();
          timeMax = new Date(now + 30 * 86400000).toISOString();
        } else if (windowPreset === TimeWindowPreset.NEXT_7) {
          timeMin = new Date(now - 3600000).toISOString();
          timeMax = new Date(now + 7 * 86400000).toISOString();
        } else if (windowPreset === TimeWindowPreset.PAST_7) {
          timeMin = new Date(now - 7 * 86400000).toISOString();
          timeMax = new Date(now).toISOString();
        }

        const eventList = await listGoogleCalendarEvents({
          calendarId: resolvedId,
          timeMin,
          timeMax,
          q: searchQuery,
          maxResults: 50,
        });
        setEvents(eventList);
      } catch (err) {
        if (err instanceof GoogleWorkspaceAuthError) {
          onAuthRequired();
          return;
        }
        setError(err instanceof Error ? err.message : t('calendar.errLoad'));
      } finally {
        setLoading(false);
      }
    },
    [onAuthRequired, searchQuery, selectedCalendarId, t, windowPreset]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeCalendar = useMemo(
    () => calendars.find((c) => c.id === selectedCalendarId) ?? null,
    [calendars, selectedCalendarId]
  );

  const formatEventRange = (ev: GoogleCalendarEventItem): string => {
    if (ev.start.date) {
      const startDate = new Date(`${ev.start.date}T00:00:00`);
      const formatted = startDate.toLocaleDateString(locale, {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      return `${formatted} · ${t('calendar.allDay')}`;
    }
    const startDt = ev.start.dateTime ? new Date(ev.start.dateTime) : null;
    const endDt = ev.end.dateTime ? new Date(ev.end.dateTime) : null;
    if (!startDt) return '—';
    const datePart = startDt.toLocaleDateString(locale, {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
    });
    const startTime = startDt.toLocaleTimeString(locale, {
      hour: '2-digit',
      minute: '2-digit',
    });
    const endTime = endDt
      ? endDt.toLocaleTimeString(locale, {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
    return endTime ? `${datePart} · ${startTime} – ${endTime}` : `${datePart} · ${startTime}`;
  };

  const handleSubmitEventDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventModalDraft) return;
    setFormError(null);

    const summary = eventModalDraft.summary.trim();
    if (!summary) {
      setFormError(t('calendar.errTitleRequired'));
      return;
    }

    let payload: CalendarEventWritePayload;
    let timeSummary = '';

    if (eventModalDraft.allDay) {
      if (!eventModalDraft.startDate || !eventModalDraft.endDate) {
        setFormError(t('calendar.errDateRequired'));
        return;
      }
      if (eventModalDraft.endDate < eventModalDraft.startDate) {
        setFormError(t('calendar.errEndBeforeStart'));
        return;
      }
      // Google Calendar all-day end date is exclusive when spanning multiple days, or +1 day for single-day
      const endDateExclusive = new Date(`${eventModalDraft.endDate}T00:00:00`);
      endDateExclusive.setDate(endDateExclusive.getDate() + 1);
      const endIsoDate = toLocalDateInput(endDateExclusive);
      payload = {
        summary,
        location: eventModalDraft.location.trim() || undefined,
        description: eventModalDraft.description.trim() || undefined,
        start: { date: eventModalDraft.startDate },
        end: { date: endIsoDate },
      };
      timeSummary = `${eventModalDraft.startDate} → ${eventModalDraft.endDate} (${t('calendar.allDay')})`;
    } else {
      const startDt = new Date(`${eventModalDraft.startDate}T${eventModalDraft.startTime}:00`);
      const endDt = new Date(`${eventModalDraft.endDate}T${eventModalDraft.endTime}:00`);
      if (Number.isNaN(startDt.getTime()) || Number.isNaN(endDt.getTime())) {
        setFormError(t('calendar.errDateRequired'));
        return;
      }
      if (endDt.getTime() <= startDt.getTime()) {
        setFormError(t('calendar.errEndBeforeStart'));
        return;
      }
      const timeZone =
        activeCalendar?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
      payload = {
        summary,
        location: eventModalDraft.location.trim() || undefined,
        description: eventModalDraft.description.trim() || undefined,
        start: { dateTime: startDt.toISOString(), timeZone },
        end: { dateTime: endDt.toISOString(), timeZone },
      };
      timeSummary = `${startDt.toLocaleString(locale)} – ${endDt.toLocaleTimeString(locale, {
        hour: '2-digit',
        minute: '2-digit',
      })}`;
    }

    const attendeeEmails = eventModalDraft.attendeesRaw
      .split(/[,;\s]+/)
      .map((item) => item.trim())
      .filter((item) => item.includes('@'));
    if (attendeeEmails.length > 0) {
      payload.attendees = attendeeEmails.map((email) => ({ email }));
    }

    const isEditing = Boolean(eventModalDraft.editingEventId);
    const targetEventId = eventModalDraft.editingEventId;
    const calendarLabel = activeCalendar?.summary || selectedCalendarId;

    onRequestConfirm({
      title: isEditing ? t('calendar.confirmUpdateTitle') : t('calendar.confirmCreateTitle'),
      description: isEditing ? t('calendar.confirmUpdateDesc') : t('calendar.confirmCreateDesc'),
      confirmLabel: isEditing ? t('calendar.saveChanges') : t('calendar.createEvent'),
      details: [
        { label: t('calendar.calendarLabel'), value: calendarLabel },
        { label: t('calendar.eventTitleLabel'), value: summary },
        { label: t('calendar.whenLabel'), value: timeSummary },
        ...(payload.location
          ? [{ label: t('calendar.locationLabel'), value: payload.location }]
          : []),
        ...(attendeeEmails.length > 0
          ? [{ label: t('calendar.attendeesLabel'), value: attendeeEmails.join(', ') }]
          : []),
      ],
      onConfirm: async () => {
        if (isEditing && targetEventId) {
          await updateGoogleCalendarEvent(selectedCalendarId, targetEventId, payload);
          onNotify(t('calendar.notifyUpdated', { title: summary }));
        } else {
          await createGoogleCalendarEvent(selectedCalendarId, payload);
          onNotify(t('calendar.notifyCreated', { title: summary }));
        }
        setEventModalDraft(null);
        await loadData(selectedCalendarId);
      },
    });
  };

  const handleRequestDeleteEvent = (ev: GoogleCalendarEventItem) => {
    const title = ev.summary || t('calendar.untitledEvent');
    onRequestConfirm({
      title: t('calendar.confirmDeleteTitle'),
      description: t('calendar.confirmDeleteDesc'),
      confirmLabel: t('calendar.deleteEvent'),
      destructive: true,
      details: [
        {
          label: t('calendar.calendarLabel'),
          value: activeCalendar?.summary || selectedCalendarId,
        },
        { label: t('calendar.eventTitleLabel'), value: title },
        { label: t('calendar.whenLabel'), value: formatEventRange(ev) },
      ],
      onConfirm: async () => {
        await deleteGoogleCalendarEvent(selectedCalendarId, ev.id);
        onNotify(t('calendar.notifyDeleted', { title }));
        await loadData(selectedCalendarId);
      },
    });
  };

  return (
    <div className="w-full flex-1 flex flex-col space-y-4">
      {/* Toolbar */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
          <select
            aria-label={t('calendar.selectCalendar')}
            value={selectedCalendarId}
            onChange={(e) => setSelectedCalendarId(e.target.value)}
            className="bg-[#090D16] border border-slate-700 rounded-md px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#F6821F]"
          >
            {calendars.length === 0 ? (
              <option value="primary">{t('calendar.primaryCalendar')}</option>
            ) : (
              calendars.map((cal) => (
                <option key={cal.id} value={cal.id}>
                  {cal.summary} {cal.primary ? `(${t('calendar.primaryTag')})` : ''}
                </option>
              ))
            )}
          </select>

          <select
            aria-label={t('calendar.timeRange')}
            value={windowPreset}
            onChange={(e) => setWindowPreset(e.target.value as TimeWindowPreset)}
            className="bg-[#090D16] border border-slate-700 rounded-md px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#F6821F]"
          >
            <option value={TimeWindowPreset.UPCOMING_30}>{t('calendar.rangeUpcoming30')}</option>
            <option value={TimeWindowPreset.NEXT_7}>{t('calendar.rangeNext7')}</option>
            <option value={TimeWindowPreset.PAST_7}>{t('calendar.rangePast7')}</option>
            <option value={TimeWindowPreset.ALL}>{t('calendar.rangeAll')}</option>
          </select>

          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('calendar.searchPlaceholder')}
              className="w-full bg-[#090D16] border border-slate-700 rounded-md pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#F6821F]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadData(selectedCalendarId)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('workspace.refresh')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setEventModalDraft(createEmptyEventDraft());
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('calendar.newEvent')}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Events List */}
      <div className="flex-1 flex flex-col bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 font-medium text-white">
            <CalendarDays className="w-4 h-4 text-[#F6821F]" />
            <span>{activeCalendar?.summary || t('calendar.primaryCalendar')}</span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            {t('calendar.eventsCount', { count: events.length })}
          </span>
        </div>

        {loading && events.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">{t('calendar.loading')}</div>
        ) : events.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">{t('calendar.empty')}</div>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-slate-800/30 transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-white">
                      {ev.summary || t('calendar.untitledEvent')}
                    </h3>
                    {ev.status === 'cancelled' && (
                      <span className="px-1.5 py-0.5 text-[10px] rounded bg-red-950/50 border border-red-800/60 text-red-300">
                        {t('calendar.cancelled')}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#F6821F] shrink-0" />
                      <span>{formatEventRange(ev)}</span>
                    </span>
                    {ev.location && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate max-w-xs">{ev.location}</span>
                      </span>
                    )}
                    {ev.attendees && ev.attendees.length > 0 && (
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{t('calendar.attendeesCount', { count: ev.attendees.length })}</span>
                      </span>
                    )}
                  </div>

                  {ev.description && (
                    <p className="text-xs text-slate-300 whitespace-pre-line line-clamp-3">
                      {ev.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {ev.htmlLink && (
                    <a
                      href={ev.htmlLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={t('calendar.openInGoogle')}
                      className="p-1.5 rounded border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setEventModalDraft(draftFromEvent(ev));
                    }}
                    title={t('calendar.editEvent')}
                    className="p-1.5 rounded border border-slate-700 hover:border-[#F6821F] text-slate-300 hover:text-[#F6821F] transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRequestDeleteEvent(ev)}
                    title={t('calendar.deleteEvent')}
                    className="p-1.5 rounded border border-slate-700 hover:border-red-500 text-slate-300 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Event Modal */}
      {eventModalDraft && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-display text-base font-semibold text-white">
                {eventModalDraft.editingEventId
                  ? t('calendar.modalEditTitle')
                  : t('calendar.modalCreateTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setEventModalDraft(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-2.5 rounded bg-red-950/40 border border-red-800/60 text-xs text-red-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmitEventDraft} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('calendar.eventTitleLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={eventModalDraft.summary}
                  onChange={(e) =>
                    setEventModalDraft((prev) => (prev ? { ...prev, summary: e.target.value } : prev))
                  }
                  placeholder={t('calendar.eventTitlePlaceholder')}
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={eventModalDraft.allDay}
                  onChange={(e) =>
                    setEventModalDraft((prev) =>
                      prev ? { ...prev, allDay: e.target.checked } : prev
                    )
                  }
                  className="rounded border-slate-600 bg-[#090D16] text-[#F6821F] focus:ring-[#F6821F]"
                />
                <span>{t('calendar.allDay')}</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('calendar.startLabel')}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="date"
                      required
                      value={eventModalDraft.startDate}
                      onChange={(e) =>
                        setEventModalDraft((prev) =>
                          prev ? { ...prev, startDate: e.target.value } : prev
                        )
                      }
                      className="flex-1 bg-[#090D16] border border-slate-700 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                    />
                    {!eventModalDraft.allDay && (
                      <input
                        type="time"
                        required
                        value={eventModalDraft.startTime}
                        onChange={(e) =>
                          setEventModalDraft((prev) =>
                            prev ? { ...prev, startTime: e.target.value } : prev
                          )
                        }
                        className="w-24 bg-[#090D16] border border-slate-700 rounded-md px-2 py-1.5 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                      />
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('calendar.endLabel')}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="date"
                      required
                      value={eventModalDraft.endDate}
                      onChange={(e) =>
                        setEventModalDraft((prev) =>
                          prev ? { ...prev, endDate: e.target.value } : prev
                        )
                      }
                      className="flex-1 bg-[#090D16] border border-slate-700 rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                    />
                    {!eventModalDraft.allDay && (
                      <input
                        type="time"
                        required
                        value={eventModalDraft.endTime}
                        onChange={(e) =>
                          setEventModalDraft((prev) =>
                            prev ? { ...prev, endTime: e.target.value } : prev
                          )
                        }
                        className="w-24 bg-[#090D16] border border-slate-700 rounded-md px-2 py-1.5 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                      />
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('calendar.locationLabel')}
                </label>
                <input
                  type="text"
                  value={eventModalDraft.location}
                  onChange={(e) =>
                    setEventModalDraft((prev) =>
                      prev ? { ...prev, location: e.target.value } : prev
                    )
                  }
                  placeholder={t('calendar.locationPlaceholder')}
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('calendar.attendeesLabel')}
                </label>
                <input
                  type="text"
                  value={eventModalDraft.attendeesRaw}
                  onChange={(e) =>
                    setEventModalDraft((prev) =>
                      prev ? { ...prev, attendeesRaw: e.target.value } : prev
                    )
                  }
                  placeholder="ana@empresa.com, joao@empresa.com"
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('calendar.descriptionLabel')}
                </label>
                <textarea
                  rows={3}
                  value={eventModalDraft.description}
                  onChange={(e) =>
                    setEventModalDraft((prev) =>
                      prev ? { ...prev, description: e.target.value } : prev
                    )
                  }
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEventModalDraft(null)}
                  className="px-4 py-2 text-xs text-slate-300 hover:text-white border border-slate-700 rounded-md"
                >
                  {t('workspace.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
                >
                  {eventModalDraft.editingEventId
                    ? t('calendar.reviewUpdate')
                    : t('calendar.reviewCreate')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
