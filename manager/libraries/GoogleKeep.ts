/**
 * File: GoogleKeep.ts
 * Kind: TypeScript
 * Container: /manager/libraries
 * Summary: Cliente tipado da Google Keep API v1 (listagem, criação e exclusão de notas corporativas Workspace).
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import { workspaceFetch } from './GoogleWorkspaceAuth';

export interface GoogleKeepNote {
  name: string;
  title?: string;
  updateTime?: string;
  body?: {
    text?: {
      text?: string;
    };
    list?: {
      listItems?: Array<{
        text?: { text?: string };
        checked?: boolean;
      }>;
    };
  };
}

export async function listGoogleKeepNotes(): Promise<GoogleKeepNote[]> {
  const res = await workspaceFetch<{ notes?: GoogleKeepNote[] }>(
    'https://keep.googleapis.com/v1/notes?pageSize=50'
  );
  return res.notes || [];
}

export async function createGoogleKeepNote(
  title: string,
  text: string
): Promise<GoogleKeepNote> {
  return workspaceFetch<GoogleKeepNote>('https://keep.googleapis.com/v1/notes', {
    method: 'POST',
    body: JSON.stringify({
      title,
      body: {
        text: { text },
      },
    }),
  });
}

export async function deleteGoogleKeepNote(noteName: string): Promise<void> {
  await workspaceFetch<void>(`https://keep.googleapis.com/v1/${noteName}`, {
    method: 'DELETE',
  });
}
