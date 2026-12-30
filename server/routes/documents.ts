import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  MAX_IMPORT_FILE_BYTES,
  type DocumentAccessRole,
  type DocumentShare,
  type DocumentSummary,
  type UserSummary,
} from '../../shared/types.js';
import { requireAuth, type AuthenticatedRequest } from '../auth.js';
import { FileImportError, parseUploadedFile } from '../fileImport.js';
import {
  buildPreview,
  computeWordCount,
  sanitizeDocumentHtml,
} from '../sanitize.js';

const createDocSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  content: z.string().max(500_000).optional(),
});

const updateDocSchema = z.object({
  title: z.string().trim().min(1, 'Document title cannot be empty.').max(160).optional(),
  content: z.string().max(500_000).optional(),
  createSnapshot: z.boolean().optional(),
  snapshotReason: z.string().trim().max(120).optional(),
});

const shareDocSchema = z.object({
  email: z.string().trim().email('Please enter a valid collaborator email.'),
  role: z.enum(['viewer', 'editor']),
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMPORT_FILE_BYTES },
});

interface DocRow {
  id: string;
  title: string;
  content: string;
  word_count: number;
  owner_id: string;
  source_file_name: string | null;
  created_at: string;
  updated_at: string;
  owner_name: string;
  owner_email: string;
  owner_title: string;
  owner_avatar_color: string;
  share_role: 'viewer' | 'editor' | null;
  share_count: number;
}

function mapUser(row: {
  id: string;
  name: string;
  email: string;
  title: string;
  avatar_color: string;
}): UserSummary {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    title: row.title,
    avatarColor: row.avatar_color,
  };
}

function getAccessRole(
  db: DatabaseSync,
  docId: string,
  userId: string
): { ownerId: string; role: DocumentAccessRole | null } | null {
  const doc = db
    .prepare(`SELECT id, owner_id FROM documents WHERE id = ?`)
    .get(docId) as { id: string; owner_id: string } | undefined;

  if (!doc) return null;
  if (doc.owner_id === userId) {
    return { ownerId: doc.owner_id, role: 'owner' };
  }

  const share = db
    .prepare(`SELECT role FROM document_shares WHERE document_id = ? AND user_id = ?`)
    .get(docId, userId) as { role: 'viewer' | 'editor' } | undefined;

  return { ownerId: doc.owner_id, role: share?.role ?? null };
}

function getSharesForDocument(db: DatabaseSync, docId: string): DocumentShare[] {
  const rows = db
    .prepare(
      `SELECT ds.id, ds.document_id, ds.user_id, ds.role, ds.created_at,
              u.name, u.email, u.title, u.avatar_color
       FROM document_shares ds
       JOIN users u ON u.id = ds.user_id
       WHERE ds.document_id = ?
       ORDER BY ds.created_at ASC`
    )
    .all(docId) as Array<{
    id: string;
    document_id: string;
    user_id: string;
    role: 'viewer' | 'editor';
    created_at: string;
    name: string;
    email: string;
    title: string;
    avatar_color: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    documentId: r.document_id,
    userId: r.user_id,
    role: r.role,
    createdAt: r.created_at,
    user: {
      id: r.user_id,
      name: r.name,
      email: r.email,
      title: r.title,
      avatarColor: r.avatar_color,
    },
  }));
}

function getDocumentDetail(db: DatabaseSync, docId: string, userId: string) {
  const row = db
    .prepare(
      `SELECT d.id, d.title, d.content, d.word_count, d.owner_id, d.source_file_name,
              d.created_at, d.updated_at,
              u.name AS owner_name, u.email AS owner_email,
              u.title AS owner_title, u.avatar_color AS owner_avatar_color,
              ds.role AS share_role,
              (SELECT COUNT(*) FROM document_shares s WHERE s.document_id = d.id) AS share_count
       FROM documents d
       JOIN users u ON u.id = d.owner_id
       LEFT JOIN document_shares ds ON ds.document_id = d.id AND ds.user_id = ?
       WHERE d.id = ?`
    )
    .get(userId, docId) as DocRow | undefined;

  if (!row) return null;

  const role: DocumentAccessRole | null =
    row.owner_id === userId ? 'owner' : row.share_role;

  if (!role) return { forbidden: true as const };

  return {
    forbidden: false as const,
    document: {
      id: row.id,
      title: row.title,
      content: row.content,
      preview: buildPreview(row.content),
      wordCount: row.word_count,
      ownerId: row.owner_id,
      owner: mapUser({
        id: row.owner_id,
        name: row.owner_name,
        email: row.owner_email,
        title: row.owner_title,
        avatar_color: row.owner_avatar_color,
      }),
      role,
      shareCount: row.share_count,
      sourceFileName: row.source_file_name,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      shares: getSharesForDocument(db, row.id),
    },
  };
}

