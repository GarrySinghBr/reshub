import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Code2,
  Columns2,
  Eye,
  FileText,
  Heading,
  Image as ImageIcon,
  Loader2,
  PanelRightClose,
  PanelRightOpen,
  Quote,
  Sigma,
  Sparkles,
  Table2,
  Upload,
} from 'lucide-react';
import type {
  Asset,
  CitationStyle,
  DocumentLayout,
  DocumentRecord,
  EditorMode,
  Reference,
} from '@shared/types';
import { isPaperDocument } from '@/lib/outline';
import type { LatexEditorHandle } from './LatexEditor';
import type { VisualLatexEditorHandle } from './VisualLatexEditor';
import type { ProseEditorHandle } from './ProseEditor';
import { LatexPreview, type LatexPreviewHandle } from './LatexPreview';
import { PdfSplitPane } from './PdfSplitPane';
import { SplitPane } from './SplitPane';

const LatexEditor = lazy(() =>
  import('./LatexEditor').then((m) => ({ default: m.LatexEditor }))
);
const VisualLatexEditor = lazy(() =>
  import('./VisualLatexEditor').then((m) => ({ default: m.VisualLatexEditor }))
);
const ProseEditor = lazy(() =>
  import('./ProseEditor').then((m) => ({ default: m.ProseEditor }))
);

function PaneFallback() {
  return (
    <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
      Loading editor…
    </div>
  );
}

export type RightPaneMode = 'preview' | 'pdf';

interface OverleafEditorWorkspaceProps {
  document: DocumentRecord;
  references: Reference[];
  assets: Asset[];
  saveState: 'idle' | 'saving' | 'saved';
  rightPaneOpen: boolean;
  rightPaneMode: RightPaneMode;
  activePdfId: string | null;
  onToggleRightPane: () => void;
  onChangeRightPaneMode: (mode: RightPaneMode) => void;
  onSelectPdf: (asset: Asset) => void;
  onExpandPdfFull: (asset: Asset) => void;
  onChangeMode: (mode: EditorMode) => void;
  onChangeLatex: (latex: string) => void;
  onChangeProse: (prose: string) => void;
  onChangeLayout: (layout: DocumentLayout) => void;
  onChangeCitationStyle: (style: CitationStyle) => void;
  onInsertCitation: (ref: Reference) => void;
  onInsertFigure: (asset: Asset) => void;
  onUploadAssetForPaper: (file: File) => Promise<Asset | void>;
  onConvertProseToLatex: () => void;
  onFindRelatedFromText: (text: string) => void;
  onOpenExport: () => void;
  latexEditorRef: React.RefObject<LatexEditorHandle | null>;
  visualEditorRef: React.RefObject<VisualLatexEditorHandle | null>;
  proseEditorRef: React.RefObject<ProseEditorHandle | null>;
  previewRef: React.RefObject<LatexPreviewHandle | null>;
}

