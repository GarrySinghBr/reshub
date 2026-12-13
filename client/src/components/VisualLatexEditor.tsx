import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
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
import { SplitPane } from './SplitPane';

export interface VisualLatexEditorHandle {
  scrollToSection: (outlineIndex: number) => void;
  insertBlock: (kind: VisualBlock['type']) => void;
}

interface VisualLatexEditorProps {
  documentId: string;
  latex: string;
  onChangeLatex: (latex: string) => void;
  references: Reference[];
  assets: Asset[];
  layout: DocumentLayout;
  citationStyle: CitationStyle;
  onChangeLayout: (layout: DocumentLayout) => void;
  embedded?: boolean;
}

const MATH_PALETTE: { group: string; items: { label: string; tex: string; title: string }[] }[] = [
  {
    group: 'Common',
    items: [
      { label: 'a/b', tex: '\\frac{a}{b}', title: 'Fraction' },
      { label: 'x²', tex: 'x^{2}', title: 'Superscript' },
      { label: 'xᵢ', tex: 'x_{i}', title: 'Subscript' },
      { label: '√x', tex: '\\sqrt{x}', title: 'Square root' },
      { label: '∑', tex: '\\sum_{i=1}^{N} ', title: 'Summation' },
      { label: '∫', tex: '\\int_{a}^{b} f(x)\\,dx', title: 'Integral' },
      { label: 'lim', tex: '\\lim_{n \\to \\infty} ', title: 'Limit' },
      { label: '‖x‖', tex: '\\|x\\|_2', title: 'Norm' },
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
      { label: '→', tex: '\\to ', title: 'Arrow' },
      { label: '∂', tex: '\\partial ', title: 'Partial' },
      { label: '∇', tex: '\\nabla ', title: 'Gradient' },
      { label: 'ℝ', tex: '\\mathbb{R}', title: 'Reals' },
    ],
  },
];

const SLASH_ITEMS: { type: VisualBlock['type']; label: string; cmd: string; icon: React.ReactNode }[] = [
  { type: 'section', label: 'Section Heading', cmd: '/sec', icon: <Heading className="w-3.5 h-3.5" /> },
  { type: 'paragraph', label: 'Paragraph', cmd: '/text', icon: <Text className="w-3.5 h-3.5" /> },
  { type: 'equation', label: 'Equation', cmd: '/eq', icon: <Sigma className="w-3.5 h-3.5" /> },
  { type: 'table', label: 'Table', cmd: '/table', icon: <Table2 className="w-3.5 h-3.5" /> },
  { type: 'figure', label: 'Figure from figures/', cmd: '/fig', icon: <ImageIcon className="w-3.5 h-3.5" /> },
  { type: 'theorem', label: 'Theorem / Lemma / Proof', cmd: '/thm', icon: <BookOpen className="w-3.5 h-3.5" /> },
  { type: 'list', label: 'Bullet or Numbered List', cmd: '/list', icon: <List className="w-3.5 h-3.5" /> },
];

function AutoTextarea({
  value,
  onChange,
  onFocus,
  placeholder,
  className,
}: {
  value: string;
  onChange: (val: string) => void;
  onFocus?: () => void;
  placeholder?: string;
  className?: string;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onFocus={onFocus}
      placeholder={placeholder}
      className={`w-full bg-transparent focus:outline-none resize-none overflow-hidden ${className ?? ''}`}
    />
  );
}

function EquationRendered({ tex }: { tex: string }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex.trim() || '\\text{Click to write equation}', {
        displayMode: true,
        throwOnError: false,
      });
    } catch {
      return '<span class="text-xs text-red-400">Invalid math syntax</span>';
    }
  }, [tex]);

  return <div className="overflow-x-auto text-center" dangerouslySetInnerHTML={{ __html: html }} />;
}

