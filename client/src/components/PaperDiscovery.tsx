import { useEffect, useState } from 'react';
import {
  BookPlus,
  Check,
  Compass,
  ExternalLink,
  FileDown,
  FilePlus2,
  GitBranch,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { DiscoveredPaper, Reference } from '@shared/types';
import { api } from '@/lib/api';

export interface RelatedSeed {
  title: string;
  openAlexId?: string;
  doi?: string;
}

interface PaperDiscoveryProps {
  projectId: string;
  references: Reference[];
  activeDocumentText: string;
  initialSeed?: RelatedSeed | null;
  initialDraftText?: string | null;
  onClearInitialTrigger?: () => void;
  onSaveToLibrary: (paper: DiscoveredPaper) => Promise<Reference>;
  onCitePaper: (paper: DiscoveredPaper) => Promise<void>;
  onImportPdfToVault?: (pdfUrl: string, title: string) => Promise<void>;
}

export function PaperDiscovery({
  references,
  activeDocumentText,
  initialSeed,
  initialDraftText,
  onClearInitialTrigger,
  onSaveToLibrary,
  onCitePaper,
  onImportPdfToVault,
}: PaperDiscoveryProps) {
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<'all' | 'openalex' | 'arxiv'>('all');
  const [sort, setSort] = useState<'relevance' | 'citations' | 'recent'>('relevance');
  const [yearFrom, setYearFrom] = useState('');
  const [openAccessOnly, setOpenAccessOnly] = useState(false);

  const [papers, setPapers] = useState<DiscoveredPaper[]>([]);
  const [extractedTerms, setExtractedTerms] = useState<string[]>([]);
  const [seed, setSeed] = useState<RelatedSeed | null>(null);
  const [relatedMode, setRelatedMode] = useState<'related' | 'cited-by' | 'references'>('related');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [importingPdfId, setImportingPdfId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const savedTitles = new Set(references.map((r) => r.title.toLowerCase().trim()));

  async function runSearch(e?: React.FormEvent) {
    e?.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError('');
    setSeed(null);
    setExtractedTerms([]);
    try {
      const res = await api.discover.search({
        q: query.trim(),
        source,
        yearFrom: yearFrom.trim() || undefined,
        openAccessOnly,
        sort,
      });
      setPapers(res.papers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  }

  async function runFromText(textToAnalyze: string) {
    setLoading(true);
    setError('');
    setSeed(null);
    try {
      const res = await api.discover.fromText(textToAnalyze);
      setQuery(res.query);
      setExtractedTerms(res.extractedTerms);
      setPapers(res.papers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not match draft text');
    } finally {
      setLoading(false);
    }
  }

  async function runRelated(target: RelatedSeed, mode: 'related' | 'cited-by' | 'references') {
    setLoading(true);
    setError('');
    setSeed(target);
    setRelatedMode(mode);
    setExtractedTerms([]);
    try {
      const res = await api.discover.related({
        openAlexId: target.openAlexId,
        doi: target.doi,
        title: target.title,
        mode,
      });
      if (res.resolvedOpenAlexId && !target.openAlexId) {
        setSeed({ ...target, openAlexId: res.resolvedOpenAlexId });
      }
      setPapers(res.papers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Related lookup failed');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialSeed) {
      runRelated(initialSeed, 'related');
      onClearInitialTrigger?.();
    } else if (initialDraftText) {
      runFromText(initialDraftText);
      onClearInitialTrigger?.();
    }
  }, [initialSeed, initialDraftText]);

  return (
    <div className="h-full overflow-y-auto px-6 sm:px-10 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Discover Papers
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Search 250M+ works via OpenAlex &amp; arXiv, traverse citation graphs, or match keywords from your draft — no AI key required.
            </p>
          </div>

          <button
            onClick={() => runFromText(activeDocumentText)}
            disabled={loading || !activeDocumentText.trim()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white disabled:opacity-40 transition-colors shrink-0"
            title="Extract key terms from your active manuscript and find matching literature"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Match Active Draft</span>
          </button>
        </div>

        {/* Search & Filter Bar */}
        <form
          onSubmit={runSearch}
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3 shadow-[var(--shadow-soft)]"
        >
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search topics, methods, authors, or concepts (e.g., sparse attention transformers)..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="px-5 py-2.5 rounded-xl text-xs font-medium bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)] disabled:opacity-40 transition-colors"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Search'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
              {(['all', 'openalex', 'arxiv'] as const).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setSource(src)}
                  className={`px-2.5 py-1 rounded-md capitalize transition-colors ${
                    source === src
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {src === 'all' ? 'All Sources' : src === 'openalex' ? 'OpenAlex' : 'arXiv'}
                </button>
              ))}
            </div>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="relevance">Sort: Relevance</option>
              <option value="citations">Sort: Most Cited</option>
              <option value="recent">Sort: Most Recent</option>
            </select>

            <input
              type="text"
              value={yearFrom}
              onChange={(e) => setYearFrom(e.target.value)}
              placeholder="From year (e.g. 2022)"
              className="w-36 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
            />

            <label className="flex items-center gap-1.5 text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={openAccessOnly}
                onChange={(e) => setOpenAccessOnly(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>Open-Access PDF only</span>
            </label>
          </div>

          {extractedTerms.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-subtle)] text-[11px]">
              <span className="text-[var(--text-muted)]">Extracted draft terms:</span>
              {extractedTerms.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQuery(term)}
                  className="px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  {term}
                </button>
              ))}
            </div>
          )}
        </form>

        {/* Literature Graph Seed Banner */}
        {seed && (
          <div className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--accent)]">
                <GitBranch className="w-3.5 h-3.5" />
                <span>Literature Graph Explorer</span>
              </div>
              <div className="text-sm font-medium text-[var(--text-primary)] truncate">{seed.title}</div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {([
                { id: 'related', label: 'Related' },
                { id: 'cited-by', label: 'Cited By' },
                { id: 'references', label: 'References' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => runRelated(seed, tab.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    relatedMode === tab.id
                      ? 'bg-[var(--primary-btn)] text-[var(--primary-btn-text)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              <button
                onClick={() => setSeed(null)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                title="Clear graph seed"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-400">
            {error}
          </div>
        )}

        {/* Quick Topic Prompts when empty */}
        {!loading && papers.length === 0 && !error && (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-10 text-center space-y-4">
            <Compass className="w-7 h-7 mx-auto text-[var(--text-muted)]" />
            <div className="space-y-1">
              <div className="text-sm font-medium text-[var(--text-primary)]">
                Explore scholarly literature without leaving your desk
              </div>
              <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
                Search a topic above, click <strong>Match Active Draft</strong>, or try a starter query:
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 text-xs">
              {[
                'mechanistic interpretability transformers',
                'sparse attention long context',
                'diffusion models scientific computing',
                'formal verification neural networks',
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => {
                    setQuery(suggestion);
                    setLoading(true);
                    api.discover
                      .search({ q: suggestion, source, sort })
                      .then((r) => setPapers(r.papers))
                      .catch((err) => setError(err instanceof Error ? err.message : 'Search failed'))
                      .finally(() => setLoading(false));
                  }}
                  className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] transition-colors"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Results */}
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
            <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
            <span>Querying OpenAlex &amp; arXiv...</span>
          </div>
        ) : (
          <div className="space-y-3">
            {papers.map((paper) => {
              const isSaved = savedTitles.has(paper.title.toLowerCase().trim());
              const isExpanded = expandedId === paper.id;

              return (
                <div
                  key={paper.id}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3 hover:border-[var(--border-strong)] transition-colors"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <h3 className="text-[15px] font-medium text-[var(--text-primary)] leading-snug">
                        {paper.title}
                      </h3>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {paper.authors.slice(0, 4).join(', ')}
                        {paper.authors.length > 4 ? ' et al.' : ''}
                        {paper.venue ? ` · ${paper.venue}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 text-[11px]">
                      {paper.year && (
                        <span className="px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--text-secondary)] font-medium">
                          {paper.year}
                        </span>
                      )}
                      {typeof paper.citationCount === 'number' && (
                        <span className="px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                          {paper.citationCount.toLocaleString()} cites
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md border border-[var(--border-subtle)] uppercase text-[10px] text-[var(--text-muted)]">
                        {paper.source}
                      </span>
                    </div>
                  </div>

                  {paper.abstract && (
                    <p
                      className={`text-xs text-[var(--text-secondary)] leading-relaxed ${
                        isExpanded ? '' : 'line-clamp-2'
                      }`}
                    >
                      {paper.abstract}
                    </p>
                  )}

                  {paper.topics.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {paper.topics.map((t) => (
                        <span
                          key={t}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        disabled={isSaved || busyId === paper.id}
                        onClick={async () => {
                          setBusyId(paper.id);
                          try {
                            await onSaveToLibrary(paper);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors ${
                          isSaved
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : 'bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)]'
                        }`}
                      >
                        {isSaved ? <Check className="w-3.5 h-3.5" /> : <BookPlus className="w-3.5 h-3.5" />}
                        <span>{isSaved ? 'In Library' : 'Save to Library'}</span>
                      </button>

                      <button
                        disabled={busyId === paper.id}
                        onClick={async () => {
                          setBusyId(paper.id);
                          try {
                            await onCitePaper(paper);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-medium bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors"
                      >
                        <FilePlus2 className="w-3.5 h-3.5" />
                        <span>Cite Now</span>
                      </button>

                      {paper.pdfUrl && onImportPdfToVault && (
                        <button
                          disabled={importingPdfId === paper.id}
                          onClick={async () => {
                            setImportingPdfId(paper.id);
                            try {
                              await onImportPdfToVault(paper.pdfUrl, paper.title);
                            } finally {
                              setImportingPdfId(null);
                            }
                          }}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
                        >
                          {importingPdfId === paper.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <FileDown className="w-3.5 h-3.5" />
                          )}
                          <span>Save PDF to Vault</span>
                        </button>
                      )}

                      <button
                        onClick={() =>
                          runRelated(
                            { title: paper.title, openAlexId: paper.openAlexId, doi: paper.doi },
                            'related'
                          )
                        }
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition-colors"
                      >
                        <GitBranch className="w-3.5 h-3.5" />
                        <span>Related</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {paper.abstract && paper.abstract.length > 180 && (
                        <button
                          onClick={() => setExpandedId(isExpanded ? null : paper.id)}
                          className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          {isExpanded ? 'Less' : 'More'}
                        </button>
                      )}
                      {paper.url && (
                        <a
                          href={paper.url}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          title="Open paper link"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
