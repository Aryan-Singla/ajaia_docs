# SUBMISSION.md — Ajaia Full Stack Product Engineer Take-Home

## What Is Included in This Submission
- **Source code:**
  - `src/` — React 19 + Vite + Tailwind CSS v4 + TipTap rich-text editor frontend
  - `server/` — Express 5 API, `node:sqlite` persistence, auth/session middleware, file import parser (`.txt`, `.md`, `.docx`), HTML sanitization
  - `shared/` — Shared TypeScript types and upload constants
  - `server/__tests__/api.test.ts` — Vitest + supertest integration test suite
  - `Dockerfile` & `render.yaml` — Ready-to-deploy production configuration
- **Documentation:**
  - `README.md` — Local setup, run instructions, seeded credentials, supported file types, deployment guide
  - `ARCHITECTURE.md` — Priorities, tradeoffs, architecture diagram, data model, security notes, next steps
  - `AI_WORKFLOW.md` — AI tools used, speedups, changes/rejections, verification process
  - `WALKTHROUGH_VIDEO_URL.txt` — Walkthrough video link: https://www.loom.com/share/af138b1b538d4f0c9b742dd7b4b19de5

## Submission Links
- **Live Product URL:** https://ajaia-docs-s14o.onrender.com/
- **Walkthrough Video (Loom):** https://www.loom.com/share/af138b1b538d4f0c9b742dd7b4b19de5
- **Google Drive Folder:** https://drive.google.com/drive/folders/1Mg_GIjFpf1b1HYeQPZ82ux5Ro9A6JGum?usp=sharing
- **GitHub Repository:** https://github.com/Aryan-Singla/ajaia_docs

## Test Accounts (Seeded Automatically on First Run)
All seeded accounts support one-click switching inside the UI and also accept standard sign-in:
- `aryan@ajaia.test` / `password123` (Owner of sample docs)
- `maya@ajaia.test` / `password123` (Shared Editor on welcome & spec docs; Owner of Design System Notes)
- `jordan@ajaia.test` / `password123` (Shared Viewer on welcome doc; Owner of Weekly Engineering Sync)

## Status Summary

### What Is Working End to End
- Create, rename, edit, save, reopen, search, and delete documents
- Rich-text formatting (H1–H3, Normal, Bold, Italic, Underline, Strikethrough, Alignment, Bullet & Numbered Lists, Blockquote, Code block, Divider, Undo/Redo, Clear Formatting)
- Auto-save (800ms debounce) with live status pill (`Saved` / `Saving…` / `Unsaved` / `Retry`) + `Ctrl/Cmd+S` manual snapshot
- File import (`.txt`, `.md`, `.docx`, max 5 MB) converted to editable sanitized rich-text documents with clear validation errors
- Sharing with Owner / Editor / Viewer roles, enforced both in UI and server-side API (`403` on unauthorized mutations)
- Clear visual distinction between **Owned by me** and **Shared with me**
- Persistent SQLite database (`node:sqlite`, WAL mode) surviving page refreshes and server restarts
- Version history drawer (view & restore snapshots)
- Export to Markdown (`.md`), HTML (`.html`), and Print / Save PDF
- Automated Vitest + supertest integration tests passing

### What Is Intentionally Deprioritized / Incomplete
- Real-time multi-user cursor presence / CRDT editing (last-write-wins for concurrent edits)
- Inline comments and suggestion mode
- Enterprise SSO / external unauthenticated public links
- Persistent cloud Postgres/LibSQL database adapter for free-tier hosts with ephemeral disks

### What I Would Build Next (2–4 Hours)
1. Optimistic concurrency check (`updated_at` / version token) to warn on simultaneous edit conflicts
2. Live WebSocket presence indicators (who is currently viewing/editing)
3. Inline comment threads anchored to highlighted text
4. Postgres/LibSQL storage adapter for durable cloud hosting
5. Playwright end-to-end tests covering full browser flows
