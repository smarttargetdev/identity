/**
 * File: GoogleFormsView.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Painel interativo do Google Forms (listagem via Drive API, carregamento por formId, visualização de perguntas/respostas e edição/criação com confirmação explícita).
 * Version: 1.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useLocale } from '../hooks/UseLocale';
import {
  addGoogleFormQuestion,
  createGoogleForm,
  deleteGoogleFormItem,
  getGoogleForm,
  GoogleFormsChoiceType,
  GoogleFormsQuestionType,
  listGoogleFormResponses,
  listGoogleFormsFromDrive,
  updateGoogleFormInfo,
  type DriveFormFileItem,
  type GoogleFormDocument,
  type GoogleFormItem,
  type GoogleFormResponseItem,
} from '../libraries/GoogleForms';
import { GoogleWorkspaceAuthError } from '../libraries/GoogleWorkspaceAuth';
import type { WorkspaceConfirmRequest } from './WorkspaceConfirmModal';

enum FormDetailTab {
  QUESTIONS = 'questions',
  RESPONSES = 'responses',
}

interface GoogleFormsViewProps {
  onNotify: (msg: string) => void;
  onAuthRequired: () => void;
  onRequestConfirm: (req: WorkspaceConfirmRequest) => void;
}

export const GoogleFormsView: React.FC<GoogleFormsViewProps> = ({
  onNotify,
  onAuthRequired,
  onRequestConfirm,
}) => {
  const { locale, t } = useLocale();
  const [driveForms, setDriveForms] = useState<DriveFormFileItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [manualFormId, setManualFormId] = useState('');
  const [selectedFormId, setSelectedFormId] = useState<string | null>(null);
  const [activeForm, setActiveForm] = useState<GoogleFormDocument | null>(null);
  const [responses, setResponses] = useState<GoogleFormResponseItem[]>([]);
  const [detailTab, setDetailTab] = useState<FormDetailTab>(FormDetailTab.QUESTIONS);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Create form modal
  const [createModal, setCreateModal] = useState<{ title: string; documentTitle: string } | null>(
    null
  );
  // Edit form info modal
  const [editInfoModal, setEditInfoModal] = useState<{ title: string; description: string } | null>(
    null
  );
  // Add question modal
  const [questionModal, setQuestionModal] = useState<{
    title: string;
    description: string;
    questionType: GoogleFormsQuestionType;
    optionsRaw: string;
    required: boolean;
  } | null>(null);

  const loadFormList = useCallback(async () => {
    setLoadingList(true);
    setError(null);
    try {
      const files = await listGoogleFormsFromDrive(searchQuery);
      setDriveForms(files);
      setSelectedFormId((curr) => curr || files[0]?.id || null);
    } catch (err) {
      if (err instanceof GoogleWorkspaceAuthError) {
        onAuthRequired();
        return;
      }
      setError(err instanceof Error ? err.message : t('forms.errLoadList'));
    } finally {
      setLoadingList(false);
    }
  }, [onAuthRequired, searchQuery, t]);

  const loadFormDetails = useCallback(
    async (formId: string) => {
      if (!formId.trim()) return;
      setLoadingDetail(true);
      setError(null);
      try {
        const [doc, respList] = await Promise.all([
          getGoogleForm(formId),
          listGoogleFormResponses(formId).catch(() => [] as GoogleFormResponseItem[]),
        ]);
        setActiveForm(doc);
        setResponses(respList);
      } catch (err) {
        if (err instanceof GoogleWorkspaceAuthError) {
          onAuthRequired();
          return;
        }
        setError(err instanceof Error ? err.message : t('forms.errLoadDetail'));
        setActiveForm(null);
        setResponses([]);
      } finally {
        setLoadingDetail(false);
      }
    },
    [onAuthRequired, t]
  );

  useEffect(() => {
    void loadFormList();
  }, [loadFormList]);

  useEffect(() => {
    if (selectedFormId) {
      void loadFormDetails(selectedFormId);
    } else {
      setActiveForm(null);
      setResponses([]);
    }
  }, [loadFormDetails, selectedFormId]);

  const questionLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of activeForm?.items || []) {
      const qId = item.questionItem?.question?.questionId;
      if (qId) {
        map.set(qId, item.title || qId);
      }
      for (const q of item.questionGroupItem?.questions || []) {
        if (q.questionId) {
          map.set(q.questionId, item.title || q.questionId);
        }
      }
    }
    return map;
  }, [activeForm]);

  const describeItemType = (item: GoogleFormItem): string => {
    const q = item.questionItem?.question;
    if (q) {
      if (q.textQuestion) {
        return q.textQuestion.paragraph ? t('forms.typeParagraph') : t('forms.typeShortText');
      }
      if (q.choiceQuestion) {
        if (q.choiceQuestion.type === GoogleFormsChoiceType.CHECKBOX) return t('forms.typeCheckbox');
        if (q.choiceQuestion.type === GoogleFormsChoiceType.DROP_DOWN) return t('forms.typeDropdown');
        return t('forms.typeRadio');
      }
      if (q.scaleQuestion) return t('forms.typeScale');
      if (q.dateQuestion) return t('forms.typeDate');
      if (q.timeQuestion) return t('forms.typeTime');
      return t('forms.typeQuestion');
    }
    if (item.questionGroupItem) return t('forms.typeGrid');
    if (item.pageBreakItem) return t('forms.typeSection');
    return t('forms.typeText');
  };

  const handleSubmitCreateForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createModal || !createModal.title.trim()) return;
    const title = createModal.title.trim();
    const documentTitle = createModal.documentTitle.trim() || title;

    onRequestConfirm({
      title: t('forms.confirmCreateTitle'),
      description: t('forms.confirmCreateDesc'),
      confirmLabel: t('forms.createFormBtn'),
      details: [
        { label: t('forms.formTitleLabel'), value: title },
        { label: t('forms.documentTitleLabel'), value: documentTitle },
      ],
      onConfirm: async () => {
        const created = await createGoogleForm({ title, documentTitle });
        onNotify(t('forms.notifyCreated', { title }));
        setCreateModal(null);
        await loadFormList();
        if (created.formId) {
          setSelectedFormId(created.formId);
          await loadFormDetails(created.formId);
        }
      },
    });
  };

  const handleSubmitEditInfo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeForm || !editInfoModal || !editInfoModal.title.trim()) return;
    const title = editInfoModal.title.trim();
    const description = editInfoModal.description.trim();

    onRequestConfirm({
      title: t('forms.confirmUpdateInfoTitle'),
      description: t('forms.confirmUpdateInfoDesc'),
      confirmLabel: t('forms.saveInfoBtn'),
      details: [
        { label: t('forms.formTitleLabel'), value: title },
        ...(description ? [{ label: t('forms.descriptionLabel'), value: description }] : []),
      ],
      onConfirm: async () => {
        await updateGoogleFormInfo({
          formId: activeForm.formId,
          title,
          description,
        });
        onNotify(t('forms.notifyInfoUpdated'));
        setEditInfoModal(null);
        await loadFormDetails(activeForm.formId);
      },
    });
  };

  const handleSubmitAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeForm || !questionModal || !questionModal.title.trim()) return;
    const title = questionModal.title.trim();
    const options = questionModal.optionsRaw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const nextIndex = activeForm.items?.length ?? 0;

    onRequestConfirm({
      title: t('forms.confirmAddQuestionTitle'),
      description: t('forms.confirmAddQuestionDesc'),
      confirmLabel: t('forms.addQuestionBtn'),
      details: [
        { label: t('forms.formTitleLabel'), value: activeForm.info?.title || activeForm.formId },
        { label: t('forms.questionTitleLabel'), value: title },
        { label: t('forms.questionTypeLabel'), value: questionModal.questionType },
        ...(options.length > 0
          ? [{ label: t('forms.optionsLabel'), value: options.join(' | ') }]
          : []),
      ],
      onConfirm: async () => {
        await addGoogleFormQuestion({
          formId: activeForm.formId,
          title,
          description: questionModal.description.trim() || undefined,
          questionType: questionModal.questionType,
          options,
          required: questionModal.required,
          locationIndex: nextIndex,
        });
        onNotify(t('forms.notifyQuestionAdded', { title }));
        setQuestionModal(null);
        await loadFormDetails(activeForm.formId);
      },
    });
  };

  const handleRequestDeleteItem = (item: GoogleFormItem, index: number) => {
    if (!activeForm) return;
    const title = item.title || `#${index + 1}`;
    onRequestConfirm({
      title: t('forms.confirmDeleteItemTitle'),
      description: t('forms.confirmDeleteItemDesc'),
      confirmLabel: t('forms.deleteItemBtn'),
      destructive: true,
      details: [
        { label: t('forms.formTitleLabel'), value: activeForm.info?.title || activeForm.formId },
        { label: t('forms.questionTitleLabel'), value: title },
      ],
      onConfirm: async () => {
        await deleteGoogleFormItem({ formId: activeForm.formId, index });
        onNotify(t('forms.notifyItemDeleted', { title }));
        await loadFormDetails(activeForm.formId);
      },
    });
  };

  return (
    <div className="w-full flex-1 flex flex-col space-y-4">
      {/* Top Toolbar */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('forms.searchPlaceholder')}
              className="w-full bg-[#090D16] border border-slate-700 rounded-md pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#F6821F]"
            />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (manualFormId.trim()) {
                setSelectedFormId(manualFormId.trim());
              }
            }}
            className="flex flex-1 min-w-[220px] items-center gap-1.5"
          >
            <input
              type="text"
              value={manualFormId}
              onChange={(e) => setManualFormId(e.target.value)}
              placeholder={t('forms.openByIdPlaceholder')}
              className="flex-1 min-w-[140px] bg-[#090D16] border border-slate-700 rounded-md px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-[#F6821F]"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md shrink-0"
            >
              {t('forms.openIdBtn')}
            </button>
          </form>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loadingList}
            onClick={() => void loadFormList()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            <span>{t('workspace.refresh')}</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateModal({ title: '', documentTitle: '' })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('forms.newFormBtn')}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Split Panel: Drive Forms List + Form Inspector */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left List */}
        <div className="lg:col-span-4 flex flex-col bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-800/80 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-white">
              <ClipboardList className="w-3.5 h-3.5 text-[#F6821F]" />
              <span>{t('forms.myForms')}</span>
            </span>
            <span className="font-mono text-[11px] text-slate-400">{driveForms.length}</span>
          </div>

          {loadingList && driveForms.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">{t('forms.loadingList')}</div>
          ) : driveForms.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">{t('forms.emptyList')}</div>
          ) : (
            <div className="divide-y divide-slate-800/70 max-h-[540px] overflow-y-auto">
              {driveForms.map((file) => {
                const isSelected = file.id === selectedFormId;
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => setSelectedFormId(file.id)}
                    className={`w-full text-left p-3.5 transition-colors space-y-1 ${
                      isSelected
                        ? 'bg-[#F6821F]/12 border-l-2 border-l-[#F6821F]'
                        : 'hover:bg-slate-800/35'
                    }`}
                  >
                    <div className="text-xs font-semibold text-white truncate">{file.name}</div>
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
                      <span className="truncate">{file.id}</span>
                      {file.modifiedTime && (
                        <span className="shrink-0">
                          {new Date(file.modifiedTime).toLocaleDateString(locale)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Detail */}
        <div className="lg:col-span-8 h-full flex flex-col bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden min-h-[420px]">
          {loadingDetail && !activeForm ? (
            <div className="p-8 text-center text-xs text-slate-400">{t('forms.loadingDetail')}</div>
          ) : activeForm ? (
            <div>
              <div className="p-4 border-b border-slate-800/80 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <h3 className="font-display text-base font-semibold text-white">
                      {activeForm.info?.title || t('forms.untitledForm')}
                    </h3>
                    {activeForm.info?.description && (
                      <p className="text-xs text-slate-400">{activeForm.info.description}</p>
                    )}
                    <div className="text-[11px] font-mono text-slate-500">
                      ID: {activeForm.formId}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {activeForm.responderUri && (
                      <a
                        href={activeForm.responderUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#F6821F]" />
                        <span>{t('forms.openResponder')}</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setEditInfoModal({
                          title: activeForm.info?.title || '',
                          description: activeForm.info?.description || '',
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>{t('forms.editInfoBtn')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setQuestionModal({
                          title: '',
                          description: '',
                          questionType: GoogleFormsQuestionType.SHORT_TEXT,
                          optionsRaw: '',
                          required: false,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{t('forms.addQuestionBtn')}</span>
                    </button>
                  </div>
                </div>

                {/* Sub-tabs */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setDetailTab(FormDetailTab.QUESTIONS)}
                    className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                      detailTab === FormDetailTab.QUESTIONS
                        ? 'bg-[#F6821F]/15 text-white border border-[#F6821F]/50'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    {t('forms.tabQuestions', { count: activeForm.items?.length ?? 0 })}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailTab(FormDetailTab.RESPONSES)}
                    className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                      detailTab === FormDetailTab.RESPONSES
                        ? 'bg-[#F6821F]/15 text-white border border-[#F6821F]/50'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    {t('forms.tabResponses', { count: responses.length })}
                  </button>
                </div>
              </div>

              {detailTab === FormDetailTab.QUESTIONS ? (
                <div className="divide-y divide-slate-800/70 max-h-[460px] overflow-y-auto">
                  {!activeForm.items || activeForm.items.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400">
                      {t('forms.noQuestions')}
                    </div>
                  ) : (
                    activeForm.items.map((item, idx) => (
                      <div
                        key={item.itemId || idx}
                        className="p-4 flex items-start justify-between gap-3 hover:bg-slate-800/25"
                      >
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] text-slate-500">#{idx + 1}</span>
                            <span className="text-xs font-semibold text-white">
                              {item.title || t('forms.untitledQuestion')}
                            </span>
                            <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-[#090D16] border border-slate-700 text-slate-300">
                              {describeItemType(item)}
                            </span>
                            {item.questionItem?.question?.required && (
                              <span className="px-1.5 py-0.5 text-[10px] rounded bg-amber-950/50 border border-amber-700/60 text-amber-300">
                                {t('forms.requiredBadge')}
                              </span>
                            )}
                          </div>
                          {item.description && (
                            <p className="text-xs text-slate-400">{item.description}</p>
                          )}
                          {item.questionItem?.question?.choiceQuestion?.options && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {item.questionItem.question.choiceQuestion.options.map((opt, oIdx) => (
                                <span
                                  key={oIdx}
                                  className="px-2 py-0.5 rounded bg-[#090D16] border border-slate-800 text-[11px] text-slate-300"
                                >
                                  {opt.isOther ? t('forms.otherOption') : opt.value}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRequestDeleteItem(item, idx)}
                          title={t('forms.deleteItemBtn')}
                          className="p-1.5 rounded border border-slate-700 hover:border-red-500 text-slate-300 hover:text-red-400 transition-colors shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="divide-y divide-slate-800/70 max-h-[460px] overflow-y-auto">
                  {responses.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400">
                      {t('forms.noResponses')}
                    </div>
                  ) : (
                    responses.map((resp) => {
                      const entries = Object.entries(resp.answers || {});
                      return (
                        <div key={resp.responseId} className="p-4 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                            <span className="inline-flex items-center gap-1.5 text-slate-300">
                              <FileText className="w-3.5 h-3.5 text-[#F6821F]" />
                              <span>{resp.respondentEmail || resp.responseId}</span>
                            </span>
                            {resp.lastSubmittedTime && (
                              <span>{new Date(resp.lastSubmittedTime).toLocaleString(locale)}</span>
                            )}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {entries.map(([qId, ans]) => {
                              const values = (ans.textAnswers?.answers || [])
                                .map((a) => a.value)
                                .filter(Boolean)
                                .join(', ');
                              return (
                                <div
                                  key={qId}
                                  className="p-2 rounded bg-[#090D16] border border-slate-800/80 text-xs"
                                >
                                  <div className="text-[11px] text-slate-400 truncate">
                                    {questionLookup.get(qId) || qId}
                                  </div>
                                  <div className="text-slate-100 mt-0.5 break-words">
                                    {values || '—'}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-400">{t('forms.selectHint')}</div>
          )}
        </div>
      </div>

      {/* Create Form Modal */}
      {createModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-display text-base font-semibold text-white">
                {t('forms.modalCreateTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setCreateModal(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitCreateForm} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('forms.formTitleLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={createModal.title}
                  onChange={(e) =>
                    setCreateModal((prev) => (prev ? { ...prev, title: e.target.value } : prev))
                  }
                  placeholder={t('forms.formTitlePlaceholder')}
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('forms.documentTitleLabel')}
                </label>
                <input
                  type="text"
                  value={createModal.documentTitle}
                  onChange={(e) =>
                    setCreateModal((prev) =>
                      prev ? { ...prev, documentTitle: e.target.value } : prev
                    )
                  }
                  placeholder={t('forms.documentTitlePlaceholder')}
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateModal(null)}
                  className="px-4 py-2 text-xs text-slate-300 hover:text-white border border-slate-700 rounded-md"
                >
                  {t('workspace.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
                >
                  {t('forms.reviewCreateBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Form Info Modal */}
      {editInfoModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-display text-base font-semibold text-white">
                {t('forms.modalEditInfoTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setEditInfoModal(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitEditInfo} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('forms.formTitleLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={editInfoModal.title}
                  onChange={(e) =>
                    setEditInfoModal((prev) => (prev ? { ...prev, title: e.target.value } : prev))
                  }
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('forms.descriptionLabel')}
                </label>
                <textarea
                  rows={3}
                  value={editInfoModal.description}
                  onChange={(e) =>
                    setEditInfoModal((prev) =>
                      prev ? { ...prev, description: e.target.value } : prev
                    )
                  }
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditInfoModal(null)}
                  className="px-4 py-2 text-xs text-slate-300 hover:text-white border border-slate-700 rounded-md"
                >
                  {t('workspace.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
                >
                  {t('forms.reviewSaveInfoBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Question Modal */}
      {questionModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-display text-base font-semibold text-white">
                {t('forms.modalAddQuestionTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setQuestionModal(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitAddQuestion} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('forms.questionTitleLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={questionModal.title}
                  onChange={(e) =>
                    setQuestionModal((prev) => (prev ? { ...prev, title: e.target.value } : prev))
                  }
                  placeholder={t('forms.questionTitlePlaceholder')}
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('forms.questionTypeLabel')}
                </label>
                <select
                  value={questionModal.questionType}
                  onChange={(e) =>
                    setQuestionModal((prev) =>
                      prev
                        ? {
                            ...prev,
                            questionType: e.target.value as GoogleFormsQuestionType,
                          }
                        : prev
                    )
                  }
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                >
                  <option value={GoogleFormsQuestionType.SHORT_TEXT}>{t('forms.typeShortText')}</option>
                  <option value={GoogleFormsQuestionType.PARAGRAPH}>{t('forms.typeParagraph')}</option>
                  <option value={GoogleFormsQuestionType.RADIO}>{t('forms.typeRadio')}</option>
                  <option value={GoogleFormsQuestionType.CHECKBOX}>{t('forms.typeCheckbox')}</option>
                </select>
              </div>

              {(questionModal.questionType === GoogleFormsQuestionType.RADIO ||
                questionModal.questionType === GoogleFormsQuestionType.CHECKBOX) && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('forms.optionsPerLineLabel')}
                  </label>
                  <textarea
                    rows={3}
                    value={questionModal.optionsRaw}
                    onChange={(e) =>
                      setQuestionModal((prev) =>
                        prev ? { ...prev, optionsRaw: e.target.value } : prev
                      )
                    }
                    placeholder={'Sim\nNão\nTalvez'}
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('forms.descriptionLabel')}
                </label>
                <input
                  type="text"
                  value={questionModal.description}
                  onChange={(e) =>
                    setQuestionModal((prev) =>
                      prev ? { ...prev, description: e.target.value } : prev
                    )
                  }
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={questionModal.required}
                  onChange={(e) =>
                    setQuestionModal((prev) =>
                      prev ? { ...prev, required: e.target.checked } : prev
                    )
                  }
                  className="rounded border-slate-600 bg-[#090D16] text-[#F6821F] focus:ring-[#F6821F]"
                />
                <span>{t('forms.requiredBadge')}</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setQuestionModal(null)}
                  className="px-4 py-2 text-xs text-slate-300 hover:text-white border border-slate-700 rounded-md"
                >
                  {t('workspace.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
                >
                  {t('forms.reviewAddQuestionBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
