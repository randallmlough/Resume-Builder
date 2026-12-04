# Resume Studio

A local web application for tailoring resumes, writing cover letters, managing recommendation letter attachments, and tracking job applications — powered by in-browser **Typst WASM** live PDF rendering and a **Hono + SQLite** backend.

## Features

- **Live Typst WASM Preview & PDF Export**: Real-time resume and cover letter typesetting in the browser using bundled Merriweather and Merriweather Sans fonts (`studio/templates/`).
- **Master Resume & Role-Specific Tailoring**: Manage a master profile (seeded with a starter template or an optional local `resume.json` and `config.yml`), fork tailored resumes per job posting, sync updates from master, and freeze immutable snapshots.
- **Visual, JSON & WYSIWYG Editors**: Edit resume data via structured forms or a CodeMirror JSON editor, customize styling/section visibility, and draft cover letters with a Tiptap WYSIWYG editor.
- **Recommendation Letter Attachments**: Upload PDF or image recommendation letters, attach and reorder them on resumes or cover letters, and merge them into exported PDFs.
- **Job Pipeline & Contacts CRM**: Organize companies, multi-role job postings on a Kanban board, and company/role contacts.

## Quick Start

### Prerequisites

- Node.js 22.13+ (uses built-in `node:sqlite`)
- pnpm

### Run Locally

1. **(Optional) Configure private contact overrides**:
   Copy `.env.example` to `.env` at the repo root if `resume.json` redacts your email or phone number:
   ```bash
   cp .env.example .env
   ```

2. **Install dependencies and start the dev servers**:
   ```bash
   cd studio
   pnpm install
   pnpm dev
   ```

- Web UI (Vite): `http://localhost:5173`
- API server (Hono): `http://localhost:8787`

On first start with an empty database, the server seeds a starter **Master Resume** and sample cover letter using `config.yml` (or your own gitignored local `resume.json` at the repo root if present, applying `PHONE_NUMBER` and `EMAIL` from `.env` or environment variables when those fields are empty or `"REDACTED"`). You can also import or export `resume.json` directly from the UI.

## Scripts (`studio/`)

```bash
pnpm dev          # Run Hono API server and Vite dev server concurrently
pnpm dev:server   # Run Hono API server only (tsx watch)
pnpm dev:client   # Run Vite dev server only
pnpm build        # Build client into studio/dist/client and typecheck
pnpm start        # Serve API and built client in production mode (port 8787)
pnpm typecheck    # Run TypeScript type checking
pnpm test         # Run Vitest suite
```

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `8787` | Port for the Hono API / production web server |
| `DATABASE_PATH` | `studio/data/studio.db` | Path to the SQLite database file |
| `PHONE_NUMBER` | — | Overrides missing or `"REDACTED"` `contact.phone` during repo seeding |
| `EMAIL` | — | Overrides missing or `"REDACTED"` `contact.email` during repo seeding |

## Project Layout

```text
.
├── resume.schema.json   # JSON Schema for optional local resume.json validation & autocomplete
├── config.yml           # Default visual & section-visibility config for seeding
├── .env.example         # Example contact override environment variables
└── studio/
    ├── client/          # React 19 + Tailwind + Tiptap + CodeMirror + Typst WASM worker
    ├── server/          # Hono API server, Drizzle + node:sqlite schema, repo seeder
    ├── shared/          # Shared Zod schemas, diffing, cover letter & markdown-to-Typst helpers
    ├── templates/       # Typst templates (single-column.typ, cover-letter.typ)
    ├── public/fonts/    # Bundled Merriweather & Merriweather Sans TTF fonts
    └── scripts/         # Font download helper (fetch-fonts.mjs)
```
