import { useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Code2,
  Eye,
  Heading,
  Image as ImageIcon,
  List,
  Plus,
  Sigma,
  Table2,
  Text,
  Trash2,
} from 'lucide-react';
import type { Asset, CitationStyle, DocumentLayout, Reference } from '@shared/types';
import {
  makeBlockId,
  parseLatexToBlocks,
  serializeBlocksToLatex,
  serializeBlockToLatex,
  type VisualBlock,
} from '@/lib/latexBlocks';
import { LatexPreview } from './LatexPreview';

interface VisualLatexEditorProps {
  documentId: string;
  latex: string;
  onChangeLatex: (latex: string) => void;
  references: Reference[];
  assets: Asset[];
  layout: DocumentLayout;
  citationStyle: CitationStyle;
  onChangeLayout: (layout: DocumentLayout) => void;
}

const MATH_PALETTE: { group: string; items: { label: string; tex: string; title: string }[] }[] = [
  {
    group: 'Structures',
    items: [
      { label: 'a/b', tex: '\\frac{a}{b}', title: 'Fraction' },
      { label: 'x²', tex: 'x^{2}', title: 'Superscript' },
      { label: 'xᵢ', tex: 'x_{i}', title: 'Subscript' },
      { label: '√x', tex: '\\sqrt{x}', title: 'Square root' },
      { label: '∑', tex: '\\sum_{i=1}^{N} ', title: 'Summation' },
      { label: '∏', tex: '\\prod_{i=1}^{N} ', title: 'Product' },
      { label: '∫', tex: '\\int_{a}^{b} f(x)\\,dx', title: 'Integral' },
      { label: 'lim', tex: '\\lim_{n \\to \\infty} ', title: 'Limit' },
      { label: '‖x‖', tex: '\\|x\\|_2', title: 'L2 Norm' },
      { label: 'Matrix', tex: '\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}', title: '2x2 Matrix' },
    ],
  },
  {
    group: 'Greek',
    items: [
      { label: 'α', tex: '\\alpha', title: 'alpha' },
      { label: 'β', tex: '\\beta', title: 'beta' },
      { label: 'γ', tex: '\\gamma', title: 'gamma' },
      { label: 'δ', tex: '\\delta', title: 'delta' },
      { label: 'ε', tex: '\\epsilon', title: 'epsilon' },
      { label: 'θ', tex: '\\theta', title: 'theta' },
      { label: 'λ', tex: '\\lambda', title: 'lambda' },
      { label: 'μ', tex: '\\mu', title: 'mu' },
      { label: 'π', tex: '\\pi', title: 'pi' },
      { label: 'σ', tex: '\\sigma', title: 'sigma' },
      { label: 'φ', tex: '\\phi', title: 'phi' },
      { label: 'ω', tex: '\\omega', title: 'omega' },
      { label: 'Δ', tex: '\\Delta', title: 'Delta' },
      { label: 'Ω', tex: '\\Omega', title: 'Omega' },
    ],
  },
  {
    group: 'Operators',
    items: [
      { label: '≤', tex: '\\leq ', title: 'Less or equal' },
      { label: '≥', tex: '\\geq ', title: 'Greater or equal' },
      { label: '≠', tex: '\\neq ', title: 'Not equal' },
      { label: '≈', tex: '\\approx ', title: 'Approximately' },
      { label: '∈', tex: '\\in ', title: 'Element of' },
      { label: '∀', tex: '\\forall ', title: 'For all' },
      { label: '∃', tex: '\\exists ', title: 'Exists' },
      { label: '→', tex: '\\to ', title: 'Arrow' },
      { label: '⇒', tex: '\\Rightarrow ', title: 'Implies' },
      { label: '∂', tex: '\\partial ', title: 'Partial derivative' },
      { label: '∇', tex: '\\nabla ', title: 'Gradient / Nabla' },
      { label: 'ℝ', tex: '\\mathbb{R}', title: 'Real numbers' },
    ],
  },
];

