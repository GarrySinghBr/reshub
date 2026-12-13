import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { autocompletion, type CompletionContext } from '@codemirror/autocomplete';
import { StreamLanguage, syntaxHighlighting, HighlightStyle } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import {
  BookOpen,
  Code2,
  Eye,
  Heading,
  Image as ImageIcon,
  Sigma,
  Sparkles,
  SplitSquareHorizontal,
  Table2,
} from 'lucide-react';
import type { Asset, CitationStyle, DocumentLayout, Reference } from '@shared/types';
import { LatexPreview } from './LatexPreview';
import { SplitPane } from './SplitPane';

export interface LatexEditorHandle {
  insertAtCursor: (snippet: string) => void;
  getSelectedText: () => string;
  scrollToLine: (line: number) => void;
}

interface LatexEditorProps {
  documentId: string;
  value: string;
  onChange: (value: string) => void;
  references: Reference[];
  assets: Asset[];
  layout: DocumentLayout;
  citationStyle: CitationStyle;
  onChangeLayout: (layout: DocumentLayout) => void;
  onFindRelatedFromText?: (text: string) => void;
  embedded?: boolean;
}

// Lightweight LaTeX stream tokenizer for crisp syntax highlighting
const latexStreamLanguage = StreamLanguage.define({
  token(stream) {
    if (stream.match(/%.*$/)) return 'comment';
    if (stream.match(/\$\$|\$/)) return 'keyword';
    if (stream.match(/\\(begin|end)\b/)) return 'keyword';
    if (stream.match(/\\[a-zA-Z@]+\*?/)) return 'tagName';
    if (stream.match(/[{}[\]]/)) return 'bracket';
    if (stream.match(/\\[^a-zA-Z]/)) return 'escape';
    stream.next();
    return null;
  },
});

const monochromeHighlight = HighlightStyle.define([
  { tag: tags.comment, color: 'var(--text-muted)', fontStyle: 'italic' },
  { tag: tags.keyword, color: 'var(--accent)', fontWeight: '600' },
  { tag: tags.tagName, color: 'var(--accent)' },
  { tag: tags.bracket, color: 'var(--text-secondary)' },
  { tag: tags.escape, color: 'var(--text-secondary)' },
]);

const LATEX_COMMANDS = [
  { label: '\\section{}', apply: '\\section{Section Title}\n', info: 'New numbered section' },
  { label: '\\subsection{}', apply: '\\subsection{Subsection Title}\n', info: 'New subsection' },
  { label: '\\begin{equation}', apply: '\\begin{equation}\n  E = mc^2\n  \\label{eq:label}\n\\end{equation}\n', info: 'Numbered equation' },
  { label: '\\begin{align}', apply: '\\begin{align}\n  a &= b + c \\\\\n  d &= e + f\n\\end{align}\n', info: 'Multi-line aligned math' },
  { label: '\\begin{theorem}', apply: '\\begin{theorem}\n  Statement here.\n\\end{theorem}\n', info: 'Theorem block' },
  { label: '\\begin{proof}', apply: '\\begin{proof}\n  Proof steps here.\n\\end{proof}\n', info: 'Proof block' },
  { label: '\\begin{itemize}', apply: '\\begin{itemize}\n  \\item First point\n  \\item Second point\n\\end{itemize}\n', info: 'Bullet list' },
  { label: '\\begin{enumerate}', apply: '\\begin{enumerate}\n  \\item First step\n  \\item Second step\n\\end{enumerate}\n', info: 'Numbered list' },
  { label: '\\textbf{}', apply: '\\textbf{}', info: 'Bold text' },
  { label: '\\textit{}', apply: '\\textit{}', info: 'Italic text' },
  { label: '\\frac{}{}', apply: '\\frac{a}{b}', info: 'Fraction' },
  { label: '\\sum_{i=1}^{n}', apply: '\\sum_{i=1}^{n} ', info: 'Summation' },
  { label: '\\int_{a}^{b}', apply: '\\int_{a}^{b} ', info: 'Integral' },
  { label: '\\cite{}', apply: '\\cite{}', info: 'Cite reference' },
  { label: '\\ref{}', apply: '\\ref{}', info: 'Cross-reference label' },
  { label: '\\eqref{}', apply: '\\eqref{}', info: 'Equation reference' },
];

