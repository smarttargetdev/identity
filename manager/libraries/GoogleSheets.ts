/**
 * File: GoogleSheets.ts
 * Kind: TypeScript
 * Container: /manager/libraries
 * Summary: Cliente tipado da Google Sheets API v4 (leitura de metadados reais das abas, valores de intervalo, adição de linhas e criação de planilhas).
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import { workspaceFetch } from './GoogleWorkspaceAuth';

export interface DriveSpreadsheetItem {
  id: string;
  name: string;
  modifiedTime?: string;
}

export interface GoogleSpreadsheetDocument {
  spreadsheetId: string;
  spreadsheetUrl?: string;
  properties: {
    title: string;
  };
  sheets: Array<{
    properties: {
      sheetId: number;
      title: string;
    };
  }>;
}

export async function listGoogleSpreadsheetsFromDrive(
  query = ''
): Promise<DriveSpreadsheetItem[]> {
  const escaped = query.trim().replace(/'/g, "\\'");
  const q = escaped
    ? `mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false and name contains '${escaped}'`
    : `mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`;
  const res = await workspaceFetch<{ files?: DriveSpreadsheetItem[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=${encodeURIComponent('files(id,name,modifiedTime)')}&orderBy=modifiedTime desc&pageSize=25`
  );
  return res.files || [];
}

export async function getGoogleSpreadsheet(
  spreadsheetId: string
): Promise<GoogleSpreadsheetDocument> {
  return workspaceFetch<GoogleSpreadsheetDocument>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=${encodeURIComponent('spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)')}`
  );
}

export async function getGoogleSheetValues(
  spreadsheetId: string,
  range: string
): Promise<{ range: string; values?: string[][] }> {
  return workspaceFetch<{ range: string; values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`
  );
}

export async function createGoogleSpreadsheet(
  title: string
): Promise<GoogleSpreadsheetDocument> {
  return workspaceFetch<GoogleSpreadsheetDocument>(
    'https://sheets.googleapis.com/v4/spreadsheets',
    {
      method: 'POST',
      body: JSON.stringify({ properties: { title } }),
    }
  );
}

export async function appendGoogleSheetRow(
  spreadsheetId: string,
  sheetTitle: string,
  cells: string[]
): Promise<void> {
  const escapedSheet = `'${sheetTitle.replace(/'/g, "''")}'!A1`;
  await workspaceFetch<unknown>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(escapedSheet)}:append?valueInputOption=USER_ENTERED`,
    {
      method: 'POST',
      body: JSON.stringify({ values: [cells] }),
    }
  );
}
