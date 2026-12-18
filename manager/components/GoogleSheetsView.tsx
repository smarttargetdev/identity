/**
 * File: GoogleSheetsView.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Painel interativo do Google Sheets (listagem via Drive, leitura dinâmica das abas reais, preview de células, criação e adição de linha com confirmação).
 * Version: 1.0.0
 * Created: 2026-12-17
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ExternalLink,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Search,
  Table2,
  X,
} from 'lucide-react';
import { useLocale } from '../hooks/UseLocale';
import {
  appendGoogleSheetRow,
  createGoogleSpreadsheet,
  getGoogleSpreadsheet,
  getGoogleSheetValues,
  listGoogleSpreadsheetsFromDrive,
  type DriveSpreadsheetItem,
  type GoogleSpreadsheetDocument,
} from '../libraries/GoogleSheets';
import { GoogleWorkspaceAuthError } from '../libraries/GoogleWorkspaceAuth';
import type { WorkspaceConfirmRequest } from './WorkspaceConfirmModal';

interface GoogleSheetsViewProps {
  onNotify: (msg: string) => void;
  onAuthRequired: () => void;
  onRequestConfirm: (req: WorkspaceConfirmRequest) => void;
}

export const GoogleSheetsView: React.FC<GoogleSheetsViewProps> = ({
  onNotify,
  onAuthRequired,
  onRequestConfirm,
}) => {
  const { locale, t } = useLocale();
  const [spreadsheets, setSpreadsheets] = useState<DriveSpreadsheetItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeDoc, setActiveDoc] = useState<GoogleSpreadsheetDocument | null>(null);
  const [selectedSheetTitle, setSelectedSheetTitle] = useState<string>('');
  const [rows, setRows] = useState<string[][]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [createModalTitle, setCreateModalTitle] = useState<string | null>(null);
  const [appendRowRaw, setAppendRowRaw] = useState('');

  const loadList = useCallback(async () => {
    setLoadingList(true);
    setError(null);
    try {
      const files = await listGoogleSpreadsheetsFromDrive(searchQuery);
      setSpreadsheets(files);
      setSelectedId((curr) => curr || files[0]?.id || null);
    } catch (err) {
      if (err instanceof GoogleWorkspaceAuthError) {
        onAuthRequired();
        return;
      }
      setError(err instanceof Error ? err.message : t('sheets.errLoadList'));
    } finally {
      setLoadingList(false);
    }
  }, [onAuthRequired, searchQuery, t]);

  const loadSheetValues = useCallback(
    async (spreadsheetId: string, tabTitle: string) => {
      if (!tabTitle) {
        setRows([]);
        return;
      }
      const range = `'${tabTitle.replace(/'/g, "''")}'!A1:Z50`;
      const result = await getGoogleSheetValues(spreadsheetId, range);
      setRows(result.values || []);
    },
    []
  );

  const loadSpreadsheetDetail = useCallback(
    async (spreadsheetId: string) => {
      setLoadingDetail(true);
      setError(null);
      try {
        const doc = await getGoogleSpreadsheet(spreadsheetId);
        setActiveDoc(doc);
        const firstTab = doc.sheets?.[0]?.properties?.title || '';
        setSelectedSheetTitle(firstTab);
        if (firstTab) {
          await loadSheetValues(doc.spreadsheetId, firstTab);
        } else {
          setRows([]);
        }
      } catch (err) {
        if (err instanceof GoogleWorkspaceAuthError) {
          onAuthRequired();
          return;
        }
        setError(err instanceof Error ? err.message : t('sheets.errLoadDetail'));
        setActiveDoc(null);
        setRows([]);
      } finally {
        setLoadingDetail(false);
      }
    },
    [loadSheetValues, onAuthRequired, t]
  );

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    if (selectedId) {
      void loadSpreadsheetDetail(selectedId);
    } else {
      setActiveDoc(null);
      setSelectedSheetTitle('');
      setRows([]);
    }
  }, [loadSpreadsheetDetail, selectedId]);

  const handleSelectSheetTab = async (tabTitle: string) => {
    setSelectedSheetTitle(tabTitle);
    if (!activeDoc) return;
    setLoadingDetail(true);
    try {
      await loadSheetValues(activeDoc.spreadsheetId, tabTitle);
    } catch (err) {
      if (err instanceof GoogleWorkspaceAuthError) {
        onAuthRequired();
        return;
      }
      setError(err instanceof Error ? err.message : t('sheets.errLoadDetail'));
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSubmitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const title = (createModalTitle || '').trim();
    if (!title) return;
    onRequestConfirm({
      title: t('sheets.confirmCreateTitle'),
      description: t('sheets.confirmCreateDesc'),
      confirmLabel: t('sheets.createBtn'),
      details: [{ label: t('sheets.titleLabel'), value: title }],
      onConfirm: async () => {
        const created = await createGoogleSpreadsheet(title);
        setCreateModalTitle(null);
        onNotify(t('sheets.notifyCreated', { title: created.properties.title }));
        await loadList();
        setSelectedId(created.spreadsheetId);
      },
    });
  };

  const handleSubmitAppendRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoc || !selectedSheetTitle) return;
    const cells = appendRowRaw
      .split(',')
      .map((cell) => cell.trim())
      .filter((cell, idx, arr) => idx < arr.length - 1 || cell !== '' || arr.length === 1);
    if (cells.length === 0 || (cells.length === 1 && !cells[0])) return;

    onRequestConfirm({
      title: t('sheets.confirmAppendTitle'),
      description: t('sheets.confirmAppendDesc'),
      confirmLabel: t('sheets.appendBtn'),
      details: [
        { label: t('sheets.spreadsheetLabel'), value: activeDoc.properties.title },
        { label: t('sheets.tabLabel'), value: selectedSheetTitle },
        { label: t('sheets.valuesLabel'), value: cells.join(' | ') },
      ],
      onConfirm: async () => {
        await appendGoogleSheetRow(activeDoc.spreadsheetId, selectedSheetTitle, cells);
        setAppendRowRaw('');
        onNotify(t('sheets.notifyAppended', { tab: selectedSheetTitle }));
        await loadSheetValues(activeDoc.spreadsheetId, selectedSheetTitle);
      },
    });
  };

  return (
    <div className="w-full flex-1 flex flex-col space-y-4">
      {/* Toolbar */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('sheets.searchPlaceholder')}
            aria-label={t('sheets.searchPlaceholder')}
            className="w-full bg-[#090D16] border border-slate-700 rounded-md pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#F6821F]"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loadingList}
            onClick={() => void loadList()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            <span>{t('workspace.refresh')}</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateModalTitle('')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('sheets.newSpreadsheet')}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0">
        {/* Spreadsheets List */}
        <div className="lg:col-span-4 bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between text-xs">
            <span className="font-medium text-white flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#F6821F]" />
              <span>{t('sheets.listTitle')}</span>
            </span>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {spreadsheets.length}
            </span>
          </div>
          {loadingList && spreadsheets.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">{t('sheets.loading')}</div>
          ) : spreadsheets.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">{t('sheets.empty')}</div>
          ) : (
            <div className="divide-y divide-slate-800/70 overflow-y-auto max-h-[520px]">
              {spreadsheets.map((file) => {
                const isSelected = selectedId === file.id;
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => setSelectedId(file.id)}
                    className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#F6821F]/15 border-l-2 border-l-[#F6821F]'
                        : 'hover:bg-slate-800/30'
                    }`}
                  >
                    <div className="text-xs font-semibold text-white truncate">{file.name}</div>
                    {file.modifiedTime && (
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                        {new Date(file.modifiedTime).toLocaleDateString(locale)}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Spreadsheet Viewer + Append Row */}
        <div className="lg:col-span-8 bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden flex flex-col">
          {!activeDoc ? (
            <div className="flex-1 p-8 flex items-center justify-center text-xs text-slate-400">
              {loadingDetail ? t('sheets.loadingDetail') : t('sheets.selectPrompt')}
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Table2 className="w-4 h-4 text-[#F6821F] shrink-0" />
                  <h2 className="text-sm font-semibold text-white truncate">
                    {activeDoc.properties.title}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label={t('sheets.tabLabel')}
                    value={selectedSheetTitle}
                    onChange={(e) => void handleSelectSheetTab(e.target.value)}
                    className="bg-[#090D16] border border-slate-700 rounded-md px-2.5 py-1 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                  >
                    {activeDoc.sheets.map((s) => (
                      <option key={s.properties.sheetId} value={s.properties.title}>
                        {s.properties.title}
                      </option>
                    ))}
                  </select>
                  {activeDoc.spreadsheetUrl && (
                    <a
                      href={activeDoc.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={t('sheets.openInGoogle')}
                      className="p-1.5 rounded border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-auto p-4">
                {loadingDetail ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    {t('sheets.loadingDetail')}
                  </div>
                ) : rows.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">{t('sheets.emptyTab')}</div>
                ) : (
                  <table className="w-full border-collapse text-xs">
                    <tbody>
                      {rows.map((row, rowIdx) => (
                        <tr
                          key={rowIdx}
                          className={`border-b border-slate-800/70 ${
                            rowIdx === 0 ? 'bg-[#090D16] font-semibold text-slate-200' : 'text-slate-300'
                          }`}
                        >
                          {row.map((cell, colIdx) => (
                            <td
                              key={colIdx}
                              className="px-3 py-2 border-r border-slate-800/50 last:border-r-0 max-w-[220px] truncate"
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <form
                onSubmit={handleSubmitAppendRow}
                className="p-3.5 border-t border-slate-800/80 bg-[#0D131F] flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  value={appendRowRaw}
                  onChange={(e) => setAppendRowRaw(e.target.value)}
                  placeholder={t('sheets.appendPlaceholder')}
                  aria-label={t('sheets.appendPlaceholder')}
                  className="flex-1 min-w-[200px] bg-[#090D16] border border-slate-700 rounded-md px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
                <button
                  type="submit"
                  disabled={!appendRowRaw.trim() || !selectedSheetTitle}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] disabled:opacity-50 text-slate-950 rounded-md transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('sheets.appendBtn')}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Create Spreadsheet Modal */}
      {createModalTitle !== null && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-display text-base font-semibold text-white">
                {t('sheets.modalCreateTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setCreateModalTitle(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('sheets.titleLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={createModalTitle}
                  onChange={(e) => setCreateModalTitle(e.target.value)}
                  placeholder={t('sheets.titlePlaceholder')}
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateModalTitle(null)}
                  className="px-4 py-2 text-xs text-slate-300 hover:text-white border border-slate-700 rounded-md"
                >
                  {t('workspace.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
                >
                  {t('sheets.createBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
