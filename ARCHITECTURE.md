# Architecture Note — Ajaia Docs

## 1. Product Priorities & Tradeoffs

Under a 4–6 hour timebox, I prioritized **depth and reliability in the core loop** over broad, half-finished features:

- **Prioritized (built end to end):**
  1. **Calm, responsive editing experience** (TipTap + clean paper layout + auto-save with clear error/retry states + keyboard shortcuts)
  2. **Practical file import** (`.txt`, `.md`, `.docx` → editable, sanitized rich-text documents)
  3. **Real authorization, not UI-only mocking** (Owner, Editor, Viewer enforced server-side on every endpoint with automated `403` tests)
  4. **Zero-friction reviewer UX** (seeded accounts + one-click switcher to test multi-user sharing in seconds)
  5. **Low-complexity bonus polish** (Version History snapshots + Export to Markdown/HTML/Print-PDF)

- **Intentionally deprioritized:**
  - **Real-time CRDT / WebSocket collaboration:** High engineering surface area (Yjs/Automerge sync server, reconnection, conflict resolution) that would dilute core quality inside the timebox.
  - **Inline comment threads / suggestion mode:** Useful next milestone, but secondary to reliable editing, import, and permissions.
  - **Enterprise SSO / external public links:** Overkill for an internal v1 prototype; seeded workspace accounts + email/password auth prove the model cleanly.

---

## 2. System Architecture

A **single-service TypeScript monorepo** simplifies both local setup and deployment:

```mermaid
flowchart LR
  UI["React 19 + Vite + TipTap"] -->|JSON / Multipart / Cookies| API["Express 5 REST API"]
  API --> Auth["Auth Middleware (scrypt + SQLite sessions)"]
  API --> Import["File Import (mammoth / marked)"]
  API --> Sanitize["sanitize-html"]
  API --> DB["SQLite (node:sqlite, WAL mode)"]
```

- **Frontend (`src/`):** React 19, Vite, Tailwind CSS v4, TipTap v2 rich-text editor.
- **Backend (`server/`):** Express 5 serving `/api/*` and static built assets (`dist/`) from a single process in production (eliminates CORS friction).
- **Shared types (`shared/`):** Single source of truth for DTOs, roles, file-size limits, and allowed extensions.
- **Persistence (`server/db.ts`):** Node 22's built-in `node:sqlite` (`DatabaseSync`) with WAL mode and foreign key constraints. Zero native C++ build dependencies on Windows, macOS, or Linux containers.

---

## 3. Data Model

- **`users`**: `id`, `name`, `email` (unique), `title`, `avatar_color`, `password_hash` (`salt:scrypt`), `created_at`
- **`sessions`**: `token` (PK), `user_id` (FK), `expires_at`, `created_at`
- **`documents`**: `id`, `title`, `content` (sanitized HTML), `word_count`, `owner_id` (FK), `source_file_name`, `created_at`, `updated_at`
- **`document_shares`**: `id`, `document_id` (FK), `user_id` (FK), `role` (`viewer` | `editor`), `created_at` — unique `(document_id, user_id)`
- **`document_versions`**: `id`, `document_id` (FK), `title`, `content`, `word_count`, `created_by` (FK), `reason`, `created_at`

Indexes cover `documents.owner_id`, `documents.updated_at DESC`, `document_shares.document_id`, `document_shares.user_id`, and `document_versions(document_id, created_at DESC)`.

---

## 4. Security & Reliability Choices

- **Server-side XSS defense:** Every document write and every imported file passes through `sanitize-html` with an explicit tag/style allowlist (`h1`–`h4`, `p`, lists, formatting marks, `text-align`, safe link schemes) before saving to SQLite.
- **Authorization matrix:** Enforced in `server/routes/documents.ts`:
  - `GET /api/documents/:id` → Owner, Editor, or Viewer (`403` otherwise)
  - `PATCH /api/documents/:id` → Owner or Editor (`403` for Viewer)
  - `DELETE /api/documents/:id` → Owner only
  - `POST/DELETE /api/documents/:id/shares` → Owner only
- **Session & password handling:** Passwords hashed with `crypto.scryptSync` + 16-byte random salt and compared via `crypto.timingSafeEqual`. Session cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` in production.
- **Validation:** Request payloads validated with `zod`; file uploads bounded by `multer` (5 MB memory limit) and extension allowlist.
- **Resilience:** React `ErrorBoundary`, explicit save failure state with one-click retry, and toast notifications.

---

## 5. What I Would Build Next (With 2–4 More Hours)

1. **Optimistic concurrency / conflict warning:** Track `updated_at` / `version` on `PATCH` so two editors saving simultaneously get a merge warning instead of last-write-wins overwrite.
2. **Real-time presence & collaboration:** Add WebSocket room presence indicators (active viewers/editors) and optionally migrate TipTap to Yjs.
3. **Inline comments:** Add margin comment threads anchored to text selections.
4. **Durable cloud DB adapter:** Add a Postgres / LibSQL adapter alongside SQLite so production deployments survive ephemeral container restarts seamlessly.
5. **E2E browser tests:** Add Playwright smoke tests covering sign-in, file upload, formatting, refresh persistence, and role switching.
