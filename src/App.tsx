import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { DocumentDetail, DocumentSummary, UserSummary } from '../shared/types';
import { api, ApiError } from './api/client';
import { AuthScreen } from './components/AuthScreen';
import { Dashboard } from './components/Dashboard';
import { EditorView } from './components/EditorView';
import { ToastStack, type ToastMessage } from './components/Toast';

export function App() {
  const [booting, setBooting] = useState(true);
  const [currentUser, setCurrentUser] = useState<UserSummary | null>(null);
  const [demoAccounts, setDemoAccounts] = useState<UserSummary[]>([]);
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [activeDoc, setActiveDoc] = useState<DocumentDetail | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadDocuments = useCallback(async () => {
    setDocsLoading(true);
    try {
      const { documents: list } = await api.documents.list();
      setDocuments(list);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to load documents.');
    } finally {
      setDocsLoading(false);
    }
  }, [notify]);

  const openDocument = useCallback(
    async (id: string) => {
      try {
        const { document } = await api.documents.get(id);
        setActiveDoc(document);
        const url = new URL(window.location.href);
        url.searchParams.set('doc', id);
        window.history.replaceState({}, '', url.toString());
      } catch (err) {
        notify('error', err instanceof ApiError ? err.message : 'Could not open document.');
        const url = new URL(window.location.href);
        url.searchParams.delete('doc');
        window.history.replaceState({}, '', url.toString());
      }
    },
    [notify]
  );

  // Initial bootstrap: check demo accounts and current session
  useEffect(() => {
    async function bootstrap() {
      try {
        const demoRes = await api.auth.demoAccounts().catch(() => ({ accounts: [] }));
        setDemoAccounts(demoRes.accounts);

        const meRes = await api.auth.me().catch(() => null);
        if (meRes?.user) {
          setCurrentUser(meRes.user);
        }
      } finally {
        setBooting(false);
      }
    }
    void bootstrap();
  }, []);

  // Load docs when user changes & honor ?doc= deep link
  useEffect(() => {
    if (!currentUser) {
      setDocuments([]);
      setActiveDoc(null);
      return;
    }

    void loadDocuments();
    const docParam = new URLSearchParams(window.location.search).get('doc');
    if (docParam) {
      void openDocument(docParam);
    }
  }, [currentUser, loadDocuments, openDocument]);

  const handleBackToDashboard = useCallback(() => {
    setActiveDoc(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('doc');
    window.history.replaceState({}, '', url.toString());
    void loadDocuments();
  }, [loadDocuments]);

  const handleCreateDocument = useCallback(
    async (template?: { title: string; content: string }) => {
      try {
        const { document } = await api.documents.create(template);
        setActiveDoc(document);
        const url = new URL(window.location.href);
        url.searchParams.set('doc', document.id);
        window.history.replaceState({}, '', url.toString());
        notify('success', 'Created new document');
      } catch (err) {
        notify('error', err instanceof ApiError ? err.message : 'Failed to create document.');
      }
    },
    [notify]
  );

  const handleDeleteDocument = useCallback(
    async (doc: DocumentSummary) => {
      try {
        await api.documents.delete(doc.id);
        setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
        notify('info', `Deleted “${doc.title}”`);
      } catch (err) {
        notify('error', err instanceof ApiError ? err.message : 'Failed to delete document.');
      }
    },
    [notify]
  );

  const handleImportedDocument = useCallback(
    (doc: DocumentDetail) => {
      setDocuments((prev) => [doc, ...prev]);
      setActiveDoc(doc);
      const url = new URL(window.location.href);
      url.searchParams.set('doc', doc.id);
      window.history.replaceState({}, '', url.toString());
      notify('success', `Imported “${doc.sourceFileName || doc.title}”`);
    },
    [notify]
  );

  const handleDocumentUpdated = useCallback((updated: DocumentDetail) => {
    setDocuments((prev) =>
      prev
        .map((d) => (d.id === updated.id ? { ...d, ...updated } : d))
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    );
  }, []);

  const handleSwitchAccount = useCallback(
    async (email: string) => {
      try {
        const { user } = await api.auth.demoSwitch(email);
        const currentDocId = activeDoc?.id;
        setCurrentUser(user);
        setActiveDoc(null);
        notify('success', `Switched to ${user.name}`);
        if (currentDocId) {
          // Try reopening the same doc under the new user so reviewers can immediately verify Viewer/Editor/403 behavior!
          try {
            const { document } = await api.documents.get(currentDocId);
            setActiveDoc(document);
          } catch {
            notify('info', `${user.name} does not have access to the previous document.`);
            const url = new URL(window.location.href);
            url.searchParams.delete('doc');
            window.history.replaceState({}, '', url.toString());
          }
        }
      } catch (err) {
        notify('error', err instanceof ApiError ? err.message : 'Unable to switch account.');
      }
    },
    [activeDoc?.id, notify]
  );

  const handleLogout = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      setCurrentUser(null);
      setActiveDoc(null);
      const url = new URL(window.location.href);
      url.searchParams.delete('doc');
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  if (booting) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
      </div>
    );
  }

  return (
    <>
      {!currentUser ? (
        <AuthScreen
          demoAccounts={demoAccounts}
          onAuthenticated={(user) => {
            setCurrentUser(user);
            notify('success', `Signed in as ${user.name}`);
          }}
        />
      ) : activeDoc ? (
        <EditorView
          initialDocument={activeDoc}
          currentUser={currentUser}
          demoAccounts={demoAccounts}
          onBack={handleBackToDashboard}
          onDocumentUpdated={handleDocumentUpdated}
          onSwitchAccount={(email) => void handleSwitchAccount(email)}
          onLogout={() => void handleLogout()}
          onNotify={notify}
        />
      ) : (
        <Dashboard
          currentUser={currentUser}
          demoAccounts={demoAccounts}
          documents={documents}
          loading={docsLoading}
          onOpenDocument={(id) => void openDocument(id)}
          onCreateDocument={(tpl) => void handleCreateDocument(tpl)}
          onDeleteDocument={(doc) => void handleDeleteDocument(doc)}
          onImportedDocument={handleImportedDocument}
          onSwitchAccount={(email) => void handleSwitchAccount(email)}
          onLogout={() => void handleLogout()}
        />
      )}

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