function EquationPreview({ tex }: { tex: string }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex.trim() || '\\text{Empty equation}', {
        displayMode: true,
        throwOnError: false,
      });
    } catch {
      return '<span class="text-xs text-red-400">Invalid math syntax</span>';
    }
  }, [tex]);

  return (
    <div
      className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-4 py-4 text-center overflow-x-auto"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function VisualLatexEditor({
  documentId,
  latex,
  onChangeLatex,
  references,
  assets,
  layout,
  citationStyle,
  onChangeLayout,
}: VisualLatexEditorProps) {
  const [blocks, setBlocks] = useState<VisualBlock[]>(() => parseLatexToBlocks(latex));
  const [peekIds, setPeekIds] = useState<Record<string, boolean>>({});
  const [showPreview, setShowPreview] = useState(true);
  const [mathTab, setMathTab] = useState('Structures');
  const lastSerializedRef = useRef<string>(latex);

  // Re-parse only when switching documents or when latex was updated externally
  useEffect(() => {
    if (latex !== lastSerializedRef.current) {
      setBlocks(parseLatexToBlocks(latex));
      lastSerializedRef.current = latex;
    }
  }, [documentId, latex]);

  function commitBlocks(next: VisualBlock[]) {
    setBlocks(next);
    const out = serializeBlocksToLatex(next);
    lastSerializedRef.current = out;
    onChangeLatex(out);
  }

  function updateBlock<T extends VisualBlock>(id: string, updater: (b: T) => T) {
    commitBlocks(blocks.map((b) => (b.id === id ? updater(b as T) : b)));
  }

  function moveBlock(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= blocks.length) return;
    const copy = [...blocks];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    commitBlocks(copy);
  }

  function removeBlock(id: string) {
    commitBlocks(blocks.filter((b) => b.id !== id));
  }

  function addBlock(kind: VisualBlock['type']) {
    let created: VisualBlock;
    switch (kind) {
      case 'meta':
        created = { id: makeBlockId(), type: 'meta', title: 'Untitled Paper', author: 'Your Name', date: '\\today' };
        break;
      case 'abstract':
        created = { id: makeBlockId(), type: 'abstract', text: 'Summarize your motivation, approach, and key results.' };
        break;
      case 'section':
        created = { id: makeBlockId(), type: 'section', level: 1, title: 'New Section' };
        break;
      case 'paragraph':
        created = { id: makeBlockId(), type: 'paragraph', text: 'Write your paragraph here. Use $x^2$ for inline math.' };
        break;
      case 'equation':
        created = {
          id: makeBlockId(),
          type: 'equation',
          tex: 'f(x) = \\frac{1}{N} \\sum_{i=1}^{N} w_i x_i',
          label: `eq:eq${blocks.filter((b) => b.type === 'equation').length + 1}`,
          numbered: true,
        };
        break;
      case 'table':
        created = {
          id: makeBlockId(),
          type: 'table',
          caption: 'Experimental comparison across baselines.',
          label: `tab:tab${blocks.filter((b) => b.type === 'table').length + 1}`,
          headers: ['Method', 'Metric A', 'Metric B'],
          rows: [
            ['Baseline', '81.4', '15.2'],
            ['Proposed', '89.7', '11.6'],
          ],
        };
        break;
      case 'figure': {
        const firstImg = assets.find((a) => a.kind === 'image');
        created = {
          id: makeBlockId(),
          type: 'figure',
          src: firstImg?.url ?? '',
          caption: firstImg?.name ?? 'Figure overview.',
          label: `fig:fig${blocks.filter((b) => b.type === 'figure').length + 1}`,
          width: 80,
        };
        break;
      }
      case 'theorem':
        created = {
          id: makeBlockId(),
          type: 'theorem',
          kind: 'theorem',
          title: '',
          body: 'State your formal claim, lemma, or definition here.',
        };
        break;
      case 'list':
        created = { id: makeBlockId(), type: 'list', ordered: false, items: ['First contribution', 'Second contribution'] };
        break;
      default:
        created = { id: makeBlockId(), type: 'raw', latex: '% Custom LaTeX block' };
    }
    commitBlocks([...blocks, created]);
  }

  const imageAssets = assets.filter((a) => a.kind === 'image');

  return (
    <div className="h-full flex flex-col bg-[var(--bg-canvas)]">
      {/* Guided Element Insert Bar */}
      <div className="no-print shrink-0 px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0">
          <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1 shrink-0">Add:</span>
          {[
            { type: 'section' as const, label: 'Section', icon: <Heading className="w-3.5 h-3.5" /> },
            { type: 'paragraph' as const, label: 'Text', icon: <Text className="w-3.5 h-3.5" /> },
            { type: 'equation' as const, label: 'Equation', icon: <Sigma className="w-3.5 h-3.5" /> },
            { type: 'table' as const, label: 'Table', icon: <Table2 className="w-3.5 h-3.5" /> },
            { type: 'figure' as const, label: 'Figure', icon: <ImageIcon className="w-3.5 h-3.5" /> },
            { type: 'theorem' as const, label: 'Theorem', icon: <BookOpen className="w-3.5 h-3.5" /> },
            { type: 'list' as const, label: 'List', icon: <List className="w-3.5 h-3.5" /> },
          ].map((item) => (
            <button
              key={item.type}
              onClick={() => addBlock(item.type)}
              className="shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <button
          onClick={() => setShowPreview((v) => !v)}
          className={`shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
            showPreview
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{showPreview ? 'Preview' : 'Preview'}</span>
        </button>
      </div>

      {/* Main Split: Visual Block Builder + Live Paper Preview */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <div
          className={`no-print h-full overflow-y-auto px-4 sm:px-6 py-5 space-y-3.5 ${
            showPreview ? 'w-1/2 border-r border-[var(--border-subtle)]' : 'w-full max-w-3xl mx-auto'
          }`}
        >
          {blocks.map((block, index) => {
            const peeking = Boolean(peekIds[block.id]);
            return (
              <div
                key={block.id}
                className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] transition-colors overflow-hidden"
              >
                {/* Block Card Header */}
                <div className="px-3.5 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 flex items-center justify-between gap-2 text-[11px]">
                  <span className="uppercase tracking-wider font-medium text-[var(--text-muted)]">
                    {block.type === 'meta' ? 'Paper Header' : block.type}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setPeekIds((p) => ({ ...p, [block.id]: !p[block.id] }))}
                      className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-colors ${
                        peeking
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                      }`}
                      title="Peek generated LaTeX for this block"
                    >
                      <Code2 className="w-3 h-3" />
                      <span>LaTeX</span>
                    </button>
                    <button
                      onClick={() => moveBlock(index, -1)}
                      disabled={index === 0}
                      className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => moveBlock(index, 1)}
                      disabled={index === blocks.length - 1}
                      className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => removeBlock(block.id)}
                      className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-red-500"
                      title="Delete block"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Block Card Editor Body */}
                <div className="p-3.5 space-y-3">
                  {block.type === 'meta' && (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={block.title}
                        onChange={(e) =>
                          updateBlock<Extract<VisualBlock, { type: 'meta' }>>(block.id, (b) => ({
                            ...b,
                            title: e.target.value,
                          }))
                        }
                        placeholder="Paper Title"
                        className="w-full bg-transparent font-serif-editorial text-lg font-medium text-[var(--text-primary)] focus:outline-none border-b border-transparent focus:border-[var(--accent)] pb-1"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={block.author}
                          onChange={(e) =>
                            updateBlock<Extract<VisualBlock, { type: 'meta' }>>(block.id, (b) => ({
                              ...b,
                              author: e.target.value,
                            }))
                          }
                          placeholder="Authors & Affiliation"
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={block.date}
                          onChange={(e) =>
                            updateBlock<Extract<VisualBlock, { type: 'meta' }>>(block.id, (b) => ({
                              ...b,
                              date: e.target.value,
                            }))
                          }
                          placeholder="\today or December 2026"
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {block.type === 'abstract' && (
                    <textarea
                      rows={3}
                      value={block.text}
                      onChange={(e) =>
                        updateBlock<Extract<VisualBlock, { type: 'abstract' }>>(block.id, (b) => ({
                          ...b,
                          text: e.target.value,
                        }))
                      }
                      placeholder="Write a concise abstract..."
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs leading-relaxed focus:border-[var(--accent)] focus:outline-none resize-y"
                    />
                  )}

                  {block.type === 'section' && (
                    <div className="flex items-center gap-2">
                      <select
                        value={block.level}
                        onChange={(e) =>
                          updateBlock<Extract<VisualBlock, { type: 'section' }>>(block.id, (b) => ({
                            ...b,
                            level: Number(e.target.value) as 1 | 2 | 3,
                          }))
                        }
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
                      >
                        <option value={1}>Section</option>
                        <option value={2}>Subsection</option>
                        <option value={3}>Subsubsection</option>
                      </select>
                      <input
                        type="text"
                        value={block.title}
                        onChange={(e) =>
                          updateBlock<Extract<VisualBlock, { type: 'section' }>>(block.id, (b) => ({
                            ...b,
                            title: e.target.value,
                          }))
                        }
                        placeholder="Heading title..."
                        className="flex-1 bg-transparent text-sm font-semibold text-[var(--text-primary)] focus:outline-none border-b border-transparent focus:border-[var(--accent)] py-1"
                      />
                    </div>
                  )}

                  {block.type === 'paragraph' && (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={block.text}
                        onChange={(e) =>
                          updateBlock<Extract<VisualBlock, { type: 'paragraph' }>>(block.id, (b) => ({
                            ...b,
                            text: e.target.value,
                          }))
                        }
                        placeholder="Write paragraph text..."
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs leading-relaxed focus:border-[var(--accent)] focus:outline-none resize-y"
                      />
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <button
                          onClick={() =>
                            updateBlock<Extract<VisualBlock, { type: 'paragraph' }>>(block.id, (b) => ({
                              ...b,
                              text: `${b.text} \\textbf{bold}`,
                            }))
                          }
                          className="px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] hover:border-[var(--accent)]"
                        >
                          + Bold
                        </button>
                        <button
                          onClick={() =>
                            updateBlock<Extract<VisualBlock, { type: 'paragraph' }>>(block.id, (b) => ({
                              ...b,
                              text: `${b.text} \\textit{italic}`,
                            }))
                          }
                          className="px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] hover:border-[var(--accent)]"
                        >
                          + Italic
                        </button>
                        <button
                          onClick={() =>
                            updateBlock<Extract<VisualBlock, { type: 'paragraph' }>>(block.id, (b) => ({
                              ...b,
                              text: `${b.text} $x \\in \\mathbb{R}^d$`,
                            }))
                          }
                          className="px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] hover:border-[var(--accent)]"
                        >
                          + Inline Math
                        </button>
                        {references.length > 0 && (
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              if (!e.target.value) return;
                              const key = e.target.value;
                              updateBlock<Extract<VisualBlock, { type: 'paragraph' }>>(block.id, (b) => ({
                                ...b,
                                text: `${b.text} \\cite{${key}}`,
                              }));
                              e.target.value = '';
                            }}
                            className="px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--accent)] focus:outline-none"
                          >
                            <option value="">+ Cite Paper...</option>
                            {references.map((r) => (
                              <option key={r.id} value={r.citeKey}>
                                {r.citeKey} — {r.title.slice(0, 36)}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </div>
                  )}

                  {block.type === 'equation' && (
                    <div className="space-y-2.5">
                      <EquationPreview tex={block.tex} />

                      {/* Interactive Math Symbol Palette */}
                      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 space-y-2">
                        <div className="flex items-center gap-1 border-b border-[var(--border-subtle)] pb-1.5">
                          {MATH_PALETTE.map((grp) => (
                            <button
                              key={grp.group}
                              onClick={() => setMathTab(grp.group)}
                              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                                mathTab === grp.group
                                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              {grp.group}
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {MATH_PALETTE.find((g) => g.group === mathTab)?.items.map((sym) => (
                            <button
                              key={sym.title}
                              onClick={() =>
                                updateBlock<Extract<VisualBlock, { type: 'equation' }>>(block.id, (b) => ({
                                  ...b,
                                  tex: `${b.tex}${b.tex.endsWith(' ') || !b.tex ? '' : ' '}${sym.tex}`,
                                }))
                              }
                              title={`${sym.title} (${sym.tex})`}
                              className="px-2 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                            >
                              {sym.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <input
                        type="text"
                        value={block.tex}
                        onChange={(e) =>
                          updateBlock<Extract<VisualBlock, { type: 'equation' }>>(block.id, (b) => ({
                            ...b,
                            tex: e.target.value,
                          }))
                        }
                        placeholder="Type math or click symbols above..."
                        className="w-full font-mono-code text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 focus:border-[var(--accent)] focus:outline-none"
                      />

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                          <input
                            type="checkbox"
                            checked={block.numbered}
                            onChange={(e) =>
                              updateBlock<Extract<VisualBlock, { type: 'equation' }>>(block.id, (b) => ({
                                ...b,
                                numbered: e.target.checked,
                              }))
                            }
                            className="accent-[var(--accent)]"
                          />
                          Numbered equation
                        </label>
                        {block.numbered && (
                          <input
                            type="text"
                            value={block.label}
                            onChange={(e) =>
                              updateBlock<Extract<VisualBlock, { type: 'equation' }>>(block.id, (b) => ({
                                ...b,
                                label: e.target.value,
                              }))
                            }
                            placeholder="eq:label"
                            className="w-36 font-mono-code text-[11px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 focus:border-[var(--accent)] focus:outline-none"
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {block.type === 'table' && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={block.caption}
                          onChange={(e) =>
                            updateBlock<Extract<VisualBlock, { type: 'table' }>>(block.id, (b) => ({
                              ...b,
                              caption: e.target.value,
                            }))
                          }
                          placeholder="Table caption..."
                          className="sm:col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={block.label}
                          onChange={(e) =>
                            updateBlock<Extract<VisualBlock, { type: 'table' }>>(block.id, (b) => ({
                              ...b,
                              label: e.target.value,
                            }))
                          }
                          placeholder="tab:label"
                          className="font-mono-code rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
                        />
                      </div>

                      <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="bg-[var(--bg-subtle)]">
                              {block.headers.map((h, ci) => (
                                <th key={ci} className="p-1 border-b border-r border-[var(--border-subtle)] last:border-r-0">
                                  <input
                                    type="text"
                                    value={h}
                                    onChange={(e) =>
                                      updateBlock<Extract<VisualBlock, { type: 'table' }>>(block.id, (b) => {
                                        const headers = [...b.headers];
                                        headers[ci] = e.target.value;
                                        return { ...b, headers };
                                      })
                                    }
                                    className="w-full bg-transparent px-1.5 py-1 font-medium focus:outline-none"
                                  />
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {block.rows.map((row, ri) => (
                              <tr key={ri} className="border-b border-[var(--border-subtle)] last:border-b-0">
                                {block.headers.map((_, ci) => (
                                  <td key={ci} className="p-1 border-r border-[var(--border-subtle)] last:border-r-0">
                                    <input
                                      type="text"
                                      value={row[ci] ?? ''}
                                      onChange={(e) =>
                                        updateBlock<Extract<VisualBlock, { type: 'table' }>>(block.id, (b) => {
                                          const rows = b.rows.map((r) => [...r]);
                                          rows[ri][ci] = e.target.value;
                                          return { ...b, rows };
                                        })
                                      }
                                      className="w-full bg-transparent px-1.5 py-1 focus:outline-none"
                                    />
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex items-center gap-2 text-[11px]">
                        <button
                          onClick={() =>
                            updateBlock<Extract<VisualBlock, { type: 'table' }>>(block.id, (b) => ({
                              ...b,
                              rows: [...b.rows, b.headers.map(() => '')],
                            }))
                          }
                          className="px-2 py-1 rounded-md border border-[var(--border-subtle)] hover:border-[var(--accent)]"
                        >
                          + Row
                        </button>
                        <button
                          onClick={() =>
                            updateBlock<Extract<VisualBlock, { type: 'table' }>>(block.id, (b) => ({
                              ...b,
                              headers: [...b.headers, `Col ${b.headers.length + 1}`],
                              rows: b.rows.map((r) => [...r, '']),
                            }))
                          }
                          className="px-2 py-1 rounded-md border border-[var(--border-subtle)] hover:border-[var(--accent)]"
                        >
                          + Column
                        </button>
                        {block.rows.length > 1 && (
                          <button
                            onClick={() =>
                              updateBlock<Extract<VisualBlock, { type: 'table' }>>(block.id, (b) => ({
                                ...b,
                                rows: b.rows.slice(0, -1),
                              }))
                            }
                            className="px-2 py-1 rounded-md text-[var(--text-muted)] hover:text-red-500"
                          >
                            - Row
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {block.type === 'figure' && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          value={block.src}
                          onChange={(e) =>
                            updateBlock<Extract<VisualBlock, { type: 'figure' }>>(block.id, (b) => ({
                              ...b,
                              src: e.target.value,
                            }))
                          }
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
                        >
                          <option value="">Select figure from Research Vault...</option>
                          {imageAssets.map((a) => (
                            <option key={a.id} value={a.url}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={block.src}
                          onChange={(e) =>
                            updateBlock<Extract<VisualBlock, { type: 'figure' }>>(block.id, (b) => ({
                              ...b,
                              src: e.target.value,
                            }))
                          }
                          placeholder="Or image path / URL"
                          className="font-mono-code rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={block.caption}
                          onChange={(e) =>
                            updateBlock<Extract<VisualBlock, { type: 'figure' }>>(block.id, (b) => ({
                              ...b,
                              caption: e.target.value,
                            }))
                          }
                          placeholder="Figure caption..."
                          className="sm:col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={block.label}
                          onChange={(e) =>
                            updateBlock<Extract<VisualBlock, { type: 'figure' }>>(block.id, (b) => ({
                              ...b,
                              label: e.target.value,
                            }))
                          }
                          placeholder="fig:label"
                          className="font-mono-code rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
                        />
                      </div>
                      <label className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
                        <span>Width: {block.width}%</span>
                        <input
                          type="range"
                          min={30}
                          max={100}
                          step={5}
                          value={block.width}
                          onChange={(e) =>
                            updateBlock<Extract<VisualBlock, { type: 'figure' }>>(block.id, (b) => ({
                              ...b,
                              width: Number(e.target.value),
                            }))
                          }
                          className="flex-1 accent-[var(--accent)]"
                        />
                      </label>
                    </div>
                  )}

                  {block.type === 'theorem' && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <select
                          value={block.kind}
                          onChange={(e) =>
                            updateBlock<Extract<VisualBlock, { type: 'theorem' }>>(block.id, (b) => ({
                              ...b,
                              kind: e.target.value as typeof b.kind,
                            }))
                          }
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
                        >
                          <option value="theorem">Theorem</option>
                          <option value="lemma">Lemma</option>
                          <option value="proposition">Proposition</option>
                          <option value="definition">Definition</option>
                          <option value="proof">Proof</option>
                        </select>
                        {block.kind !== 'proof' && (
                          <input
                            type="text"
                            value={block.title}
                            onChange={(e) =>
                              updateBlock<Extract<VisualBlock, { type: 'theorem' }>>(block.id, (b) => ({
                                ...b,
                                title: e.target.value,
                              }))
                            }
                            placeholder="Optional name (e.g., Convergence Bound)"
                            className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
                          />
                        )}
                      </div>
                      <textarea
                        rows={2}
                        value={block.body}
                        onChange={(e) =>
                          updateBlock<Extract<VisualBlock, { type: 'theorem' }>>(block.id, (b) => ({
                            ...b,
                            body: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs leading-relaxed focus:border-[var(--accent)] focus:outline-none resize-y"
                      />
                    </div>
                  )}

                  {block.type === 'list' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <label className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                          <input
                            type="checkbox"
                            checked={block.ordered}
                            onChange={(e) =>
                              updateBlock<Extract<VisualBlock, { type: 'list' }>>(block.id, (b) => ({
                                ...b,
                                ordered: e.target.checked,
                              }))
                            }
                            className="accent-[var(--accent)]"
                          />
                          Numbered list
                        </label>
                        <button
                          onClick={() =>
                            updateBlock<Extract<VisualBlock, { type: 'list' }>>(block.id, (b) => ({
                              ...b,
                              items: [...b.items, ''],
                            }))
                          }
                          className="flex items-center gap-1 text-[var(--accent)] hover:underline"
                        >
                          <Plus className="w-3 h-3" /> Add Item
                        </button>
                      </div>
                      {block.items.map((it, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <span className="text-xs text-[var(--text-muted)] w-5 text-right">
                            {block.ordered ? `${idx + 1}.` : '•'}
                          </span>
                          <input
                            type="text"
                            value={it}
                            onChange={(e) =>
                              updateBlock<Extract<VisualBlock, { type: 'list' }>>(block.id, (b) => {
                                const items = [...b.items];
                                items[idx] = e.target.value;
                                return { ...b, items };
                              })
                            }
                            className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {block.type === 'raw' && (
                    <textarea
                      rows={3}
                      value={block.latex}
                      onChange={(e) =>
                        updateBlock<Extract<VisualBlock, { type: 'raw' }>>(block.id, (b) => ({
                          ...b,
                          latex: e.target.value,
                        }))
                      }
                      className="w-full font-mono-code rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs focus:border-[var(--accent)] focus:outline-none"
                    />
                  )}

                  {peeking && (
                    <pre className="font-mono-code text-[11px] leading-relaxed rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-2.5 text-[var(--text-secondary)] overflow-x-auto">
                      {serializeBlockToLatex(block)}
                    </pre>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {showPreview && (
          <div className="w-1/2 h-full overflow-hidden">
            <LatexPreview
              latex={latex}
              references={references}
              assets={assets}
              layout={layout}
              citationStyle={citationStyle}
              onChangeLayout={onChangeLayout}
            />
          </div>
        )}
      </div>
    </div>
  );
}
