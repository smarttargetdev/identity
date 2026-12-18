/**
 * File: GoogleKeepView.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Painel interativo do Google Keep API (aviso de delegação corporativa Workspace, listagem de notas, criação e exclusão confirmada).
 * Version: 1.0.0
 * Created: 2026-12-17
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Plus,
  RefreshCw,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { useLocale } from '../hooks/UseLocale';
import {
  createGoogleKeepNote,
  deleteGoogleKeepNote,
  listGoogleKeepNotes,
  type GoogleKeepNote,
} from '../libraries/GoogleKeep';
import { GoogleWorkspaceAuthError } from '../libraries/GoogleWorkspaceAuth';
import type { WorkspaceConfirmRequest } from './WorkspaceConfirmModal';

interface GoogleKeepViewProps {
  onNotify: (msg: string) => void;
  onAuthRequired: () => void;
  onRequestConfirm: (req: WorkspaceConfirmRequest) => void;
}

export const GoogleKeepView: React.FC<GoogleKeepViewProps> = ({
  onNotify,
  onAuthRequired,
  onRequestConfirm,
}) => {
  const { locale, t } = useLocale();
  const [notes, setNotes] = useState<GoogleKeepNote[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noteModal, setNoteModal] = useState<{ title: string; text: string } | null>(null);

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listGoogleKeepNotes();
      setNotes(list);
    } catch (err) {
      if (err instanceof GoogleWorkspaceAuthError) {
        onAuthRequired();
        return;
      }
      setError(err instanceof Error ? err.message : t('keep.errLoad'));
    } finally {
      setLoading(false);
    }
  }, [onAuthRequired, t]);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteModal) return;
    const title = noteModal.title.trim();
    const text = noteModal.text.trim();
    if (!title && !text) return;

    onRequestConfirm({
      title: t('keep.confirmCreateTitle'),
      description: t('keep.confirmCreateDesc'),
      confirmLabel: t('keep.createNoteBtn'),
      details: [
        { label: t('keep.titleLabel'), value: title || t('keep.untitledNote') },
        ...(text ? [{ label: t('keep.bodyLabel'), value: text }] : []),
      ],
      onConfirm: async () => {
        await createGoogleKeepNote(title, text);
        setNoteModal(null);
        onNotify(t('keep.notifyCreated', { title: title || t('keep.untitledNote') }));
        await loadNotes();
      },
    });
  };

  const handleDeleteNote = (note: GoogleKeepNote) => {
    const label = note.title || t('keep.untitledNote');
    onRequestConfirm({
      title: t('keep.confirmDeleteTitle'),
      description: t('keep.confirmDeleteDesc'),
      confirmLabel: t('keep.deleteNote'),
      destructive: true,
      details: [{ label: t('keep.titleLabel'), value: label }],
      onConfirm: async () => {
        await deleteGoogleKeepNote(note.name);
        onNotify(t('keep.notifyDeleted', { title: label }));
        await loadNotes();
      },
    });
  };

  return (
    <div className="w-full flex-1 flex flex-col space-y-4">
      {/* Enterprise Notice */}
      <div className="bg-amber-950/25 border border-amber-800/60 rounded-lg p-4 flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <p className="text-xs text-amber-100/90 leading-relaxed">{t('keep.enterpriseNotice')}</p>
      </div>

      {/* Toolbar */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-white">
          <StickyNote className="w-4 h-4 text-[#F6821F]" />
          <span>{t('keep.notesTitle')}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadNotes()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('workspace.refresh')}</span>
          </button>
          <button
            type="button"
            onClick={() => setNoteModal({ title: '', text: '' })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('keep.newNote')}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Notes Grid */}
      <div className="flex-1 bg-[#111827] border border-slate-800/90 rounded-lg p-4">
        {loading && notes.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">{t('keep.loading')}</div>
        ) : notes.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">{t('keep.empty')}</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {notes.map((note) => {
              const bodyText = note.body?.text?.text;
              const listItems = note.body?.list?.listItems || [];
              return (
                <div
                  key={note.name}
                  className="bg-[#090D16] border border-slate-800 rounded-lg p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-white">
                        {note.title || t('keep.untitledNote')}
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(note)}
                        title={t('keep.deleteNote')}
                        aria-label={`${t('keep.deleteNote')}: ${
                          note.title || t('keep.untitledNote')
                        }`}
                        className="p-1 rounded border border-slate-700 hover:border-red-500 text-slate-400 hover:text-red-400 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {bodyText && (
                      <p className="text-xs text-slate-300 whitespace-pre-line">{bodyText}</p>
                    )}
                    {listItems.length > 0 && (
                      <ul className="space-y-1 text-xs text-slate-300">
                        {listItems.map((item, idx) => (
                          <li key={idx} className={item.checked ? 'line-through text-slate-500' : ''}>
                            • {item.text?.text || ''}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {note.updateTime && (
                    <div className="text-[11px] font-mono text-slate-500">
                      {new Date(note.updateTime).toLocaleString(locale)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Note Modal */}
      {noteModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-display text-base font-semibold text-white">
                {t('keep.modalCreateTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setNoteModal(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitNote} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('keep.titleLabel')}
                </label>
                <input
                  type="text"
                  value={noteModal.title}
                  onChange={(e) =>
                    setNoteModal((prev) => (prev ? { ...prev, title: e.target.value } : prev))
                  }
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('keep.bodyLabel')}
                </label>
                <textarea
                  rows={4}
                  required
                  value={noteModal.text}
                  onChange={(e) =>
                    setNoteModal((prev) => (prev ? { ...prev, text: e.target.value } : prev))
                  }
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNoteModal(null)}
                  className="px-4 py-2 text-xs text-slate-300 hover:text-white border border-slate-700 rounded-md"
                >
                  {t('workspace.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
                >
                  {t('keep.createNoteBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
