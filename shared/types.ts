export type ShareRole = 'viewer' | 'editor';
export type DocumentAccessRole = 'owner' | ShareRole;

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  title: string;
  avatarColor: string;
}

export interface DocumentShare {
  id: string;
  documentId: string;
  userId: string;
  role: ShareRole;
  createdAt: string;
  user: UserSummary;
}

export interface DocumentSummary {
  id: string;
  title: string;
  preview: string;
  wordCount: number;
  ownerId: string;
  owner: UserSummary;
  role: DocumentAccessRole;
  shareCount: number;
  sourceFileName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentDetail extends DocumentSummary {
  content: string;
  shares: DocumentShare[];
}

export interface DocumentVersion {
  id: string;
  documentId: string;
  title: string;
  wordCount: number;
  createdBy: UserSummary;
  reason: string;
  createdAt: string;
}

export interface DocumentVersionDetail extends DocumentVersion {
  content: string;
}

export const SUPPORTED_IMPORT_EXTENSIONS = ['.txt', '.md', '.docx'] as const;
export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
