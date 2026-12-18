/**
 * File: GoogleChat.ts
 * Kind: TypeScript
 * Container: /manager/libraries
 * Summary: Cliente tipado da Google Chat API v1 (espaços, listagem de mensagens, criação de espaço, envio e exclusão de mensagens).
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import { workspaceFetch } from './GoogleWorkspaceAuth';

export interface GoogleChatSpace {
  name: string;
  displayName?: string;
  spaceType?: string;
  type?: string;
}

export interface GoogleChatMessage {
  name: string;
  text?: string;
  formattedText?: string;
  createTime?: string;
  sender?: {
    name?: string;
    displayName?: string;
    type?: string;
  };
}

export async function listGoogleChatSpaces(): Promise<GoogleChatSpace[]> {
  const res = await workspaceFetch<{ spaces?: GoogleChatSpace[] }>(
    'https://chat.googleapis.com/v1/spaces?pageSize=50'
  );
  return res.spaces || [];
}

export async function createGoogleChatSpace(displayName: string): Promise<GoogleChatSpace> {
  return workspaceFetch<GoogleChatSpace>('https://chat.googleapis.com/v1/spaces', {
    method: 'POST',
    body: JSON.stringify({
      spaceType: 'SPACE',
      displayName,
    }),
  });
}

export async function listGoogleChatMessages(spaceName: string): Promise<GoogleChatMessage[]> {
  const res = await workspaceFetch<{ messages?: GoogleChatMessage[] }>(
    `https://chat.googleapis.com/v1/${spaceName}/messages?pageSize=50`
  );
  return res.messages || [];
}

export async function sendGoogleChatMessage(
  spaceName: string,
  text: string
): Promise<GoogleChatMessage> {
  return workspaceFetch<GoogleChatMessage>(
    `https://chat.googleapis.com/v1/${spaceName}/messages`,
    {
      method: 'POST',
      body: JSON.stringify({ text }),
    }
  );
}

export async function deleteGoogleChatMessage(messageName: string): Promise<void> {
  await workspaceFetch<void>(`https://chat.googleapis.com/v1/${messageName}`, {
    method: 'DELETE',
  });
}
