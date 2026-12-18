/**
 * File: GoogleTasksView.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Painel interativo do Google Tasks (listas de tarefas, criação de lista, CRUD e conclusão de tarefas com confirmação explícita).
 * Version: 1.0.0
 * Created: 2026-12-17
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  ListTodo,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useLocale } from '../hooks/UseLocale';
import {
  createGoogleTask,
  createGoogleTaskList,
  deleteGoogleTask,
  GoogleTaskStatus,
  listGoogleTaskLists,
  listGoogleTasks,
  updateGoogleTask,
  type GoogleTaskItem,
  type GoogleTaskListItem,
} from '../libraries/GoogleTasks';
import { GoogleWorkspaceAuthError } from '../libraries/GoogleWorkspaceAuth';
import type { WorkspaceConfirmRequest } from './WorkspaceConfirmModal';

interface TaskDraftState {
  taskId: string | null;
  title: string;
  notes: string;
  dueDate: string;
}

interface GoogleTasksViewProps {
  onNotify: (msg: string) => void;
  onAuthRequired: () => void;
  onRequestConfirm: (req: WorkspaceConfirmRequest) => void;
}

export const GoogleTasksView: React.FC<GoogleTasksViewProps> = ({
  onNotify,
  onAuthRequired,
  onRequestConfirm,
}) => {
  const { locale, t } = useLocale();
  const [taskLists, setTaskLists] = useState<GoogleTaskListItem[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>('');
  const [tasks, setTasks] = useState<GoogleTaskItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newListTitle, setNewListTitle] = useState<string | null>(null);
  const [taskModal, setTaskModal] = useState<TaskDraftState | null>(null);

  const loadData = useCallback(
    async (targetListId?: string) => {
      setLoading(true);
      setError(null);
      try {
        const lists = await listGoogleTaskLists();
        setTaskLists(lists);
        const resolvedListId =
          targetListId ||
          (lists.some((l) => l.id === selectedListId) ? selectedListId : lists[0]?.id || '');
        if (resolvedListId !== selectedListId) {
          setSelectedListId(resolvedListId);
        }
        if (resolvedListId) {
          const items = await listGoogleTasks(resolvedListId);
          setTasks(items);
        } else {
          setTasks([]);
        }
      } catch (err) {
        if (err instanceof GoogleWorkspaceAuthError) {
          onAuthRequired();
          return;
        }
        setError(err instanceof Error ? err.message : t('tasks.errLoad'));
      } finally {
        setLoading(false);
      }
    },
    [onAuthRequired, selectedListId, t]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeList = taskLists.find((l) => l.id === selectedListId) || null;

  const handleSubmitNewList = (e: React.FormEvent) => {
    e.preventDefault();
    const title = (newListTitle || '').trim();
    if (!title) return;
    onRequestConfirm({
      title: t('tasks.confirmCreateListTitle'),
      description: t('tasks.confirmCreateListDesc'),
      confirmLabel: t('tasks.createListBtn'),
      details: [{ label: t('tasks.listNameLabel'), value: title }],
      onConfirm: async () => {
        const created = await createGoogleTaskList(title);
        setNewListTitle(null);
        onNotify(t('tasks.notifyListCreated', { title: created.title }));
        await loadData(created.id);
      },
    });
  };

  const handleSubmitTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskModal || !selectedListId) return;
    const title = taskModal.title.trim();
    if (!title) return;
    const isEditing = Boolean(taskModal.taskId);
    const targetTaskId = taskModal.taskId;

    onRequestConfirm({
      title: isEditing ? t('tasks.confirmUpdateTitle') : t('tasks.confirmCreateTitle'),
      description: isEditing ? t('tasks.confirmUpdateDesc') : t('tasks.confirmCreateDesc'),
      confirmLabel: isEditing ? t('tasks.saveChanges') : t('tasks.createTask'),
      details: [
        { label: t('tasks.listNameLabel'), value: activeList?.title || selectedListId },
        { label: t('tasks.taskTitleLabel'), value: title },
        ...(taskModal.dueDate ? [{ label: t('tasks.dueLabel'), value: taskModal.dueDate }] : []),
      ],
      onConfirm: async () => {
        if (isEditing && targetTaskId) {
          await updateGoogleTask(selectedListId, targetTaskId, {
            title,
            notes: taskModal.notes.trim(),
            dueDate: taskModal.dueDate,
          });
          onNotify(t('tasks.notifyUpdated', { title }));
        } else {
          await createGoogleTask(selectedListId, {
            title,
            notes: taskModal.notes.trim() || undefined,
            dueDate: taskModal.dueDate || undefined,
          });
          onNotify(t('tasks.notifyCreated', { title }));
        }
        setTaskModal(null);
        await loadData(selectedListId);
      },
    });
  };

  const handleToggleStatus = (task: GoogleTaskItem) => {
    if (!selectedListId) return;
    const nextStatus =
      task.status === GoogleTaskStatus.COMPLETED
        ? GoogleTaskStatus.NEEDS_ACTION
        : GoogleTaskStatus.COMPLETED;
    onRequestConfirm({
      title: t('tasks.confirmStatusTitle'),
      description: t('tasks.confirmStatusDesc'),
      confirmLabel:
        nextStatus === GoogleTaskStatus.COMPLETED ? t('tasks.markDone') : t('tasks.markPending'),
      details: [{ label: t('tasks.taskTitleLabel'), value: task.title }],
      onConfirm: async () => {
        await updateGoogleTask(selectedListId, task.id, { status: nextStatus });
        onNotify(t('tasks.notifyUpdated', { title: task.title }));
        await loadData(selectedListId);
      },
    });
  };

  const handleDeleteTask = (task: GoogleTaskItem) => {
    if (!selectedListId) return;
    onRequestConfirm({
      title: t('tasks.confirmDeleteTitle'),
      description: t('tasks.confirmDeleteDesc'),
      confirmLabel: t('tasks.deleteTask'),
      destructive: true,
      details: [{ label: t('tasks.taskTitleLabel'), value: task.title }],
      onConfirm: async () => {
        await deleteGoogleTask(selectedListId, task.id);
        onNotify(t('tasks.notifyDeleted', { title: task.title }));
        await loadData(selectedListId);
      },
    });
  };

  return (
    <div className="w-full flex-1 flex flex-col space-y-4">
      {/* Toolbar */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label={t('tasks.selectList')}
            value={selectedListId}
            onChange={(e) => setSelectedListId(e.target.value)}
            className="bg-[#090D16] border border-slate-700 rounded-md px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#F6821F]"
          >
            {taskLists.map((list) => (
              <option key={list.id} value={list.id}>
                {list.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setNewListTitle('')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#F6821F]" />
            <span>{t('tasks.newList')}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadData(selectedListId)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('workspace.refresh')}</span>
          </button>
          <button
            type="button"
            disabled={!selectedListId}
            onClick={() =>
              setTaskModal({ taskId: null, title: '', notes: '', dueDate: '' })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] disabled:opacity-50 text-slate-950 rounded-md transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('tasks.newTask')}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Tasks List */}
      <div className="flex-1 flex flex-col bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 font-medium text-white">
            <ListTodo className="w-4 h-4 text-[#F6821F]" />
            <span>{activeList?.title || t('tasks.defaultListTitle')}</span>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {t('tasks.countLabel', { count: tasks.length })}
          </span>
        </div>

        {loading && tasks.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">{t('tasks.loading')}</div>
        ) : tasks.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">{t('tasks.empty')}</div>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {tasks.map((task) => {
              const completed = task.status === GoogleTaskStatus.COMPLETED;
              return (
                <div
                  key={task.id}
                  className="p-4 flex items-start justify-between gap-3 hover:bg-slate-800/30 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(task)}
                      aria-label={`${
                        completed ? t('tasks.markPending') : t('tasks.markDone')
                      }: ${task.title}`}
                      className="mt-0.5 text-slate-400 hover:text-[#F6821F] cursor-pointer shrink-0"
                    >
                      {completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Circle className="w-4 h-4" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3
                        className={`text-sm font-semibold ${
                          completed ? 'line-through text-slate-500' : 'text-white'
                        }`}
                      >
                        {task.title}
                      </h3>
                      {task.notes && (
                        <p className="text-xs text-slate-300 whitespace-pre-line">{task.notes}</p>
                      )}
                      {task.due && (
                        <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                          <Clock className="w-3 h-3 text-[#F6821F]" />
                          <span>{new Date(task.due).toLocaleDateString(locale)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setTaskModal({
                          taskId: task.id,
                          title: task.title,
                          notes: task.notes || '',
                          dueDate: task.due ? task.due.slice(0, 10) : '',
                        })
                      }
                      title={t('tasks.editTask')}
                      aria-label={`${t('tasks.editTask')}: ${task.title}`}
                      className="p-1.5 rounded border border-slate-700 hover:border-[#F6821F] text-slate-300 hover:text-[#F6821F] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(task)}
                      title={t('tasks.deleteTask')}
                      aria-label={`${t('tasks.deleteTask')}: ${task.title}`}
                      className="p-1.5 rounded border border-slate-700 hover:border-red-500 text-slate-300 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create List Modal */}
      {newListTitle !== null && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-display text-base font-semibold text-white">
                {t('tasks.modalListTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setNewListTitle(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitNewList} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('tasks.listNameLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={newListTitle}
                  onChange={(e) => setNewListTitle(e.target.value)}
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewListTitle(null)}
                  className="px-4 py-2 text-xs text-slate-300 hover:text-white border border-slate-700 rounded-md"
                >
                  {t('workspace.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
                >
                  {t('tasks.createListBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Task Modal */}
      {taskModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-display text-base font-semibold text-white">
                {taskModal.taskId ? t('tasks.modalEditTitle') : t('tasks.modalCreateTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setTaskModal(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitTask} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('tasks.taskTitleLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={taskModal.title}
                  onChange={(e) =>
                    setTaskModal((prev) => (prev ? { ...prev, title: e.target.value } : prev))
                  }
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('tasks.dueLabel')}
                </label>
                <input
                  type="date"
                  value={taskModal.dueDate}
                  onChange={(e) =>
                    setTaskModal((prev) => (prev ? { ...prev, dueDate: e.target.value } : prev))
                  }
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('tasks.notesLabel')}
                </label>
                <textarea
                  rows={3}
                  value={taskModal.notes}
                  onChange={(e) =>
                    setTaskModal((prev) => (prev ? { ...prev, notes: e.target.value } : prev))
                  }
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTaskModal(null)}
                  className="px-4 py-2 text-xs text-slate-300 hover:text-white border border-slate-700 rounded-md"
                >
                  {t('workspace.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
                >
                  {taskModal.taskId ? t('tasks.saveChanges') : t('tasks.createTask')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
