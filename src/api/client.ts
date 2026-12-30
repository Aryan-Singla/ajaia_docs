import type {
  DocumentDetail,
  DocumentShare,
  DocumentSummary,
  DocumentVersionDetail,
  ShareRole,
  UserSummary,
} from '../../shared/types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...options.headers,
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      (data as { error?: string }).error || `Request failed (${res.status})`,
      res.status
    );
  }
  return data as T;
}

export const api = {
  auth: {
    demoAccounts: () => request<{ accounts: UserSummary[] }>('/api/auth/demo-accounts'),
    me: () => request<{ user: UserSummary }>('/api/auth/me'),
    login: (email: string, password: string) =>
      request<{ user: UserSummary; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    register: (name: string, email: string, password: string, title?: string) =>
      request<{ user: UserSummary; token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, title }),
      }),
    demoSwitch: (email: string) =>
      request<{ user: UserSummary; token: string }>('/api/auth/demo-switch', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  },
  users: {
    list: () => request<{ users: UserSummary[] }>('/api/users'),
  },
  documents: {
    list: () => request<{ documents: DocumentSummary[] }>('/api/documents'),
    get: (id: string) => request<{ document: DocumentDetail }>(`/api/documents/${encodeURIComponent(id)}`),
    create: (payload?: { title?: string; content?: string }) =>
      request<{ document: DocumentDetail }>('/api/documents', {
        method: 'POST',
        body: JSON.stringify(payload ?? {}),
      }),
    update: (
      id: string,
      payload: {
        title?: string;
        content?: string;
        createSnapshot?: boolean;
        snapshotReason?: string;
      }
    ) =>
      request<{ document: DocumentDetail }>(`/api/documents/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    delete: (id: string) =>
      request<{ ok: boolean }>(`/api/documents/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    importFile: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return request<{ document: DocumentDetail }>('/api/documents/import', {
        method: 'POST',
        body: formData,
      });
    },
    share: (id: string, email: string, role: ShareRole) =>
      request<{ shares: DocumentShare[] }>(
        `/api/documents/${encodeURIComponent(id)}/shares`,
        {
          method: 'POST',
          body: JSON.stringify({ email, role }),
        }
      ),
    revokeShare: (id: string, userId: string) =>
      request<{ shares: DocumentShare[] }>(
        `/api/documents/${encodeURIComponent(id)}/shares/${encodeURIComponent(userId)}`,
        {
          method: 'DELETE',
        }
      ),
    versions: (id: string) =>
      request<{ versions: DocumentVersionDetail[] }>(
        `/api/documents/${encodeURIComponent(id)}/versions`
      ),
    restoreVersion: (id: string, versionId: string) =>
      request<{ document: DocumentDetail }>(
        `/api/documents/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}/restore`,
        {
          method: 'POST',
        }
      ),
  },
};
