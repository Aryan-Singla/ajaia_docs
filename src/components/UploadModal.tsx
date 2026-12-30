import { useRef, useState, type DragEvent } from 'react';
import { AlertCircle, FileUp, Loader2, Upload, X } from 'lucide-react';
import {
  MAX_IMPORT_FILE_BYTES,
  SUPPORTED_IMPORT_EXTENSIONS,
  type DocumentDetail,
} from '../../shared/types';
import { api, ApiError } from '../api/client';

interface UploadModalProps {
  onClose: () => void;
  onImported: (doc: DocumentDetail) => void;
}

export function UploadModal({ onClose, onImported }: UploadModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function validateFile(file: File): string | null {
    const lower = file.name.toLowerCase();
    const isSupported = SUPPORTED_IMPORT_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!isSupported) {
      return `Unsupported file type. Please upload a ${SUPPORTED_IMPORT_EXTENSIONS.join(', ')} file.`;
    }
    if (file.size === 0) {
      return 'The selected file is empty.';
    }
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      return 'File exceeds the 5 MB limit.';
    }
    return null;
  }

  async function processFile(file: File) {
    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setUploading(true);
    try {
      const { document } = await api.documents.importFile(file);
      onImported(document);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not import the file. Please try again.'
      );
      setUploading(false);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[1px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <FileUp className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-gray-900">Import file as document</h2>
              <p className="text-xs text-gray-500">Creates a new editable document in your workspace</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => !uploading && inputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${
              uploading
                ? 'border-blue-300 bg-blue-50/40 cursor-wait'
                : dragging
                  ? 'border-blue-500 bg-blue-50/60 cursor-pointer'
                  : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50 cursor-pointer'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".txt,.md,.docx,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processFile(file);
                e.target.value = '';
              }}
            />

            {uploading ? (
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                <p className="text-sm font-medium text-gray-900">Converting and saving document…</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <div className="w-11 h-11 rounded-full bg-gray-100 flex items-center justify-center text-gray-500">
                  <Upload className="w-5 h-5" />
                </div>
                <p className="text-sm font-medium text-gray-900">
                  Drop a file here, or <span className="text-blue-600">browse</span>
                </p>
                <div className="flex items-center gap-1.5 mt-1">
                  {SUPPORTED_IMPORT_EXTENSIONS.map((ext) => (
                    <span
                      key={ext}
                      className="text-[11px] font-mono font-medium px-2 py-0.5 rounded bg-gray-100 text-gray-700 border border-gray-200"
                    >
                      {ext}
                    </span>
                  ))}
                  <span className="text-[11px] text-gray-400 ml-1">Max 5 MB</span>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <p className="text-xs text-gray-500 leading-relaxed">
            <strong>How conversion works:</strong> Markdown headings, lists, bold/italic, and Word
            (<span className="font-mono">.docx</span>) structure are preserved as editable rich text.
            Imported HTML is sanitized server-side before saving.
          </p>
        </div>
      </div>
    </div>
  );
}
