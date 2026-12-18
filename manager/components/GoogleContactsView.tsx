/**
 * File: GoogleContactsView.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Painel interativo do Google Contacts / People API (Contatos, Outros Contatos, Diretório e CRUD com confirmação explícita).
 * Version: 1.0.0
 * Created: 2026-12-17
 * Modified: 2026-12-17
 * Developer: Osvandir Júnior
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  Contact,
  Mail,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { useLocale } from '../hooks/UseLocale';
import {
  createGoogleContact,
  deleteGoogleContact,
  getGoogleMyProfile,
  listGoogleContacts,
  listGoogleDirectoryPeople,
  listGoogleOtherContacts,
  updateGoogleContact,
  type ContactWritePayload,
  type GoogleContactPerson,
} from '../libraries/GoogleContacts';
import { GoogleWorkspaceAuthError } from '../libraries/GoogleWorkspaceAuth';
import type { WorkspaceConfirmRequest } from './WorkspaceConfirmModal';

enum ContactsScopeTab {
  MY_CONTACTS = 'my_contacts',
  OTHER_CONTACTS = 'other_contacts',
  DIRECTORY = 'directory',
}

interface ContactDraftState extends ContactWritePayload {
  resourceName: string | null;
  etag: string | null;
}

function createEmptyContactDraft(): ContactDraftState {
  return {
    resourceName: null,
    etag: null,
    givenName: '',
    familyName: '',
    email: '',
    phone: '',
    organization: '',
    jobTitle: '',
    notes: '',
  };
}

function draftFromPerson(person: GoogleContactPerson): ContactDraftState {
  const primaryName = person.names?.[0];
  const primaryOrg = person.organizations?.[0];
  return {
    resourceName: person.resourceName,
    etag: person.etag || null,
    givenName: primaryName?.givenName || primaryName?.displayName || '',
    familyName: primaryName?.familyName || '',
    email: person.emailAddresses?.[0]?.value || '',
    phone: person.phoneNumbers?.[0]?.value || '',
    organization: primaryOrg?.name || '',
    jobTitle: primaryOrg?.title || '',
    notes: person.biographies?.[0]?.value || '',
  };
}

interface GoogleContactsViewProps {
  onNotify: (msg: string) => void;
  onAuthRequired: () => void;
  onRequestConfirm: (req: WorkspaceConfirmRequest) => void;
}

export const GoogleContactsView: React.FC<GoogleContactsViewProps> = ({
  onNotify,
  onAuthRequired,
  onRequestConfirm,
}) => {
  const { t } = useLocale();
  const [scopeTab, setScopeTab] = useState<ContactsScopeTab>(ContactsScopeTab.MY_CONTACTS);
  const [searchQuery, setSearchQuery] = useState('');
  const [myProfile, setMyProfile] = useState<GoogleContactPerson | null>(null);
  const [people, setPeople] = useState<GoogleContactPerson[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contactModal, setContactModal] = useState<ContactDraftState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileRes, listRes] = await Promise.all([
        getGoogleMyProfile().catch(() => null),
        scopeTab === ContactsScopeTab.MY_CONTACTS
          ? listGoogleContacts(searchQuery)
          : scopeTab === ContactsScopeTab.OTHER_CONTACTS
            ? listGoogleOtherContacts(searchQuery)
            : listGoogleDirectoryPeople(searchQuery),
      ]);
      if (profileRes) setMyProfile(profileRes);
      setPeople(listRes);
    } catch (err) {
      if (err instanceof GoogleWorkspaceAuthError) {
        onAuthRequired();
        return;
      }
      setError(err instanceof Error ? err.message : t('contacts.errLoad'));
      setPeople([]);
    } finally {
      setLoading(false);
    }
  }, [onAuthRequired, scopeTab, searchQuery, t]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmitContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactModal) return;
    setFormError(null);

    const givenName = contactModal.givenName.trim();
    if (!givenName) {
      setFormError(t('contacts.errNameRequired'));
      return;
    }

    const payload: ContactWritePayload = {
      givenName,
      familyName: contactModal.familyName.trim(),
      email: contactModal.email.trim(),
      phone: contactModal.phone.trim(),
      organization: contactModal.organization.trim(),
      jobTitle: contactModal.jobTitle.trim(),
      notes: contactModal.notes.trim(),
    };

    const fullName = [payload.givenName, payload.familyName].filter(Boolean).join(' ');
    const isEditing = Boolean(contactModal.resourceName);
    const targetResourceName = contactModal.resourceName;
    const targetEtag = contactModal.etag || '';

    onRequestConfirm({
      title: isEditing ? t('contacts.confirmUpdateTitle') : t('contacts.confirmCreateTitle'),
      description: isEditing ? t('contacts.confirmUpdateDesc') : t('contacts.confirmCreateDesc'),
      confirmLabel: isEditing ? t('contacts.saveChanges') : t('contacts.createContact'),
      details: [
        { label: t('contacts.nameLabel'), value: fullName },
        ...(payload.email ? [{ label: t('contacts.emailLabel'), value: payload.email }] : []),
        ...(payload.phone ? [{ label: t('contacts.phoneLabel'), value: payload.phone }] : []),
        ...(payload.organization
          ? [{ label: t('contacts.orgLabel'), value: payload.organization }]
          : []),
      ],
      onConfirm: async () => {
        if (isEditing && targetResourceName) {
          await updateGoogleContact(targetResourceName, targetEtag, payload);
          onNotify(t('contacts.notifyUpdated', { name: fullName }));
        } else {
          await createGoogleContact(payload);
          onNotify(t('contacts.notifyCreated', { name: fullName }));
        }
        setContactModal(null);
        await loadData();
      },
    });
  };

  const handleRequestDelete = (person: GoogleContactPerson) => {
    const displayName =
      person.names?.[0]?.displayName ||
      person.emailAddresses?.[0]?.value ||
      person.resourceName;
    onRequestConfirm({
      title: t('contacts.confirmDeleteTitle'),
      description: t('contacts.confirmDeleteDesc'),
      confirmLabel: t('contacts.deleteContact'),
      destructive: true,
      details: [
        { label: t('contacts.nameLabel'), value: displayName },
        ...(person.emailAddresses?.[0]?.value
          ? [{ label: t('contacts.emailLabel'), value: person.emailAddresses[0].value }]
          : []),
      ],
      onConfirm: async () => {
        await deleteGoogleContact(person.resourceName);
        onNotify(t('contacts.notifyDeleted', { name: displayName }));
        await loadData();
      },
    });
  };

  const profileName =
    myProfile?.names?.[0]?.displayName || myProfile?.emailAddresses?.[0]?.value || null;

  return (
    <div className="w-full flex-1 flex flex-col space-y-4">
      {/* Toolbar */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: ContactsScopeTab.MY_CONTACTS, label: t('contacts.tabMyContacts'), icon: Contact },
              {
                id: ContactsScopeTab.OTHER_CONTACTS,
                label: t('contacts.tabOtherContacts'),
                icon: Users,
              },
              { id: ContactsScopeTab.DIRECTORY, label: t('contacts.tabDirectory'), icon: Briefcase },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = scopeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScopeTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#F6821F]/15 text-white border border-[#F6821F]/50'
                      : 'bg-[#090D16] text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#F6821F]' : 'text-slate-400'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {profileName && (
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#090D16] border border-slate-800 text-[11px] text-slate-300">
                <User className="w-3 h-3 text-[#F6821F]" />
                <span className="truncate max-w-[180px]">{profileName}</span>
              </span>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{t('workspace.refresh')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setContactModal(createEmptyContactDraft());
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('contacts.newContact')}</span>
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('contacts.searchPlaceholder')}
            aria-label={t('contacts.searchPlaceholder')}
            className="w-full bg-[#090D16] border border-slate-700 rounded-md pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#F6821F]"
          />
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Contacts List */}
      <div className="flex-1 flex flex-col bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 font-medium text-white">
            <Contact className="w-4 h-4 text-[#F6821F]" />
            <span>
              {scopeTab === ContactsScopeTab.MY_CONTACTS
                ? t('contacts.tabMyContacts')
                : scopeTab === ContactsScopeTab.OTHER_CONTACTS
                  ? t('contacts.tabOtherContacts')
                  : t('contacts.tabDirectory')}
            </span>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {t('contacts.countLabel', { count: people.length })}
          </span>
        </div>

        {loading && people.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">{t('contacts.loading')}</div>
        ) : people.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">{t('contacts.empty')}</div>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {people.map((person) => {
              const displayName =
                person.names?.[0]?.displayName ||
                person.emailAddresses?.[0]?.value ||
                person.resourceName;
              const email = person.emailAddresses?.[0]?.value;
              const phone = person.phoneNumbers?.[0]?.value;
              const org = person.organizations?.[0];
              const photo = person.photos?.[0]?.url;
              const canMutate = scopeTab === ContactsScopeTab.MY_CONTACTS;

              return (
                <div
                  key={person.resourceName}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-800/30 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {photo ? (
                      <img
                        src={photo}
                        alt=""
                        className="w-9 h-9 rounded-full object-cover border border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-[#090D16] border border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-sm font-semibold text-white truncate">{displayName}</h3>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                        {email && (
                          <span className="inline-flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-[#F6821F] shrink-0" />
                            <span className="truncate">{email}</span>
                          </span>
                        )}
                        {phone && (
                          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                            <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{phone}</span>
                          </span>
                        )}
                        {(org?.name || org?.title) && (
                          <span className="inline-flex items-center gap-1.5">
                            <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">
                              {[org.title, org.name].filter(Boolean).join(' · ')}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {canMutate && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setFormError(null);
                          setContactModal(draftFromPerson(person));
                        }}
                        title={t('contacts.editContact')}
                        aria-label={`${t('contacts.editContact')}: ${displayName}`}
                        className="p-1.5 rounded border border-slate-700 hover:border-[#F6821F] text-slate-300 hover:text-[#F6821F] transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRequestDelete(person)}
                        title={t('contacts.deleteContact')}
                        aria-label={`${t('contacts.deleteContact')}: ${displayName}`}
                        className="p-1.5 rounded border border-slate-700 hover:border-red-500 text-slate-300 hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Contact Modal */}
      {contactModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full bg-[#111827] border border-slate-700 rounded-lg p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-display text-base font-semibold text-white">
                {contactModal.resourceName
                  ? t('contacts.modalEditTitle')
                  : t('contacts.modalCreateTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setContactModal(null)}
                aria-label={t('workspace.cancel')}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-2.5 rounded bg-red-950/40 border border-red-800/60 text-xs text-red-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmitContact} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('contacts.givenNameLabel')}
                  </label>
                  <input
                    type="text"
                    required
                    value={contactModal.givenName}
                    onChange={(e) =>
                      setContactModal((prev) =>
                        prev ? { ...prev, givenName: e.target.value } : prev
                      )
                    }
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('contacts.familyNameLabel')}
                  </label>
                  <input
                    type="text"
                    value={contactModal.familyName}
                    onChange={(e) =>
                      setContactModal((prev) =>
                        prev ? { ...prev, familyName: e.target.value } : prev
                      )
                    }
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('contacts.emailLabel')}
                  </label>
                  <input
                    type="email"
                    value={contactModal.email}
                    onChange={(e) =>
                      setContactModal((prev) => (prev ? { ...prev, email: e.target.value } : prev))
                    }
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('contacts.phoneLabel')}
                  </label>
                  <input
                    type="tel"
                    value={contactModal.phone}
                    onChange={(e) =>
                      setContactModal((prev) => (prev ? { ...prev, phone: e.target.value } : prev))
                    }
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('contacts.orgLabel')}
                  </label>
                  <input
                    type="text"
                    value={contactModal.organization}
                    onChange={(e) =>
                      setContactModal((prev) =>
                        prev ? { ...prev, organization: e.target.value } : prev
                      )
                    }
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('contacts.jobTitleLabel')}
                  </label>
                  <input
                    type="text"
                    value={contactModal.jobTitle}
                    onChange={(e) =>
                      setContactModal((prev) =>
                        prev ? { ...prev, jobTitle: e.target.value } : prev
                      )
                    }
                    className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('contacts.notesLabel')}
                </label>
                <textarea
                  rows={2}
                  value={contactModal.notes}
                  onChange={(e) =>
                    setContactModal((prev) => (prev ? { ...prev, notes: e.target.value } : prev))
                  }
                  className="w-full bg-[#090D16] border border-slate-700 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F6821F]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setContactModal(null)}
                  className="px-4 py-2 text-xs text-slate-300 hover:text-white border border-slate-700 rounded-md"
                >
                  {t('workspace.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#F6821F] hover:bg-[#e27316] text-slate-950 rounded-md"
                >
                  {contactModal.resourceName
                    ? t('contacts.reviewUpdate')
                    : t('contacts.reviewCreate')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
