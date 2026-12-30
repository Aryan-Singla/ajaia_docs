# AI-Native Workflow Note — Ajaia Docs

## 1. AI Tools Used
- **Antigravity (Gemini Helium)** as an integrated engineering pair for scaffolding, boilerplate generation, UI component iteration, test authoring, and documentation drafting.

## 2. Where AI Materially Sped Up Work
- **Project scaffolding & configuration:** Quickly generated clean TypeScript, Vite, Tailwind CSS v4, Express 5, and Vitest configurations as a unified single-service monorepo.
- **Rich-text editor wiring:** Accelerated TipTap v2 extension setup (`StarterKit`, `Underline`, `TextAlign`, `Placeholder`, `CharacterCount`) and toolbar state binding.
- **File conversion & export utilities:** Helped draft the `.txt` / `.md` / `.docx` parsing pipeline (`marked`, `mammoth`, `sanitize-html`) and the client-side HTML-to-Markdown exporter.
- **Integration test coverage:** Rapidly scaffolded Vitest + `supertest` test cases covering CRUD, sanitization, file import validation, and the full Owner/Editor/Viewer `403` matrix.

## 3. What I Changed, Caught, or Rejected
- **Storage dependency choice:** Instead of pulling in `better-sqlite3` (which requires native C++ build tools and often breaks across Windows/Linux deployment environments), I chose **Node 22's built-in `node:sqlite` (`DatabaseSync`)** after verifying runtime support directly in the workspace.
- **Server-side type safety & clean build:** Caught and fixed TypeScript strictness errors (`node:sqlite` `SQLOutputValue[]` casting in `server/routes/documents.ts` and an unused import in `src/components/ShareModal.tsx`) so `npm run typecheck` passes cleanly on both client and server.
- **XSS safety on rich-text & imports:** Explicitly enforced `sanitize-html` allowlisting on the backend for both document saves and `.md`/`.docx` imports rather than trusting client-side TipTap HTML output.
- **Automated test catch (block-tag word count bug):** Our Vitest suite caught a real bug in `extractPlainText()` where `sanitize-html` concatenated adjacent block tags (`<h1>Updated</h1><ul><li>First</li>...`) without whitespace, producing wrong word counts and jammed dashboard previews. Fixed by inserting spaces around block tags before stripping HTML.
- **Scope discipline:** Deliberately resisted adding speculative CRDT WebSocket sync or half-finished comment threads so the core editing, import, sharing, and persistence flows remain cohesive and reliable.
- **Deployment simplicity:** Kept frontend and backend in one Express-served production build (`Dockerfile` + `render.yaml`) rather than splitting into separate services with CORS configuration overhead.

## 4. How I Verified Correctness, UX Quality, and Reliability
- **Static checks:** Ran `npm run typecheck` across both client (`tsconfig.json`) and server (`tsconfig.server.json`).
- **Automated integration tests:** Ran `npm test` (Vitest + `supertest` against an isolated `:memory:` SQLite database) covering authentication, CRUD, XSS sanitization, `.md`/`.txt` import, unsupported file rejection, version snapshots, and Owner/Editor/Viewer authorization rules.
- **Production build verification:** Ran `npm run build` to confirm both the Vite client bundle and compiled TypeScript server output succeed cleanly.
- **Runtime smoke test:** Started the production server and verified `/api/health` and live browser/API flows.
