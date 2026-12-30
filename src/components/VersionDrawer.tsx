import { useEffect, useState } from 'react';
import { History, Loader2, RotateCcw, X } from 'lucide-react';
import type { DocumentDetail, DocumentVersionDetail } from '../../shared/types';
import { api, ApiError } from '../api/client';
import { formatFullDateTime } from '../utils/format';

interface VersionDrawerProps {
  documentId: string;
  canEdit: boolean;
  onClose: () => void;
  onRestored: (doc: DocumentDetail) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function VersionDrawer({
  documentId,
  canEdit,
  onClose,
  onRestored,
  onNotify,
}: VersionDrawerProps) {
  const [versions, setVersions] = useState<DocumentVersionDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    setLoading(true);
    api.documents
      .versions(documentId)
      .then(({ versions: list }) => {
        setVersions(list);
        if (list.length > 0) setSelectedId(list[0].id);
      })
      .catch((err) => {
        onNotify(
          'error',
          err instanceof ApiError ? err.message : 'Unable to load version history.'
        );
      })
      .finally(() => setLoading(false));
  }, [documentId, onNotify]);

  const selected = versions.find((v) => v.id === selectedId) ?? null;

  async function handleRestore(versionId: string) {
    setRestoring(true);
    try {
      const { document } = await api.documents.restoreVersion(documentId, versionId);
      onRestored(document);
      onNotify('success', 'Restored selected version');
      onClose();
    } catch (err) {
      onNotify(
        'error',
        err instanceof ApiError ? err.message : 'Failed to restore version.'
      );
    } finally {
      setRestoring(false);
    }
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl border-l border-gray-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4.5 h-4.5 text-gray-700" />
            <h2 className="text-base font-semibold text-gray-900">Version history</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
            aria-label="Close version history"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {loading ? (
            <div className="py-12 flex flex-col items-center gap-2 text-gray-400">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-xs">Loading snapshots…</span>
            </div>
          ) : versions.length === 0 ? (
            <p className="text-sm text-gray-500 py-8 text-center">
              No saved snapshots yet. Click Save to create a snapshot.
            </p>
          ) : (
            versions.map((v, idx) => {
              const active = v.id === selectedId;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedId(v.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    active
                      ? 'border-blue-400 bg-blue-50/50'
                      : 'border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-gray-900">
                      {formatFullDateTime(v.createdAt)}
                    </span>
                    {idx === 0 && (
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                        Latest
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-600 mt-1">{v.reason}</p>
                  <p className="text-[11px] text-gray-400 mt-1">
                    {v.createdBy.name} · {v.wordCount} words
                  </p>
                </button>
              );
            })
          )}
        </div>

        {selected && (
          <div className="border-t border-gray-200 p-4 bg-gray-50 space-y-3">
            <div className="bg-white border border-gray-200 rounded-lg p-3 max-h-40 overflow-y-auto text-xs text-gray-700">
              <p className="font-semibold text-gray-900 mb-1.5">{selected.title}</p>
              <div
                className="prose prose-sm max-w-none [&_h1]:text-sm [&_h1]:font-bold [&_h2]:text-xs [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4"
                dangerouslySetInnerHTML={{ __html: selected.content }}
              />
            </div>

            {canEdit && (
              <button
                type="button"
                disabled={restoring}
                onClick={() => void handleRestore(selected.id)}
                className="w-full py-2 px-4 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <RotateCcw className="w-4 h-4" />
                {restoring ? 'Restoring…' : 'Restore this version'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
