import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.js';
import { computeWordCount, sanitizeDocumentHtml } from './sanitize.js';

export const SEEDED_DEMO_PASSWORD = 'password123';

export interface DbOptions {
  dbPath?: string;
}

export function createDatabase(options: DbOptions = {}): DatabaseSync {
  const defaultPath =
    process.env.DATABASE_PATH || path.join(process.cwd(), 'data', 'ajaia-docs.db');
  const dbPath = options.dbPath ?? defaultPath;

  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  initSchema(db);
  seedDatabase(db);
  return db;
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL DEFAULT 'Team Member',
      avatar_color TEXT NOT NULL DEFAULT '#1A73E8',
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      word_count INTEGER NOT NULL DEFAULT 0,
      owner_id TEXT NOT NULL,
      source_file_name TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS document_shares (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('viewer', 'editor')),
      created_at TEXT NOT NULL,
      UNIQUE (document_id, user_id),
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS document_versions (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      word_count INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL,
      reason TEXT NOT NULL DEFAULT 'Manual snapshot',
      created_at TEXT NOT NULL,
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner_id);
    CREATE INDEX IF NOT EXISTS idx_documents_updated ON documents(updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_shares_doc ON document_shares(document_id);
    CREATE INDEX IF NOT EXISTS idx_shares_user ON document_shares(user_id);
    CREATE INDEX IF NOT EXISTS idx_versions_doc ON document_versions(document_id, created_at DESC);
  `);
}

function seedDatabase(db: DatabaseSync): void {
  const existingUsers = db
    .prepare('SELECT COUNT(*) as count FROM users')
    .get() as { count: number };

  if (existingUsers.count > 0) return;

  const now = new Date();
  const minutesAgo = (mins: number) =>
    new Date(now.getTime() - mins * 60 * 1000).toISOString();

  const passwordHash = hashPassword(SEEDED_DEMO_PASSWORD);

  const users = [
    {
      id: 'user-aryan',
      name: 'Aryan Singla',
      email: 'aryan@ajaia.test',
      title: 'Full Stack Product Engineer',
      avatarColor: '#2563EB',
    },
    {
      id: 'user-maya',
      name: 'Maya Chen',
      email: 'maya@ajaia.test',
      title: 'Product Designer',
      avatarColor: '#7C3AED',
    },
    {
      id: 'user-jordan',
      name: 'Jordan Patel',
      email: 'jordan@ajaia.test',
      title: 'Engineering Lead',
      avatarColor: '#059669',
    },
  ];

  const insertUser = db.prepare(`
    INSERT INTO users (id, name, email, title, avatar_color, password_hash, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  for (const u of users) {
    insertUser.run(u.id, u.name, u.email, u.title, u.avatarColor, passwordHash, minutesAgo(600));
  }

  const insertDoc = db.prepare(`
    INSERT INTO documents (id, title, content, word_count, owner_id, source_file_name, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertShare = db.prepare(`
    INSERT INTO document_shares (id, document_id, user_id, role, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);

  const insertVersion = db.prepare(`
    INSERT INTO document_versions (id, document_id, title, content, word_count, created_by, reason, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const doc1Content = sanitizeDocumentHtml(`
    <h1>Welcome to Ajaia Docs</h1>
    <p>Ajaia Docs is a lightweight collaborative document editor built to help product and engineering teams draft, import, and share internal specs quickly.</p>
    <h2>What you can try right now</h2>
    <ul>
      <li><strong>Rich-text editing:</strong> Use headings, bold, italic, underline, lists, alignment, quotes, and code blocks.</li>
      <li><strong>Auto-save &amp; persistence:</strong> Edits save automatically to SQLite and remain available after refreshing.</li>
      <li><strong>File import:</strong> Click <em>Import File</em> on the dashboard to turn a <code>.txt</code>, <code>.md</code>, or <code>.docx</code> file into an editable document.</li>
      <li><strong>Sharing &amp; roles:</strong> Click <em>Share</em> above to grant teammates <strong>Editor</strong> or <strong>Viewer</strong> access, then switch accounts from the top-right menu to verify permissions.</li>
    </ul>
    <blockquote><p>Tip: Viewers see a clean read-only canvas and cannot modify the document or its sharing settings.</p></blockquote>
    <h2>Keyboard Shortcuts</h2>
    <ol>
      <li><code>Ctrl / Cmd + S</code> — Save immediately and clear any pending debounce timer</li>
      <li><code>Ctrl / Cmd + B / I / U</code> — Bold, Italic, Underline</li>
      <li><code>Ctrl / Cmd + Z</code> — Undo recent changes</li>
    </ol>
  `);

  const doc2Content = sanitizeDocumentHtml(`
    <h1>Q1 Product Spec — Internal Knowledge Hub</h1>
    <p><strong>Owner:</strong> Aryan Singla &nbsp;|&nbsp; <strong>Status:</strong> Draft for review</p>
    <h2>Problem Statement</h2>
    <p>Project briefs, architecture notes, and meeting summaries are currently scattered across chat threads and local Markdown files. Teams lose context when onboarding new engineers or revisiting tradeoffs.</p>
    <h2>Goals</h2>
    <ul>
      <li>Reduce time to create and share a formatted spec under 30 seconds</li>
      <li>Support direct import of existing Markdown and Word drafts without manual reformatting</li>
      <li>Enforce clear ownership and view/edit permissions before rolling out broadly</li>
    </ul>
    <h2>Out of Scope for v1</h2>
    <ul>
      <li>Real-time CRDT multi-cursor presence</li>
      <li>Inline commenting threads and suggestion mode</li>
      <li>Enterprise SSO and external guest links</li>
    </ul>
    <h2>Success Metrics</h2>
    <ol>
      <li>80% of weekly engineering specs authored or imported into Ajaia Docs</li>
      <li>Zero data loss incidents during draft auto-save</li>
      <li>Average review turnaround time reduced by 25%</li>
    </ol>
  `);

  const doc3Content = sanitizeDocumentHtml(`
    <h1>Design System Notes &amp; Typography</h1>
    <p>These guidelines keep our workspace calm, readable, and focused on writing.</p>
    <h2>Surface Hierarchy</h2>
    <ul>
      <li><strong>Canvas backdrop:</strong> Soft neutral gray (<code>#F8F9FA</code>) to frame the active page</li>
      <li><strong>Document sheet:</strong> Pure white paper surface with subtle border and generous 64–72px reading margins</li>
      <li><strong>Primary accent:</strong> Crisp royal blue (<code>#2563EB</code>) reserved for primary actions and active states</li>
    </ul>
    <h2>Type Scale</h2>
    <p>Body text uses Inter at 15px with 1.65 line-height for effortless long-form reading. Headings step clearly down from H1 (28px bold) to H2 (21px semibold) and H3 (17px semibold).</p>
    <blockquote><p>Good editor chrome disappears once the user starts typing.</p></blockquote>
  `);

  const doc4Content = sanitizeDocumentHtml(`
    <h1>Weekly Engineering Sync — Agenda</h1>
    <p><strong>Date:</strong> Tuesday, 10:00 AM &nbsp;|&nbsp; <strong>Facilitator:</strong> Jordan Patel</p>
    <h2>Review Items</h2>
    <ol>
      <li>Confirm SQLite persistence strategy and backup plan for staging</li>
      <li>Walk through role-based authorization edge cases for shared docs</li>
      <li>Prioritize next sprint: version diff viewer vs. inline comments</li>
    </ol>
    <h2>Action Items</h2>
    <ul>
      <li>Add automated integration tests covering 403 viewer write rejection</li>
      <li>Share updated demo link with hiring panel</li>
    </ul>
  `);

  insertDoc.run(
    'doc-welcome',
    'Welcome to Ajaia Docs',
    doc1Content,
    computeWordCount(doc1Content),
    'user-aryan',
    null,
    minutesAgo(320),
    minutesAgo(12)
  );

  insertDoc.run(
    'doc-q1-spec',
    'Q1 Product Spec — Internal Knowledge Hub',
    doc2Content,
    computeWordCount(doc2Content),
    'user-aryan',
    'q1-product-spec.md',
    minutesAgo(240),
    minutesAgo(45)
  );

  insertDoc.run(
    'doc-design-notes',
    'Design System Notes & Typography',
    doc3Content,
    computeWordCount(doc3Content),
    'user-maya',
    null,
    minutesAgo(180),
    minutesAgo(25)
  );

  insertDoc.run(
    'doc-eng-sync',
    'Weekly Engineering Sync — Agenda',
    doc4Content,
    computeWordCount(doc4Content),
    'user-jordan',
    null,
    minutesAgo(90),
    minutesAgo(8)
  );

  // Shares so every seeded user sees both Owned and Shared documents immediately
  insertShare.run('share-1', 'doc-welcome', 'user-maya', 'editor', minutesAgo(300));
  insertShare.run('share-2', 'doc-welcome', 'user-jordan', 'viewer', minutesAgo(290));
  insertShare.run('share-3', 'doc-q1-spec', 'user-maya', 'editor', minutesAgo(200));
  insertShare.run('share-4', 'doc-design-notes', 'user-aryan', 'editor', minutesAgo(150));
  insertShare.run('share-5', 'doc-eng-sync', 'user-aryan', 'viewer', minutesAgo(60));

  // Initial version snapshots
  insertVersion.run(
    crypto.randomUUID(),
    'doc-welcome',
    'Welcome to Ajaia Docs',
    doc1Content,
    computeWordCount(doc1Content),
    'user-aryan',
    'Initial published draft',
    minutesAgo(320)
  );
  insertVersion.run(
    crypto.randomUUID(),
    'doc-q1-spec',
    'Q1 Product Spec — Internal Knowledge Hub',
    doc2Content,
    computeWordCount(doc2Content),
    'user-aryan',
    'Imported from q1-product-spec.md',
    minutesAgo(240)
  );
}
