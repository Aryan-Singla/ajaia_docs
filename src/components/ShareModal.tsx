import { useEffect, useState, type FormEvent } from 'react';
import { Check, Link2, Lock, Trash2, UserPlus, X } from 'lucide-react';
import type { DocumentDetail, DocumentShare, ShareRole, UserSummary } from '../../shared/types';
import { api, ApiError } from '../api/client';
import { getInitials } from '../utils/format';

interface ShareModalProps {
  document: DocumentDetail;
  onClose: () => void;
  onSharesUpdated: (shares: DocumentShare[]) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function ShareModal({
  document: doc,
  onClose,
  onSharesUpdated,
  onNotify,
}: ShareModalProps) {
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<ShareRole>('editor');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isOwner = doc.role === 'owner';

  useEffect(() => {
    api.users
      .list()
      .then(({ users: list }) => setUsers(list))
      .catch(() => setUsers([]));
  }, []);

  const unsharedTeammates = users.filter(
    (u) => u.id !== doc.ownerId && !doc.shares.some((s) => s.userId === u.id)
  );

  async function handleShare(targetEmail: string, targetRole: ShareRole) {
    setError(null);
    setSubmitting(true);
    try {
      const { shares } = await api.documents.share(doc.id, targetEmail.trim(), targetRole);
      onSharesUpdated(shares);
      setEmail('');
      onNotify('success', `Updated access for ${targetEmail.trim()}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to share document.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    void handleShare(email, role);
  }

  async function handleRevoke(userId: string, name: string) {
    setError(null);
    try {
      const { shares } = await api.documents.revokeShare(doc.id, userId);
      onSharesUpdated(shares);
      onNotify('info', `Removed ${name}'s access`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to revoke access.');
    }
  }

  async function handleCopyLink() {
    const shareUrl = `${window.location.origin}/?doc=${encodeURIComponent(doc.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onNotify('success', 'Document link copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('error', 'Could not copy link automatically');
    }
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
          <div className="min-w-0 pr-4">
            <h2 className="text-base font-semibold text-gray-900 truncate">
              Share “{doc.title}”
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {isOwner
                ? 'Grant teammates view or edit access'
                : 'Only the document owner can modify sharing settings'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors shrink-0"
            aria-label="Close share dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {isOwner ? (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="flex gap-2">
                <input
                  id="share-email"
                  name="shareEmail"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter teammate email (e.g. maya@ajaia.test)"
                  aria-label="Collaborator email"
                  className="flex-1 px-3.5 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
                <select
                  id="share-role"
                  name="shareRole"
                  value={role}
                  onChange={(e) => setRole(e.target.value as ShareRole)}
                  aria-label="Collaborator role"
                  className="px-2.5 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                >
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-3.5 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <UserPlus className="w-4 h-4" />
                  Share
                </button>
              </div>

              {unsharedTeammates.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-gray-400 mr-1">Quick fill:</span>
                  {unsharedTeammates.map((user) => (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => setEmail(user.email)}
                      disabled={submitting}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border transition-colors ${
                        email.toLowerCase() === user.email.toLowerCase()
                          ? 'border-blue-400 bg-blue-50 text-blue-700'
                          : 'border-gray-200 bg-gray-50 hover:bg-blue-50 hover:border-blue-300 text-gray-700'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full text-[9px] font-semibold text-white flex items-center justify-center"
                        style={{ backgroundColor: user.avatarColor }}
                      >
                        {getInitials(user.name)}
                      </span>
                      {user.name}
                    </button>
                  ))}
                </div>
              )}
            </form>
          ) : (
            <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                You are viewing this document as a{' '}
                <strong className="capitalize">{doc.role}</strong>. Contact{' '}
                <strong>{doc.owner.name}</strong> to change permissions.
              </span>
            </div>
          )}

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2">
              {error}
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2.5">
              People with access
            </p>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {/* Owner row */}
              <div className="flex items-center gap-3 py-1.5">
                <span
                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                  style={{ backgroundColor: doc.owner.avatarColor }}
                >
                  {getInitials(doc.owner.name)}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{doc.owner.name}</p>
                  <p className="text-xs text-gray-500 truncate">{doc.owner.email}</p>
                </div>
                <span className="text-xs font-medium text-gray-500 px-2.5 py-1 bg-gray-100 rounded-md">
                  Owner
                </span>
              </div>

              {/* Collaborators */}
              {doc.shares.map((share) => (
                <div key={share.id} className="flex items-center gap-3 py-1.5">
                  <span
                    className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                    style={{ backgroundColor: share.user.avatarColor }}
                  >
                    {getInitials(share.user.name)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{share.user.name}</p>
                    <p className="text-xs text-gray-500 truncate">{share.user.email}</p>
                  </div>
                  {isOwner ? (
                    <div className="flex items-center gap-1.5">
                      <select
                        value={share.role}
                        onChange={(e) =>
                          void handleShare(share.user.email, e.target.value as ShareRole)
                        }
                        className="text-xs px-2 py-1 border border-gray-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                      >
                        <option value="editor">Editor</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void handleRevoke(share.userId, share.user.name)}
                        className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title={`Remove ${share.user.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-medium capitalize text-gray-600 px-2.5 py-1 bg-gray-100 rounded-md">
                      {share.role}
                    </span>
                  )}
                </div>
              ))}

              {doc.shares.length === 0 && (
                <p className="text-xs text-gray-400 py-2">
                  Not shared with anyone yet.
                </p>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50 border border-blue-200 rounded-lg transition-colors"
            >
              {copied ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
              {copied ? 'Link copied' : 'Copy link'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