export function OverleafEditorWorkspace({
  document: doc,
  references,
  assets,
  saveState,
  rightPaneOpen,
  rightPaneMode,
  activePdfId,
  onToggleRightPane,
  onChangeRightPaneMode,
  onSelectPdf,
  onExpandPdfFull,
  onChangeMode,
  onChangeLatex,
  onChangeProse,
  onChangeLayout,
  onChangeCitationStyle,
  onInsertCitation,
  onInsertFigure,
  onUploadAssetForPaper,
  onConvertProseToLatex,
  onFindRelatedFromText,
  onOpenExport,
  latexEditorRef,
  visualEditorRef,
  proseEditorRef,
  previewRef,
}: OverleafEditorWorkspaceProps) {
  const [openMenu, setOpenMenu] = useState<'cite' | 'figure' | null>(null);
  const [citeFilter, setCiteFilter] = useState('');
  const menuWrapRef = useRef<HTMLDivElement | null>(null);

  const isPaper = isPaperDocument(doc);
  // Papers always open cleanly in Code or Visual LaTeX (even if an older paper was previously toggled to prose)
  const effectivePaperMode: 'latex' | 'visual-latex' =
    doc.mode === 'latex' ? 'latex' : 'visual-latex';

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    if (openMenu) {
      window.addEventListener('mousedown', handleOutside);
      return () => window.removeEventListener('mousedown', handleOutside);
    }
  }, [openMenu]);

  const readingMinutes = Math.max(1, Math.ceil((doc.wordCount || 0) / 220));
  const citedCount = useMemo(() => {
    const keys = new Set(
      [...(doc.latexContent || '').matchAll(/\\cite[pt]?\{([^}]+)\}/g)]
        .flatMap((m) => m[1].split(',').map((k) => k.trim()))
        .filter(Boolean)
    );
    return keys.size;
  }, [doc.latexContent]);

  // Paper-scoped assets first, followed by shared Vault assets
  const paperFigures = useMemo(
    () => assets.filter((a) => a.kind === 'image' && a.documentId === doc.id),
    [assets, doc.id]
  );
  const otherFigures = useMemo(
    () => assets.filter((a) => a.kind === 'image' && a.documentId !== doc.id),
    [assets, doc.id]
  );

  const pdfAssets = useMemo(() => {
    const allPdfs = assets.filter((a) => a.kind === 'pdf');
    return [
      ...allPdfs.filter((a) => a.documentId === doc.id),
      ...allPdfs.filter((a) => a.documentId !== doc.id),
    ];
  }, [assets, doc.id]);

  const activePdf =
    pdfAssets.find((p) => p.id === activePdfId) ?? pdfAssets[0] ?? null;

  const filteredRefs = useMemo(() => {
    const q = citeFilter.trim().toLowerCase();
    if (!q) return references;
    return references.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.citeKey.toLowerCase().includes(q) ||
        r.authors.some((a) => a.toLowerCase().includes(q)) ||
        r.year.includes(q)
    );
  }, [references, citeFilter]);

  function handleInsertElement(kind: 'section' | 'equation' | 'table' | 'theorem') {
    if (effectivePaperMode === 'visual-latex' && visualEditorRef.current) {
      visualEditorRef.current.insertBlock(kind);
      return;
    }
    const snippets: Record<typeof kind, string> = {
      section: '\n\\section{New Section}\n',
      equation:
        '\n\\begin{equation}\n  \\mathcal{L}(\\theta) = \\frac{1}{N} \\sum_{i=1}^{N} \\ell_i\n  \\label{eq:new}\n\\end{equation}\n',
      table:
        '\n\\begin{table}\n\\caption{Results comparison.}\n\\label{tab:new}\n\\begin{tabular}{lcc}\n\\toprule\nModel & Score & Latency \\\\\n\\midrule\nBaseline & 82.1 & 14.2 \\\\\nOurs & 89.4 & 11.0 \\\\\n\\bottomrule\n\\end{tabular}\n\\end{table}\n',
      theorem: '\n\\begin{theorem}\n  Theorem statement.\n\\end{theorem}\n',
    };
    if (latexEditorRef.current) {
      latexEditorRef.current.insertAtCursor(snippets[kind]);
    } else {
      onChangeLatex(`${doc.latexContent.trimEnd()}\n${snippets[kind]}`);
    }
  }

  function handleFindRelatedClick() {
    if (!isPaper) {
      const sel = proseEditorRef.current?.getSelectedText() || '';
      onFindRelatedFromText(sel || doc.proseContent);
      return;
    }
    const sel =
      effectivePaperMode === 'latex' ? latexEditorRef.current?.getSelectedText() || '' : '';
    onFindRelatedFromText(sel || doc.latexContent);
  }

  // Right pane switcher pill shared by Preview & Ref PDF headers
  const rightPaneSwitcher = isPaper ? (
    <div className="inline-flex items-center p-0.5 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-[11px] shrink-0">
      <button
        onClick={() => onChangeRightPaneMode('preview')}
        className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-colors ${
          rightPaneMode === 'preview'
            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium'
            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
        }`}
      >
        <Eye className="w-3 h-3" />
        <span>Preview</span>
      </button>
      <button
        onClick={() => onChangeRightPaneMode('pdf')}
        className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-colors ${
          rightPaneMode === 'pdf'
            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium'
            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
        }`}
      >
        <FileText className="w-3 h-3" />
        <span>Ref PDF</span>
      </button>
    </div>
  ) : undefined;

  const editorPane = (
    <div className="h-full flex flex-col bg-[var(--bg-canvas)] min-w-0">
      {/* Unified Overleaf-Style Editor Bar */}
      <div
        ref={menuWrapRef}
        className="no-print relative shrink-0 h-10 px-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 bg-[var(--bg-canvas)]"
      >
        {isPaper ? (
          <div className="flex items-center gap-1.5 min-w-0">
            {/* Overleaf Signature Toggle: Code | Visual */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-[11px] shrink-0">
              <button
                onClick={() => onChangeMode('latex')}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-colors ${
                  effectivePaperMode === 'latex'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
                title="LaTeX Source Code"
              >
                <Code2 className="w-3 h-3" />
                <span>Code</span>
              </button>
              <button
                onClick={() => onChangeMode('visual-latex')}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-colors ${
                  effectivePaperMode === 'visual-latex'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
                title="Visual Block Editor (No LaTeX syntax needed)"
              >
                <BookOpen className="w-3 h-3" />
                <span>Visual</span>
              </button>
            </div>

            <span className="w-px h-4 bg-[var(--border-subtle)] mx-0.5 hidden sm:inline-block" />

            {/* Compact Insert Controls */}
            <div className="flex items-center gap-0.5">
              <button
                onClick={() => handleInsertElement('section')}
                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
                title="Insert Section"
              >
                <Heading className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => handleInsertElement('equation')}
                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
                title="Insert Equation"
              >
                <Sigma className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => handleInsertElement('table')}
                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
                title="Insert Table"
              >
                <Table2 className="w-3.5 h-3.5" />
              </button>

              {/* Inline Figure Picker Popover (Paper Figures First!) */}
              <div className="relative">
                <button
                  onClick={() => setOpenMenu((m) => (m === 'figure' ? null : 'figure'))}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-colors ${
                    openMenu === 'figure'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }`}
                  title="Insert or attach a figure for this paper"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Figure</span>
                </button>

                {openMenu === 'figure' && (
                  <div className="absolute left-0 top-9 z-40 w-72 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] p-2 space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[11px] font-medium text-[var(--text-muted)]">
                        Paper Figures
                      </span>
                      <label className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white cursor-pointer transition-colors">
                        <Upload className="w-3 h-3" />
                        <span>Attach</span>
                        <input
                          type="file"
                          accept="image/*,.svg"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              const uploaded = await onUploadAssetForPaper(f);
                              if (uploaded) {
                                onInsertFigure(uploaded);
                                setOpenMenu(null);
                              }
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>

                    <div className="max-h-60 overflow-y-auto space-y-1">
                      {paperFigures.length === 0 && otherFigures.length === 0 ? (
                        <div className="px-2 py-3 text-[11px] text-[var(--text-muted)] text-center">
                          No figures yet. Click <strong>Attach</strong> to add one directly to this paper.
                        </div>
                      ) : (
                        <>
                          {paperFigures.map((fig) => (
                            <button
                              key={fig.id}
                              onClick={() => {
                                onInsertFigure(fig);
                                setOpenMenu(null);
                              }}
                              className="w-full flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-left transition-colors"
                            >
                              <img
                                src={fig.url}
                                alt={fig.name}
                                className="w-8 h-8 rounded object-cover border border-[var(--border-subtle)] shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs text-[var(--text-primary)] truncate">
                                  {fig.name}
                                </div>
                                <div className="text-[10px] text-[var(--accent)]">This paper</div>
                              </div>
                            </button>
                          ))}
                          {otherFigures.length > 0 && (
                            <>
                              <div className="px-1.5 pt-1.5 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                                Shared Vault
                              </div>
                              {otherFigures.map((fig) => (
                                <button
                                  key={fig.id}
                                  onClick={() => {
                                    onInsertFigure(fig);
                                    setOpenMenu(null);
                                  }}
                                  className="w-full flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-left transition-colors"
                                >
                                  <img
                                    src={fig.url}
                                    alt={fig.name}
                                    className="w-8 h-8 rounded object-cover border border-[var(--border-subtle)] shrink-0"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="text-xs text-[var(--text-primary)] truncate">
                                      {fig.name}
                                    </div>
                                    <div className="text-[10px] text-[var(--text-muted)]">Vault</div>
                                  </div>
                                </button>
                              ))}
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Inline Cite Picker Popover */}
              <div className="relative">
                <button
                  onClick={() => setOpenMenu((m) => (m === 'cite' ? null : 'cite'))}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-colors ${
                    openMenu === 'cite'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }`}
                  title="Insert Citation from references.bib"
                >
                  <Quote className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Cite</span>
                </button>

                {openMenu === 'cite' && (
                  <div className="absolute left-0 top-9 z-40 w-72 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] p-2 space-y-2">
                    <input
                      type="text"
                      value={citeFilter}
                      onChange={(e) => setCiteFilter(e.target.value)}
                      placeholder="Filter references…"
                      autoFocus
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <div className="max-h-60 overflow-y-auto space-y-1">
                      {filteredRefs.length === 0 ? (
                        <div className="px-2 py-3 text-[11px] text-[var(--text-muted)] text-center">
                          No matching references in Library.
                        </div>
                      ) : (
                        filteredRefs.map((ref) => (
                          <button
                            key={ref.id}
                            onClick={() => {
                              onInsertCitation(ref);
                              setOpenMenu(null);
                              setCiteFilter('');
                            }}
                            className="w-full text-left p-2 rounded-lg hover:bg-[var(--bg-hover)] transition-colors space-y-0.5"
                          >
                            <div className="text-xs font-medium text-[var(--text-primary)] line-clamp-1">
                              {ref.title}
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--text-muted)]">
                              <span className="truncate">
                                {ref.authors[0] || 'Unknown'} {ref.year ? `(${ref.year})` : ''}
                              </span>
                              <code className="font-mono-code text-[10px] text-[var(--accent)] shrink-0">
                                {ref.citeKey}
                              </code>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <span>Markdown Note</span>
            <span className="opacity-40">·</span>
            <span className="hidden sm:inline opacity-75">Select text to format</span>
          </div>
        )}

        {/* Right Side of Editor Bar */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={handleFindRelatedClick}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            title="Find papers related to this draft or highlighted text"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span className="hidden lg:inline">Related</span>
          </button>

          {!isPaper && (
            <button
              onClick={onConvertProseToLatex}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
              title="Convert this note into a LaTeX paper"
            >
              <span>To .tex</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}

          <button
            onClick={() => {
              if (!isPaper) {
                onChangeRightPaneMode('pdf');
              }
              onToggleRightPane();
            }}
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-colors ${
              rightPaneOpen
                ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            }`}
            title={
              isPaper
                ? rightPaneOpen
                  ? 'Hide Preview / Ref PDF pane'
                  : 'Show Preview / Ref PDF pane'
                : rightPaneOpen
                  ? 'Close Reference PDF pane'
                  : 'Open Reference PDF side by side'
            }
          >
            {isPaper ? (
              rightPaneOpen ? (
                <PanelRightClose className="w-3.5 h-3.5" />
              ) : (
                <PanelRightOpen className="w-3.5 h-3.5" />
              )
            ) : (
              <Columns2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline">{isPaper ? 'Preview' : 'Ref PDF'}</span>
          </button>
        </div>
      </div>

      {/* Main Editor Canvas */}
      <div className="flex-1 min-h-0 overflow-hidden">
        <Suspense fallback={<PaneFallback />}>
          {!isPaper ? (
            <ProseEditor
              ref={proseEditorRef}
              documentId={doc.id}
              content={doc.proseContent}
              onChange={onChangeProse}
              onConvertToLatex={onConvertProseToLatex}
              onFindRelatedFromSelection={onFindRelatedFromText}
              hideFloatingActions
            />
          ) : effectivePaperMode === 'latex' ? (
            <LatexEditor
              ref={latexEditorRef}
              documentId={doc.id}
              value={doc.latexContent}
              onChange={onChangeLatex}
              references={references}
              assets={assets}
              layout={doc.layout}
              citationStyle={doc.citationStyle}
              onChangeLayout={onChangeLayout}
              onFindRelatedFromText={onFindRelatedFromText}
              embedded
            />
          ) : (
            <VisualLatexEditor
              ref={visualEditorRef}
              documentId={doc.id}
              latex={doc.latexContent}
              onChangeLatex={onChangeLatex}
              references={references}
              assets={assets}
              layout={doc.layout}
              citationStyle={doc.citationStyle}
              onChangeLayout={onChangeLayout}
              embedded
            />
          )}
        </Suspense>
      </div>

      {/* Quiet Bottom Status Strip (Replaces bulky right-margin KPI boxes) */}
      <div className="no-print shrink-0 h-7 px-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <div className="flex items-center gap-2.5 truncate">
          <span>{doc.wordCount.toLocaleString()} words</span>
          <span className="opacity-40">·</span>
          <span>{readingMinutes}m read</span>
          {isPaper && (
            <>
              <span className="opacity-40">·</span>
              <span>
                {citedCount} {citedCount === 1 ? 'citation' : 'citations'}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {saveState === 'saving' ? (
            <>
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>Saving…</span>
            </>
          ) : (
            <span>Saved</span>
          )}
        </div>
      </div>
    </div>
  );

  const shouldShowRightPane = rightPaneOpen && (isPaper || rightPaneMode === 'pdf');

  if (!shouldShowRightPane) {
    return editorPane;
  }

  const rightPane =
    isPaper && rightPaneMode === 'preview' ? (
      <LatexPreview
        ref={previewRef}
        latex={doc.latexContent}
        references={references}
        assets={assets}
        layout={doc.layout}
        citationStyle={doc.citationStyle}
        onChangeLayout={onChangeLayout}
        onChangeCitationStyle={onChangeCitationStyle}
        onOpenExport={onOpenExport}
        headerLeft={rightPaneSwitcher}
      />
    ) : (
      <PdfSplitPane
        pdfs={pdfAssets}
        activePdf={activePdf}
        onSelectPdf={onSelectPdf}
        onUploadPdf={async (file) => {
          await onUploadAssetForPaper(file);
        }}
        onExpandFull={onExpandPdfFull}
        onClose={!isPaper ? onToggleRightPane : undefined}
        headerLeft={rightPaneSwitcher}
      />
    );

  return (
    <div className="h-full w-full overflow-hidden">
      <SplitPane initialRatio={50} minRatio={30} maxRatio={72} left={editorPane} right={rightPane} />
    </div>
  );
}
