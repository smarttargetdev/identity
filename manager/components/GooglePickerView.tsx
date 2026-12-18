/**
 * File: GooglePickerView.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Painel interativo do Google Picker & Drive (abertura do widget Google Picker, inspeção de metadados e exclusão confirmada).
 * Version: 1.0.0
 * Created: 2026-12-17
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ExternalLink,
  FileText,
  FolderOpen,
  Info,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useLocale } from '../hooks/UseLocale';
import {
  deleteDriveFile,
  getDriveFileMetadata,
  listRecentDriveMetadata,
  openGoogleDrivePicker,
  PickerViewPreset,
  type DriveFileMetadata,
  type PickedDriveFile,
} from '../libraries/GooglePicker';
import { GoogleWorkspaceAuthError } from '../libraries/GoogleWorkspaceAuth';
import type { WorkspaceConfirmRequest } from './WorkspaceConfirmModal';

interface GooglePickerViewProps {
  onNotify: (msg: string) => void;
  onAuthRequired: () => void;
  onRequestConfirm: (req: WorkspaceConfirmRequest) => void;
}

export const GooglePickerView: React.FC<GooglePickerViewProps> = ({
  onNotify,
  onAuthRequired,
  onRequestConfirm,
}) => {
  const { locale, t } = useLocale();
  const [preset, setPreset] = useState<PickerViewPreset>(PickerViewPreset.DOCS);
  const [multiSelect, setMultiSelect] = useState(true);
  const [pickerBusy, setPickerBusy] = useState(false);
  const [pickedFiles, setPickedFiles] = useState<PickedDriveFile[]>([]);
  const [recentFiles, setRecentFiles] = useState<DriveFileMetadata[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingRecent, setLoadingRecent] = useState(false);
  const [inspectedMeta, setInspectedMeta] = useState<DriveFileMetadata | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadRecent = useCallback(async () => {
    setLoadingRecent(true);
    setError(null);
    try {
      const files = await listRecentDriveMetadata(searchQuery);
      setRecentFiles(files);
    } catch (err) {
      if (err instanceof GoogleWorkspaceAuthError) {
        onAuthRequired();
        return;
      }
      setError(err instanceof Error ? err.message : t('picker.errLoadRecent'));
    } finally {
      setLoadingRecent(false);
    }
  }, [onAuthRequired, searchQuery, t]);

  useEffect(() => {
    void loadRecent();
  }, [loadRecent]);

  const handleOpenPicker = async () => {
    setPickerBusy(true);
    setError(null);
    try {
      const docs = await openGoogleDrivePicker({ preset, multiSelect });
      if (docs.length > 0) {
        setPickedFiles(docs);
        onNotify(t('picker.notifySelected', { count: docs.length }));
      }
    } catch (err) {
      if (err instanceof GoogleWorkspaceAuthError) {
        onAuthRequired();
        return;
      }
      setError(err instanceof Error ? err.message : t('picker.errOpenPicker'));
    } finally {
      setPickerBusy(false);
    }
  };

  const handleInspectFile = async (fileId: string) => {
    try {
      const meta = await getDriveFileMetadata(fileId);
      setInspectedMeta(meta);
    } catch (err) {
      if (err instanceof GoogleWorkspaceAuthError) {
        onAuthRequired();
        return;
      }
      onNotify(err instanceof Error ? err.message : t('picker.errMetadata'));
    }
  };

  const handleRequestDeleteFile = (file: { id: string; name: string; mimeType: string }) => {
    onRequestConfirm({
      title: t('picker.confirmDeleteTitle'),
      description: t('picker.confirmDeleteDesc'),
      confirmLabel: t('picker.deleteFile'),
      destructive: true,
      details: [
        { label: t('picker.fileNameLabel'), value: file.name },
        { label: t('picker.mimeTypeLabel'), value: file.mimeType },
      ],
      onConfirm: async () => {
        await deleteDriveFile(file.id);
        setPickedFiles((prev) => prev.filter((item) => item.id !== file.id));
        if (inspectedMeta?.id === file.id) setInspectedMeta(null);
        onNotify(t('picker.notifyDeleted', { name: file.name }));
        await loadRecent();
      },
    });
  };

  return (
    <div className="w-full flex-1 flex flex-col space-y-4">
      {/* Picker Controls */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label={t('picker.presetLabel')}
            value={preset}
            onChange={(e) => setPreset(e.target.value as PickerViewPreset)}
            className="bg-[#090D16] border border-slate-700 rounded-md px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#F6821F]"
          >
            <option value={PickerViewPreset.DOCS}>{t('picker.presetDocs')}</option>
            <option value={PickerViewPreset.SPREADSHEETS}>{t('picker.presetSheets')}</option>
            <option value={PickerViewPreset.PRESENTATIONS}>{t('picker.presetSlides')}</option>
            <option value={PickerViewPreset.FORMS}>{t('picker.presetForms')}</option>
            <option value={PickerViewPreset.FOLDERS}>{t('picker.presetFolders')}</option>
            <option value={PickerViewPreset.UPLOAD}>{t('picker.presetUpload')}</option>
          </select>

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={multiSelect}
              disabled={preset === PickerViewPreset.UPLOAD}
              onChange={(e) => setMultiSelect(e.target.checked)}
              className="rounded border-slate-600 bg-[#090D16]"
            />
            <span>{t('picker.multiSelect')}</span>
          </label>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loadingRecent}
            onClick={() => void loadRecent()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingRecent ? 'animate-spin' : ''}`} />
            <span>{t('workspace.refresh')}</span>
          </button>
          <button
            type="button"
            disabled={pickerBusy}
            onClick={() => void handleOpenPicker()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md transition-colors disabled:opacity-50 cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>{pickerBusy ? t('picker.opening') : t('picker.openPicker')}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Selected via Picker */}
      {pickedFiles.length > 0 && (
        <div className="bg-[#111827] border border-[#F6821F]/40 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between text-xs">
            <span className="font-semibold text-white">{t('picker.pickedTitle')}</span>
            <span className="text-[11px] font-mono tabular-nums text-[#F6821F]">
              {pickedFiles.length}
            </span>
          </div>
          <div className="divide-y divide-slate-800/70">
            {pickedFiles.map((doc) => (
              <div
                key={doc.id}
                className="p-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-800/30"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-white truncate">{doc.name}</div>
                  <div className="text-[11px] font-mono text-slate-400 truncate">
                    {doc.mimeType} · {doc.id}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleInspectFile(doc.id)}
                    title={t('picker.inspectMeta')}
                    aria-label={`${t('picker.inspectMeta')}: ${doc.name}`}
                    className="p-1.5 rounded border border-slate-700 hover:border-[#F6821F] text-slate-300 hover:text-[#F6821F] cursor-pointer"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>
                  {doc.url && (
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={t('picker.openInDrive')}
                      aria-label={`${t('picker.openInDrive')}: ${doc.name}`}
                      className="p-1.5 rounded border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRequestDeleteFile(doc)}
                    title={t('picker.deleteFile')}
                    aria-label={`${t('picker.deleteFile')}: ${doc.name}`}
                    className="p-1.5 rounded border border-slate-700 hover:border-red-500 text-slate-300 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Metadata Inspector */}
      {inspectedMeta && (
        <div className="bg-[#0D131F] border border-slate-700/80 rounded-lg p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-white">{t('picker.metaTitle')}</h3>
            <button
              type="button"
              onClick={() => setInspectedMeta(null)}
              className="text-[11px] text-slate-400 hover:text-white"
            >
              {t('workspace.cancel')}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-slate-400">{t('picker.fileNameLabel')}: </span>
              <span className="text-white">{inspectedMeta.name}</span>
            </div>
            <div>
              <span className="text-slate-400">{t('picker.mimeTypeLabel')}: </span>
              <span className="font-mono text-slate-200">{inspectedMeta.mimeType}</span>
            </div>
            {inspectedMeta.modifiedTime && (
              <div>
                <span className="text-slate-400">{t('picker.modifiedLabel')}: </span>
                <span className="text-slate-200">
                  {new Date(inspectedMeta.modifiedTime).toLocaleString(locale)}
                </span>
              </div>
            )}
            {inspectedMeta.owners?.[0] && (
              <div>
                <span className="text-slate-400">{t('picker.ownerLabel')}: </span>
                <span className="text-slate-200">
                  {inspectedMeta.owners[0].displayName || inspectedMeta.owners[0].emailAddress}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recent Drive Files */}
      <div className="flex-1 flex flex-col bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-white">
            <FileText className="w-4 h-4 text-[#F6821F]" />
            <span>{t('picker.recentTitle')}</span>
          </div>
          <div className="relative min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('picker.searchPlaceholder')}
              aria-label={t('picker.searchPlaceholder')}
              className="w-full bg-[#090D16] border border-slate-700 rounded-md pl-8 pr-3 py-1 text-xs text-white focus:outline-none focus:border-[#F6821F]"
            />
          </div>
        </div>

        {loadingRecent && recentFiles.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">{t('picker.loading')}</div>
        ) : recentFiles.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">{t('picker.empty')}</div>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {recentFiles.map((file) => (
              <div
                key={file.id}
                className="p-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-800/30 transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-xs font-semibold text-white truncate">{file.name}</div>
                  <div className="text-[11px] font-mono text-slate-400 truncate">
                    {file.mimeType}
                    {file.modifiedTime
                      ? ` · ${new Date(file.modifiedTime).toLocaleDateString(locale)}`
                      : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleInspectFile(file.id)}
                    title={t('picker.inspectMeta')}
                    aria-label={`${t('picker.inspectMeta')}: ${file.name}`}
                    className="p-1.5 rounded border border-slate-700 hover:border-[#F6821F] text-slate-300 hover:text-[#F6821F] cursor-pointer"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>
                  {file.webViewLink && (
                    <a
                      href={file.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={t('picker.openInDrive')}
                      aria-label={`${t('picker.openInDrive')}: ${file.name}`}
                      className="p-1.5 rounded border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRequestDeleteFile(file)}
                    title={t('picker.deleteFile')}
                    aria-label={`${t('picker.deleteFile')}: ${file.name}`}
                    className="p-1.5 rounded border border-slate-700 hover:border-red-500 text-slate-300 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
