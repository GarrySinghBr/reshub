import crypto from 'node:crypto';
import { db, nowIso } from './db.js';
import { buildBibtex } from './lib/bibtex.js';
import {
  ensureStarterVaultFiles,
  SAMPLE_FIGURE_FILENAME,
  SAMPLE_PDF_FILENAME,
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
    'Sparse Routing Ablation Chart',
    SAMPLE_FIGURE_FILENAME,
    SAMPLE_FIGURE_FILENAME,
    'image/svg+xml',
    figureSize,
    'image',
    JSON.stringify(['figure', 'benchmark', 'starter']),
    now
  );

  db.prepare(
    `INSERT INTO assets (id, project_id, name, original_name, filename, mime_type, size, kind, tags_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    projectId,
    'ResHub Quick-Start Guide (Sample PDF)',
    SAMPLE_PDF_FILENAME,
    SAMPLE_PDF_FILENAME,
    'application/pdf',
    pdfSize,
    'pdf',
    JSON.stringify(['guide', 'starter']),
    now
  );
}

export function seedProjectFromTemplate(
  projectId: string,
  projectName: string,
  template: ProjectTemplateId = 'paper-kit'
): void {
  const now = nowIso();

  if (template === 'blank') {
    db.prepare(
      `INSERT INTO documents
        (id, project_id, title, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      projectId,
      'Untitled Draft',
      'prose',
      `<h1>${projectName}</h1><p>Start writing your ideas here, or switch to Visual LaTeX / LaTeX mode anytime.</p>`,
      `\\title{${projectName}}\n\\author{Your Name}\n\\date{\\today}\n\n\\section{Introduction}\nStart drafting here.\n`,
      'single',
      'ieee',
      16,
      now,
      now
    );
    return;
  }

  if (template === 'lit-review-kit') {
    db.prepare(
      `INSERT INTO documents
        (id, project_id, title, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      projectId,
      'Literature Survey Draft',
      'prose',
      `<h1>${projectName}: Literature Survey</h1>
<h2>1. Research Questions</h2>
<ul><li>What are the dominant paradigms and evaluation benchmarks in this area?</li><li>Where do existing approaches fail to generalize?</li></ul>
<h2>2. Thematic Synthesis</h2>
<p>Group collected papers from <strong>Discover Papers</strong> by methodology and empirical tradeoffs.</p>
<h2>3. Reading Queue</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="false"><p>Search OpenAlex &amp; arXiv for 5–10 foundational works</p></li>
  <li data-type="taskItem" data-checked="false"><p>Import open-access PDFs into Research Vault for split-screen reading</p></li>
  <li data-type="taskItem" data-checked="false"><p>Export structured synthesis to LaTeX survey manuscript</p></li>
</ul>`,
      `\\title{${projectName}: A Structured Survey}\n\\author{Your Name}\n\\date{\\today}\n\n\\begin{abstract}\nA systematic survey of methods, benchmarks, and open problems.\n\\end{abstract}\n\n\\section{Taxonomy of Prior Work}\nSummarize key literature groups here.\n`,
      'single',
      'apa',
      68,
      now,
      now
    );

    db.prepare(
      `INSERT INTO notes (id, project_id, reference_id, title, content, pinned, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      projectId,
      null,
      'Inclusion Criteria & Search Terms',
      'Target venues: NeurIPS, ICML, ICLR, ACL, Nature/Science.\nYear window: 2021–2026.\nKey search queries to run in Discover Papers:\n- ',
      1,
      now,
      now
    );
    return;
  }

  if (template === 'experiment-kit') {
    db.prepare(
      `INSERT INTO documents
        (id, project_id, title, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      projectId,
      'Experiment Log & Ablations',
      'prose',
      `<h1>${projectName} — Experiment Log</h1>
<h2>Hypothesis</h2>
<blockquote>State the falsifiable prediction and target baseline metric before running trials.</blockquote>
<h2>Run Checklist</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="false"><p>Fix random seeds, dataset split, and evaluation script</p></li>
  <li data-type="taskItem" data-checked="false"><p>Run baseline and record latency / accuracy</p></li>
  <li data-type="taskItem" data-checked="false"><p>Upload plots to Research Vault and attach to manuscript</p></li>
</ul>`,
      `\\title{${projectName}: Experimental Report}\n\\author{Your Name}\n\\date{\\today}\n\n\\section{Experimental Setup}\nDescribe datasets, hardware, and baselines.\n\n\\begin{table}\n\\caption{Ablation results across configurations.}\n\\label{tab:ablation}\n\\begin{tabular}{lcc}\n\\toprule\nVariant & Primary Metric & Runtime \\\\\n\\midrule\nBaseline & -- & -- \\\\\nVariant A & -- & -- \\\\\n\\bottomrule\n\\end{tabular}\n\\end{table}\n`,
      'single',
      'ieee',
      54,
      now,
      now
    );

    db.prepare(
      `INSERT INTO notes (id, project_id, reference_id, title, content, pinned, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      projectId,
      null,
      'Hyperparameters & Seeds',
      'Seed: 42\nLearning rate: 3e-4\nBatch size: 32\nNotes on anomalies or variance:',
      1,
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
Summarize the problem statement, key methodological contribution, and empirical findings in 4–6 concise sentences.
\\end{abstract}

\\section{Introduction}
Motivate the research problem and clearly state your core contributions.

\\section{Method}
Formulate your model or framework formally:

\\begin{equation}
\\mathcal{L}(\\theta) = \\frac{1}{N} \\sum_{i=1}^{N} \\ell\\left(f_\\theta(x_i), y_i\\right) + \\lambda \\|\\theta\\|_2^2
\\label{eq:objective}
\\end{equation}

\\section{Experiments}
Report evaluation datasets, baselines, and ablation studies in Table~\\ref{tab:results}.

\\begin{table}
\\caption{Main benchmark results.}
\\label{tab:results}
\\begin{tabular}{lcc}
\\toprule
Method & Score (\\%) & Cost \\\\
\\midrule
Baseline & 80.0 & 1.0x \\\\
Ours & 88.5 & 0.7x \\\\
\\bottomrule
\\end{tabular}
\\end{table}

\\section{Conclusion}
Recap findings, limitations, and avenues for future work.
`;

  db.prepare(
    `INSERT INTO documents
      (id, project_id, title, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    paperId,
    projectId,
    `${projectName} — Paper`,
    'visual-latex',
    `<h1>${projectName}</h1><p>Draft outline in Prose or build structured blocks in Visual LaTeX.</p>`,
    paperLatex,
    'single',
    'ieee',
    118,
    now,
    now
  );

  db.prepare(
    `INSERT INTO documents
      (id, project_id, title, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    projectId,
    'Outline & Research Notes',
    'prose',
    `<h1>${projectName} — Working Outline</h1><p>Capture rough arguments, reviewer questions, and experiment todos here.</p><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Collect related work via Discover Papers</p></li><li data-type="taskItem" data-checked="false"><p>Draft Method equations in Visual LaTeX</p></li></ul>`,
    paperLatex,
    'single',
    'ieee',
    35,
    now,
    now
  );

  db.prepare(
    `INSERT INTO snapshots (id, document_id, label, mode, prose_content, latex_content, word_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), paperId, 'Starter Template v0.1', 'visual-latex', '', paperLatex, 118, now);
}

export function seedDefaultWorkspaceIfEmpty(): void {
  const existing = db.prepare('SELECT id, name FROM projects').all() as { id: string; name: string }[];

  // If the seeded sample project already exists from an earlier boot but has no starter Vault files, add them cleanly
  if (existing.length > 0) {
    const sample = existing.find((p) => p.name === 'Sparse Attention & Scientific Reasoning');
    if (sample) {
      const assetCount = (
        db.prepare('SELECT COUNT(*) as count FROM assets WHERE project_id = ?').get(sample.id) as { count: number }
      ).count;
      if (assetCount === 0) {
        insertStarterVaultAssets(sample.id, nowIso());
      }
    }
    return;
  }

  const now = nowIso();
  const projectId = crypto.randomUUID();

  db.prepare(
    `INSERT INTO projects (id, name, description, color, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    projectId,
    'Sparse Attention & Scientific Reasoning',
    'Starter research workspace pre-loaded with Visual LaTeX, Prose, citations, figure chart, and companion PDF.',
    '#748FFC',
    now,
    now
  );

  // Seed default Vault assets (publication SVG figure + readable quick-start PDF)
  insertStarterVaultAssets(projectId, now);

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

  // Seed main paper in Visual LaTeX mode — includes embedded Vault figure!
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
  \\includegraphics[width=0.90\\textwidth]{/uploads/${SAMPLE_FIGURE_FILENAME}}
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
  <li data-type="taskItem" data-checked="false"><p>Open PDF Split in the top bar to read companion papers side-by-side</p></li>
</ul>`;

  const experimentProse = `<h1>Experiment Log &amp; Ablation Tracker</h1>
<h2>Run 01 — 32k Context Baseline</h2>
<p>Evaluated dense attention vs. FlashAttention-2 vs. top-$k$ sparse routing with block size $B = 64$.</p>
<ul>
  <li><strong>Dense Attention:</strong> 84.2% EM, 16.4 GB peak VRAM</li>
  <li><strong>FlashAttention-2:</strong> 84.3% EM, 9.2 GB peak VRAM</li>
  <li><strong>Sparse Routing (Ours):</strong> 91.6% EM, 6.1 GB peak VRAM</li>
</ul>
<h2>Follow-up Checks</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="false"><p>Sweep block size $B \\in \\{32, 64, 128\\}$ across 3 seeds</p></li>
  <li data-type="taskItem" data-checked="false"><p>Measure wall-clock decode latency at 64k tokens</p></li>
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
    214,
    now,
    now
  );

  db.prepare(
    `INSERT INTO documents
      (id, project_id, title, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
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

  db.prepare(
    `INSERT INTO documents
      (id, project_id, title, mode, prose_content, latex_content, layout, citation_style, word_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    projectId,
    'Experiment Log & Ablations',
    'prose',
    experimentProse,
    sampleLatex,
    'single',
    'ieee',
    76,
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
    214,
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