export const VisualLatexEditor = forwardRef<VisualLatexEditorHandle, VisualLatexEditorProps>(
  function VisualLatexEditor(
    {
      documentId,
      latex,
      onChangeLatex,
      references,
      assets,
      layout,
      citationStyle,
      onChangeLayout,
      embedded = false,
    },
    ref
  ) {
  const [blocks, setBlocks] = useState<VisualBlock[]>(() => parseLatexToBlocks(latex));
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [peekIds, setPeekIds] = useState<Record<string, boolean>>({});
  const [showPreview, setShowPreview] = useState(false);
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState('');
  const [mathTab, setMathTab] = useState('Common');
  const lastSerializedRef = useRef<string>(latex);
  const canvasScrollRef = useRef<HTMLDivElement | null>(null);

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
    if (activeBlockId === id) setActiveBlockId(null);
  }

  function addBlock(kind: VisualBlock['type'], afterIndex?: number) {
    let created: VisualBlock;
    switch (kind) {
      case 'meta':
        created = { id: makeBlockId(), type: 'meta', title: 'Untitled Paper', author: 'Your Name', date: '\\today' };
        break;
      case 'abstract':
        created = { id: makeBlockId(), type: 'abstract', text: 'Summarize your motivation, approach, and key findings.' };
        break;
      case 'section':
        created = { id: makeBlockId(), type: 'section', level: 1, title: 'New Section' };
        break;
      case 'paragraph':
        created = { id: makeBlockId(), type: 'paragraph', text: '' };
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
          caption: 'Experimental results across baselines.',
          label: `tab:tab${blocks.filter((b) => b.type === 'table').length + 1}`,
          headers: ['Method', 'Score', 'Memory'],
          rows: [
            ['Baseline', '82.4', '14.2 GB'],
            ['Proposed', '90.1', '6.8 GB'],
          ],
        };
        break;
      case 'figure': {
        const firstImg = assets.find((a) => a.kind === 'image');
        created = {
          id: makeBlockId(),
          type: 'figure',
          src: firstImg?.url ?? '',
          caption: firstImg?.name ?? 'Figure caption.',
          label: `fig:fig${blocks.filter((b) => b.type === 'figure').length + 1}`,
          width: 85,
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
        created = { id: makeBlockId(), type: 'list', ordered: false, items: ['First point', 'Second point'] };
        break;
      default:
        created = { id: makeBlockId(), type: 'raw', latex: '% LaTeX block' };
    }

    if (typeof afterIndex === 'number') {
      const next = [...blocks];
      next.splice(afterIndex + 1, 0, created);
      commitBlocks(next);
    } else {
      commitBlocks([...blocks, created]);
    }
    setActiveBlockId(created.id);
    setSlashOpen(false);
    setSlashQuery('');
  }

  useImperativeHandle(ref, () => ({
    scrollToSection(outlineIndex: number) {
      const container = canvasScrollRef.current;
      if (!container) return;
      const target = container.querySelector(`[data-visual-outline-idx="${outlineIndex}"]`);
      if (target instanceof HTMLElement) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const bid = target.dataset.blockId;
        if (bid) setActiveBlockId(bid);
      }
    },
    insertBlock(kind: VisualBlock['type']) {
      const activeIdx = activeBlockId ? blocks.findIndex((b) => b.id === activeBlockId) : -1;
      addBlock(kind, activeIdx >= 0 ? activeIdx : undefined);
    },
  }));

  const imageAssets = assets.filter((a) => a.kind === 'image');

  // Track visual section and equation numbering as blocks flow down the page
  let secNum = 0;
  let subNum = 0;
  let outlineCounter = 0;
  let eqNum = 0;
  let figNum = 0;
  let tabNum = 0;

  const filteredSlash = slashQuery.trim()
    ? SLASH_ITEMS.filter(
        (it) =>
          it.label.toLowerCase().includes(slashQuery.toLowerCase()) ||
          it.cmd.toLowerCase().includes(slashQuery.toLowerCase())
      )
    : SLASH_ITEMS;

  const canvasPane = (
    <div
      ref={canvasScrollRef}
      className="no-print h-full overflow-y-auto relative bg-[var(--bg-canvas)]"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setActiveBlockId(null);
          setSlashOpen(false);
        }
      }}
    >
      <div className="max-w-[700px] mx-auto px-8 sm:px-14 pt-10 pb-28 space-y-5">
        {blocks.map((block, index) => {
          const isActive = activeBlockId === block.id;
          const peeking = Boolean(peekIds[block.id]);

          let displayPrefix = '';
          let myOutlineIdx: number | undefined;
          if (block.type === 'section') {
            myOutlineIdx = outlineCounter++;
            if (block.level === 1) {
              secNum += 1;
              subNum = 0;
              displayPrefix = `${secNum}.`;
            } else if (block.level === 2) {
              subNum += 1;
              displayPrefix = `${secNum}.${subNum}`;
            }
          }
          const myEqNum = block.type === 'equation' && block.numbered ? ++eqNum : 0;
          const myFigNum = block.type === 'figure' ? ++figNum : 0;
          const myTabNum = block.type === 'table' ? ++tabNum : 0;

          return (
            <div
              key={block.id}
              data-block-id={block.id}
              data-visual-outline-idx={myOutlineIdx}
              onClick={(e) => {
                e.stopPropagation();
                setActiveBlockId(block.id);
              }}
              className="group relative"
            >
              {/* Whisper-Quiet Left Hover Gutter Controls */}
              <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity absolute -left-11 top-1 hidden sm:flex flex-col items-center gap-0.5 text-[var(--text-muted)]">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    addBlock('paragraph', index);
                  }}
                  className="p-0.5 rounded hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  title="Insert paragraph below"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    moveBlock(index, -1);
                  }}
                  disabled={index === 0}
                  className="p-0.5 rounded hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-20"
                  title="Move up"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    moveBlock(index, 1);
                  }}
                  disabled={index === blocks.length - 1}
                  className="p-0.5 rounded hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-20"
                  title="Move down"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
              </div>

              {/* Whisper-Quiet Right Hover Peek/Delete */}
              <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -right-12 top-1 hidden sm:flex items-center gap-0.5 text-[var(--text-muted)]">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setPeekIds((p) => ({ ...p, [block.id]: !p[block.id] }));
                  }}
                  className={`p-1 rounded hover:bg-[var(--bg-hover)] ${peeking ? 'text-[var(--accent)]' : 'hover:text-[var(--text-primary)]'}`}
                  title="Peek LaTeX source"
                >
                  <Code2 className="w-3 h-3" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    removeBlock(block.id);
                  }}
                  className="p-1 rounded hover:bg-[var(--bg-hover)] hover:text-red-400"
                  title="Remove block"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>

              {/* PAPER HEADER — Borderless Editorial Title */}
              {block.type === 'meta' && (
                <div className="pb-5 border-b border-[var(--border-subtle)] space-y-2.5">
                  <AutoTextarea
                    value={block.title}
                    onChange={(title) =>
                      updateBlock<Extract<VisualBlock, { type: 'meta' }>>(block.id, (b) => ({ ...b, title }))
                    }
                    placeholder="Paper Title"
                    className="font-serif-editorial text-[28px] sm:text-[32px] font-medium leading-[1.2] tracking-tight text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                    <input
                      type="text"
                      value={block.author}
                      onChange={(e) =>
                        updateBlock<Extract<VisualBlock, { type: 'meta' }>>(block.id, (b) => ({
                          ...b,
                          author: e.target.value,
                        }))
                      }
                      placeholder="Author · Institution"
                      className="bg-transparent text-[var(--text-secondary)] focus:text-[var(--text-primary)] focus:outline-none min-w-[200px] flex-1"
                    />
                    <span className="opacity-40">·</span>
                    <input
                      type="text"
                      value={block.date}
                      onChange={(e) =>
                        updateBlock<Extract<VisualBlock, { type: 'meta' }>>(block.id, (b) => ({
                          ...b,
                          date: e.target.value,
                        }))
                      }
                      placeholder="\today"
                      className="bg-transparent text-[var(--text-muted)] focus:text-[var(--text-primary)] focus:outline-none w-32 text-right"
                    />
                  </div>
                </div>
              )}

              {/* ABSTRACT — Quiet Left-Accent Editorial Callout */}
              {block.type === 'abstract' && (
                <div className="pl-4 border-l-2 border-[var(--border-strong)] space-y-1 py-0.5">
                  <div className="text-[10px] uppercase tracking-[0.14em] font-medium text-[var(--text-muted)]">
                    Abstract
                  </div>
                  <AutoTextarea
                    value={block.text}
                    onChange={(text) =>
                      updateBlock<Extract<VisualBlock, { type: 'abstract' }>>(block.id, (b) => ({ ...b, text }))
                    }
                    placeholder="Write a concise abstract…"
                    className="text-[14px] leading-[1.72] text-[var(--text-secondary)] focus:text-[var(--text-primary)]"
                  />
                </div>
              )}

              {/* SECTION — Pure Borderless Heading */}
              {block.type === 'section' && (
                <div className="pt-3 flex items-baseline gap-2.5">
                  {displayPrefix && (
                    <span className="font-serif-editorial text-[var(--text-muted)] text-lg shrink-0">
                      {displayPrefix}
                    </span>
                  )}
                  <input
                    type="text"
                    value={block.title}
                    onChange={(e) =>
                      updateBlock<Extract<VisualBlock, { type: 'section' }>>(block.id, (b) => ({
                        ...b,
                        title: e.target.value,
                      }))
                    }
                    placeholder="Section heading"
                    className={`flex-1 bg-transparent font-serif-editorial font-medium tracking-tight text-[var(--text-primary)] focus:outline-none ${
                      block.level === 1 ? 'text-[22px]' : block.level === 2 ? 'text-[18px]' : 'text-[16px]'
                    }`}
                  />
                  {isActive && (
                    <select
                      value={block.level}
                      onChange={(e) =>
                        updateBlock<Extract<VisualBlock, { type: 'section' }>>(block.id, (b) => ({
                          ...b,
                          level: Number(e.target.value) as 1 | 2 | 3,
                        }))
                      }
                      className="text-[11px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md px-1.5 py-0.5 text-[var(--text-muted)] focus:outline-none"
                    >
                      <option value={1}>H1</option>
                      <option value={2}>H2</option>
                      <option value={3}>H3</option>
                    </select>
                  )}
                </div>
              )}

              {/* PARAGRAPH — Pure Flowing Prose */}
              {block.type === 'paragraph' && (
                <div className="space-y-1.5">
                  <AutoTextarea
                    value={block.text}
                    onChange={(text) =>
                      updateBlock<Extract<VisualBlock, { type: 'paragraph' }>>(block.id, (b) => ({ ...b, text }))
                    }
                    onFocus={() => setActiveBlockId(block.id)}
                    placeholder="Write paragraph text, or click + below to insert equations, figures, or tables…"
                    className="text-[15.5px] leading-[1.8] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                  {isActive && (
                    <div className="flex flex-wrap items-center gap-1 text-[11px] text-[var(--text-muted)] pt-0.5">
                      <button
                        onClick={() =>
                          updateBlock<Extract<VisualBlock, { type: 'paragraph' }>>(block.id, (b) => ({
                            ...b,
                            text: `${b.text} \\textbf{bold}`,
                          }))
                        }
                        className="px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                      >
                        Bold
                      </button>
                      <button
                        onClick={() =>
                          updateBlock<Extract<VisualBlock, { type: 'paragraph' }>>(block.id, (b) => ({
                            ...b,
                            text: `${b.text} \\textit{italic}`,
                          }))
                        }
                        className="px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                      >
                        Italic
                      </button>
                      <button
                        onClick={() =>
                          updateBlock<Extract<VisualBlock, { type: 'paragraph' }>>(block.id, (b) => ({
                            ...b,
                            text: `${b.text} $x \\in \\mathbb{R}^d$`,
                          }))
                        }
                        className="px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                      >
                        Inline Math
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
                          className="bg-transparent text-[var(--accent)] px-1.5 py-0.5 rounded hover:bg-[var(--bg-hover)] focus:outline-none cursor-pointer"
                        >
                          <option value="">+ Cite…</option>
                          {references.map((r) => (
                            <option key={r.id} value={r.citeKey}>
                              {r.citeKey} ({r.year || 'n.d.'})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* EQUATION — Inline Typeset Math, Click to Expand Controls */}
              {block.type === 'equation' && (
                <div
                  className={`rounded-xl px-5 py-4 transition-all cursor-pointer space-y-3 ${
                    isActive
                      ? 'bg-[var(--bg-surface)] border border-[var(--accent)]/60'
                      : 'bg-[var(--bg-subtle)]/70 border border-transparent hover:border-[var(--border-subtle)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <EquationRendered tex={block.tex} />
                    </div>
                    {myEqNum > 0 && (
                      <span className="font-serif-editorial text-xs text-[var(--text-muted)] shrink-0">
                        ({myEqNum})
                      </span>
                    )}
                  </div>

                  {isActive && (
                    <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5" onClick={(e) => e.stopPropagation()}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          {MATH_PALETTE.map((grp) => (
                            <button
                              key={grp.group}
                              onClick={() => setMathTab(grp.group)}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                                mathTab === grp.group
                                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              {grp.group}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                          <label className="flex items-center gap-1 cursor-pointer">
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
                            Numbered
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
                              className="w-28 font-mono-code bg-[var(--bg-canvas)] border border-[var(--border-subtle)] rounded px-1.5 py-0.5 text-[11px] focus:outline-none focus:border-[var(--accent)]"
                            />
                          )}
                        </div>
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
                            title={sym.title}
                            className="px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors"
                          >
                            {sym.label}
                          </button>
                        ))}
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
                        placeholder="Type LaTeX math or click symbols above…"
                        className="w-full font-mono-code text-xs rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* FIGURE — Inline Rendered Image + Caption */}
              {block.type === 'figure' && (
                <div
                  className={`rounded-xl p-4 transition-colors space-y-3 ${
                    isActive
                      ? 'bg-[var(--bg-surface)] border border-[var(--border-strong)]'
                      : 'border border-transparent hover:bg-[var(--bg-subtle)]/40'
                  }`}
                >
                  {block.src ? (
                    <img
                      src={block.src}
                      alt={block.caption || 'Figure'}
                      style={{ width: `${Math.min(100, Math.max(30, block.width))}%` }}
                      className="mx-auto rounded-lg"
                    />
                  ) : (
                    <div className="py-8 rounded-lg border border-dashed border-[var(--border-strong)] text-center text-xs text-[var(--text-muted)]">
                      Click to choose a figure from figures/
                    </div>
                  )}

                  <div className="flex items-baseline justify-center gap-1.5 text-xs text-[var(--text-secondary)]">
                    <span className="font-semibold shrink-0">Figure {myFigNum}:</span>
                    <input
                      type="text"
                      value={block.caption}
                      onChange={(e) =>
                        updateBlock<Extract<VisualBlock, { type: 'figure' }>>(block.id, (b) => ({
                          ...b,
                          caption: e.target.value,
                        }))
                      }
                      placeholder="Write figure caption…"
                      className="bg-transparent text-center focus:outline-none text-[var(--text-secondary)] focus:text-[var(--text-primary)] flex-1 max-w-md"
                    />
                  </div>

                  {isActive && (
                    <div className="pt-2.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-2 text-xs">
                      <select
                        value={block.src}
                        onChange={(e) =>
                          updateBlock<Extract<VisualBlock, { type: 'figure' }>>(block.id, (b) => ({
                            ...b,
                            src: e.target.value,
                          }))
                        }
                        className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2 py-1 text-xs focus:outline-none focus:border-[var(--accent)]"
                      >
                        <option value="">Choose from figures/…</option>
                        {imageAssets.map((a) => (
                          <option key={a.id} value={a.url}>
                            {a.name}
                          </option>
                        ))}
                      </select>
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
                        className="w-28 font-mono-code rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2 py-1 text-xs focus:outline-none"
                      />
                      <label className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] ml-auto">
                        <span>{block.width}%</span>
                        <input
                          type="range"
                          min={35}
                          max={100}
                          step={5}
                          value={block.width}
                          onChange={(e) =>
                            updateBlock<Extract<VisualBlock, { type: 'figure' }>>(block.id, (b) => ({
                              ...b,
                              width: Number(e.target.value),
                            }))
                          }
                          className="w-24 accent-[var(--accent)]"
                        />
                      </label>
                    </div>
                  )}
                </div>
              )}

              {/* TABLE — Clean Academic Booktabs Inline Grid */}
              {block.type === 'table' && (
                <div className="py-2 space-y-2">
                  <div className="flex items-baseline justify-center gap-1.5 text-xs text-[var(--text-secondary)]">
                    <span className="font-semibold shrink-0">Table {myTabNum}:</span>
                    <input
                      type="text"
                      value={block.caption}
                      onChange={(e) =>
                        updateBlock<Extract<VisualBlock, { type: 'table' }>>(block.id, (b) => ({
                          ...b,
                          caption: e.target.value,
                        }))
                      }
                      placeholder="Table caption…"
                      className="bg-transparent focus:outline-none text-center flex-1 max-w-md"
                    />
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-[13px] border-collapse border-t border-b border-[var(--border-strong)]">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)]">
                          {block.headers.map((h, ci) => (
                            <th key={ci} className="py-2 px-2.5 text-left font-medium text-[var(--text-primary)]">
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
                                className="w-full bg-transparent font-medium focus:outline-none"
                              />
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {block.rows.map((row, ri) => (
                          <tr key={ri} className="border-b border-[var(--border-subtle)]/50 last:border-b-0">
                            {block.headers.map((_, ci) => (
                              <td key={ci} className="py-1.5 px-2.5 text-[var(--text-secondary)]">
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
                                  className="w-full bg-transparent focus:outline-none focus:text-[var(--text-primary)]"
                                />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {isActive && (
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-1">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() =>
                            updateBlock<Extract<VisualBlock, { type: 'table' }>>(block.id, (b) => ({
                              ...b,
                              rows: [...b.rows, b.headers.map(() => '')],
                            }))
                          }
                          className="hover:text-[var(--text-primary)]"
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
                          className="hover:text-[var(--text-primary)]"
                        >
                          + Column
                        </button>
                      </div>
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
                        className="w-28 font-mono-code bg-transparent text-right focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* THEOREM / LEMMA / PROOF — Subtle Editorial Left-Rule Block */}
              {block.type === 'theorem' && (
                <div className="pl-4 py-1.5 border-l-2 border-[var(--accent)]/70 space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <select
                      value={block.kind}
                      onChange={(e) =>
                        updateBlock<Extract<VisualBlock, { type: 'theorem' }>>(block.id, (b) => ({
                          ...b,
                          kind: e.target.value as typeof b.kind,
                        }))
                      }
                      className="bg-transparent font-semibold capitalize text-[var(--text-primary)] focus:outline-none cursor-pointer"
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
                        placeholder="(optional title)"
                        className="bg-transparent text-[var(--text-muted)] focus:text-[var(--text-primary)] focus:outline-none flex-1"
                      />
                    )}
                  </div>
                  <AutoTextarea
                    value={block.body}
                    onChange={(body) =>
                      updateBlock<Extract<VisualBlock, { type: 'theorem' }>>(block.id, (b) => ({ ...b, body }))
                    }
                    className={`font-serif-editorial text-[15px] leading-relaxed text-[var(--text-primary)] ${
                      block.kind === 'definition' || block.kind === 'proof' ? '' : 'italic'
                    }`}
                  />
                </div>
              )}

              {/* LIST — Clean Inline List */}
              {block.type === 'list' && (
                <div className="space-y-1.5 py-1">
                  {block.items.map((it, idx) => (
                    <div key={idx} className="flex items-baseline gap-2.5 text-[15px]">
                      <span className="text-xs text-[var(--text-muted)] w-4 text-right shrink-0">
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
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            updateBlock<Extract<VisualBlock, { type: 'list' }>>(block.id, (b) => {
                              const items = [...b.items];
                              items.splice(idx + 1, 0, '');
                              return { ...b, items };
                            });
                          }
                        }}
                        className="flex-1 bg-transparent text-[var(--text-primary)] focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* RAW LATEX */}
              {block.type === 'raw' && (
                <AutoTextarea
                  value={block.latex}
                  onChange={(raw) =>
                    updateBlock<Extract<VisualBlock, { type: 'raw' }>>(block.id, (b) => ({ ...b, latex: raw }))
                  }
                  className="font-mono-code text-xs text-[var(--text-secondary)] bg-[var(--bg-subtle)] rounded-lg p-3"
                />
              )}

              {peeking && (
                <pre className="mt-2 font-mono-code text-[11px] leading-relaxed rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-2.5 text-[var(--text-secondary)] overflow-x-auto">
                  {serializeBlockToLatex(block)}
                </pre>
              )}
            </div>
          );
        })}

        {/* Quiet Slash Command Trigger at Document End */}
        <div className="relative pt-3" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
            <button
              onClick={() => setSlashOpen((v) => !v)}
              className="flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] text-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add block</span>
            </button>
            <input
              type="text"
              value={slashQuery}
              onFocus={() => setSlashOpen(true)}
              onChange={(e) => {
                setSlashQuery(e.target.value);
                setSlashOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setSlashOpen(false);
                else if (e.key === 'Enter' && filteredSlash[0]) {
                  e.preventDefault();
                  addBlock(filteredSlash[0].type);
                }
              }}
              placeholder="or type /eq, /table, /fig, /thm…"
              className="bg-transparent text-xs text-[var(--text-secondary)] placeholder:text-[var(--text-muted)] focus:outline-none flex-1"
            />
          </div>

          {slashOpen && (
            <div className="mt-2 w-64 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] p-1.5 space-y-0.5 z-20">
              {filteredSlash.map((item) => (
                <button
                  key={item.type}
                  onClick={() => addBlock(item.type)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <span className="text-[var(--text-muted)]">{item.icon}</span>
                    <span>{item.label}</span>
                  </span>
                  <span className="font-mono-code text-[10px] text-[var(--text-muted)]">{item.cmd}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Subtle Floating Split-Preview Toggle (only when standalone, hidden when embedded in Overleaf workspace) */}
      {!embedded && (
        <button
          onClick={() => setShowPreview((v) => !v)}
          className={`fixed bottom-5 right-5 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border shadow-[var(--shadow-soft)] transition-colors ${
            showPreview
              ? 'border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--accent)]'
              : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
          title="Toggle Side-by-Side Typeset Preview"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{showPreview ? 'Close Preview' : 'Preview'}</span>
        </button>
      )}
    </div>
  );

  if (embedded || !showPreview) {
    return canvasPane;
  }

  return (
    <SplitPane
      initialRatio={52}
      left={canvasPane}
      right={
        <LatexPreview
          latex={latex}
          references={references}
          assets={assets}
          layout={layout}
          citationStyle={citationStyle}
          onChangeLayout={onChangeLayout}
        />
      }
    />
  );
});
