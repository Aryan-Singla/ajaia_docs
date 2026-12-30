import { useCallback, useEffect, useRef, useState } from 'react';
import CharacterCount from '@tiptap/extension-character-count';
import Placeholder from '@tiptap/extension-placeholder';
import TextAlign from '@tiptap/extension-text-align';
import Underline from '@tiptap/extension-underline';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronDown,
  Download,
  Eye,
  FileCode2,
  FileText,
  History,
  Loader2,
  Printer,
  Save,
  Share2,
  Users,
} from 'lucide-react';
import type { DocumentDetail, DocumentShare, UserSummary } from '../../shared/types';
import { api, ApiError } from '../api/client';
import { formatRelativeTime } from '../utils/format';
import { exportAsHtml, exportAsMarkdown } from '../utils/markdown';
import { AccountMenu } from './AccountMenu';
import { ShareModal } from './ShareModal';
import { Toolbar } from './Toolbar';
import { VersionDrawer } from './VersionDrawer';

type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'error';

interface EditorViewProps {
  initialDocument: DocumentDetail;
  currentUser: UserSummary;
  demoAccounts: UserSummary[];
  onBack: () => void;
  onDocumentUpdated: (doc: DocumentDetail) => void;
  onSwitchAccount: (email: string) => void;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function EditorView({
  initialDocument,
  currentUser,
  demoAccounts,
  onBack,
  onDocumentUpdated,
  onSwitchAccount,
  onLogout,
  onNotify,
}: EditorViewProps) {
  const [doc, setDoc] = useState<DocumentDetail>(initialDocument);
  const [title, setTitle] = useState(initialDocument.title);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showShare, setShowShare] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [showExport, setShowExport] = useState(false);

  const canEdit = doc.role === 'owner' || doc.role === 'editor';

  const latestTitleRef = useRef(title);
  const latestContentRef = useRef(initialDocument.content);
  const lastSavedHtmlRef = useRef(initialDocument.content);
  const saveTimerRef = useRef<number | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const isSyncingRef = useRef(false);

  latestTitleRef.current = title;

