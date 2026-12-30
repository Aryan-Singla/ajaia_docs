# Ajaia Docs

A lightweight collaborative document editor inspired by Google Docs, built with **React 19**, **TipTap**, **Tailwind CSS**, **Express 5**, **TypeScript**, and **SQLite** (Node 22 built-in `node:sqlite`).

> **Scope note:** Built as a focused, high-craft product slice for the Ajaia Full Stack Product Engineer take-home assignment. All core flows—rich-text editing, file import, sharing with role-based permissions, persistence, version snapshots, and export—work end to end with zero paid dependencies.

---

## Features

1. **Document Creation & Rich-Text Editing**
   - Create blank documents or start from quick templates (*Product Spec*, *Meeting Notes*)
   - Inline document renaming in the editor header
   - Rich-text toolbar powered by **TipTap**: Headings (`H1`, `H2`, `H3`, Normal), Bold, Italic, Underline, Strikethrough, Text Alignment (Left / Center / Right), Bulleted & Numbered Lists, Blockquote, Code Block, Horizontal Rule, Undo/Redo, Clear Formatting
   - Debounced auto-save (800ms) with live status indicator (`Saved`, `Saving…`, `Unsaved changes`, `Save failed · Retry`)
   - Manual save (`Ctrl/Cmd + S` or **Save** button) that records a snapshot in **Version History**
   - Word and character count, plus clean **Export** to **Markdown (`.md`)**, **HTML (`.html`)**, or **Print / Save PDF**

2. **File Upload → Editable Document**
   - **Supported file types:** `.txt`, `.md`, `.docx`
   - **Max file size:** `5 MB`
   - Drag-and-drop or browse modal with client + server validation and clear error messages
   - Converts `.docx` via `mammoth`, `.md` via `marked`, and `.txt` into paragraphs, sanitizing all HTML server-side via `sanitize-html` before persistence

3. **Sharing & Role-Based Access Control**
   - Clear distinction between **Owned by me** and **Shared with me** documents via filter tabs, badges, and owner avatars
   - Share modal to grant access by email or one-click teammate suggestion
   - Role-based permissions enforced **on both client and server**:
     - **Owner:** Read, edit, rename, share/revoke, restore versions, delete
     - **Editor:** Read, edit, rename, restore versions (cannot delete or manage shares)
     - **Viewer:** Read-only editor mode (receives HTTP `403` on write/delete/share API calls)
   - Copyable deep-link URLs (`/?doc=<id>`)

4. **Persistence & Security**
   - Local SQLite database (`data/ajaia-docs.db`) using Node 22's built-in `node:sqlite` (WAL mode + foreign keys)
   - Automatic schema creation and idempotent demo seeding on first run
   - Passwords hashed with `crypto.scryptSync` + random salt; sessions stored in SQLite and issued via HTTP-only `SameSite=Lax` cookie (Bearer token also supported for API testing)
   - Strict server-side HTML sanitization (`sanitize-html`) to prevent XSS on save and import

---

## Seeded Demo Accounts

For quick review of ownership and sharing flows, the app includes **one-click account switching** on both the sign-in screen and the top-right account menu. You can also sign in manually using the form:

| Name | Email | Password | Role / Title |
| :--- | :--- | :--- | :--- |
| Aryan Singla | `aryan@ajaia.test` | `password123` | Full Stack Product Engineer |
| Maya Chen | `maya@ajaia.test` | `password123` | Product Designer |
| Jordan Patel | `jordan@ajaia.test` | `password123` | Engineering Lead |

Sample documents are pre-shared across these accounts so every user immediately sees both **Owned** and **Shared** documents (including Editor and Viewer examples).

---

## Local Setup & Run Instructions

### Prerequisites
- **Node.js `>= 22.5.0`** (uses built-in `node:sqlite` — no native compilation needed)
- **npm `>= 10`**

### 1. Install dependencies
```bash
npm install
```

### 2. Start development server (frontend + backend)
```bash
npm run dev
```
- Frontend (Vite): `http://localhost:5173` (proxies `/api` to backend)
- Backend (Express): `http://localhost:3001`

### 3. Build and run production bundle
```bash
npm run build
npm start
```
The Express server serves both `/api/*` and the compiled Vite frontend from a single port (`http://localhost:3001`).

### 4. Run automated tests & typecheck
```bash
npm run typecheck
npm test
```

---

## Supported File Formats (Import)

| Extension | Handling | Limits |
| :--- | :--- | :--- |
| `.txt` | Split on blank lines into `<p>` paragraphs; preserves single line breaks | Max 5 MB |
| `.md` | Parsed with `marked` into headings, lists, links, bold/italic, code blocks | Max 5 MB |
| `.docx` | Converted to semantic HTML via `mammoth` | Max 5 MB |

Unsupported file types, empty files, and oversized files are rejected with descriptive `400` / `413` JSON errors.

---

## Environment Variables

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `3001` | HTTP server port |
| `DATABASE_PATH` | `./data/ajaia-docs.db` | SQLite database file path |
| `NODE_ENV` | `development` | Enables `Secure` cookies when set to `production` |

---

## Deployment

The repo ships as a single-service app with both a `Dockerfile` and a `render.yaml` Blueprint for zero-cost/low-friction deployment on **Render**, **Railway**, or **Fly.io**:

- **Build command:** `npm install && npm run build`
- **Start command:** `npm start`
- **Health check:** `GET /api/health`

> Note on ephemeral disks: Free-tier hosts like Render Free reset `/tmp` or local files on redeploy. For production persistence, attach a persistent disk volume or swap the SQLite adapter for Postgres/LibSQL (see `ARCHITECTURE.md`).
