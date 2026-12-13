import { useMemo, useState } from 'react';
import { Columns2, FileText, Sun } from 'lucide-react';
import type { Asset, CitationStyle, DocumentLayout, Reference } from '@shared/types';
import { renderLatexDocument } from '@/lib/latexRenderer';

interface LatexPreviewProps {
  latex: string;
  references: Reference[];
  assets: Asset[];
  layout: DocumentLayout;
  citationStyle: CitationStyle;
  onChangeLayout?: (layout: DocumentLayout) => void;
}

export function LatexPreview({
  latex,
  references,
  assets,
  layout,
  citationStyle,
  onChangeLayout,
}: LatexPreviewProps) {
  const [paperWhite, setPaperWhite] = useState(true);

  const rendered = useMemo(
    () => renderLatexDocument(latex, references, assets, citationStyle),
    [latex, references, assets, citationStyle]
  );

  return (
    <div className="h-full flex flex-col bg-[var(--bg-canvas)]">
      {/* Subtle Preview Toolbar */}
      <div className="no-print shrink-0 h-10 px-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] whitespace-nowrap">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-medium text-[var(--text-primary)] truncate">Live Preview</span>
          <span className="text-[11px] text-[var(--text-muted)] hidden 2xl:inline">KaTeX · Instant</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onChangeLayout && (
            <button
              onClick={() => onChangeLayout(layout === 'single' ? 'two-column' : 'single')}
              className="flex items-center gap-1 px-2 py-1 rounded-md hover:bg-[var(--bg-hover)] text-[11px] transition-colors whitespace-nowrap"
              title="Toggle Single vs Two-Column Conference Layout"
            >
              {layout === 'two-column' ? <Columns2 className="w-3.5 h-3.5 text-[var(--accent)]" /> : <FileText className="w-3.5 h-3.5" />}
              <span>{layout === 'two-column' ? '2-Col' : '1-Col'}</span>
            </button>
          )}
          <button
            onClick={() => setPaperWhite((v) => !v)}
            className="flex items-center gap-1 px-2 py-1 rounded-md hover:bg-[var(--bg-hover)] text-[11px] transition-colors whitespace-nowrap"
            title="Toggle White Paper Sheet vs Theme Surface"
          >
            <Sun className="w-3.5 h-3.5" />
            <span>{paperWhite ? 'Paper' : 'Dark'}</span>
          </button>
        </div>
      </div>

      {/* Typeset Paper Sheet */}
      <div className="flex-1 overflow-y-auto p-5 sm:p-8">
        <article
          className={`print-paper mx-auto rounded-xl border shadow-[var(--shadow-soft)] px-8 sm:px-12 py-10 sm:py-12 transition-colors ${
            layout === 'two-column' ? 'max-w-[840px]' : 'max-w-[740px]'
          } ${
            paperWhite
              ? 'bg-white text-[#141518] border-[#e2e5ec] paper-sheet-light'
              : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)]'
          }`}
        >
          {/* Paper Header */}
          {(rendered.title || rendered.author || rendered.date) && (
            <header className="text-center mb-8 pb-6 border-b border-current/10">
              {rendered.title && (
                <h1
                  className="font-serif-editorial text-2xl sm:text-[26px] font-semibold leading-snug tracking-tight"
                  dangerouslySetInnerHTML={{ __html: rendered.title }}
                />
              )}
              {rendered.author && (
                <div
                  className="font-serif-editorial text-sm mt-3 opacity-80 leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: rendered.author }}
                />
              )}
              {rendered.date && (
                <div
                  className="font-serif-editorial text-xs mt-1.5 opacity-60"
                  dangerouslySetInnerHTML={{ __html: rendered.date }}
                />
              )}
            </header>
          )}

          {/* Abstract */}
          {rendered.abstract && (
            <section className="mb-7 px-5 py-4 rounded-lg bg-current/[0.03] border border-current/[0.08]">
              <div className="font-serif-editorial text-xs font-semibold uppercase tracking-widest text-center mb-2 opacity-70">
                Abstract
              </div>
              <p
                className="font-serif-editorial text-[14px] leading-relaxed opacity-90"
                dangerouslySetInnerHTML={{ __html: rendered.abstract }}
              />
            </section>
          )}

          {/* Main Body */}
          <div
            className={`paper-body font-serif-editorial ${
              layout === 'two-column' ? 'sm:columns-2 sm:gap-8 text-[13.5px]' : 'text-[15px]'
            }`}
            dangerouslySetInnerHTML={{ __html: rendered.bodyHtml }}
          />

          {/* Auto-Generated References */}
          {rendered.referencesHtml && (
            <div
              className="paper-body font-serif-editorial mt-8 pt-6 border-t border-current/15 text-[13.5px]"
              dangerouslySetInnerHTML={{ __html: rendered.referencesHtml }}
            />
          )}
        </article>
      </div>
    </div>
  );
}
