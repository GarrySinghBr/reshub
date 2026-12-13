import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Columns2, Download, FileText, Minus, Plus, Sun } from 'lucide-react';
import type { Asset, CitationStyle, DocumentLayout, Reference } from '@shared/types';
import { renderLatexDocument } from '@/lib/latexRenderer';

export interface LatexPreviewHandle {
  scrollToSection: (outlineIndex: number) => void;
}

interface LatexPreviewProps {
  latex: string;
  references: Reference[];
  assets: Asset[];
  layout: DocumentLayout;
  citationStyle: CitationStyle;
  onChangeLayout?: (layout: DocumentLayout) => void;
  onChangeCitationStyle?: (style: CitationStyle) => void;
  onOpenExport?: () => void;
  headerLeft?: React.ReactNode;
}

const CITATION_STYLES: CitationStyle[] = ['ieee', 'apa', 'plain'];

export const LatexPreview = forwardRef<LatexPreviewHandle, LatexPreviewProps>(function LatexPreview(
  {
    latex,
    references,
    assets,
    layout,
    citationStyle,
    onChangeLayout,
    onChangeCitationStyle,
    onOpenExport,
    headerLeft,
  },
  ref
) {
  // Default to authentic Overleaf crisp paper sheet (toggleable to dark ink)
  const [paperWhite, setPaperWhite] = useState(true);
  const [zoom, setZoom] = useState(100);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const rendered = useMemo(
    () => renderLatexDocument(latex, references, assets, citationStyle),
    [latex, references, assets, citationStyle]
  );

  useImperativeHandle(ref, () => ({
    scrollToSection(outlineIndex: number) {
      const container = scrollContainerRef.current;
      if (!container) return;
      const target = container.querySelector(`[data-outline-idx="${outlineIndex}"]`);
      if (target instanceof HTMLElement) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
  }));

  function cycleCitationStyle() {
    if (!onChangeCitationStyle) return;
    const idx = CITATION_STYLES.indexOf(citationStyle);
    const next = CITATION_STYLES[(idx + 1) % CITATION_STYLES.length];
    onChangeCitationStyle(next);
  }

  function stepZoom(delta: number) {
    setZoom((z) => Math.max(70, Math.min(150, z + delta)));
  }

  return (
    <div className="h-full flex flex-col bg-[#16181d] dark:bg-[#090a0c]">
      {/* Overleaf-style Preview Top Bar */}
      <div className="no-print shrink-0 h-10 px-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] whitespace-nowrap bg-[var(--bg-canvas)]">
        <div className="flex items-center gap-2 min-w-0">
          {headerLeft ?? (
            <span className="font-medium text-[var(--text-secondary)]">
              Preview · {layout === 'two-column' ? 'Two Column' : 'Single Column'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Page Zoom Controls */}
          <div className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-0.5 mr-0.5">
            <button
              onClick={() => stepZoom(-10)}
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              title="Zoom out"
            >
              <Minus className="w-2.5 h-2.5" />
            </button>
            <button
              onClick={() => setZoom(100)}
              className="px-1 text-[10.5px] font-mono-code text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              title="Reset zoom to 100%"
            >
              {zoom}%
            </button>
            <button
              onClick={() => stepZoom(10)}
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              title="Zoom in"
            >
              <Plus className="w-2.5 h-2.5" />
            </button>
          </div>

          {onChangeLayout && (
            <button
              onClick={() => onChangeLayout(layout === 'single' ? 'two-column' : 'single')}
              className="flex items-center gap-1 px-1.5 py-1 rounded-md hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
              title="Toggle Single vs Two-Column Conference Layout"
            >
              {layout === 'two-column' ? (
                <Columns2 className="w-3 h-3 text-[var(--accent)]" />
              ) : (
                <FileText className="w-3 h-3" />
              )}
              <span>{layout === 'two-column' ? '2-Col' : '1-Col'}</span>
            </button>
          )}

          {onChangeCitationStyle && (
            <button
              onClick={cycleCitationStyle}
              className="px-1.5 py-1 rounded-md uppercase font-medium hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
              title="Cycle Citation Style (IEEE / APA / Plain)"
            >
              {citationStyle}
            </button>
          )}

          <button
            onClick={() => setPaperWhite((v) => !v)}
            className={`flex items-center gap-1 px-1.5 py-1 rounded-md transition-colors ${
              paperWhite
                ? 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                : 'bg-[var(--accent-soft)] text-[var(--accent)]'
            }`}
            title={paperWhite ? 'Switch to dark-mode ink' : 'Switch to white LaTeX paper'}
          >
            <Sun className="w-3 h-3" />
            <span className="hidden 2xl:inline">{paperWhite ? 'Paper' : 'Dark'}</span>
          </button>

          {onOpenExport && (
            <button
              onClick={onOpenExport}
              className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
              title="Download / Export PDF or .tex"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Authentic Overleaf-Style US Letter PDF Canvas */}
      <div ref={scrollContainerRef} className="flex-1 overflow-auto px-4 sm:px-7 py-6">
        <article
          style={{ zoom: `${zoom}%` } as React.CSSProperties}
          className={`paper-sheet print-paper mx-auto rounded-[2px] border transition-colors ${
            layout === 'two-column'
              ? 'max-w-[680px] min-h-[880px] px-9 sm:px-11 py-10 sm:py-12'
              : 'max-w-[620px] min-h-[802px] px-10 sm:px-[58px] py-10 sm:py-[54px]'
          } ${
            paperWhite
              ? 'bg-[#ffffff] text-[#111111] border-[#d6dae2] shadow-[0_8px_28px_rgba(0,0,0,0.28)]'
              : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)] shadow-[0_8px_24px_rgba(0,0,0,0.35)]'
          }`}
        >
          {(rendered.title || rendered.author || rendered.date) && (
            <header className="text-center mb-5 pb-3">
              {rendered.title && (
                <h1
                  className="text-[17px] font-normal leading-[1.28] tracking-[-0.01em]"
                  dangerouslySetInnerHTML={{ __html: rendered.title }}
                />
              )}
              {rendered.author && (
                <div
                  className="text-[11.5px] mt-2.5 leading-[1.4] opacity-85"
                  dangerouslySetInnerHTML={{ __html: rendered.author }}
                />
              )}
              {rendered.date && (
                <div
                  className="text-[10.5px] mt-1 opacity-70"
                  dangerouslySetInnerHTML={{ __html: rendered.date }}
                />
              )}
            </header>
          )}

          {rendered.abstract && (
            <section className="mb-5 mx-5 sm:mx-8">
              <div className="text-center text-[10.5px] font-bold mb-1.5">Abstract</div>
              <p
                className="text-[10.5px] leading-[1.42] text-justify opacity-90"
                dangerouslySetInnerHTML={{ __html: rendered.abstract }}
              />
            </section>
          )}

          <div
            className={`paper-body ${
              layout === 'two-column'
                ? 'sm:columns-2 sm:gap-6 text-[10.5px]'
                : 'text-[12px]'
            }`}
            dangerouslySetInnerHTML={{ __html: rendered.bodyHtml }}
          />

          {rendered.referencesHtml && (
            <div
              className={`paper-body mt-6 pt-3 border-t border-current/15 ${
                layout === 'two-column' ? 'text-[10px]' : 'text-[11px]'
              }`}
              dangerouslySetInnerHTML={{ __html: rendered.referencesHtml }}
            />
          )}
        </article>
      </div>
    </div>
  );
});
