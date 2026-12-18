/**
 * File: GooglePicker.ts
 * Kind: TypeScript
 * Container: /manager/libraries
 * Summary: Integração client-side com Google Picker API (gapi picker widget sem developer key) e leitura/exclusão de metadados do Google Drive.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import { getWorkspaceAccessToken, workspaceFetch } from './GoogleWorkspaceAuth';

export enum PickerViewPreset {
  DOCS = 'docs',
  SPREADSHEETS = 'spreadsheets',
  PRESENTATIONS = 'presentations',
  FORMS = 'forms',
  FOLDERS = 'folders',
  UPLOAD = 'upload',
}

export interface PickedDriveFile {
  id: string;
  name: string;
  mimeType: string;
  url: string;
  iconUrl?: string;
}

export interface DriveFileMetadata {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
  owners?: Array<{
    displayName?: string;
    emailAddress?: string;
  }>;
}

interface GooglePickerDocument {
  id: string;
  name: string;
  mimeType: string;
  url: string;
  iconUrl?: string;
}

interface GooglePickerResponse {
  action: string;
  docs?: GooglePickerDocument[];
}

interface GooglePickerApiNamespace {
  picker: {
    Action: {
      PICKED: string;
      CANCEL: string;
    };
    Feature: {
      MULTISELECT_ENABLED: string;
    };
    ViewId: {
      DOCS: string;
      SPREADSHEETS: string;
      PRESENTATIONS: string;
      FORMS: string;
      FOLDERS: string;
    };
    DocsUploadView: new () => unknown;
    PickerBuilder: new () => {
      addView: (view: unknown) => ReturnType<GooglePickerApiNamespace['picker']['PickerBuilder']['prototype']['addView']>;
      enableFeature: (feature: string) => ReturnType<GooglePickerApiNamespace['picker']['PickerBuilder']['prototype']['enableFeature']>;
      setOAuthToken: (token: string) => ReturnType<GooglePickerApiNamespace['picker']['PickerBuilder']['prototype']['setOAuthToken']>;
      setCallback: (cb: (data: GooglePickerResponse) => void) => ReturnType<GooglePickerApiNamespace['picker']['PickerBuilder']['prototype']['setCallback']>;
      setOrigin: (origin: string) => ReturnType<GooglePickerApiNamespace['picker']['PickerBuilder']['prototype']['setOrigin']>;
      build: () => { setVisible: (visible: boolean) => void };
    };
  };
}

interface GapiGlobal {
  load: (apiName: string, callback: () => void) => void;
}

let gapiPickerLoadPromise: Promise<void> | null = null;

function ensureGooglePickerLoaded(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Picker is only available in the browser.'));
  }
  const win = window as unknown as { gapi?: GapiGlobal; google?: GooglePickerApiNamespace };
  if (win.google?.picker) {
    return Promise.resolve();
  }
  if (!gapiPickerLoadPromise) {
    gapiPickerLoadPromise = new Promise<void>((resolve, reject) => {
      const loadPickerModule = () => {
        if (!win.gapi) {
          reject(new Error('Google API script loaded without gapi global.'));
          return;
        }
        win.gapi.load('picker', () => resolve());
      };

      if (win.gapi) {
        loadPickerModule();
        return;
      }

      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src="https://apis.google.com/js/api.js"]'
      );
      if (existingScript) {
        existingScript.addEventListener('load', loadPickerModule, { once: true });
        existingScript.addEventListener('error', () => reject(new Error('Failed to load Google Picker script.')), {
          once: true,
        });
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://apis.google.com/js/api.js';
      script.async = true;
      script.onload = loadPickerModule;
      script.onerror = () => reject(new Error('Failed to load Google Picker script.'));
      document.head.appendChild(script);
    }).catch((err) => {
      gapiPickerLoadPromise = null;
      throw err;
    });
  }
  return gapiPickerLoadPromise;
}

export async function openGoogleDrivePicker(options: {
  preset: PickerViewPreset;
  multiSelect: boolean;
}): Promise<PickedDriveFile[]> {
  const accessToken = getWorkspaceAccessToken();
  if (!accessToken) {
    throw new Error('GOOGLE_WORKSPACE_TOKEN_MISSING');
  }

  await ensureGooglePickerLoaded();
  const win = window as unknown as { google: GooglePickerApiNamespace };
  const pickerOrigin =
    window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
      ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
      : window.location.origin;

  return new Promise<PickedDriveFile[]>((resolve) => {
    const { picker } = win.google;
    let view: unknown = picker.ViewId.DOCS;
    if (options.preset === PickerViewPreset.SPREADSHEETS) view = picker.ViewId.SPREADSHEETS;
    else if (options.preset === PickerViewPreset.PRESENTATIONS) view = picker.ViewId.PRESENTATIONS;
    else if (options.preset === PickerViewPreset.FORMS) view = picker.ViewId.FORMS;
    else if (options.preset === PickerViewPreset.FOLDERS) view = picker.ViewId.FOLDERS;
    else if (options.preset === PickerViewPreset.UPLOAD) view = new picker.DocsUploadView();

    let builder = new picker.PickerBuilder()
      .addView(view)
      .setOAuthToken(accessToken)
      .setOrigin(pickerOrigin)
      .setCallback((data: GooglePickerResponse) => {
        if (data.action === picker.Action.PICKED) {
          resolve(
            (data.docs || []).map((doc) => ({
              id: doc.id,
              name: doc.name,
              mimeType: doc.mimeType,
              url: doc.url,
              iconUrl: doc.iconUrl,
            }))
          );
        } else if (data.action === picker.Action.CANCEL) {
          resolve([]);
        }
      });

    if (options.multiSelect && options.preset !== PickerViewPreset.UPLOAD) {
      builder = builder.enableFeature(picker.Feature.MULTISELECT_ENABLED);
    }

    const built = builder.build();
    built.setVisible(true);
  });
}

export async function listRecentDriveMetadata(query = ''): Promise<DriveFileMetadata[]> {
  const escaped = query.trim().replace(/'/g, "\\'");
  const q = escaped ? `trashed = false and name contains '${escaped}'` : 'trashed = false';
  const fields = 'files(id,name,mimeType,modifiedTime,webViewLink,iconLink,owners(displayName,emailAddress))';
  const res = await workspaceFetch<{ files?: DriveFileMetadata[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=${encodeURIComponent(fields)}&orderBy=modifiedTime desc&pageSize=25`
  );
  return res.files || [];
}

export async function getDriveFileMetadata(fileId: string): Promise<DriveFileMetadata> {
  const fields = 'id,name,mimeType,modifiedTime,webViewLink,iconLink,owners(displayName,emailAddress)';
  return workspaceFetch<DriveFileMetadata>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=${encodeURIComponent(fields)}`
  );
}

export async function deleteDriveFile(fileId: string): Promise<void> {
  await workspaceFetch<void>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    { method: 'DELETE' }
  );
}
