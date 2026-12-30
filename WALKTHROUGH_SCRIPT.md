# 3–5 Minute Walkthrough Video Script — Ajaia Docs

1. **Intro & Framing (0:00–0:35)**
   - Briefly introduce **Ajaia Docs**, a lightweight collaborative document editor built within the 4–6 hour timebox.
   - Show the clean Auth Screen with seeded accounts (`aryan@ajaia.test`, `maya@ajaia.test`, `jordan@ajaia.test`) and sign in with one click.

2. **Dashboard & Core Editing Flow (0:35–1:45)**
   - Point out the clear separation between **Owned by me** and **Shared with me** tabs + role badges.
   - Create a new document (or open *Welcome to Ajaia Docs*).
   - Rename it inline, apply rich-text formatting (Heading, Bold, Italic, Underline, Bullet & Numbered Lists, Blockquote).
   - Watch the **Saved** auto-save indicator, press `Ctrl/Cmd+S` to save a snapshot, then **refresh the page** to prove SQLite persistence.

3. **File Upload → Editable Document (1:45–2:30)**
   - Return to the dashboard and click **Import file**.
   - Highlight the clearly stated supported formats (`.txt`, `.md`, `.docx`, max 5 MB).
   - Upload a `.md` or `.docx` file and show how headings/lists convert straight into an editable document.

4. **Sharing & Role-Based Permissions (2:30–3:30)**
   - Click **Share**, add **Jordan Patel** as a **Viewer** (or show existing shared doc), copy link.
   - Use the top-right **Account Switcher** to switch to Jordan Patel.
   - Show the read-only Viewer banner and disabled toolbar — prove that Viewer cannot edit or delete (enforced server-side with `403`).
   - Briefly show Version History drawer and Export dropdown (`.md`, `.html`, Print/PDF).

5. **Architecture, Tradeoffs & AI Workflow (3:30–4:30)**
   - Highlight the single-service architecture (React 19 + Vite + TipTap + Express 5 + built-in Node 22 `node:sqlite`, zero paid deps).
   - Mention intentional scope cuts: real-time CRDT cursors and inline comments.
   - Share AI workflow note: used Antigravity to accelerate scaffolding, TipTap wiring, and tests, while making deliberate engineering calls (e.g., `node:sqlite` over native `better-sqlite3`, server-side `sanitize-html`, and real RBAC tests).
   - Mention passing Vitest integration tests (`npm test`).
