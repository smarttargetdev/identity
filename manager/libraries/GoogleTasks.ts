/**
 * File: GoogleTasks.ts
 * Kind: TypeScript
 * Container: /manager/libraries
 * Summary: Cliente tipado da Google Tasks API v1 (listas de tarefas e CRUD de tarefas com status enum).
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import { workspaceFetch } from './GoogleWorkspaceAuth';

export enum GoogleTaskStatus {
  NEEDS_ACTION = 'needsAction',
  COMPLETED = 'completed',
}

export interface GoogleTaskListItem {
  id: string;
  title: string;
  updated?: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  status: GoogleTaskStatus;
  due?: string;
  updated?: string;
}

export async function listGoogleTaskLists(): Promise<GoogleTaskListItem[]> {
  const res = await workspaceFetch<{ items?: GoogleTaskListItem[] }>(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=50'
  );
  return res.items || [];
}

export async function createGoogleTaskList(title: string): Promise<GoogleTaskListItem> {
  return workspaceFetch<GoogleTaskListItem>(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists',
    {
      method: 'POST',
      body: JSON.stringify({ title }),
    }
  );
}

export async function listGoogleTasks(taskListId: string): Promise<GoogleTaskItem[]> {
  const res = await workspaceFetch<{ items?: GoogleTaskItem[] }>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks?showCompleted=true&maxResults=100`
  );
  return res.items || [];
}

export async function createGoogleTask(
  taskListId: string,
  payload: { title: string; notes?: string; dueDate?: string }
): Promise<GoogleTaskItem> {
  const body: Record<string, unknown> = { title: payload.title };
  if (payload.notes) body.notes = payload.notes;
  if (payload.dueDate) body.due = new Date(`${payload.dueDate}T00:00:00.000Z`).toISOString();
  return workspaceFetch<GoogleTaskItem>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks`,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  );
}

export async function updateGoogleTask(
  taskListId: string,
  taskId: string,
  payload: {
    title?: string;
    notes?: string;
    dueDate?: string;
    status?: GoogleTaskStatus;
  }
): Promise<GoogleTaskItem> {
  const body: Record<string, unknown> = {};
  if (payload.title !== undefined) body.title = payload.title;
  if (payload.notes !== undefined) body.notes = payload.notes;
  if (payload.dueDate !== undefined) {
    body.due = payload.dueDate ? new Date(`${payload.dueDate}T00:00:00.000Z`).toISOString() : null;
  }
  if (payload.status !== undefined) body.status = payload.status;
  return workspaceFetch<GoogleTaskItem>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(body),
    }
  );
}

export async function deleteGoogleTask(taskListId: string, taskId: string): Promise<void> {
  await workspaceFetch<void>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    { method: 'DELETE' }
  );
}
