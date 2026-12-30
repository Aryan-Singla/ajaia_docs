import { useMemo, useState } from 'react';
import {
  FileText,
  FileUp,
  Plus,
  Search,
  Trash2,
  Users,
  Eye,
  PencilLine,
  Crown,
  Loader2,
  Upload,
} from 'lucide-react';
import type { DocumentDetail, DocumentSummary, UserSummary } from '../../shared/types';
import { formatRelativeTime, getInitials } from '../utils/format';
import { AccountMenu } from './AccountMenu';
import { UploadModal } from './UploadModal';

type FilterTab = 'all' | 'owned' | 'shared';

interface DashboardProps {
  currentUser: UserSummary;
  demoAccounts: UserSummary[];
  documents: DocumentSummary[];
  loading: boolean;
  onOpenDocument: (id: string) => void;
  onCreateDocument: (template?: { title: string; content: string }) => void;
  onDeleteDocument: (doc: DocumentSummary) => void;
  onImportedDocument: (doc: DocumentDetail) => void;
  onSwitchAccount: (email: string) => void;
  onLogout: () => void;
}

const TEMPLATES = [
  {
    id: 'spec',
    label: 'Product Spec',
    title: 'Product Spec — Untitled',
    content:
      '<h1>Product Spec</h1><p><strong>Owner:</strong> TBD &nbsp;|&nbsp; <strong>Status:</strong> Draft</p><h2>Overview</h2><p>Summarize the problem and who experiences it.</p><h2>Goals</h2><ul><li>Goal 1</li><li>Goal 2</li></ul><h2>Out of Scope</h2><ul><li>Item 1</li></ul>',
  },
  {
    id: 'meeting',
    label: 'Meeting Notes',
    title: 'Meeting Notes',
    content:
      '<h1>Meeting Notes</h1><p><strong>Date:</strong> Today &nbsp;|&nbsp; <strong>Attendees:</strong> Team</p><h2>Agenda</h2><ol><li>Updates</li><li>Decisions needed</li></ol><h2>Action Items</h2><ul><li>[ ] Owner — task</li></ul>',
  },
];

