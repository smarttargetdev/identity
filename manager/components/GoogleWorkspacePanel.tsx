/**
 * File: GoogleWorkspacePanel.tsx
 * Kind: TypeScript React
 * Container: /manager/components
 * Summary: Orquestrador unificado Google Workspace (Google Calendar, Gmail e Google Forms) com autenticação OAuth em memória e modal de confirmação explícita.
 * Version: 1.0.0
 * Created: 2026-12-01
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import React, { useEffect, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Contact,
  FileSpreadsheet,
  FolderOpen,
  ListTodo,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  StickyNote,
} from 'lucide-react';
import { useLocale } from '../hooks/UseLocale';
import {
  clearWorkspaceAccessToken,
  getWorkspaceAccessToken,
  getWorkspaceUser,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
  subscribeWorkspaceToken,
  type GoogleWorkspaceUser,
} from '../libraries/GoogleWorkspaceAuth';
import { GoogleCalendarView } from './GoogleCalendarView';
import { GoogleChatView } from './GoogleChatView';
import { GoogleContactsView } from './GoogleContactsView';
import { GoogleFormsView } from './GoogleFormsView';
import { GoogleGmailView } from './GoogleGmailView';
import { GoogleKeepView } from './GoogleKeepView';
import { GooglePickerView } from './GooglePickerView';
import { GoogleSheetsView } from './GoogleSheetsView';
import { GoogleSignInButton } from './GoogleSignInButton';
import { GoogleTasksView } from './GoogleTasksView';
import { WorkspaceConfirmModal, type WorkspaceConfirmRequest } from './WorkspaceConfirmModal';

export enum WorkspaceServiceTab {
  CALENDAR = 'calendar',
  GMAIL = 'gmail',
  FORMS = 'forms',
  CONTACTS = 'contacts',
  PICKER = 'picker',
  SHEETS = 'sheets',
  TASKS = 'tasks',
  CHAT = 'chat',
  KEEP = 'keep',
}

interface GoogleWorkspacePanelProps {
  activeService: WorkspaceServiceTab;
  onSelectService: (service: WorkspaceServiceTab) => void;
  onNotify: (msg: string) => void;
}

export const GoogleWorkspacePanel: React.FC<GoogleWorkspacePanelProps> = ({
  activeService,
  onSelectService,
  onNotify,
}) => {
  const { t } = useLocale();
  const [accessToken, setAccessToken] = useState<string | null>(() => getWorkspaceAccessToken());
  const [workspaceUser, setWorkspaceUser] = useState<GoogleWorkspaceUser | null>(() =>
    getWorkspaceUser()
  );
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<WorkspaceConfirmRequest | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  useEffect(() => {
    setAccessToken(getWorkspaceAccessToken());
    setWorkspaceUser(getWorkspaceUser());
    return subscribeWorkspaceToken((nextToken) => {
      setAccessToken(nextToken);
      setWorkspaceUser(nextToken ? getWorkspaceUser() : null);
    });
  }, []);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const result = await signInWithGoogleWorkspace();
      setWorkspaceUser(result.user);
      setAccessToken(result.accessToken);
      onNotify(
        t('workspace.notifySignedIn', {
          email: result.user.email || result.user.displayName || 'Google',
        })
      );
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      const msg =
        code === 'GOOGLE_WORKSPACE_TOKEN_MISSING'
          ? t('workspace.errTokenMissing')
          : code === 'GOOGLE_OAUTH_CLIENT_ID_MISSING'
            ? t('workspace.errClientIdMissing')
            : err instanceof Error
              ? err.message
              : t('workspace.errSignIn');
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOutGoogleWorkspace();
      setAccessToken(null);
      onNotify(t('workspace.notifySignedOut'));
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : t('workspace.errSignOut'));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleExecuteConfirmed = async () => {
    if (!confirmRequest) return;
    setConfirmBusy(true);
    try {
      await confirmRequest.onConfirm();
      setConfirmRequest(null);
    } catch (err) {
      setConfirmRequest(null);
      onNotify(err instanceof Error ? err.message : t('workspace.errActionFailed'));
    } finally {
      setConfirmBusy(false);
    }
  };

  const serviceTabs: Array<{
    id: WorkspaceServiceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: WorkspaceServiceTab.CALENDAR, label: t('workspace.tabCalendar'), icon: CalendarDays },
    { id: WorkspaceServiceTab.GMAIL, label: t('workspace.tabGmail'), icon: Mail },
    { id: WorkspaceServiceTab.FORMS, label: t('workspace.tabForms'), icon: ClipboardList },
    { id: WorkspaceServiceTab.CONTACTS, label: t('workspace.tabContacts'), icon: Contact },
    { id: WorkspaceServiceTab.PICKER, label: t('workspace.tabPicker'), icon: FolderOpen },
    { id: WorkspaceServiceTab.SHEETS, label: t('workspace.tabSheets'), icon: FileSpreadsheet },
    { id: WorkspaceServiceTab.TASKS, label: t('workspace.tabTasks'), icon: ListTodo },
    { id: WorkspaceServiceTab.CHAT, label: t('workspace.tabChat'), icon: MessageSquare },
    { id: WorkspaceServiceTab.KEEP, label: t('workspace.tabKeep'), icon: StickyNote },
  ];

  return (
    <div className="w-full flex-1 flex flex-col space-y-5">
      {/* Header + Service Switcher */}
      <div className="bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-xl font-semibold text-white">
              {t('workspace.title')}
            </h1>
            <p className="text-xs text-slate-400">{t('workspace.subtitle')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {accessToken ? (
              <>
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-emerald-950/50 border border-emerald-800/60 text-xs text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate max-w-[220px]">
                    {workspaceUser?.email || workspaceUser?.displayName || t('workspace.connected')}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#090D16] hover:bg-slate-800 border border-slate-700 hover:border-red-500 text-slate-300 hover:text-red-300 rounded-md transition-colors disabled:opacity-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t('workspace.signOut')}</span>
                </button>
              </>
            ) : (
              <GoogleSignInButton onClick={() => void handleSignIn()} loading={authBusy} />
            )}
          </div>
        </div>

        {authError && (
          <div className="p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-200">
            {authError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-2">
            {serviceTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeService === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectService(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium transition-colors ${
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

          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
            <Lock className="w-3 h-3 text-[#F6821F]" />
            <span>{t('workspace.memoryTokenHint')}</span>
          </span>
        </div>
      </div>

      {/* Main Service Content or Sign-in Gate */}
      {!accessToken ? (
        <div className="flex-1 bg-[#111827] border border-slate-800/90 rounded-lg p-8 flex flex-col items-center justify-center text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-[#F6821F]/15 border border-[#F6821F]/40 flex items-center justify-center text-[#F6821F]">
            {activeService === WorkspaceServiceTab.CALENDAR ? (
              <CalendarDays className="w-6 h-6" />
            ) : activeService === WorkspaceServiceTab.GMAIL ? (
              <Mail className="w-6 h-6" />
            ) : activeService === WorkspaceServiceTab.CONTACTS ? (
              <Contact className="w-6 h-6" />
            ) : activeService === WorkspaceServiceTab.PICKER ? (
              <FolderOpen className="w-6 h-6" />
            ) : activeService === WorkspaceServiceTab.SHEETS ? (
              <FileSpreadsheet className="w-6 h-6" />
            ) : activeService === WorkspaceServiceTab.TASKS ? (
              <ListTodo className="w-6 h-6" />
            ) : activeService === WorkspaceServiceTab.CHAT ? (
              <MessageSquare className="w-6 h-6" />
            ) : activeService === WorkspaceServiceTab.KEEP ? (
              <StickyNote className="w-6 h-6" />
            ) : (
              <ClipboardList className="w-6 h-6" />
            )}
          </div>
          <div className="w-full space-y-1.5">
            <h2 className="font-display text-base font-semibold text-white">
              {t('workspace.authGateTitle')}
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              {t('workspace.authGateBody')}
            </p>
          </div>
          <GoogleSignInButton onClick={() => void handleSignIn()} loading={authBusy} />
        </div>
      ) : activeService === WorkspaceServiceTab.CALENDAR ? (
        <GoogleCalendarView
          onNotify={onNotify}
          onAuthRequired={() => clearWorkspaceAccessToken()}
          onRequestConfirm={setConfirmRequest}
        />
      ) : activeService === WorkspaceServiceTab.GMAIL ? (
        <GoogleGmailView
          onNotify={onNotify}
          onAuthRequired={() => clearWorkspaceAccessToken()}
          onRequestConfirm={setConfirmRequest}
        />
      ) : activeService === WorkspaceServiceTab.CONTACTS ? (
        <GoogleContactsView
          onNotify={onNotify}
          onAuthRequired={() => clearWorkspaceAccessToken()}
          onRequestConfirm={setConfirmRequest}
        />
      ) : activeService === WorkspaceServiceTab.PICKER ? (
        <GooglePickerView
          onNotify={onNotify}
          onAuthRequired={() => clearWorkspaceAccessToken()}
          onRequestConfirm={setConfirmRequest}
        />
      ) : activeService === WorkspaceServiceTab.SHEETS ? (
        <GoogleSheetsView
          onNotify={onNotify}
          onAuthRequired={() => clearWorkspaceAccessToken()}
          onRequestConfirm={setConfirmRequest}
        />
      ) : activeService === WorkspaceServiceTab.TASKS ? (
        <GoogleTasksView
          onNotify={onNotify}
          onAuthRequired={() => clearWorkspaceAccessToken()}
          onRequestConfirm={setConfirmRequest}
        />
      ) : activeService === WorkspaceServiceTab.CHAT ? (
        <GoogleChatView
          onNotify={onNotify}
          onAuthRequired={() => clearWorkspaceAccessToken()}
          onRequestConfirm={setConfirmRequest}
        />
      ) : activeService === WorkspaceServiceTab.KEEP ? (
        <GoogleKeepView
          onNotify={onNotify}
          onAuthRequired={() => clearWorkspaceAccessToken()}
          onRequestConfirm={setConfirmRequest}
        />
      ) : (
        <GoogleFormsView
          onNotify={onNotify}
          onAuthRequired={() => clearWorkspaceAccessToken()}
          onRequestConfirm={setConfirmRequest}
        />
      )}

      <WorkspaceConfirmModal
        request={confirmRequest}
        busy={confirmBusy}
        onCancel={() => {
          if (!confirmBusy) setConfirmRequest(null);
        }}
        onConfirm={() => void handleExecuteConfirmed()}
      />
    </div>
  );
};
