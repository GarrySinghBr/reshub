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

### Writing

Open any document and switch between three modes from the top bar:

- **Prose** for notes, outlines, and normal drafting
- **Visual LaTeX** for adding equations, tables, figures, and theorems without memorizing LaTeX syntax
- **LaTeX** for editing raw `.tex` side by side with a live KaTeX preview

### Finding papers

Use **Discover Papers** to search OpenAlex and arXiv, explore citing or related papers from anything in your library, or pull suggestions straight from your current draft. No API keys or accounts required.

### References & files

Import papers via BibTeX, DOI, or arXiv ID, store PDFs and figures locally in the **Research Vault**, and open any PDF side by side while writing.

When running the desktop app, your local database and files live in:

```text
~/Library/Application Support/ResHub/data
```

## Shortcuts

| Shortcut | Action |
| --- | --- |
| `⌘K` | Command palette |
| `⌘\` | Zen focus mode |
| `⌘⇧N` | New project |
| `⌘E` | Export (`.tex`, `.bib`, `.md`, PDF) |
| `⌘⇧L` | Toggle light / dark theme |

## Development

```shell
# Run the desktop app in dev mode
npm run desktop:dev

# Or run in the browser at http://localhost:5173
npm run dev
```