export const LatexEditor = forwardRef<LatexEditorHandle, LatexEditorProps>(function LatexEditor(
  {
    documentId,
    value,
    onChange,
    references,
    assets,
    layout,
    citationStyle,
    onChangeLayout,
    onFindRelatedFromText,
    embedded = false,
  },
  ref
) {
  const editorHostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const refsRef = useRef(references);
  const onChangeRef = useRef(onChange);
  const [paneMode, setPaneMode] = useState<'split' | 'code' | 'preview'>('split');

  refsRef.current = references;
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!editorHostRef.current) return;

    const completionSource = (context: CompletionContext) => {
      // Cite completion: \cite{...
      const citeMatch = context.matchBefore(/\\cite[pt]?\{[a-zA-Z0-9_:-]*/);
      if (citeMatch) {
        const braceIdx = citeMatch.text.indexOf('{');
        return {
          from: citeMatch.from + braceIdx + 1,
          options: refsRef.current.map((r) => ({
            label: r.citeKey,
            detail: r.year || '',
            info: r.title,
          })),
        };
      }

      // Ref completion: \ref{... or \eqref{...
      const refMatch = context.matchBefore(/\\(?:eq)?ref\{[a-zA-Z0-9_:-]*/);
      if (refMatch) {
        const docText = context.state.doc.toString();
        const labels = [...docText.matchAll(/\\label\{([^}]+)\}/g)].map((m) => m[1]);
        const braceIdx = refMatch.text.indexOf('{');
        return {
          from: refMatch.from + braceIdx + 1,
          options: Array.from(new Set(labels)).map((lbl) => ({ label: lbl, type: 'variable' })),
        };
      }

      // Command completion: \...
      const cmdMatch = context.matchBefore(/\\[a-zA-Z]*/);
      if (!cmdMatch || (cmdMatch.from === cmdMatch.to && !context.explicit)) return null;
      return {
        from: cmdMatch.from,
        options: LATEX_COMMANDS,
      };
    };

    const cmTheme = EditorView.theme({
      '&': {
        height: '100%',
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
        fontSize: '13.5px',
        fontFamily: 'var(--font-mono)',
      },
      '.cm-content': {
        padding: '18px 16px 64px 12px',
        lineHeight: '1.68',
        caretColor: 'var(--accent)',
      },
      '.cm-gutters': {
        backgroundColor: 'var(--bg-sidebar)',
        color: 'var(--text-muted)',
        borderRight: '1px solid var(--border-subtle)',
        paddingRight: '6px',
      },
      '.cm-activeLine': {
        backgroundColor: 'var(--bg-hover)',
      },
      '.cm-activeLineGutter': {
        backgroundColor: 'var(--bg-hover)',
        color: 'var(--text-primary)',
      },
      '.cm-selectionBackground': {
        backgroundColor: 'var(--accent-soft) !important',
      },
      '.cm-tooltip.cm-tooltip-autocomplete': {
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-strong)',
        borderRadius: '10px',
        boxShadow: 'var(--shadow-float)',
        color: 'var(--text-primary)',
        overflow: 'hidden',
      },
      '.cm-tooltip-autocomplete ul li[aria-selected]': {
        backgroundColor: 'var(--accent-soft)',
        color: 'var(--text-primary)',
      },
    });

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        history(),
        EditorView.lineWrapping,
        latexStreamLanguage,
        syntaxHighlighting(monochromeHighlight),
        autocompletion({ override: [completionSource] }),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        cmTheme,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: editorHostRef.current });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [documentId, paneMode]);

  // Sync external updates (e.g. snapshot restore or mode sync)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  function insertAtCursor(snippet: string) {
    const view = viewRef.current;
    if (!view) {
      onChange(`${value}\n${snippet}`);
      return;
    }
    const { from, to } = view.state.selection.main;
    view.dispatch({
      changes: { from, to, insert: snippet },
      selection: { anchor: from + snippet.length },
    });
    view.focus();
  }

  useImperativeHandle(ref, () => ({
    insertAtCursor,
    getSelectedText() {
      const view = viewRef.current;
      if (!view) return '';
      const { from, to } = view.state.selection.main;
      return view.state.doc.sliceString(from, to).trim();
    },
    scrollToLine(lineNumber: number) {
      const view = viewRef.current;
      if (!view) return;
      const clamped = Math.max(1, Math.min(lineNumber, view.state.doc.lines));
      const line = view.state.doc.line(clamped);
      view.dispatch({
        selection: { anchor: line.from },
        effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
      });
      view.focus();
    },
  }));

  if (embedded) {
    return <div ref={editorHostRef} className="no-print h-full w-full overflow-auto bg-[var(--bg-canvas)]" />;
  }

  return (
    <div className="h-full flex flex-col bg-[var(--bg-canvas)]">
      {/* Compact LaTeX Utility Strip */}
      <div className="no-print shrink-0 min-h-10 px-3 py-1.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-0.5 flex-wrap">
          <button
            onClick={() => insertAtCursor('\n\\section{New Section}\n')}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
            title="Insert Section"
          >
            <Heading className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">Section</span>
          </button>
          <button
            onClick={() =>
              insertAtCursor('\n\\begin{equation}\n  \\mathcal{L}(\\theta) = \\frac{1}{N} \\sum_{i=1}^{N} \\ell_i\n  \\label{eq:new}\n\\end{equation}\n')
            }
            className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
            title="Insert Equation"
          >
            <Sigma className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">Equation</span>
          </button>
          <button
            onClick={() =>
              insertAtCursor(
                '\n\\begin{table}\n\\caption{Results comparison.}\n\\label{tab:new}\n\\begin{tabular}{lcc}\n\\toprule\nModel & Score & Latency \\\\\n\\midrule\nBaseline & 82.1 & 14.2 \\\\\nOurs & 89.4 & 11.0 \\\\\n\\bottomrule\n\\end{tabular}\n\\end{table}\n'
              )
            }
            className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
            title="Insert Table"
          >
            <Table2 className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">Table</span>
          </button>
          <button
            onClick={() =>
              insertAtCursor(
                '\n\\begin{figure}\n  \\includegraphics[width=0.8\\textwidth]{figure.png}\n  \\caption{Figure description.}\n  \\label{fig:new}\n\\end{figure}\n'
              )
            }
            className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
            title="Insert Figure"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">Figure</span>
          </button>
          <button
            onClick={() => insertAtCursor('\n\\begin{theorem}\n  Theorem statement.\n\\end{theorem}\n')}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
            title="Insert Theorem"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">Theorem</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onFindRelatedFromText && (
            <button
              onClick={() => {
                const sel = viewRef.current
                  ? viewRef.current.state.doc
                      .sliceString(viewRef.current.state.selection.main.from, viewRef.current.state.selection.main.to)
                      .trim()
                  : '';
                onFindRelatedFromText(sel || value);
              }}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] transition-colors"
              title="Discover papers related to this LaTeX manuscript or highlighted text"
            >
              <Sparkles className="w-3 h-3 text-[var(--accent)]" />
              <span className="hidden xl:inline">Related Papers</span>
            </button>
          )}

          <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-0.5 text-[11px]">
            <button
              onClick={() => setPaneMode('code')}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-colors ${
                paneMode === 'code' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium' : 'text-[var(--text-muted)]'
              }`}
              title="Source Only"
            >
              <Code2 className="w-3 h-3" />
              <span className="hidden sm:inline">Source</span>
            </button>
            <button
              onClick={() => setPaneMode('split')}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-colors ${
                paneMode === 'split' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium' : 'text-[var(--text-muted)]'
              }`}
              title="Split View"
            >
              <SplitSquareHorizontal className="w-3 h-3" />
              <span className="hidden sm:inline">Split</span>
            </button>
            <button
              onClick={() => setPaneMode('preview')}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-colors ${
                paneMode === 'preview' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium' : 'text-[var(--text-muted)]'
              }`}
              title="Preview Only"
            >
              <Eye className="w-3 h-3" />
              <span className="hidden sm:inline">Preview</span>
            </button>
          </div>
        </div>
      </div>

      {/* Editor + Draggable Live Preview Split */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {paneMode === 'split' ? (
          <SplitPane
            initialRatio={50}
            left={<div ref={editorHostRef} className="no-print h-full w-full overflow-auto" />}
            right={
              <LatexPreview
                latex={value}
                references={references}
                assets={assets}
                layout={layout}
                citationStyle={citationStyle}
                onChangeLayout={onChangeLayout}
              />
            }
          />
        ) : paneMode === 'code' ? (
          <div ref={editorHostRef} className="no-print h-full w-full overflow-auto" />
        ) : (
          <LatexPreview
            latex={value}
            references={references}
            assets={assets}
            layout={layout}
            citationStyle={citationStyle}
            onChangeLayout={onChangeLayout}
          />
        )}
      </div>
    </div>
  );
});
