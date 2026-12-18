/**
 * File: GoogleGmailView.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Painel interativo do Gmail (filtros por marcador, busca, leitura segura, composição, rascunhos, envio, arquivamento e lixeira com confirmação explícita).
 * Version: 1.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  FileEdit,
  Inbox,
  Mail,
  MailOpen,
  Plus,
  RefreshCw,
  Reply,
  Search,
  Send,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useLocale } from '../hooks/UseLocale';
import {
  createGmailDraft,
  deleteGmailMessagePermanently,
  listGmailLabels,
  listGmailMessages,
  modifyGmailMessageLabels,
  sendGmailMessage,
  trashGmailMessage,
  type GmailLabelItem,
  type GmailMessageSummary,
} from '../libraries/GoogleGmail';
import { GoogleWorkspaceAuthError } from '../libraries/GoogleWorkspaceAuth';
import type { WorkspaceConfirmRequest } from './WorkspaceConfirmModal';

enum MailBoxFilter {
  INBOX = 'INBOX',
  STARRED = 'STARRED',
  SENT = 'SENT',
  DRAFT = 'DRAFT',
  TRASH = 'TRASH',
  ALL = 'ALL',
}

enum GmailComposeMode {
  SEND = 'send',
  DRAFT = 'draft',
}

interface ComposeDraftState {
  to: string;
  cc: string;
  subject: string;
  body: string;
}

interface GoogleGmailViewProps {
  onNotify: (msg: string) => void;
  onAuthRequired: () => void;
  onRequestConfirm: (req: WorkspaceConfirmRequest) => void;
}

export const GoogleGmailView: React.FC<GoogleGmailViewProps> = ({
  onNotify,
  onAuthRequired,
  onRequestConfirm,
}) => {
  const { locale, t } = useLocale();
  const [mailbox, setMailbox] = useState<MailBoxFilter>(MailBoxFilter.INBOX);
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [labels, setLabels] = useState<GmailLabelItem[]>([]);
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [composeModal, setComposeModal] = useState<ComposeDraftState | null>(null);
  const [composeError, setComposeError] = useState<string | null>(null);

  const loadMail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [labelList, msgList] = await Promise.all([
        listGmailLabels(),
        listGmailMessages({
          labelId: mailbox,
          q: appliedSearch,
          maxResults: 20,
        }),
      ]);
      setLabels(labelList);
      setMessages(msgList);
      setSelectedMessageId((curr) =>
        curr && msgList.some((m) => m.id === curr) ? curr : (msgList[0]?.id ?? null)
      );
    } catch (err) {
      if (err instanceof GoogleWorkspaceAuthError) {
        onAuthRequired();
        return;
      }
      setError(err instanceof Error ? err.message : t('gmail.errLoad'));
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, mailbox, onAuthRequired, t]);

  useEffect(() => {
    void loadMail();
  }, [loadMail]);

  const selectedMessage = useMemo(
    () => messages.find((m) => m.id === selectedMessageId) ?? null,
    [messages, selectedMessageId]
  );

  const inboxUnreadCount = useMemo(
    () => labels.find((l) => l.id === 'INBOX')?.messagesUnread ?? null,
    [labels]
  );

  const handleToggleUnread = (msg: GmailMessageSummary) => {
    const markRead = msg.isUnread;
    onRequestConfirm({
      title: markRead ? t('gmail.confirmMarkReadTitle') : t('gmail.confirmMarkUnreadTitle'),
      description: markRead ? t('gmail.confirmMarkReadDesc') : t('gmail.confirmMarkUnreadDesc'),
      confirmLabel: markRead ? t('gmail.markRead') : t('gmail.markUnread'),
      details: [
        { label: t('gmail.fromLabel'), value: msg.from },
        { label: t('gmail.subjectLabel'), value: msg.subject },
      ],
      onConfirm: async () => {
        await modifyGmailMessageLabels({
          messageId: msg.id,
          ...(markRead
            ? { removeLabelIds: ['UNREAD'] }
            : { addLabelIds: ['UNREAD'] }),
        });
        onNotify(markRead ? t('gmail.notifyMarkedRead') : t('gmail.notifyMarkedUnread'));
        await loadMail();
      },
    });
  };

  const handleToggleStar = (msg: GmailMessageSummary) => {
    const addStar = !msg.isStarred;
    onRequestConfirm({
      title: addStar ? t('gmail.confirmStarTitle') : t('gmail.confirmUnstarTitle'),
      description: addStar ? t('gmail.confirmStarDesc') : t('gmail.confirmUnstarDesc'),
      confirmLabel: addStar ? t('gmail.starBtn') : t('gmail.unstarBtn'),
      details: [
        { label: t('gmail.fromLabel'), value: msg.from },
        { label: t('gmail.subjectLabel'), value: msg.subject },
      ],
      onConfirm: async () => {
        await modifyGmailMessageLabels({
          messageId: msg.id,
          ...(addStar
            ? { addLabelIds: ['STARRED'] }
            : { removeLabelIds: ['STARRED'] }),
        });
        onNotify(addStar ? t('gmail.notifyStarred') : t('gmail.notifyUnstarred'));
        await loadMail();
      },
    });
  };

  const handleArchiveMessage = (msg: GmailMessageSummary) => {
    onRequestConfirm({
      title: t('gmail.confirmArchiveTitle'),
      description: t('gmail.confirmArchiveDesc'),
      confirmLabel: t('gmail.archiveBtn'),
      details: [
        { label: t('gmail.fromLabel'), value: msg.from },
        { label: t('gmail.subjectLabel'), value: msg.subject },
      ],
      onConfirm: async () => {
        await modifyGmailMessageLabels({
          messageId: msg.id,
          removeLabelIds: ['INBOX'],
        });
        onNotify(t('gmail.notifyArchived'));
        await loadMail();
      },
    });
  };

  const handleTrashMessage = (msg: GmailMessageSummary) => {
    const isAlreadyTrashed = msg.labelIds.includes('TRASH');
    onRequestConfirm({
      title: isAlreadyTrashed
        ? t('gmail.confirmDeletePermTitle')
        : t('gmail.confirmTrashTitle'),
      description: isAlreadyTrashed
        ? t('gmail.confirmDeletePermDesc')
        : t('gmail.confirmTrashDesc'),
      confirmLabel: isAlreadyTrashed ? t('gmail.deletePermBtn') : t('gmail.trashBtn'),
      destructive: true,
      details: [
        { label: t('gmail.fromLabel'), value: msg.from },
        { label: t('gmail.subjectLabel'), value: msg.subject },
      ],
      onConfirm: async () => {
        if (isAlreadyTrashed) {
          await deleteGmailMessagePermanently(msg.id);
          onNotify(t('gmail.notifyDeletedPerm'));
        } else {
          await trashGmailMessage(msg.id);
          onNotify(t('gmail.notifyTrashed'));
        }
        await loadMail();
      },
    });
  };

  const handleConfirmCompose = (mode: GmailComposeMode) => {
    if (!composeModal) return;
    setComposeError(null);

    if (mode === GmailComposeMode.SEND && !composeModal.to.trim()) {
      setComposeError(t('gmail.errRecipientRequired'));
      return;
    }
    if (!composeModal.subject.trim() && !composeModal.body.trim()) {
      setComposeError(t('gmail.errContentRequired'));
      return;
    }

    const payload = {
      to: composeModal.to.trim(),
      cc: composeModal.cc.trim() || undefined,
      subject: composeModal.subject.trim() || t('gmail.noSubject'),
      body: composeModal.body,
    };

    onRequestConfirm({
      title: mode === GmailComposeMode.SEND ? t('gmail.confirmSendTitle') : t('gmail.confirmDraftTitle'),
      description: mode === GmailComposeMode.SEND ? t('gmail.confirmSendDesc') : t('gmail.confirmDraftDesc'),
      confirmLabel: mode === GmailComposeMode.SEND ? t('gmail.sendBtn') : t('gmail.saveDraftBtn'),
      details: [
        { label: t('gmail.toLabel'), value: payload.to || '—' },
        ...(payload.cc ? [{ label: 'Cc', value: payload.cc }] : []),
        { label: t('gmail.subjectLabel'), value: payload.subject },
        {
          label: t('gmail.messageBodyLabel'),
          value: payload.body.slice(0, 160) || '—',
        },
      ],
      onConfirm: async () => {
        if (mode === GmailComposeMode.SEND) {
          await sendGmailMessage(payload);
          onNotify(t('gmail.notifySent', { to: payload.to }));
        } else {
          await createGmailDraft(payload);
          onNotify(t('gmail.notifyDraftSaved'));
        }
        setComposeModal(null);
        await loadMail();
      },
    });
  };

  const mailboxButtons: Array<{ id: MailBoxFilter; label: string; badge?: number | null }> = [
    { id: MailBoxFilter.INBOX, label: t('gmail.boxInbox'), badge: inboxUnreadCount },
    { id: MailBoxFilter.STARRED, label: t('gmail.boxStarred') },
    { id: MailBoxFilter.SENT, label: t('gmail.boxSent') },
    { id: MailBoxFilter.DRAFT, label: t('gmail.boxDrafts') },
    { id: MailBoxFilter.TRASH, label: t('gmail.boxTrash') },
    { id: MailBoxFilter.ALL, label: t('gmail.boxAll') },
  ];

  return (
    <div className="w-full flex-1 flex flex-col space-y-4">
      {/* Toolbar */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {mailboxButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setMailbox(btn.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                mailbox === btn.id
                  ? 'bg-[#F6821F]/15 text-white border border-[#F6821F]/50'
                  : 'bg-[#090D16] text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              <span>{btn.label}</span>
              {typeof btn.badge === 'number' && btn.badge > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-[#F6821F] text-slate-950 font-semibold">
                  {btn.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedSearch(searchQuery);
            }}
            className="relative flex-1 min-w-[180px]"
          >
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('gmail.searchPlaceholder')}
              className="w-full bg-[#090D16] border border-slate-700 rounded-md pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#F6821F]"
            />
          </form>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadMail()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('workspace.refresh')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setComposeError(null);
              setComposeModal({ to: '', cc: '', subject: '', body: '' });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('gmail.composeBtn')}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Master-detail mailbox */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Message List */}
        <div className="lg:col-span-5 flex flex-col bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-white">
              <Inbox className="w-3.5 h-3.5 text-[#F6821F]" />
              <span>{t('gmail.messagesHeader')}</span>
            </span>
            <span className="font-mono text-[11px]">{messages.length}</span>
          </div>

          {loading && messages.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">{t('gmail.loading')}</div>
          ) : messages.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">{t('gmail.empty')}</div>
          ) : (
            <div className="divide-y divide-slate-800/70 max-h-[560px] overflow-y-auto">
              {messages.map((msg) => {
                const isSelected = msg.id === selectedMessageId;
                return (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => setSelectedMessageId(msg.id)}
                    className={`w-full text-left p-3.5 transition-colors space-y-1 ${
                      isSelected
                        ? 'bg-[#F6821F]/12 border-l-2 border-l-[#F6821F]'
                        : 'hover:bg-slate-800/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs truncate ${
                          msg.isUnread ? 'font-bold text-white' : 'font-medium text-slate-300'
                        }`}
                      >
                        {msg.from}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {msg.isStarred && <Star className="w-3 h-3 text-amber-400 fill-amber-400" />}
                        {msg.isUnread && (
                          <span className="w-2 h-2 rounded-full bg-[#F6821F]" aria-hidden="true" />
                        )}
                      </div>
                    </div>
                    <div
                      className={`text-xs truncate ${
                        msg.isUnread ? 'font-semibold text-white' : 'text-slate-200'
                      }`}
                    >
                      {msg.subject}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span className="truncate">{msg.snippet}</span>
                      <span className="font-mono text-[10px] shrink-0">
                        {new Date(msg.internalDateMs).toLocaleDateString(locale)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Message Detail */}
        <div className="lg:col-span-7 h-full bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden min-h-[420px] flex flex-col">
          {selectedMessage ? (
            <>
              <div className="p-4 border-b border-slate-800/80 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h3 className="font-display text-base font-semibold text-white">
                    {selectedMessage.subject}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setComposeError(null);
                        setComposeModal({
                          to: selectedMessage.from,
                          cc: '',
                          subject: selectedMessage.subject.startsWith('Re:')
                            ? selectedMessage.subject
                            : `Re: ${selectedMessage.subject}`,
                          body: `\n\n--- ${selectedMessage.from} ---\n${selectedMessage.bodyText.slice(0, 600)}`,
                        });
                      }}
                      title={t('gmail.replyBtn')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border border-slate-700 hover:border-[#F6821F] text-slate-200 hover:text-white transition-colors"
                    >
                      <Reply className="w-3.5 h-3.5" />
                      <span>{t('gmail.replyBtn')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleUnread(selectedMessage)}
                      title={selectedMessage.isUnread ? t('gmail.markRead') : t('gmail.markUnread')}
                      className="p-1.5 rounded border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white transition-colors"
                    >
                      {selectedMessage.isUnread ? (
                        <MailOpen className="w-3.5 h-3.5" />
                      ) : (
                        <Mail className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleStar(selectedMessage)}
                      title={selectedMessage.isStarred ? t('gmail.unstarBtn') : t('gmail.starBtn')}
                      className="p-1.5 rounded border border-slate-700 hover:border-amber-400 text-slate-300 hover:text-amber-400 transition-colors"
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          selectedMessage.isStarred ? 'text-amber-400 fill-amber-400' : ''
                        }`}
                      />
                    </button>

                    {selectedMessage.labelIds.includes('INBOX') && (
                      <button
                        type="button"
                        onClick={() => handleArchiveMessage(selectedMessage)}
                        title={t('gmail.archiveBtn')}
                        className="p-1.5 rounded border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white transition-colors"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleTrashMessage(selectedMessage)}
                      title={
                        selectedMessage.labelIds.includes('TRASH')
                          ? t('gmail.deletePermBtn')
                          : t('gmail.trashBtn')
                      }
                      className="p-1.5 rounded border border-slate-700 hover:border-red-500 text-slate-300 hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="text-xs text-slate-400 space-y-1">
                  <div>
                    <span className="text-slate-500">{t('gmail.fromLabel')}:</span>{' '}
                    <span className="text-slate-200">{selectedMessage.from}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">{t('gmail.toLabel')}:</span>{' '}
                    <span className="text-slate-300">{selectedMessage.to}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">{t('gmail.dateLabel')}:</span>{' '}
                    <span className="font-mono text-[11px]">
                      {new Date(selectedMessage.internalDateMs).toLocaleString(locale)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-4 flex-1 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed max-h-[440px] overflow-y-auto">
                {selectedMessage.bodyText || selectedMessage.snippet || t('gmail.emptyBody')}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-xs text-slate-400">
              {t('gmail.selectMessageHint')}
            </div>
          )}
        </div>
      </div>

      {/* Compose Email Modal */}
      {composeModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-xl w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-display text-base font-semibold text-white">
                {t('gmail.composeTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setComposeModal(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {composeError && (
              <div className="p-2.5 rounded bg-red-950/40 border border-red-800/60 text-xs text-red-200">
                {composeError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('gmail.toLabel')}
                </label>
                <input
                  type="email"
                  value={composeModal.to}
                  onChange={(e) =>
                    setComposeModal((prev) => (prev ? { ...prev, to: e.target.value } : prev))
                  }
                  placeholder="destinatario@empresa.com"
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Cc ({t('gmail.optional')})
                </label>
                <input
                  type="text"
                  value={composeModal.cc}
                  onChange={(e) =>
                    setComposeModal((prev) => (prev ? { ...prev, cc: e.target.value } : prev))
                  }
                  placeholder="copia@empresa.com"
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('gmail.subjectLabel')}
                </label>
                <input
                  type="text"
                  value={composeModal.subject}
                  onChange={(e) =>
                    setComposeModal((prev) => (prev ? { ...prev, subject: e.target.value } : prev))
                  }
                  placeholder={t('gmail.subjectPlaceholder')}
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('gmail.messageBodyLabel')}
                </label>
                <textarea
                  rows={7}
                  value={composeModal.body}
                  onChange={(e) =>
                    setComposeModal((prev) => (prev ? { ...prev, body: e.target.value } : prev))
                  }
                  placeholder={t('gmail.bodyPlaceholder')}
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setComposeModal(null)}
                className="px-3.5 py-2 text-xs text-slate-300 hover:text-white border border-slate-700 rounded-md"
              >
                {t('workspace.cancel')}
              </button>
              <button
                type="button"
                onClick={() => handleConfirmCompose(GmailComposeMode.DRAFT)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md"
              >
                <FileEdit className="w-3.5 h-3.5" />
                <span>{t('gmail.saveDraftBtn')}</span>
              </button>
              <button
                type="button"
                onClick={() => handleConfirmCompose(GmailComposeMode.SEND)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t('gmail.reviewSendBtn')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
