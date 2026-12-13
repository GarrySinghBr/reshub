import { BookOpen, FileCode2, FileText, Printer, X } from 'lucide-react';
import type { DocumentRecord, Reference } from '@shared/types';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  document: DocumentRecord | null;
  references: Reference[];
}

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const link = window.document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function buildStandaloneLatex(doc: DocumentRecord, hasRefs: boolean): string {
  if (/\\documentclass/.test(doc.latexContent)) {
    return doc.latexContent;
  }
  const colOpt = doc.layout === 'two-column' ? '[twocolumn,10pt]' : '[11pt]';
  const bibSection = hasRefs
    ? `\n\\bibliographystyle{${doc.citationStyle === 'apa' ? 'apalike' : doc.citationStyle === 'ieee' ? 'IEEEtran' : 'plain'}}\n\\bibliography{references}\n`
    : '';

  return `\\documentclass${colOpt}{article}
\\usepackage[utf8]{inputenc}
\\usepackage{amsmath,amssymb,amsthm}
\\usepackage{graphicx}
\\usepackage{booktabs}
\\usepackage{hyperref}
\\usepackage[margin=1in]{geometry}

\\newtheorem{theorem}{Theorem}
\\newtheorem{lemma}{Lemma}
\\newtheorem{proposition}{Proposition}
\\newtheorem{definition}{Definition}

\\begin{document}

${doc.latexContent.trim()}
\\maketitle
${bibSection}
\\end{document}
`;
}

function htmlToMarkdown(html: string): string {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(html, 'text/html');
  const lines: string[] = [];
  for (const el of Array.from(parsed.body.children)) {
    const tag = el.tagName.toLowerCase();
    const txt = (el.textContent || '').trim();
    if (!txt) continue;
    if (tag === 'h1') lines.push(`# ${txt}`);
    else if (tag === 'h2') lines.push(`## ${txt}`);
    else if (tag === 'h3') lines.push(`### ${txt}`);
    else if (tag === 'blockquote') lines.push(`> ${txt}`);
    else if (tag === 'pre') lines.push(`\`\`\`\n${txt}\n\`\`\``);
    else if (tag === 'ul') {
      Array.from(el.querySelectorAll('li')).forEach((li) => lines.push(`- ${(li.textContent || '').trim()}`));
    } else if (tag === 'ol') {
      Array.from(el.querySelectorAll('li')).forEach((li, i) => lines.push(`${i + 1}. ${(li.textContent || '').trim()}`));
    } else {
      lines.push(txt);
    }
    lines.push('');
  }
  return lines.join('\n').trim() + '\n';
}

export function ExportModal({ open, onClose, document: doc, references }: ExportModalProps) {
  if (!open || !doc) return null;

  const slug =
    doc.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'manuscript';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-float)] space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">Export Manuscript</h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate max-w-[300px]">{doc.title}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <button
            onClick={() => {
              downloadBlob(`${slug}.tex`, buildStandaloneLatex(doc, references.length > 0), 'application/x-tex');
              onClose();
            }}
            className="w-full flex items-center gap-3 p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] text-left transition-colors"
          >
            <FileCode2 className="w-5 h-5 text-[var(--accent)] shrink-0" />
            <div>
              <div className="text-xs font-medium text-[var(--text-primary)]">Download LaTeX (.tex)</div>
              <div className="text-[11px] text-[var(--text-muted)]">
                Complete standalone .tex with packages, ready for Overleaf or TeX Live.
              </div>
            </div>
          </button>

          <button
            onClick={() => {
              const bib = references.map((r) => r.bibtex).join('\n\n') + '\n';
              downloadBlob('references.bib', bib, 'application/x-bibtex');
              onClose();
            }}
            disabled={references.length === 0}
            className="w-full flex items-center gap-3 p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] disabled:opacity-40 text-left transition-colors"
          >
            <BookOpen className="w-5 h-5 text-[var(--accent)] shrink-0" />
            <div>
              <div className="text-xs font-medium text-[var(--text-primary)]">
                Download Bibliography (references.bib)
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                {references.length} saved references in clean BibTeX format.
              </div>
            </div>
          </button>

          <button
            onClick={() => {
              downloadBlob(`${slug}.md`, htmlToMarkdown(doc.proseContent), 'text/markdown');
              onClose();
            }}
            className="w-full flex items-center gap-3 p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] text-left transition-colors"
          >
            <FileText className="w-5 h-5 text-[var(--text-secondary)] shrink-0" />
            <div>
              <div className="text-xs font-medium text-[var(--text-primary)]">Download Prose as Markdown (.md)</div>
              <div className="text-[11px] text-[var(--text-muted)]">
                Portable Markdown export of your Prose draft.
              </div>
            </div>
          </button>

          <button
            onClick={() => {
              onClose();
              setTimeout(() => window.print(), 120);
            }}
            className="w-full flex items-center gap-3 p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] text-left transition-colors"
          >
            <Printer className="w-5 h-5 text-[var(--text-secondary)] shrink-0" />
            <div>
              <div className="text-xs font-medium text-[var(--text-primary)]">Print / Save as PDF</div>
              <div className="text-[11px] text-[var(--text-muted)]">
                Uses ResHub&apos;s print-ready academic paper stylesheet.
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
