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
  // Default to cohesive theme-matched editorial sheet instead of blinding white strip in dark mode
  const [paperWhite, setPaperWhite] = useState(false);

  const rendered = useMemo(
    () => renderLatexDocument(latex, references, assets, citationStyle),
    [latex, references, assets, citationStyle]
  );

  return (
    <div className="h-full flex flex-col bg-[var(--bg-sidebar)]/55">
      {/* Quiet Single-Line Preview Strip */}
      <div className="no-print shrink-0 h-9 px-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] whitespace-nowrap">
        <span>Preview · {layout === 'two-column' ? 'Two Column' : 'Single Column'}</span>

        <div className="flex items-center gap-1 shrink-0">
          {onChangeLayout && (
            <button
              onClick={() => onChangeLayout(layout === 'single' ? 'two-column' : 'single')}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
              title="Toggle Single vs Two-Column Conference Layout"
            >
              {layout === 'two-column' ? <Columns2 className="w-3 h-3 text-[var(--accent)]" /> : <FileText className="w-3 h-3" />}
              <span>{layout === 'two-column' ? '2-Col' : '1-Col'}</span>
            </button>
          )}
          <button
            onClick={() => setPaperWhite((v) => !v)}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-colors ${
              paperWhite
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
            }`}
            title="Toggle White Print Sheet Preview"
          >
            <Sun className="w-3 h-3" />
            <span>{paperWhite ? 'Print White' : 'Print Sheet'}</span>
          </button>
        </div>
      </div>

      {/* Cohesive Editorial Paper Sheet */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6">
        <article
          className={`print-paper mx-auto rounded-xl border px-7 sm:px-11 py-9 sm:py-11 transition-colors ${
            layout === 'two-column' ? 'max-w-[840px]' : 'max-w-[700px]'
          } ${
            paperWhite
              ? 'bg-white text-[#141518] border-[#e2e5ec] shadow-[var(--shadow-soft)]'
              : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)]'
          }`}
        >
          {(rendered.title || rendered.author || rendered.date) && (
            <header className="text-center mb-7 pb-5 border-b border-current/10">
              {rendered.title && (
                <h1
                  className="font-serif-editorial text-2xl font-medium leading-snug tracking-tight"
                  dangerouslySetInnerHTML={{ __html: rendered.title }}
                />
              )}
              {rendered.author && (
                <div
                  className="font-serif-editorial text-sm mt-2.5 opacity-75 leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: rendered.author }}
                />
              )}
              {rendered.date && (
                <div
                  className="font-serif-editorial text-xs mt-1 opacity-55"
                  dangerouslySetInnerHTML={{ __html: rendered.date }}
                />
              )}
            </header>
          )}

          {rendered.abstract && (
            <section className="mb-6 pl-4 border-l-2 border-current/15">
              <div className="text-[10px] font-semibold uppercase tracking-widest mb-1.5 opacity-55">
                Abstract
              </div>
              <p
                className="font-serif-editorial text-[14px] leading-relaxed opacity-85"
                dangerouslySetInnerHTML={{ __html: rendered.abstract }}
              />
            </section>
          )}

          <div
            className={`paper-body font-serif-editorial ${
              layout === 'two-column' ? 'sm:columns-2 sm:gap-8 text-[13.5px]' : 'text-[15px]'
            }`}
            dangerouslySetInnerHTML={{ __html: rendered.bodyHtml }}
          />

          {rendered.referencesHtml && (
            <div
              className="paper-body font-serif-editorial mt-8 pt-6 border-t border-current/12 text-[13.5px]"
              dangerouslySetInnerHTML={{ __html: rendered.referencesHtml }}
            />
          )}
        </article>
      </div>
    </div>
  );
}