  const persistChanges = useCallback(
    async (options?: { createSnapshot?: boolean; reason?: string }) => {
      if (!canEdit) return;
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }

      const trimmedTitle = latestTitleRef.current.trim() || 'Untitled Document';
      setSaveStatus('saving');
      setSaveError(null);

      try {
        const { document: updated } = await api.documents.update(doc.id, {
          title: trimmedTitle,
          content: latestContentRef.current,
          createSnapshot: options?.createSnapshot,
          snapshotReason: options?.reason,
        });
        setDoc(updated);
        setTitle(updated.title);
        latestTitleRef.current = updated.title;
        lastSavedHtmlRef.current = latestContentRef.current;
        onDocumentUpdated(updated);
        setSaveStatus('saved');
        if (options?.createSnapshot) {
          onNotify('success', 'Saved snapshot to version history');
        }
      } catch (err) {
        const msg =
          err instanceof ApiError ? err.message : 'Failed to save changes. Please retry.';
        setSaveError(msg);
        setSaveStatus('error');
        onNotify('error', msg);
      }
    },
    [canEdit, doc.id, onDocumentUpdated, onNotify]
  );

  const scheduleAutoSave = useCallback(() => {
    if (!canEdit) return;
    setSaveStatus('unsaved');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void persistChanges();
    }, 800);
  }, [canEdit, persistChanges]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({
        placeholder: 'Start writing, or use the toolbar above to format headings, lists, and quotes…',
      }),
      CharacterCount,
    ],
    content: initialDocument.content,
    editable: canEdit,
    onUpdate: ({ editor: ed }) => {
      if (isSyncingRef.current) return;
      const html = ed.getHTML();
      latestContentRef.current = html;
      if (html === lastSavedHtmlRef.current) return;
      scheduleAutoSave();
    },
  });

  // Sync if document prop identity changes (e.g., opening a different doc)
  useEffect(() => {
    setDoc(initialDocument);
    setTitle(initialDocument.title);
    latestTitleRef.current = initialDocument.title;
    latestContentRef.current = initialDocument.content;
    setSaveStatus('saved');
    setSaveError(null);
    if (editor) {
      editor.setEditable(initialDocument.role === 'owner' || initialDocument.role === 'editor');
      if (editor.getHTML() !== initialDocument.content) {
        isSyncingRef.current = true;
        editor.commands.setContent(initialDocument.content, false);
        lastSavedHtmlRef.current = editor.getHTML();
        isSyncingRef.current = false;
      } else {
        lastSavedHtmlRef.current = editor.getHTML();
      }
    }
  }, [initialDocument, editor]);

  // Ctrl/Cmd + S shortcut for manual save + version snapshot
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (canEdit) void persistChanges({ createSnapshot: true, reason: 'Manual save' });
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canEdit, persistChanges]);

  // Cleanup pending debounce on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  // Close export dropdown on outside click
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setShowExport(false);
      }
    }
    if (showExport) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showExport]);

  function handleTitleChange(nextTitle: string) {
    setTitle(nextTitle);
    latestTitleRef.current = nextTitle;
    scheduleAutoSave();
  }

  function handleSharesUpdated(shares: DocumentShare[]) {
    const updated = { ...doc, shares, shareCount: shares.length };
    setDoc(updated);
    onDocumentUpdated(updated);
  }

  function handleVersionRestored(restoredDoc: DocumentDetail) {
    setDoc(restoredDoc);
    setTitle(restoredDoc.title);
    latestTitleRef.current = restoredDoc.title;
    latestContentRef.current = restoredDoc.content;
    if (editor) {
      isSyncingRef.current = true;
      editor.commands.setContent(restoredDoc.content, false);
      lastSavedHtmlRef.current = editor.getHTML();
      isSyncingRef.current = false;
    }
    setSaveStatus('saved');
    onDocumentUpdated(restoredDoc);
  }

  async function handleBackClick() {
    if (saveTimerRef.current) {
      await persistChanges();
    }
    onBack();
  }

  const wordCount = editor?.storage.characterCount?.words() ?? doc.wordCount;
  const charCount = editor?.storage.characterCount?.characters() ?? 0;

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      {/* Top Editor Header */}
      <header className="no-print sticky top-0 z-30 h-[57px] bg-white border-b border-gray-200 px-3 sm:px-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => void handleBackClick()}
            className="p-2 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors shrink-0"
            title="Back to documents"
            aria-label="Back to documents"
          >
            <ArrowLeft className="w-4.5 h-4.5" />
          </button>

          <div className="w-7 h-7 rounded-md bg-blue-600 text-white flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>

          <div className="min-w-0 flex-1 max-w-md">
            <input
              type="text"
              value={title}
              readOnly={!canEdit}
              onChange={(e) => handleTitleChange(e.target.value)}
              onBlur={() => {
                if (canEdit && title.trim() !== doc.title) void persistChanges();
              }}
              aria-label="Document title"
              placeholder="Untitled Document"
              className={`w-full text-sm sm:text-base font-semibold text-gray-900 bg-transparent px-2 py-0.5 rounded-md truncate border border-transparent focus:outline-none ${
                canEdit
                  ? 'hover:border-gray-300 focus:border-blue-500 focus:bg-white'
                  : 'cursor-default'
              }`}
            />
          </div>

          {/* Save status pill */}
          <div className="hidden md:flex items-center shrink-0 ml-1">
            {!canEdit ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                <Eye className="w-3 h-3" />
                View only
              </span>
            ) : saveStatus === 'saving' ? (
              <span className="inline-flex items-center gap-1 text-xs text-gray-500 px-2 py-0.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                Saving…
              </span>
            ) : saveStatus === 'unsaved' ? (
              <span className="inline-flex items-center gap-1 text-xs text-amber-600 px-2 py-0.5">
                Unsaved changes
              </span>
            ) : saveStatus === 'error' ? (
              <button
                type="button"
                onClick={() => void persistChanges()}
                className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full"
                title={saveError || 'Click to retry saving'}
              >
                <AlertCircle className="w-3 h-3" />
                Save failed · Retry
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs text-gray-500 px-2 py-0.5">
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Saved
              </span>
            )}
          </div>
        </div>

        {/* Right Header Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowVersions(true)}
            className="p-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
            title="Version history"
            aria-label="Version history"
          >
            <History className="w-4 h-4" />
          </button>

          {/* Export dropdown */}
          <div ref={exportRef} className="relative">
            <button
              type="button"
              onClick={() => setShowExport((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors"
              title="Export document"
            >
              <Download className="w-4 h-4 text-gray-500" />
              <span className="hidden lg:inline">Export</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </button>

            {showExport && (
              <div className="absolute right-0 mt-1.5 w-48 bg-white border border-gray-200 rounded-xl shadow-lg py-1.5 z-40">
                <button
                  type="button"
                  onClick={() => {
                    setShowExport(false);
                    exportAsMarkdown(title, editor?.getHTML() || doc.content);
                    onNotify('success', 'Exported as Markdown (.md)');
                  }}
                  className="w-full px-3.5 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                >
                  <FileCode2 className="w-4 h-4 text-gray-400" />
                  Markdown (.md)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowExport(false);
                    exportAsHtml(title, editor?.getHTML() || doc.content);
                    onNotify('success', 'Exported as HTML (.html)');
                  }}
                  className="w-full px-3.5 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                >
                  <FileText className="w-4 h-4 text-gray-400" />
                  HTML (.html)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowExport(false);
                    window.print();
                  }}
                  className="w-full px-3.5 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                >
                  <Printer className="w-4 h-4 text-gray-400" />
                  Print / Save PDF
                </button>
              </div>
            )}
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={() => void persistChanges({ createSnapshot: true, reason: 'Manual save' })}
              disabled={saveStatus === 'saving'}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 rounded-lg transition-colors disabled:opacity-60"
              title="Save and record a snapshot (Ctrl+S)"
            >
              <Save className="w-4 h-4 text-gray-500" />
              Save
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowShare(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors"
          >
            <Share2 className="w-4 h-4" />
            <span>Share</span>
            {doc.shareCount > 0 && (
              <span className="text-[11px] bg-blue-500/80 px-1.5 py-0.2 rounded-full">
                {doc.shareCount}
              </span>
            )}
          </button>

          <AccountMenu
            currentUser={currentUser}
            demoAccounts={demoAccounts}
            onSwitchAccount={onSwitchAccount}
            onLogout={onLogout}
          />
        </div>
      </header>

      {/* Rich-Text Formatting Toolbar */}
      <Toolbar editor={editor} disabled={!canEdit} />

      {/* Read-only notice for Viewers */}
      {!canEdit && (
        <div className="no-print bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs text-amber-800 flex items-center justify-center gap-2">
          <Eye className="w-3.5 h-3.5 shrink-0" />
          <span>
            You have <strong>view-only</strong> access to this document. Ask the owner (
            <strong>{doc.owner.name}</strong>) to grant Editor access to make edits.
          </span>
        </div>
      )}

      {/* Centered Paper Canvas */}
      <main className="flex-1 py-6 sm:py-9 px-3 sm:px-6 overflow-x-hidden">
        <div className="print-sheet max-w-[816px] mx-auto bg-white border border-gray-200/90 shadow-sm rounded-lg px-7 sm:px-14 py-10 sm:py-12">
          <div className="ajaia-editor">
            <EditorContent editor={editor} />
          </div>
        </div>
      </main>

      {/* Footer status bar */}
      <footer className="no-print bg-white border-t border-gray-200 px-4 sm:px-6 py-2 text-[11px] text-gray-500 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span>
            {wordCount} {wordCount === 1 ? 'word' : 'words'} · {charCount} chars
          </span>
          <span className="hidden sm:inline text-gray-300">|</span>
          <span className="hidden sm:inline">
            Owner: <strong className="font-medium text-gray-700">{doc.owner.name}</strong>
          </span>
          {doc.sourceFileName && (
            <>
              <span className="hidden md:inline text-gray-300">|</span>
              <span className="hidden md:inline font-mono text-emerald-700">
                Imported from {doc.sourceFileName}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <Users className="w-3 h-3" />
            {doc.shareCount === 0
              ? 'Private'
              : `Shared with ${doc.shareCount}`}
          </span>
          <span className="text-gray-300">|</span>
          <span>Updated {formatRelativeTime(doc.updatedAt)}</span>
        </div>
      </footer>

      {showShare && (
        <ShareModal
          document={doc}
          onClose={() => setShowShare(false)}
          onSharesUpdated={handleSharesUpdated}
          onNotify={onNotify}
        />
      )}

      {showVersions && (
        <VersionDrawer
          documentId={doc.id}
          canEdit={canEdit}
          onClose={() => setShowVersions(false)}
          onRestored={handleVersionRestored}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
