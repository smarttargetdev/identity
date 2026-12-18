/**
 * File: GoogleChatView.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Painel interativo do Google Chat (espaços, mensagens, criação de espaço, envio/exclusão confirmada e link para configuração do app no Cloud Console).
 * Version: 1.0.0
 * Created: 2026-12-17
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useLocale } from '../hooks/UseLocale';
import { FIREBASE_PROJECT_ID } from '../libraries/Firebase';
import {
  createGoogleChatSpace,
  deleteGoogleChatMessage,
  listGoogleChatMessages,
  listGoogleChatSpaces,
  sendGoogleChatMessage,
  type GoogleChatMessage,
  type GoogleChatSpace,
} from '../libraries/GoogleChat';
import { GoogleWorkspaceAuthError } from '../libraries/GoogleWorkspaceAuth';
import type { WorkspaceConfirmRequest } from './WorkspaceConfirmModal';

interface GoogleChatViewProps {
  onNotify: (msg: string) => void;
  onAuthRequired: () => void;
  onRequestConfirm: (req: WorkspaceConfirmRequest) => void;
}

export const GoogleChatView: React.FC<GoogleChatViewProps> = ({
  onNotify,
  onAuthRequired,
  onRequestConfirm,
}) => {
  const { locale, t } = useLocale();
  const [spaces, setSpaces] = useState<GoogleChatSpace[]>([]);
  const [selectedSpaceName, setSelectedSpaceName] = useState<string | null>(null);
  const [messages, setMessages] = useState<GoogleChatMessage[]>([]);
  const [loadingSpaces, setLoadingSpaces] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newSpaceName, setNewSpaceName] = useState<string | null>(null);
  const [messageDraft, setMessageDraft] = useState('');

  const chatConfigUrl = `https://console.cloud.google.com/apis/api/chat.googleapis.com/hangouts-chat?project=${FIREBASE_PROJECT_ID}`;

  const loadSpaces = useCallback(async () => {
    setLoadingSpaces(true);
    setError(null);
    try {
      const list = await listGoogleChatSpaces();
      setSpaces(list);
      setSelectedSpaceName((curr) => curr || list[0]?.name || null);
    } catch (err) {
      if (err instanceof GoogleWorkspaceAuthError) {
        onAuthRequired();
        return;
      }
      setError(err instanceof Error ? err.message : t('chat.errLoadSpaces'));
    } finally {
      setLoadingSpaces(false);
    }
  }, [onAuthRequired, t]);

  const loadMessages = useCallback(
    async (spaceName: string) => {
      setLoadingMessages(true);
      setError(null);
      try {
        const list = await listGoogleChatMessages(spaceName);
        setMessages(list);
      } catch (err) {
        if (err instanceof GoogleWorkspaceAuthError) {
          onAuthRequired();
          return;
        }
        setError(err instanceof Error ? err.message : t('chat.errLoadMessages'));
        setMessages([]);
      } finally {
        setLoadingMessages(false);
      }
    },
    [onAuthRequired, t]
  );

  useEffect(() => {
    void loadSpaces();
  }, [loadSpaces]);

  useEffect(() => {
    if (selectedSpaceName) {
      void loadMessages(selectedSpaceName);
    } else {
      setMessages([]);
    }
  }, [loadMessages, selectedSpaceName]);

  const activeSpace = spaces.find((s) => s.name === selectedSpaceName) || null;

  const handleSubmitNewSpace = (e: React.FormEvent) => {
    e.preventDefault();
    const displayName = (newSpaceName || '').trim();
    if (!displayName) return;
    onRequestConfirm({
      title: t('chat.confirmCreateSpaceTitle'),
      description: t('chat.confirmCreateSpaceDesc'),
      confirmLabel: t('chat.createSpaceBtn'),
      details: [{ label: t('chat.spaceNameLabel'), value: displayName }],
      onConfirm: async () => {
        const created = await createGoogleChatSpace(displayName);
        setNewSpaceName(null);
        onNotify(t('chat.notifySpaceCreated', { name: created.displayName || displayName }));
        await loadSpaces();
        setSelectedSpaceName(created.name);
      },
    });
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const text = messageDraft.trim();
    if (!text || !selectedSpaceName) return;
    const spaceLabel = activeSpace?.displayName || selectedSpaceName;
    onRequestConfirm({
      title: t('chat.confirmSendTitle'),
      description: t('chat.confirmSendDesc'),
      confirmLabel: t('chat.sendBtn'),
      details: [
        { label: t('chat.spaceNameLabel'), value: spaceLabel },
        { label: t('chat.messageLabel'), value: text },
      ],
      onConfirm: async () => {
        await sendGoogleChatMessage(selectedSpaceName, text);
        setMessageDraft('');
        onNotify(t('chat.notifySent'));
        await loadMessages(selectedSpaceName);
      },
    });
  };

  const handleDeleteMessage = (msg: GoogleChatMessage) => {
    if (!selectedSpaceName) return;
    onRequestConfirm({
      title: t('chat.confirmDeleteMsgTitle'),
      description: t('chat.confirmDeleteMsgDesc'),
      confirmLabel: t('chat.deleteMsgBtn'),
      destructive: true,
      details: [{ label: t('chat.messageLabel'), value: msg.text || msg.name }],
      onConfirm: async () => {
        await deleteGoogleChatMessage(msg.name);
        onNotify(t('chat.notifyDeleted'));
        await loadMessages(selectedSpaceName);
      },
    });
  };

  return (
    <div className="w-full flex-1 flex flex-col space-y-4">
      {/* Workspace Prerequisite Banner */}
      <div className="bg-amber-950/25 border border-amber-800/60 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-100/90 leading-relaxed">
            {t('chat.prerequisiteNotice')}
          </p>
        </div>
        <a
          href={chatConfigUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-amber-700/70 text-amber-200 rounded-md shrink-0"
        >
          <span>{t('chat.configureAppLink')}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Toolbar */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-white">
          <MessageSquare className="w-4 h-4 text-[#F6821F]" />
          <span>{t('chat.spacesTitle')}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loadingSpaces}
            onClick={() => void loadSpaces()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingSpaces ? 'animate-spin' : ''}`} />
            <span>{t('workspace.refresh')}</span>
          </button>
          <button
            type="button"
            onClick={() => setNewSpaceName('')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('chat.newSpace')}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0">
        {/* Spaces Sidebar */}
        <div className="lg:col-span-4 bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden flex flex-col">
          {loadingSpaces && spaces.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">{t('chat.loadingSpaces')}</div>
          ) : spaces.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">{t('chat.emptySpaces')}</div>
          ) : (
            <div className="divide-y divide-slate-800/70 overflow-y-auto max-h-[500px]">
              {spaces.map((space) => {
                const isSelected = selectedSpaceName === space.name;
                return (
                  <button
                    key={space.name}
                    type="button"
                    onClick={() => setSelectedSpaceName(space.name)}
                    className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#F6821F]/15 border-l-2 border-l-[#F6821F]'
                        : 'hover:bg-slate-800/30'
                    }`}
                  >
                    <div className="text-xs font-semibold text-white truncate">
                      {space.displayName || space.name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5 truncate">
                      {space.spaceType || space.type || space.name}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Messages Thread */}
        <div className="lg:col-span-8 bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden flex flex-col">
          {!selectedSpaceName ? (
            <div className="flex-1 p-8 flex items-center justify-center text-xs text-slate-400">
              {t('chat.selectSpacePrompt')}
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between text-xs">
                <span className="font-semibold text-white truncate">
                  {activeSpace?.displayName || selectedSpaceName}
                </span>
                <button
                  type="button"
                  disabled={loadingMessages}
                  onClick={() => void loadMessages(selectedSpaceName)}
                  className="text-slate-400 hover:text-white p-1"
                  title={t('workspace.refresh')}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingMessages ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70 max-h-[420px]">
                {loadingMessages && messages.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    {t('chat.loadingMessages')}
                  </div>
                ) : messages.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    {t('chat.emptyMessages')}
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.name}
                      className="p-3.5 flex items-start justify-between gap-3 hover:bg-slate-800/30"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 text-[11px] text-slate-400">
                          <span className="font-semibold text-slate-200">
                            {msg.sender?.displayName || msg.sender?.name || 'Workspace'}
                          </span>
                          {msg.createTime && (
                            <span className="font-mono">
                              {new Date(msg.createTime).toLocaleString(locale)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-200 whitespace-pre-wrap">
                          {msg.text || msg.formattedText || ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteMessage(msg)}
                        title={t('chat.deleteMsgBtn')}
                        aria-label={t('chat.deleteMsgBtn')}
                        className="p-1.5 rounded border border-slate-700 hover:border-red-500 text-slate-300 hover:text-red-400 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleSendMessage}
                className="p-3.5 border-t border-slate-800/80 bg-[#0D131F] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={messageDraft}
                  onChange={(e) => setMessageDraft(e.target.value)}
                  placeholder={t('chat.messagePlaceholder')}
                  aria-label={t('chat.messagePlaceholder')}
                  className="flex-1 bg-[#090D16] border border-slate-700 rounded-md px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
                <button
                  type="submit"
                  disabled={!messageDraft.trim()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] disabled:opacity-50 text-slate-950 rounded-md cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{t('chat.sendBtn')}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Create Space Modal */}
      {newSpaceName !== null && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-display text-base font-semibold text-white">
                {t('chat.modalSpaceTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setNewSpaceName(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitNewSpace} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('chat.spaceNameLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={newSpaceName}
                  onChange={(e) => setNewSpaceName(e.target.value)}
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewSpaceName(null)}
                  className="px-4 py-2 text-xs text-slate-300 hover:text-white border border-slate-700 rounded-md"
                >
                  {t('workspace.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
                >
                  {t('chat.createSpaceBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
