<p align="center">
  <img src="build/icon.png" alt="ResHub" width="120" />
</p>

# ResHub

A quiet, local-first workstation for doing research, keeping track of papers, and writing in prose or LaTeX.

## Download

Grab the latest build from [Releases](https://github.com/GarrySinghBr/reshub/releases), or package it locally on macOS:

```shell
npm install
npm run desktop:mac
```

This creates `release/ResHub-0.1.0-arm64.dmg` and `release/mac-arm64/ResHub.app`.

## Get started

On first launch, connect any folder on your machine (for example `~/Documents/Research`). ResHub stores everything as plain files you own:

```text
YourFolder/
├── papers/          # .tex manuscripts
├── notes/           # .md drafts and experiment logs
├── figures/         # plots and diagrams
├── pdfs/            # reference PDFs
└── references.bib   # synced automatically with your library
```

### Writing

Open any file from the sidebar and switch between three modes:

- **Prose** for notes, outlines, and normal drafting (select text for inline formatting)
- **Write** for building LaTeX papers visually—type `/` to add equations, tables, figures, or theorems without memorizing syntax
- **LaTeX** for raw `.tex` editing with `\cite{}` and `\ref{}` autocomplete next to a live KaTeX preview

### Library & discovery

Open **Library & Discover** to manage your `references.bib`, import by BibTeX, DOI, or arXiv ID, search OpenAlex and arXiv, explore related or citing papers, or pull suggestions straight from your current draft. No API keys required.

## Shortcuts

| Shortcut | Action |
| --- | --- |
| `⌘K` | Command palette |
| `⌘\` | Zen focus mode |
| `⌘⇧O` | Switch research folder |
| `⌘E` | Export (`.tex`, `.bib`, `.md`, PDF) |
| `⌘⇧L` | Toggle light / dark theme |

## Development

```shell
# Run the desktop app in dev mode
npm run desktop:dev

# Or run in the browser at http://localhost:5173
npm run dev
```