export function Dashboard({
  currentUser,
  demoAccounts,
  documents,
  loading,
  onOpenDocument,
  onCreateDocument,
  onDeleteDocument,
  onImportedDocument,
  onSwitchAccount,
  onLogout,
}: DashboardProps) {
  const [tab, setTab] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<DocumentSummary | null>(null);

  const counts = useMemo(() => {
    const owned = documents.filter((d) => d.role === 'owner').length;
    const shared = documents.filter((d) => d.role !== 'owner').length;
    return { all: documents.length, owned, shared };
  }, [documents]);

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((doc) => {
      if (tab === 'owned' && doc.role !== 'owner') return false;
      if (tab === 'shared' && doc.role === 'owner') return false;
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.preview.toLowerCase().includes(q) ||
        doc.owner.name.toLowerCase().includes(q)
      );
    });
  }, [documents, tab, query]);

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-xs">
            <FileText className="w-4.5 h-4.5" />
          </div>
          <span className="text-lg font-semibold tracking-tight text-gray-900 hidden sm:inline">
            Ajaia <span className="text-blue-600">Docs</span>
          </span>
        </div>

        <div className="flex-1 max-w-xl relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="dashboard-search"
            name="search"
            type="search"
            aria-label="Search documents"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search documents by title, content, or owner…"
            className="w-full pl-10 pr-4 py-2 text-sm bg-gray-100/90 hover:bg-gray-100 focus:bg-white border border-transparent focus:border-blue-400 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowUpload(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 rounded-lg transition-colors"
          >
            <Upload className="w-4 h-4 text-gray-500" />
            <span className="hidden md:inline">Import</span>
          </button>
          <button
            type="button"
            onClick={() => onCreateDocument()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New doc</span>
          </button>
          <AccountMenu
            currentUser={currentUser}
            demoAccounts={demoAccounts}
            onSwitchAccount={onSwitchAccount}
            onLogout={onLogout}
          />
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 flex-1 space-y-8">
        {/* Quick start strip */}
        <section>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
            Start a new document
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => onCreateDocument()}
              className="group bg-white border border-gray-200 hover:border-blue-400 hover:shadow-sm rounded-xl p-4 flex items-center gap-3 text-left transition-all"
            >
              <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors shrink-0">
                <Plus className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900">Blank doc</p>
                <p className="text-xs text-gray-500 truncate">Start from scratch</p>
              </div>
            </button>

            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onCreateDocument({ title: tpl.title, content: tpl.content })}
                className="group bg-white border border-gray-200 hover:border-blue-400 hover:shadow-sm rounded-xl p-4 flex items-center gap-3 text-left transition-all"
              >
                <div className="w-10 h-10 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{tpl.label}</p>
                  <p className="text-xs text-gray-500 truncate">Quick template</p>
                </div>
              </button>
            ))}

            <button
              type="button"
              onClick={() => setShowUpload(true)}
              className="group bg-white border border-dashed border-gray-300 hover:border-blue-400 hover:bg-blue-50/30 rounded-xl p-4 flex items-center gap-3 text-left transition-all"
            >
              <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <FileUp className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900">Import file</p>
                <p className="text-xs text-gray-500 truncate">.txt, .md, .docx</p>
              </div>
            </button>
          </div>
        </section>

        {/* Filter tabs + documents grid */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-gray-200 pb-3">
            <div className="flex items-center gap-1 bg-gray-200/70 p-1 rounded-lg w-fit">
              {(
                [
                  { id: 'all', label: 'All documents', count: counts.all },
                  { id: 'owned', label: 'Owned by me', count: counts.owned },
                  { id: 'shared', label: 'Shared with me', count: counts.shared },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-all flex items-center gap-1.5 ${
                    tab === item.id
                      ? 'bg-white text-gray-900 shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {item.label}
                  <span
                    className={`text-[11px] px-1.5 py-0.2 rounded-full ${
                      tab === item.id
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-gray-300/60 text-gray-600'
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              ))}
            </div>

            <p className="text-xs text-gray-500">
              Showing {filteredDocs.length} {filteredDocs.length === 1 ? 'document' : 'documents'}
            </p>
          </div>

          {loading ? (
            <div className="py-16 flex flex-col items-center gap-2 text-gray-400">
              <Loader2 className="w-6 h-6 animate-spin" />
              <p className="text-sm">Loading workspace…</p>
            </div>
          ) : filteredDocs.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-2xl py-16 px-6 text-center">
              <FileText className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <h3 className="text-sm font-semibold text-gray-900">
                {query.trim()
                  ? 'No documents match your search'
                  : tab === 'shared'
                    ? 'Nothing shared with you yet'
                    : 'No documents yet'}
              </h3>
              <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                {query.trim()
                  ? 'Try a different keyword or clear your search filter.'
                  : tab === 'shared'
                    ? 'Switch demo accounts from the top-right menu to share a document with yourself.'
                    : 'Create a blank document or import a .txt, .md, or .docx file to get started.'}
              </p>
              {!query.trim() && tab !== 'shared' && (
                <div className="mt-5 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => onCreateDocument()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                  >
                    <Plus className="w-4 h-4" />
                    New document
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowUpload(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-gray-700 border border-gray-200 hover:bg-gray-50 rounded-lg"
                  >
                    <Upload className="w-4 h-4" />
                    Import file
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDocs.map((doc) => {
                const isOwner = doc.role === 'owner';
                return (
                  <article
                    key={doc.id}
                    onClick={() => onOpenDocument(doc.id)}
                    className="group bg-white border border-gray-200 hover:border-blue-400 hover:shadow-md rounded-xl p-5 flex flex-col justify-between cursor-pointer transition-all"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isOwner ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                              <Crown className="w-3 h-3" />
                              Owner
                            </span>
                          ) : doc.role === 'editor' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                              <PencilLine className="w-3 h-3" />
                              Shared · Editor
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-100">
                              <Eye className="w-3 h-3" />
                              Shared · Viewer
                            </span>
                          )}

                          {doc.sourceFileName && (
                            <span
                              title={`Imported from ${doc.sourceFileName}`}
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100"
                            >
                              {doc.sourceFileName.split('.').pop()?.toUpperCase() || 'FILE'}
                            </span>
                          )}
                        </div>

                        {isOwner && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingDelete(doc);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-all"
                            aria-label={`Delete ${doc.title}`}
                            title="Delete document"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <h3 className="text-base font-semibold text-gray-900 line-clamp-1 group-hover:text-blue-700 transition-colors">
                        {doc.title}
                      </h3>
                      <p className="text-xs text-gray-500 mt-1.5 line-clamp-3 leading-relaxed min-h-[3.2rem]">
                        {doc.preview}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between gap-2 text-xs text-gray-500">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-semibold text-white shrink-0"
                          style={{ backgroundColor: doc.owner.avatarColor }}
                          title={`Owner: ${doc.owner.name}`}
                        >
                          {getInitials(doc.owner.name)}
                        </span>
                        <span className="truncate">
                          {isOwner ? 'You' : doc.owner.name.split(' ')[0]} ·{' '}
                          {formatRelativeTime(doc.updatedAt)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {doc.shareCount > 0 && (
                          <span
                            className="inline-flex items-center gap-1 text-gray-400"
                            title={`Shared with ${doc.shareCount} ${doc.shareCount === 1 ? 'person' : 'people'}`}
                          >
                            <Users className="w-3.5 h-3.5" />
                            {doc.shareCount}
                          </span>
                        )}
                        <span className="text-[11px] text-gray-400">{doc.wordCount}w</span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {showUpload && (
        <UploadModal
          onClose={() => setShowUpload(false)}
          onImported={(doc) => {
            setShowUpload(false);
            onImportedDocument(doc);
          }}
        />
      )}

      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[1px] p-4"
          onClick={() => setPendingDelete(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h2 className="text-base font-semibold text-gray-900">Delete document?</h2>
              <p className="text-sm text-gray-600 mt-1">
                <span className="font-medium text-gray-900">“{pendingDelete.title}”</span> will be
                permanently removed along with its sharing settings and version history.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="px-3.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingDelete;
                  setPendingDelete(null);
                  onDeleteDocument(target);
                }}
                className="px-3.5 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
