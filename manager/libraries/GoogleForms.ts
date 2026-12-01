/**
 * File: GoogleForms.ts
 * Kind: TypeScript
 * Container: /manager/libraries
 * Summary: Cliente tipado Google Forms API v1 + listagem Drive de formulários via GoogleWorkspaceAuth.
 * Version: 1.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import { workspaceFetch } from './GoogleWorkspaceAuth';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const FORMS_API_BASE = 'https://forms.googleapis.com/v1';

export interface DriveFormFileItem {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface GoogleFormInfo {
  title?: string;
  documentTitle?: string;
  description?: string;
}

export interface GoogleFormChoiceOption {
  value?: string;
  isOther?: boolean;
}

export enum GoogleFormsChoiceType {
  RADIO = 'RADIO',
  CHECKBOX = 'CHECKBOX',
  DROP_DOWN = 'DROP_DOWN',
}

export enum GoogleFormsQuestionType {
  SHORT_TEXT = 'SHORT_TEXT',
  PARAGRAPH = 'PARAGRAPH',
  RADIO = 'RADIO',
  CHECKBOX = 'CHECKBOX',
}

export interface GoogleFormQuestion {
  questionId?: string;
  required?: boolean;
  textQuestion?: { paragraph?: boolean };
  choiceQuestion?: {
    type?: GoogleFormsChoiceType;
    options?: GoogleFormChoiceOption[];
    shuffle?: boolean;
  };
  scaleQuestion?: {
    low?: number;
    high?: number;
    lowLabel?: string;
    highLabel?: string;
  };
  dateQuestion?: { includeTime?: boolean; includeYear?: boolean };
  timeQuestion?: { duration?: boolean };
}

export interface GoogleFormItem {
  itemId?: string;
  title?: string;
  description?: string;
  questionItem?: {
    question?: GoogleFormQuestion;
  };
  questionGroupItem?: {
    questions?: GoogleFormQuestion[];
  };
  pageBreakItem?: Record<string, unknown>;
  textItem?: Record<string, unknown>;
}

export interface GoogleFormDocument {
  formId: string;
  info?: GoogleFormInfo;
  responderUri?: string;
  linkedSheetId?: string;
  revisionId?: string;
  items?: GoogleFormItem[];
}

export interface GoogleFormAnswer {
  questionId?: string;
  textAnswers?: {
    answers?: Array<{ value?: string }>;
  };
}

export interface GoogleFormResponseItem {
  responseId: string;
  createTime?: string;
  lastSubmittedTime?: string;
  respondentEmail?: string;
  answers?: Record<string, GoogleFormAnswer>;
}

export async function listGoogleFormsFromDrive(q?: string): Promise<DriveFormFileItem[]> {
  const queryParts = [
    "mimeType = 'application/vnd.google-apps.form'",
    'trashed = false',
  ];
  if (q && q.trim()) {
    const escaped = q.trim().replace(/'/g, "\\'");
    queryParts.push(`name contains '${escaped}'`);
  }

  const sp = new URLSearchParams({
    q: queryParts.join(' and '),
    orderBy: 'modifiedTime desc',
    pageSize: '30',
    fields: 'files(id, name, modifiedTime, webViewLink)',
  });

  const data = await workspaceFetch<{ files?: DriveFormFileItem[] }>(
    `${DRIVE_API_BASE}/files?${sp.toString()}`
  );
  return data.files ?? [];
}

export async function getGoogleForm(formId: string): Promise<GoogleFormDocument> {
  const safeFormId = encodeURIComponent(formId.trim());
  return workspaceFetch<GoogleFormDocument>(`${FORMS_API_BASE}/forms/${safeFormId}`);
}

export async function listGoogleFormResponses(formId: string): Promise<GoogleFormResponseItem[]> {
  const safeFormId = encodeURIComponent(formId.trim());
  const data = await workspaceFetch<{ responses?: GoogleFormResponseItem[] }>(
    `${FORMS_API_BASE}/forms/${safeFormId}/responses?pageSize=50`
  );
  return data.responses ?? [];
}

export async function createGoogleForm(params: {
  title: string;
  documentTitle?: string;
}): Promise<GoogleFormDocument> {
  return workspaceFetch<GoogleFormDocument>(`${FORMS_API_BASE}/forms`, {
    method: 'POST',
    body: JSON.stringify({
      info: {
        title: params.title.trim(),
        documentTitle: (params.documentTitle || params.title).trim(),
      },
    }),
  });
}

export async function updateGoogleFormInfo(params: {
  formId: string;
  title: string;
  description?: string;
}): Promise<void> {
  const safeFormId = encodeURIComponent(params.formId.trim());
  await workspaceFetch<unknown>(`${FORMS_API_BASE}/forms/${safeFormId}:batchUpdate`, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          updateFormInfo: {
            info: {
              title: params.title.trim(),
              description: (params.description || '').trim(),
            },
            updateMask: 'title,description',
          },
        },
      ],
    }),
  });
}

export async function addGoogleFormQuestion(params: {
  formId: string;
  title: string;
  description?: string;
  required?: boolean;
  questionType: GoogleFormsQuestionType;
  options?: string[];
  locationIndex?: number;
}): Promise<void> {
  const safeFormId = encodeURIComponent(params.formId.trim());
  const question: Record<string, unknown> = {
    required: Boolean(params.required),
  };

  if (params.questionType === GoogleFormsQuestionType.SHORT_TEXT) {
    question.textQuestion = { paragraph: false };
  } else if (params.questionType === GoogleFormsQuestionType.PARAGRAPH) {
    question.textQuestion = { paragraph: true };
  } else {
    const cleanOptions = (params.options ?? [])
      .map((o) => o.trim())
      .filter(Boolean)
      .map((value) => ({ value }));
    question.choiceQuestion = {
      type: params.questionType,
      options: cleanOptions.length > 0 ? cleanOptions : [{ value: 'Opção 1' }],
    };
  }

  await workspaceFetch<unknown>(`${FORMS_API_BASE}/forms/${safeFormId}:batchUpdate`, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          createItem: {
            item: {
              title: params.title.trim(),
              ...(params.description?.trim() ? { description: params.description.trim() } : {}),
              questionItem: {
                question,
              },
            },
            location: {
              index: params.locationIndex ?? 0,
            },
          },
        },
      ],
    }),
  });
}

export async function deleteGoogleFormItem(params: {
  formId: string;
  index: number;
}): Promise<void> {
  const safeFormId = encodeURIComponent(params.formId.trim());
  await workspaceFetch<unknown>(`${FORMS_API_BASE}/forms/${safeFormId}:batchUpdate`, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          deleteItem: {
            location: {
              index: params.index,
            },
          },
        },
      ],
    }),
  });
}