export function createDocumentsRouter(db: DatabaseSync): Router {
  const router = Router();
  router.use(requireAuth(db));

  // List documents accessible to the authenticated user (owned + shared)
  router.get('/', (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const rows = db
      .prepare(
        `SELECT d.id, d.title, d.content, d.word_count, d.owner_id, d.source_file_name,
                d.created_at, d.updated_at,
                u.name AS owner_name, u.email AS owner_email,
                u.title AS owner_title, u.avatar_color AS owner_avatar_color,
                ds.role AS share_role,
                (SELECT COUNT(*) FROM document_shares s WHERE s.document_id = d.id) AS share_count
         FROM documents d
         JOIN users u ON u.id = d.owner_id
         LEFT JOIN document_shares ds ON ds.document_id = d.id AND ds.user_id = ?
         WHERE d.owner_id = ? OR ds.user_id = ?
         ORDER BY d.updated_at DESC`
      )
      .all(userId, userId, userId) as unknown as DocRow[];

    const documents: DocumentSummary[] = rows.map((row) => ({
      id: row.id,
      title: row.title,
      preview: buildPreview(row.content),
      wordCount: row.word_count,
      ownerId: row.owner_id,
      owner: mapUser({
        id: row.owner_id,
        name: row.owner_name,
        email: row.owner_email,
        title: row.owner_title,
        avatar_color: row.owner_avatar_color,
      }),
      role: row.owner_id === userId ? 'owner' : (row.share_role ?? 'viewer'),
      shareCount: row.share_count,
      sourceFileName: row.source_file_name,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    res.json({ documents });
  });

  // Create a new document
  router.post('/', (req: AuthenticatedRequest, res) => {
    const parsed = createDocSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid document input.' });
      return;
    }

    const id = `doc-${crypto.randomUUID()}`;
    const title = parsed.data.title || 'Untitled Document';
    const content = sanitizeDocumentHtml(parsed.data.content || '<p></p>');
    const wordCount = computeWordCount(content);
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO documents (id, title, content, word_count, owner_id, source_file_name, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`
    ).run(id, title, content, wordCount, req.user!.id, now, now);

    db.prepare(
      `INSERT INTO document_versions (id, document_id, title, content, word_count, created_by, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(crypto.randomUUID(), id, title, content, wordCount, req.user!.id, 'Document created', now);

    const detail = getDocumentDetail(db, id, req.user!.id);
    res.status(201).json({ document: detail && !detail.forbidden ? detail.document : null });
  });

  // Import a .txt, .md, or .docx file as a new editable document
  router.post('/import', (req: AuthenticatedRequest, res) => {
    upload.single('file')(req, res, async (uploadErr) => {
      if (uploadErr) {
        if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({ error: 'File exceeds the 5 MB upload limit.' });
          return;
        }
        res.status(400).json({ error: uploadErr.message || 'File upload failed.' });
        return;
      }

      if (!req.file) {
        res.status(400).json({ error: 'Please select a .txt, .md, or .docx file to upload.' });
        return;
      }

      try {
        const imported = await parseUploadedFile(req.file);
        const id = `doc-${crypto.randomUUID()}`;
        const now = new Date().toISOString();
        const wordCount = computeWordCount(imported.content);

        db.prepare(
          `INSERT INTO documents (id, title, content, word_count, owner_id, source_file_name, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          id,
          imported.title,
          imported.content,
          wordCount,
          req.user!.id,
          imported.sourceFileName,
          now,
          now
        );

        db.prepare(
          `INSERT INTO document_versions (id, document_id, title, content, word_count, created_by, reason, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          crypto.randomUUID(),
          id,
          imported.title,
          imported.content,
          wordCount,
          req.user!.id,
          `Imported from ${imported.sourceFileName}`,
          now
        );

        const detail = getDocumentDetail(db, id, req.user!.id);
        res.status(201).json({
          document: detail && !detail.forbidden ? detail.document : null,
        });
      } catch (err) {
        if (err instanceof FileImportError) {
          res.status(err.status).json({ error: err.message });
          return;
        }
        console.error('Import error:', err);
        res.status(500).json({ error: 'Unexpected error while importing file.' });
      }
    });
  });

  // Get single document
  router.get('/:id', (req: AuthenticatedRequest, res) => {
    const docId = String(req.params.id);
    const result = getDocumentDetail(db, docId, req.user!.id);
    if (!result) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (result.forbidden) {
      res.status(403).json({ error: 'You do not have access to this document.' });
      return;
    }
    res.json({ document: result.document });
  });

  // Update document title and/or content (owner or editor only)
  router.patch('/:id', (req: AuthenticatedRequest, res) => {
    const docId = String(req.params.id);
    const access = getAccessRole(db, docId, req.user!.id);
    if (!access) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (access.role !== 'owner' && access.role !== 'editor') {
      res.status(403).json({
        error: 'You have view-only access to this document.',
      });
      return;
    }

    const parsed = updateDocSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload.' });
      return;
    }

    const existing = db
      .prepare(`SELECT title, content, word_count FROM documents WHERE id = ?`)
      .get(docId) as { title: string; content: string; word_count: number };

    const nextTitle = parsed.data.title ?? existing.title;
    const nextContent =
      parsed.data.content !== undefined
        ? sanitizeDocumentHtml(parsed.data.content)
        : existing.content;
    const nextWordCount = computeWordCount(nextContent);
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE documents
       SET title = ?, content = ?, word_count = ?, updated_at = ?
       WHERE id = ?`
    ).run(nextTitle, nextContent, nextWordCount, now, docId);

    // Record a version snapshot when explicitly requested or after significant change/interval
    if (parsed.data.createSnapshot) {
      db.prepare(
        `INSERT INTO document_versions (id, document_id, title, content, word_count, created_by, reason, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        crypto.randomUUID(),
        docId,
        nextTitle,
        nextContent,
        nextWordCount,
        req.user!.id,
        parsed.data.snapshotReason || 'Saved snapshot',
        now
      );
    }

    const detail = getDocumentDetail(db, docId, req.user!.id);
    res.json({ document: detail && !detail.forbidden ? detail.document : null });
  });

  // Delete document (owner only)
  router.delete('/:id', (req: AuthenticatedRequest, res) => {
    const docId = String(req.params.id);
    const access = getAccessRole(db, docId, req.user!.id);
    if (!access) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (access.role !== 'owner') {
      res.status(403).json({ error: 'Only the document owner can delete this document.' });
      return;
    }

    db.prepare(`DELETE FROM documents WHERE id = ?`).run(docId);
    res.json({ ok: true });
  });

  // Grant or update share access (owner only)
  router.post('/:id/shares', (req: AuthenticatedRequest, res) => {
    const docId = String(req.params.id);
    const access = getAccessRole(db, docId, req.user!.id);
    if (!access) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (access.role !== 'owner') {
      res.status(403).json({ error: 'Only the document owner can manage sharing settings.' });
      return;
    }

    const parsed = shareDocSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid share request.' });
      return;
    }

    const targetEmail = parsed.data.email.toLowerCase();
    const targetUser = db
      .prepare(`SELECT id, name, email, title, avatar_color FROM users WHERE lower(email) = ?`)
      .get(targetEmail) as
      | { id: string; name: string; email: string; title: string; avatar_color: string }
      | undefined;

    if (!targetUser) {
      res.status(404).json({
        error: `No workspace account found for "${parsed.data.email}".`,
      });
      return;
    }

    if (targetUser.id === access.ownerId) {
      res.status(400).json({ error: 'The document owner already has full access.' });
      return;
    }

    const existing = db
      .prepare(`SELECT id FROM document_shares WHERE document_id = ? AND user_id = ?`)
      .get(docId, targetUser.id) as { id: string } | undefined;

    if (existing) {
      db.prepare(`UPDATE document_shares SET role = ? WHERE id = ?`).run(
        parsed.data.role,
        existing.id
      );
    } else {
      db.prepare(
        `INSERT INTO document_shares (id, document_id, user_id, role, created_at)
         VALUES (?, ?, ?, ?, ?)`
      ).run(crypto.randomUUID(), docId, targetUser.id, parsed.data.role, new Date().toISOString());
    }

    res.status(existing ? 200 : 201).json({
      shares: getSharesForDocument(db, docId),
    });
  });

  // Revoke share access (owner only)
  router.delete('/:id/shares/:userId', (req: AuthenticatedRequest, res) => {
    const docId = String(req.params.id);
    const targetUserId = String(req.params.userId);
    const access = getAccessRole(db, docId, req.user!.id);
    if (!access) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (access.role !== 'owner') {
      res.status(403).json({ error: 'Only the document owner can revoke access.' });
      return;
    }

    db.prepare(`DELETE FROM document_shares WHERE document_id = ? AND user_id = ?`).run(
      docId,
      targetUserId
    );
    res.json({ shares: getSharesForDocument(db, docId) });
  });

  // List version snapshots for a document
  router.get('/:id/versions', (req: AuthenticatedRequest, res) => {
    const docId = String(req.params.id);
    const access = getAccessRole(db, docId, req.user!.id);
    if (!access) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (!access.role) {
      res.status(403).json({ error: 'You do not have access to this document.' });
      return;
    }

    const rows = db
      .prepare(
        `SELECT v.id, v.document_id, v.title, v.content, v.word_count, v.reason, v.created_at,
                u.id AS user_id, u.name AS user_name, u.email AS user_email,
                u.title AS user_title, u.avatar_color AS user_avatar_color
         FROM document_versions v
         JOIN users u ON u.id = v.created_by
         WHERE v.document_id = ?
         ORDER BY v.created_at DESC
         LIMIT 30`
      )
      .all(docId) as Array<{
      id: string;
      document_id: string;
      title: string;
      content: string;
      word_count: number;
      reason: string;
      created_at: string;
      user_id: string;
      user_name: string;
      user_email: string;
      user_title: string;
      user_avatar_color: string;
    }>;

    res.json({
      versions: rows.map((r) => ({
        id: r.id,
        documentId: r.document_id,
        title: r.title,
        content: r.content,
        wordCount: r.word_count,
        reason: r.reason,
        createdAt: r.created_at,
        createdBy: {
          id: r.user_id,
          name: r.user_name,
          email: r.user_email,
          title: r.user_title,
          avatarColor: r.user_avatar_color,
        },
      })),
    });
  });

  // Restore a previous version snapshot (owner or editor)
  router.post('/:id/versions/:versionId/restore', (req: AuthenticatedRequest, res) => {
    const docId = String(req.params.id);
    const versionId = String(req.params.versionId);
    const access = getAccessRole(db, docId, req.user!.id);
    if (!access) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (access.role !== 'owner' && access.role !== 'editor') {
      res.status(403).json({ error: 'You have view-only access to this document.' });
      return;
    }

    const version = db
      .prepare(
        `SELECT title, content, word_count FROM document_versions WHERE id = ? AND document_id = ?`
      )
      .get(versionId, docId) as
      | { title: string; content: string; word_count: number }
      | undefined;

    if (!version) {
      res.status(404).json({ error: 'Version snapshot not found.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE documents SET title = ?, content = ?, word_count = ?, updated_at = ? WHERE id = ?`
    ).run(version.title, version.content, version.word_count, now, docId);

    db.prepare(
      `INSERT INTO document_versions (id, document_id, title, content, word_count, created_by, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      docId,
      version.title,
      version.content,
      version.word_count,
      req.user!.id,
      'Restored from earlier version',
      now
    );

    const detail = getDocumentDetail(db, docId, req.user!.id);
    res.json({ document: detail && !detail.forbidden ? detail.document : null });
  });

  return router;
}
