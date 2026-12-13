import type { DocumentLayout, EditorMode } from '@shared/types';

export interface DocumentTemplate {
  id: string;
  name: string;
  description: string;
  mode: EditorMode;
  layout: DocumentLayout;
  proseContent: string;
  latexContent: string;
}

export const DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  {
    id: 'blank-prose',
    name: 'Blank Prose',
    description: 'Clean distraction-free canvas for notes, drafts, and essays.',
    mode: 'prose',
    layout: 'single',
    proseContent: '<h1>Untitled Note</h1><p>Start writing your ideas, observations, or draft here...</p>',
    latexContent: `\\title{Untitled Paper}
\\author{Your Name}
\\date{\\today}

\\begin{abstract}
Write a concise summary of your research goals and findings here.
\\end{abstract}

\\section{Introduction}
Begin introducing the research problem and motivation.
`,
  },
  {
    id: 'lit-review',
    name: 'Literature Review',
    description: 'Structured prose outline for synthesizing papers and open questions.',
    mode: 'prose',
    layout: 'single',
    proseContent: `<h1>Literature Review</h1>
<h2>1. Research Scope &amp; Questions</h2>
<p>Define the core research questions and inclusion criteria for this review.</p>
<h2>2. Key Themes &amp; Findings</h2>
<ul>
  <li><strong>Theme A:</strong> Summarize foundational approaches and empirical evidence.</li>
  <li><strong>Theme B:</strong> Compare competing architectures or methodologies.</li>
</ul>
<h2>3. Open Gaps &amp; Directions</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="false"><p>Identify benchmark datasets and evaluation metrics</p></li>
  <li data-type="taskItem" data-checked="false"><p>Collect 5–10 core references via Paper Discovery</p></li>
</ul>`,
    latexContent: `\\title{Literature Review}
\\author{Your Name}
\\date{\\today}

\\begin{abstract}
A structured synthesis of prior literature, key themes, and open research gaps.
\\end{abstract}

\\section{Scope and Research Questions}
Define the scope and central questions guiding this survey.

\\section{Synthesis of Prior Work}
Group related studies by methodology and empirical findings.

\\section{Open Problems}
Highlight remaining limitations and promising future directions.
`,
  },
  {
    id: 'visual-article',
    name: 'Academic Article (Visual LaTeX)',
    description: 'Guided block builder with equations, figures, and citations — no LaTeX memorization needed.',
    mode: 'visual-latex',
    layout: 'single',
    proseContent: '<h1>Academic Article</h1><p>Draft your manuscript in Prose or switch to Visual LaTeX.</p>',
    latexContent: `\\title{Towards Interpretable Representations in Modern Learning Systems}
\\author{Your Name \\\\ Department of Computer Science}
\\date{\\today}

\\begin{abstract}
We present a concise framework for analyzing latent structure in high-dimensional models. Our formulation yields closed-form error bounds and demonstrates consistent empirical improvements across benchmark tasks.
\\end{abstract}

\\section{Introduction}
Understanding how complex models organize internal representations remains a foundational challenge in empirical research.

\\section{Methodology}
We model the objective as a regularized empirical risk minimization problem:

\\begin{equation}
\\mathcal{L}(\\theta) = \\frac{1}{N} \\sum_{i=1}^{N} \\ell\\left(f_\\theta(x_i), y_i\\right) + \\lambda \\|\\theta\\|_2^2
\\label{eq:erm}
\\end{equation}

\\begin{theorem}
Under Lipschitz continuity of $\\ell$, the regularized objective in Equation~\\eqref{eq:erm} admits a unique stationary point in convex neighborhoods of the optimum.
\\end{theorem}

\\section{Results}
Table~\\ref{tab:summary} summarizes baseline comparisons across evaluation splits.

\\begin{table}
\\caption{Summary of experimental performance across baselines.}
\\label{tab:summary}
\\begin{tabular}{lcc}
\\toprule
Method & Accuracy (\\%) & Latency (ms) \\\\
\\midrule
Baseline & 84.2 & 12.4 \\\\
Ours & 91.6 & 10.8 \\\\
\\bottomrule
\\end{tabular}
\\end{table}

\\section{Conclusion}
We introduced a streamlined methodology that balances interpretability with strong predictive accuracy.
`,
  },
  {
    id: 'conference-two-col',
    name: 'Conference Paper (Two-Column)',
    description: 'IEEE / NeurIPS-style two-column LaTeX template ready for submission.',
    mode: 'latex',
    layout: 'two-column',
    proseContent: '<h1>Conference Paper Draft</h1><p>Outline notes for two-column paper.</p>',
    latexContent: `\\title{Efficient Attention Mechanisms for Long-Context Scientific Reasoning}
\\author{First Author, Second Author \\\\ Research Lab}
\\date{\\today}

\\begin{abstract}
Long-context scientific synthesis demands architectures that scale gracefully with document length. We propose a sparse attention routing scheme that reduces memory overhead while preserving citation faithfulness.
\\end{abstract}

\\section{Introduction}
Scientific manuscripts frequently span tens of thousands of tokens with dense cross-document dependencies. Standard quadratic attention becomes a bottleneck at scale.

\\section{Method}
Given query $Q$, key $K$, and value $V$ matrices of dimension $n \\times d$, scaled dot-product attention is computed as:

\\begin{equation}
\\mathrm{Attention}(Q, K, V) = \\mathrm{softmax}\\left(\\frac{QK^\\top}{\\sqrt{d_k}}\\right) V
\\label{eq:attention}
\\end{equation}

\\section{Experiments}
We evaluate our approach across three scientific benchmarks, measuring both accuracy and throughput.

\\section{Discussion and Limitations}
While sparse routing lowers peak memory usage, extremely dense citation graphs still benefit from hybrid retrieval.
`,
  },
  {
    id: 'experiment-log',
    name: 'Experiment Log & Ablations',
    description: 'Track hypotheses, run parameters, baselines, and checklists in Prose.',
    mode: 'prose',
    layout: 'single',
    proseContent: `<h1>Experiment Log</h1>
<h2>Hypothesis</h2>
<blockquote>State the primary hypothesis, baseline comparison, and success threshold.</blockquote>
<h2>Experimental Runs</h2>
<ul>
  <li><strong>Run 01 (Baseline):</strong> Seed 42 · Accuracy: — · Runtime: —</li>
  <li><strong>Run 02 (Proposed):</strong> Seed 42 · Accuracy: — · Runtime: —</li>
</ul>
<h2>Verification Checklist</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="false"><p>Verify identical train/validation/test splits</p></li>
  <li data-type="taskItem" data-checked="false"><p>Record hardware specs &amp; peak memory</p></li>
  <li data-type="taskItem" data-checked="false"><p>Save generated plots to Research Vault</p></li>
</ul>`,
    latexContent: `\\title{Experimental Report}
\\author{Your Name}
\\date{\\today}

\\section{Setup}
Describe datasets, metrics, and baselines.

\\begin{table}
\\caption{Ablation results.}
\\label{tab:ablation}
\\begin{tabular}{lcc}
\\toprule
Variant & Score & Runtime \\\\
\\midrule
Baseline & -- & -- \\\\
Proposed & -- & -- \\\\
\\bottomrule
\\end{tabular}
\\end{table}
`,
  },
  {
    id: 'thesis-chapter',
    name: 'Thesis / Long-Form Chapter',
    description: 'Multi-section chapter template with definitions, lemmas, proofs, and visual blocks.',
    mode: 'visual-latex',
    layout: 'single',
    proseContent: '<h1>Chapter 1: Foundations</h1><p>Draft chapter overview here.</p>',
    latexContent: `\\title{Chapter 1: Theoretical Foundations}
\\author{Your Name}
\\date{\\today}

\\begin{abstract}
This chapter establishes the notation, formal definitions, and core theoretical guarantees used throughout the dissertation.
\\end{abstract}

\\section{Notation and Preliminaries}
Let $\\mathcal{X} \\subseteq \\mathbb{R}^d$ denote the input space and $\\mathcal{F}$ a hypothesis class of measurable functions.

\\begin{definition}[Lipschitz Continuity]
A function $f : \\mathcal{X} \\to \\mathbb{R}$ is $L$-Lipschitz if $|f(x) - f(y)| \\leq L \\|x - y\\|_2$ for all $x, y \\in \\mathcal{X}$.
\\end{definition}

\\begin{lemma}
Every finite composition of Lipschitz mappings remains Lipschitz with constant equal to the product of individual constants.
\\end{lemma}

\\begin{proof}
Apply the triangle inequality and inductive composition over the depth of the mapping.
\\end{proof}

\\section{Chapter Summary}
Summarize the main takeaways and transition to the next chapter.
`,
  },
];
