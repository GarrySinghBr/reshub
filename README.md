# ResHub

A minimalist, local-first research and paper-writing workstation built with React, TypeScript, Express, and SQLite.

## Features

- **Unified Three-Mode Editor**:
  - **Prose Mode**: Distraction-free rich-text writing (TipTap) with checklists, callouts, inline math, and one-click **Convert to LaTeX**.
  - **Visual LaTeX Mode**: Guided block builder for writing real LaTeX papers without memorizing syntax—interactive math symbol palette with live KaTeX preview, spreadsheet table builder, Vault figure picker, theorems/proofs, citations, and per-block **Peek LaTeX**.
  - **LaTeX Source Mode**: CodeMirror 6 editor with LaTeX syntax highlighting, `\cite{}` and `\ref{}` autocomplete, and a synced **Live Academic Preview** (single-column & two-column layouts, auto-numbered sections/equations/tables/figures, and auto-generated bibliographies).
- **Paper Discovery & Related Research Finder**: Search 250M+ papers via **OpenAlex** and **arXiv** with year/citation/open-access filters, explore **Related / Cited By / References** citation graphs, or extract keywords from your active draft—no AI API key required.
- **Reference & Citation Manager**: Store structured references, autofill metadata via **DOI** or **arXiv ID**, bulk import/export **BibTeX**, track reading status, and insert citations with one click.
- **Research Vault & Split PDF Reader**: Persistent local storage (`data/uploads/`) for PDFs, figures, and datasets, one-click open-access PDF import, and a side-by-side PDF reader inside the editor.
- **Notes, Snapshots, Command Palette & Export**: Paper-linked Scratchpad Notes, version checkpoints with restore, `⌘K` Command Palette, `⌘\` Zen Mode, and `.tex` / `.bib` / `.md` / print-ready PDF export.

## Quick Start

```bash
npm install
npm run dev
```

- Web UI: `http://localhost:5173`
- Local API: `http://localhost:3001`
- Local Data: `./data/reshub.db` and `./data/uploads/` (git-ignored)

## Shortcuts

- `⌘K` / `Ctrl+K` — Open Command Palette
- `⌘\` / `Ctrl+\` — Toggle Zen Focus Mode
