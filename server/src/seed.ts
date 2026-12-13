import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  db,
  getWorkspaceDirs,
  nowIso,
  syncBibtexFileOnDisk,
  syncDocumentFileOnDisk,
} from './db.js';
import { buildBibtex, parseBibtexEntries } from './lib/bibtex.js';
import {
  ensureStarterVaultFiles,
  SAMPLE_FIGURE_REL,
  SAMPLE_PDF_REL,
} from './lib/starterAssets.js';

export type ProjectTemplateId = 'paper-kit' | 'lit-review-kit' | 'experiment-kit' | 'blank';

function insertStarterVaultAssets(projectId: string, now: string): void {
  const { figureSize, pdfSize } = ensureStarterVaultFiles();

  db.prepare(
    `INSERT INTO assets (id, project_id, name, original_name, filename, mime_type, size, kind, tags_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    projectId,
    'ablation-chart.svg',
    'ablation-chart.svg',
    SAMPLE_FIGURE_REL,
    'image/svg+xml',
    figureSize,
    'image',
    JSON.stringify(['figure', 'starter']),
    now
  );

  db.prepare(
    `INSERT INTO assets (id, project_id, name, original_name, filename, mime_type, size, kind, tags_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    projectId,
    'reshub-guide.pdf',
    'reshub-guide.pdf',
    SAMPLE_PDF_REL,
    'application/pdf',
    pdfSize,
    'pdf',
    JSON.stringify(['guide', 'starter']),
    now
  );
}

/**
 * Scans an existing user folder for .tex, .md, .bib, image, and .pdf files and imports any that aren't indexed yet.
 */
function importExistingFolderFiles(folderPath: string, projectId: string): boolean {
  const dirs = getWorkspaceDirs(folderPath);
  const now = nowIso();
  let importedAny = false;

  // 1. Import references.bib if present
  if (fs.existsSync(dirs.bibFile)) {
    const rawBib = fs.readFileSync(dirs.bibFile, 'utf8');
    const entries = parseBibtexEntries(rawBib);
    const existingKeys = new Set(
      (db.prepare('SELECT cite_key FROM refs WHERE project_id = ?').all(projectId) as { cite_key: string }[]).map(
        (r) => r.cite_key
      )
    );
    const insertRef = db.prepare(
      `INSERT INTO refs (
        id, project_id, cite_key, title, authors_json, year, venue, doi, arxiv_id,
        url, pdf_url, abstract, bibtex, tags_json, status, openalex_id, citation_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const e of entries) {
      if (existingKeys.has(e.citeKey)) continue;
      insertRef.run(
        crypto.randomUUID(),
        projectId,
        e.citeKey,
        e.title,
        JSON.stringify(e.authors),
        e.year,
        e.venue,
        e.doi,
        '',
        e.url,
        '',
        e.abstract,
        e.bibtex,
        '[]',
        'to-read',
        '',
        null,
        now,
        now
      );
      importedAny = true;
    }
  }

  // 2. Scan papers/*.tex and root *.tex
  const existingDocPaths = new Set(
    (db.prepare('SELECT file_path FROM documents WHERE project_id = ?').all(projectId) as { file_path: string }[]).map(
      (d) => d.file_path
    )
  );

  const scanTextDir = (dirPath: string, relPrefix: string, exts: string[]) => {
    if (!fs.existsSync(dirPath)) return;
    for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
      if (!entry.isFile() || entry.name.startsWith('.')) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!exts.includes(ext)) continue;
      const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (existingDocPaths.has(relPath)) continue;

      const content = fs.readFileSync(path.join(dirPath, entry.name), 'utf8');
      const stem = path.basename(entry.name, ext);
      const isTex = ext === '.tex';
      const proseHtml = isTex
        ? `<h1>${stem}</h1><p>Imported from ${relPath}</p>`
        : content
            .split(/\n\s*\n/)
            .map((p) => p.trim())
            .filter(Boolean)
            .map((p) => {
              if (p.startsWith('# ')) return `<h1>${p.slice(2)}</h1>`;
              if (p.startsWith('## ')) return `<h2>${p.slice(3)}</h2>`;
              if (p.startsWith('### ')) return `<h3>${p.slice(4)}</h3>`;
              return `<p>${p}</p>`;
            })
            .join('');

      db.prepare(
        `INSERT INTO documents
          (id, project_id, title, file_path, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        crypto.randomUUID(),
        projectId,
        stem,
        relPath,
        isTex ? 'visual-latex' : 'prose',
        proseHtml,
        isTex ? content : `\\title{${stem}}\n\\section{Notes}\n${content}\n`,
        'single',
        'ieee',
        content.trim() ? content.trim().split(/\s+/).length : 0,
        now,
        now
      );
      importedAny = true;
    }
  };

  scanTextDir(dirs.papers, 'papers', ['.tex']);
  scanTextDir(dirs.notes, 'notes', ['.md', '.txt']);
  scanTextDir(dirs.root, '', ['.tex', '.md']);

  // 3. Scan figures/ and pdfs/
  const existingAssets = new Set(
    (db.prepare('SELECT filename FROM assets WHERE project_id = ?').all(projectId) as { filename: string }[]).map(
      (a) => a.filename
    )
  );
  const scanAssets = (dirPath: string, relPrefix: string, kind: 'image' | 'pdf') => {
    if (!fs.existsSync(dirPath)) return;
    for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
      if (!entry.isFile() || entry.name.startsWith('.')) continue;
      const rel = `${relPrefix}/${entry.name}`;
      if (existingAssets.has(rel)) continue;
      const stat = fs.statSync(path.join(dirPath, entry.name));
      const ext = path.extname(entry.name).toLowerCase();
      const mime =
        kind === 'pdf'
          ? 'application/pdf'
          : ext === '.svg'
            ? 'image/svg+xml'
            : ext === '.png'
              ? 'image/png'
              : 'image/jpeg';
      db.prepare(
        `INSERT INTO assets (id, project_id, name, original_name, filename, mime_type, size, kind, tags_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(crypto.randomUUID(), projectId, entry.name, entry.name, rel, mime, stat.size, kind, '[]', now);
      importedAny = true;
    }
  };

  scanAssets(dirs.figures, 'figures', 'image');
  scanAssets(dirs.pdfs, 'pdfs', 'pdf');

  return importedAny;
}

export function seedProjectFromTemplate(
  projectId: string,
  projectName: string,
  template: ProjectTemplateId = 'paper-kit'
): void {
  const now = nowIso();

  if (template === 'blank') {
    const proseContent = `<h1>${projectName}</h1><p>Start writing here, or switch to LaTeX mode anytime.</p>`;
    const latexContent = `\\title{${projectName}}\n\\author{Your Name}\n\\date{\\today}\n\n\\section{Introduction}\nStart drafting here.\n`;
    const filePath = syncDocumentFileOnDisk({ title: projectName, mode: 'prose', proseContent, latexContent });
    db.prepare(
      `INSERT INTO documents
        (id, project_id, title, file_path, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      projectId,
      projectName,
      filePath,
      'prose',
      proseContent,
      latexContent,
      'single',
      'ieee',
      12,
      now,
      now
    );
    return;
  }

  if (template === 'lit-review-kit') {
    const proseContent = `<h1>${projectName}: Literature Survey</h1>
<h2>1. Research Questions</h2>
<ul><li>What are the dominant methods and evaluation benchmarks in this area?</li><li>Where do existing approaches fall short?</li></ul>
<h2>2. Reading Queue</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="false"><p>Search OpenAlex &amp; arXiv in Library → Discover</p></li>
  <li data-type="taskItem" data-checked="false"><p>Download open-access PDFs to pdfs/ for split-screen reading</p></li>
</ul>`;
    const latexContent = `\\title{${projectName}: A Structured Survey}\n\\author{Your Name}\n\\date{\\today}\n\n\\begin{abstract}\nA structured synthesis of prior methods and open problems.\n\\end{abstract}\n\n\\section{Taxonomy}\nSummarize key literature groups here.\n`;
    const filePath = syncDocumentFileOnDisk({ title: 'literature-survey', mode: 'prose', proseContent, latexContent });
    db.prepare(
      `INSERT INTO documents
        (id, project_id, title, file_path, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      projectId,
      'Literature Survey',
      filePath,
      'prose',
      proseContent,
      latexContent,
      'single',
      'apa',
      48,
      now,
      now
    );
    return;
  }

  if (template === 'experiment-kit') {
    const proseContent = `<h1>${projectName} — Experiment Log</h1>
<h2>Hypothesis</h2>
<blockquote>State the falsifiable prediction and baseline metric before running trials.</blockquote>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="false"><p>Fix seeds, dataset split, and evaluation script</p></li>
  <li data-type="taskItem" data-checked="false"><p>Drop generated plots into figures/</p></li>
</ul>`;
    const latexContent = `\\title{${projectName}: Experimental Report}\n\\author{Your Name}\n\\date{\\today}\n\n\\section{Setup}\nDescribe datasets and baselines.\n`;
    const filePath = syncDocumentFileOnDisk({ title: 'experiment-log', mode: 'prose', proseContent, latexContent });
    db.prepare(
      `INSERT INTO documents
        (id, project_id, title, file_path, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      projectId,
      'Experiment Log',
      filePath,
      'prose',
      proseContent,
      latexContent,
      'single',
      'ieee',
      38,
      now,
      now
    );
    return;
  }

  // Default: 'paper-kit'
  const paperId = crypto.randomUUID();
  const paperLatex = `\\title{${projectName}}
\\author{Your Name \\\\ Institution}
\\date{\\today}

\\begin{abstract}
Summarize the problem statement, core methodological contribution, and empirical findings in 4–6 concise sentences.
\\end{abstract}

\\section{Introduction}
Motivate the research problem and clearly state your core contributions.

\\section{Method}
Formulate your model or framework formally:

\\begin{equation}
\\mathcal{L}(\\theta) = \\frac{1}{N} \\sum_{i=1}^{N} \\ell\\left(f_\\theta(x_i), y_i\\right) + \\lambda \\|\\theta\\|_2^2
\\label{eq:objective}
\\end{equation}

\\section{Conclusion}
Recap findings, limitations, and avenues for future work.
`;
  const filePath = syncDocumentFileOnDisk({
    title: projectName,
    mode: 'visual-latex',
    proseContent: '',
    latexContent: paperLatex,
  });

  db.prepare(
    `INSERT INTO documents
      (id, project_id, title, file_path, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    paperId,
    projectId,
    projectName,
    filePath,
    'visual-latex',
    `<h1>${projectName}</h1><p>Draft notes here or write in Visual LaTeX.</p>`,
    paperLatex,
    'single',
    'ieee',
    82,
    now,
    now
  );
}

export function seedWorkspaceFolder(folderPath: string, includeStarter = true): void {
  const existing = db.prepare('SELECT id FROM projects').all() as { id: string }[];
  if (existing.length > 0) {
    importExistingFolderFiles(folderPath, existing[0].id);
    return;
  }

  const now = nowIso();
  const folderName = path.basename(folderPath) || 'Research';
  const projectId = crypto.randomUUID();

  db.prepare(
    `INSERT INTO projects (id, name, description, color, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(projectId, folderName, `Connected folder: ${folderPath}`, '#748FFC', now, now);

  // First import any existing .tex/.md/.bib/figures/pdfs already in the chosen folder
  const hadExistingFiles = importExistingFolderFiles(folderPath, projectId);
  if (hadExistingFiles || !includeStarter) {
    if (!hadExistingFiles) {
      seedProjectFromTemplate(projectId, 'untitled', 'blank');
    }
    syncBibtexFileOnDisk();
    return;
  }

  // Otherwise seed clean starter workspace inside the connected folder
  insertStarterVaultAssets(projectId, now);

  const ref1Id = crypto.randomUUID();
  const ref2Id = crypto.randomUUID();
  const ref3Id = crypto.randomUUID();

  const refs = [
    {
      id: ref1Id,
      citeKey: 'vaswani2017attention',
      title: 'Attention Is All You Need',
      authors: ['Ashish Vaswani', 'Noam Shazeer', 'Niki Parmar', 'Jakob Uszkoreit'],
      year: '2017',
      venue: 'NeurIPS',
      doi: '10.48550/arXiv.1706.03762',
      arxivId: '1706.03762',
      url: 'https://arxiv.org/abs/1706.03762',
      pdfUrl: 'https://arxiv.org/pdf/1706.03762.pdf',
      abstract:
        'The dominant sequence transduction models are based on complex recurrent or convolutional neural networks. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms.',
      tags: ['transformers', 'attention'],
      status: 'cited',
      citationCount: 135000,
    },
    {
      id: ref2Id,
      citeKey: 'dao2023flash',
      title: 'FlashAttention-2: Faster Attention with Better Parallelism and Work Partitioning',
      authors: ['Tri Dao'],
      year: '2023',
      venue: 'ICLR / arXiv:2307.08691',
      doi: '10.48550/arXiv.2307.08691',
      arxivId: '2307.08691',
      url: 'https://arxiv.org/abs/2307.08691',
      pdfUrl: 'https://arxiv.org/pdf/2307.08691.pdf',
      abstract:
        'Scaling Transformers to longer sequence lengths has been a major problem. FlashAttention-2 improves work partitioning between warps to achieve 2x speedup over FlashAttention.',
      tags: ['efficiency', 'long-context'],
      status: 'annotated',
      citationCount: 2400,
    },
    {
      id: ref3Id,
      citeKey: 'liu2023ring',
      title: 'Ring Attention with Blockwise Transformers for Near-Infinite Context',
      authors: ['Hao Liu', 'Matei Zaharia', 'Pieter Abbeel'],
      year: '2023',
      venue: 'ICLR 2024 / arXiv:2310.01889',
      doi: '10.48550/arXiv.2310.01889',
      arxivId: '2310.01889',
      url: 'https://arxiv.org/abs/2310.01889',
      pdfUrl: 'https://arxiv.org/pdf/2310.01889.pdf',
      abstract:
        'Ring Attention leverages blockwise computation of self-attention and feedforward layers to distribute long sequences across multiple devices.',
      tags: ['distributed', 'long-context'],
      status: 'reading',
      citationCount: 410,
    },
  ];

  const insertRef = db.prepare(
    `INSERT INTO refs (
      id, project_id, cite_key, title, authors_json, year, venue, doi, arxiv_id,
      url, pdf_url, abstract, bibtex, tags_json, status, openalex_id, citation_count, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const r of refs) {
    insertRef.run(
      r.id,
      projectId,
      r.citeKey,
      r.title,
      JSON.stringify(r.authors),
      r.year,
      r.venue,
      r.doi,
      r.arxivId,
      r.url,
      r.pdfUrl,
      r.abstract,
      buildBibtex(r),
      JSON.stringify(r.tags),
      r.status,
      '',
      r.citationCount,
      now,
      now
    );
  }
  syncBibtexFileOnDisk();

  const paperId = crypto.randomUUID();
  const sampleLatex = `\\title{Sparse Latent Routing for Long-Context Scientific Reasoning}
\\author{Research Author \\\\ Department of Computer Science}
\\date{\\today}

\\begin{abstract}
Scientific literature synthesis often requires reasoning over tens of thousands of tokens with dense cross-document citations. Building on scaled dot-product attention \\cite{vaswani2017attention} and IO-aware tiling \\cite{dao2023flash}, we formulate a sparse latent routing mechanism that reduces peak memory scaling while maintaining strong retrieval fidelity.
\\end{abstract}

\\section{Introduction}
Modern research workflows span lengthy technical manuscripts, supplementary appendices, and citation graphs. Although exact attention architectures achieve strong accuracy, their quadratic memory footprint motivates blockwise and sparse alternatives \\cite{liu2023ring}.

\\section{Formulation}
Given query $Q$, key $K$, and value $V$ projections in $\\mathbb{R}^{n \\times d}$, we introduce a top-$k$ block router with regularized objective:

\\begin{equation}
\\mathcal{L}(\\theta) = \\frac{1}{N} \\sum_{i=1}^{N} \\ell\\left(f_\\theta(x_i), y_i\\right) + \\lambda \\|\\theta\\|_2^2
\\label{eq:routing}
\\end{equation}

\\begin{theorem}[Approximation Bound]
When block importance scores satisfy a $\\delta$-spectral gap, sparse routing in Equation~\\eqref{eq:routing} preserves attention output within $O(\\epsilon)$ Frobenius error.
\\end{theorem}

\\section{Preliminary Results}
Figure~\\ref{fig:ablation} and Table~\\ref{tab:benchmark} summarize accuracy and memory footprint across 32k-token evaluation benchmarks.

\\begin{figure}
  \\includegraphics[width=0.90\\textwidth]{/uploads/${SAMPLE_FIGURE_REL}}
  \\caption{Exact-match accuracy and peak GPU memory across long-context attention variants (32k tokens).}
  \\label{fig:ablation}
\\end{figure}

\\begin{table}
\\caption{Comparison of attention mechanisms on long-context scientific QA (32k tokens).}
\\label{tab:benchmark}
\\begin{tabular}{lcc}
\\toprule
Method & Exact Match (\\%) & Peak Memory (GB) \\\\
\\midrule
Dense Attention & 84.2 & 16.4 \\\\
FlashAttention-2 & 84.3 & 9.2 \\\\
Sparse Routing (Ours) & 91.6 & 6.1 \\\\
\\bottomrule
\\end{tabular}
\\end{table}

\\section{Conclusion}
We presented a minimal sparse routing formulation that pairs naturally with hardware-aware attention kernels while keeping citation faithfulness intact.
`;

  const sampleProse = `<h1>Literature Synthesis &amp; Working Notes</h1>
<p>This prose note lives as a real Markdown file in your connected folder. Select any text for inline formatting, or switch to <strong>LaTeX</strong> when you're ready to typeset.</p>
<h2>Key Takeaways</h2>
<blockquote>Memory bandwidth—not raw FLOPs—dominates long-context attention latency. IO-aware tiling and learned block sparsity are complementary.</blockquote>
<ul>
  <li><strong>Vaswani et al. (2017):</strong> Established scaled dot-product self-attention as the universal sequence backbone.</li>
  <li><strong>Dao (2023):</strong> Eliminated intermediate attention matrix materialization in HBM.</li>
  <li><strong>Liu et al. (2023):</strong> Extended sequence length across devices via ring communication overlap.</li>
</ul>
<h2>Next Milestones</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="true"><p>Formulate regularized routing loss and error bound</p></li>
  <li data-type="taskItem" data-checked="false"><p>Search 2024–2026 sparse attention follow-ups in Library → Discover</p></li>
  <li data-type="taskItem" data-checked="false"><p>Open pdfs/reshub-guide.pdf in split view</p></li>
</ul>`;

  const experimentProse = `<h1>Experiment Log &amp; Ablations</h1>
<h2>Run 01 — 32k Context Baseline</h2>
<p>Evaluated dense attention vs. FlashAttention-2 vs. top-k sparse routing with block size B = 64.</p>
<ul>
  <li><strong>Dense Attention:</strong> 84.2% EM, 16.4 GB peak VRAM</li>
  <li><strong>FlashAttention-2:</strong> 84.3% EM, 9.2 GB peak VRAM</li>
  <li><strong>Sparse Routing (Ours):</strong> 91.6% EM, 6.1 GB peak VRAM</li>
</ul>`;

  const paperPath = syncDocumentFileOnDisk({
    title: 'sparse-routing',
    mode: 'visual-latex',
    proseContent: sampleProse,
    latexContent: sampleLatex,
    filePath: 'papers/sparse-routing.tex',
  });
  const litPath = syncDocumentFileOnDisk({
    title: 'literature-synthesis',
    mode: 'prose',
    proseContent: sampleProse,
    latexContent: sampleLatex,
    filePath: 'notes/literature-synthesis.md',
  });
  const expPath = syncDocumentFileOnDisk({
    title: 'ablation-log',
    mode: 'prose',
    proseContent: experimentProse,
    latexContent: sampleLatex,
    filePath: 'notes/ablation-log.md',
  });

  db.prepare(
    `INSERT INTO documents
      (id, project_id, title, file_path, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(paperId, projectId, 'sparse-routing.tex', paperPath, 'visual-latex', sampleProse, sampleLatex, 'single', 'ieee', 214, now, now);

  db.prepare(
    `INSERT INTO documents
      (id, project_id, title, file_path, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), projectId, 'literature-synthesis.md', litPath, 'prose', sampleProse, sampleLatex, 'single', 'apa', 112, now, now);

  db.prepare(
    `INSERT INTO documents
      (id, project_id, title, file_path, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), projectId, 'ablation-log.md', expPath, 'prose', experimentProse, sampleLatex, 'single', 'ieee', 56, now, now);

  db.prepare(
    `INSERT INTO snapshots (id, document_id, label, mode, prose_content, latex_content, word_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), paperId, 'Initial Draft v0.1', 'visual-latex', sampleProse, sampleLatex, 214, now);
}
