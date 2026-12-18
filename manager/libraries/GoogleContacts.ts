/**
 * File: GoogleContacts.ts
 * Kind: TypeScript
 * Container: /manager/libraries
 * Summary: Cliente tipado da Google People API (perfil do usuário, Contatos, Outros Contatos, Diretório e CRUD de contatos).
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import { workspaceFetch } from './GoogleWorkspaceAuth';

export interface GoogleContactPerson {
  resourceName: string;
  etag?: string;
  names?: Array<{
    displayName?: string;
    givenName?: string;
    familyName?: string;
  }>;
  emailAddresses?: Array<{
    value?: string;
    type?: string;
  }>;
  phoneNumbers?: Array<{
    value?: string;
    type?: string;
  }>;
  organizations?: Array<{
    name?: string;
    title?: string;
  }>;
  addresses?: Array<{
    formattedValue?: string;
  }>;
  biographies?: Array<{
    value?: string;
  }>;
  photos?: Array<{
    url?: string;
  }>;
}

export interface ContactWritePayload {
  givenName: string;
  familyName: string;
  email: string;
  phone: string;
  organization: string;
  jobTitle: string;
  notes: string;
}

const PERSON_FIELDS =
  'names,emailAddresses,phoneNumbers,organizations,addresses,biographies,photos';
const DIRECTORY_FIELDS = 'names,emailAddresses,phoneNumbers,organizations,photos';
const OTHER_CONTACTS_FIELDS = 'names,emailAddresses,phoneNumbers,photos';

export async function getGoogleMyProfile(): Promise<GoogleContactPerson> {
  return workspaceFetch<GoogleContactPerson>(
    `https://people.googleapis.com/v1/people/me?personFields=${encodeURIComponent(PERSON_FIELDS)}`
  );
}

export async function listGoogleContacts(query = ''): Promise<GoogleContactPerson[]> {
  const trimmed = query.trim();
  if (trimmed) {
    const res = await workspaceFetch<{ results?: Array<{ person: GoogleContactPerson }> }>(
      `https://people.googleapis.com/v1/people:searchContacts?query=${encodeURIComponent(trimmed)}&readMask=${encodeURIComponent(PERSON_FIELDS)}&pageSize=30`
    );
    return (res.results || []).map((r) => r.person);
  }
  const res = await workspaceFetch<{ connections?: GoogleContactPerson[] }>(
    `https://people.googleapis.com/v1/people/me/connections?personFields=${encodeURIComponent(PERSON_FIELDS)}&pageSize=100&sortOrder=FIRST_NAME_ASCENDING`
  );
  return res.connections || [];
}

export async function listGoogleOtherContacts(query = ''): Promise<GoogleContactPerson[]> {
  const trimmed = query.trim();
  if (trimmed) {
    const res = await workspaceFetch<{ results?: Array<{ person: GoogleContactPerson }> }>(
      `https://people.googleapis.com/v1/otherContacts:search?query=${encodeURIComponent(trimmed)}&readMask=${encodeURIComponent(OTHER_CONTACTS_FIELDS)}&pageSize=30`
    );
    return (res.results || []).map((r) => r.person);
  }
  const res = await workspaceFetch<{ otherContacts?: GoogleContactPerson[] }>(
    `https://people.googleapis.com/v1/otherContacts?readMask=${encodeURIComponent(OTHER_CONTACTS_FIELDS)}&pageSize=100`
  );
  return res.otherContacts || [];
}

export async function listGoogleDirectoryPeople(query = ''): Promise<GoogleContactPerson[]> {
  const trimmed = query.trim();
  if (trimmed) {
    const res = await workspaceFetch<{ people?: GoogleContactPerson[] }>(
      `https://people.googleapis.com/v1/people:searchDirectoryPeople?query=${encodeURIComponent(trimmed)}&readMask=${encodeURIComponent(DIRECTORY_FIELDS)}&sources=DIRECTORY_SOURCE_TYPE_DOMAIN_PROFILE&pageSize=50`
    );
    return res.people || [];
  }
  const res = await workspaceFetch<{ people?: GoogleContactPerson[] }>(
    `https://people.googleapis.com/v1/people:listDirectoryPeople?readMask=${encodeURIComponent(DIRECTORY_FIELDS)}&sources=DIRECTORY_SOURCE_TYPE_DOMAIN_PROFILE&pageSize=50`
  );
  return res.people || [];
}

function buildPersonBody(payload: ContactWritePayload, etag?: string): Record<string, unknown> {
  const body: Record<string, unknown> = {
    names: [{ givenName: payload.givenName, familyName: payload.familyName }],
    emailAddresses: payload.email ? [{ value: payload.email }] : [],
    phoneNumbers: payload.phone ? [{ value: payload.phone }] : [],
    organizations:
      payload.organization || payload.jobTitle
        ? [{ name: payload.organization, title: payload.jobTitle }]
        : [],
    biographies: payload.notes ? [{ value: payload.notes, contentType: 'TEXT_PLAIN' }] : [],
  };
  if (etag) {
    body.etag = etag;
  }
  return body;
}

export async function createGoogleContact(
  payload: ContactWritePayload
): Promise<GoogleContactPerson> {
  return workspaceFetch<GoogleContactPerson>(
    `https://people.googleapis.com/v1/people:createContact?personFields=${encodeURIComponent(PERSON_FIELDS)}`,
    {
      method: 'POST',
      body: JSON.stringify(buildPersonBody(payload)),
    }
  );
}

export async function updateGoogleContact(
  resourceName: string,
  etag: string,
  payload: ContactWritePayload
): Promise<GoogleContactPerson> {
  const updatePersonFields = 'names,emailAddresses,phoneNumbers,organizations,biographies';
  return workspaceFetch<GoogleContactPerson>(
    `https://people.googleapis.com/v1/${resourceName}:updateContact?updatePersonFields=${encodeURIComponent(updatePersonFields)}&personFields=${encodeURIComponent(PERSON_FIELDS)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(buildPersonBody(payload, etag)),
    }
  );
}

export async function deleteGoogleContact(resourceName: string): Promise<void> {
  await workspaceFetch<void>(
    `https://people.googleapis.com/v1/${resourceName}:deleteContact`,
    { method: 'DELETE' }
  );
}
