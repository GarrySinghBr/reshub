import crypto from 'node:crypto';
import { db, nowIso } from './db.js';
import { buildBibtex } from './lib/bibtex.js';

export function seedDefaultWorkspaceIfEmpty(): void {
  const existing = db.prepare('SELECT COUNT(*) as count FROM projects').get() as { count: number };
  if (existing.count > 0) return;

  const now = nowIso();
  const projectId = crypto.randomUUID();

  db.prepare(
    `INSERT INTO projects (id, name, description, color, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    projectId,
    'Sparse Attention & Scientific Reasoning',
    'Sample research workspace demonstrating Visual LaTeX, Prose drafting, citations, and literature discovery.',
    '#748FFC',
    now,
    now
  );

  // Seed 3 foundational papers with real DOIs/arXiv IDs & OA PDF URLs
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
      tags: ['transformers', 'attention', 'foundational'],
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
        'Scaling Transformers to longer sequence lengths has been a major problem over the last several years. FlashAttention-2 improves work partitioning between warps to achieve 2x speedup over FlashAttention.',
      tags: ['efficiency', 'kernels', 'long-context'],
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
        'Ring Attention leverages blockwise computation of self-attention and feedforward layers to distribute long sequences across multiple devices while overlapping communication with computation.',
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

  // Seed main paper in Visual LaTeX mode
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
Table~\\ref{tab:benchmark} summarizes accuracy and memory footprint across 32k-token evaluation benchmarks.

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
<p>This prose workspace is designed for rapid drafting, literature comparisons, and research logs. Switch to <strong>Visual LaTeX</strong> or <strong>LaTeX</strong> at the top whenever you are ready to typeset equations and tables.</p>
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
  <li data-type="taskItem" data-checked="false"><p>Use Discover Papers to find 2024–2026 sparse attention follow-ups</p></li>
  <li data-type="taskItem" data-checked="false"><p>Upload ablation plots into Research Vault and insert as Figure 1</p></li>
</ul>`;

  db.prepare(
    `INSERT INTO documents
      (id, project_id, title, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    paperId,
    projectId,
    'Sparse Latent Routing Paper',
    'visual-latex',
    sampleProse,
    sampleLatex,
    'single',
    'ieee',
    196,
    now,
    now
  );

  const notesDocId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO documents
      (id, project_id, title, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    notesDocId,
    projectId,
    'Literature Synthesis (Prose)',
    'prose',
    sampleProse,
    sampleLatex,
    'single',
    'apa',
    112,
    now,
    now
  );

  // Initial snapshot on the main paper
  db.prepare(
    `INSERT INTO snapshots (id, document_id, label, mode, prose_content, latex_content, word_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    paperId,
    'Initial Draft v0.1',
    'visual-latex',
    sampleProse,
    sampleLatex,
    196,
    now
  );

  // Seed 2 research notes
  db.prepare(
    `INSERT INTO notes (id, project_id, reference_id, title, content, pinned, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    projectId,
    null,
    'Core Hypothesis & Ablation Checklist',
    '1. Verify whether block size B=64 vs B=128 changes citation recall on multi-document QA.\n2. Measure peak VRAM on 32k and 64k context windows.\n3. Check if top-k routing degrades theorem-proving chain fidelity.',
    1,
    now,
    now
  );

  db.prepare(
    `INSERT INTO notes (id, project_id, reference_id, title, content, pinned, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    projectId,
    ref2Id,
    'FlashAttention-2 Kernel Notes',
    'Key insight from Dao (2023): reducing non-matmul FLOPs and parallelizing over sequence length yields ~2x throughput. Our sparse router can skip zeroed tiles directly before SRAM load.',
    0,
    now,
    now
  );
}
