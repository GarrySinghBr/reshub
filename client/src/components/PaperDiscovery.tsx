import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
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
  compact?: boolean;
  headerLeft?: React.ReactNode;
  initialSeed?: RelatedSeed | null;
  initialDraftText?: string | null;
  onClearInitialTrigger?: () => void;
  onSaveToLibrary: (paper: DiscoveredPaper) => Promise<Reference>;
  onCitePaper: (paper: DiscoveredPaper) => Promise<void>;
  onImportPdfToVault?: (pdfUrl: string, title: string, openAfter?: boolean) => Promise<void>;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'are', 'was', 'were', 'have', 'has', 'had',
  'not', 'but', 'can', 'will', 'their', 'they', 'them', 'our', 'your', 'into', 'over', 'more',
  'most', 'such', 'than', 'then', 'when', 'where', 'which', 'while', 'what', 'who', 'how', 'why',
  'been', 'being', 'also', 'both', 'each', 'many', 'some', 'only', 'very', 'well', 'used', 'using',
  'use', 'based', 'between', 'through', 'during', 'before', 'after', 'above', 'below', 'under',
  'paper', 'study', 'work', 'approach', 'method', 'methods', 'results', 'result', 'section',
  'table', 'figure', 'equation', 'abstract', 'introduction', 'conclusion', 'show', 'shows', 'shown',
  'present', 'presents', 'propose', 'proposed', 'demonstrate', 'however', 'therefore', 'thus',
  'given', 'across', 'within', 'without', 'other', 'these', 'those', 'about', 'there', 'here',
  'today', 'name', 'untitled', 'draft', 'notes', 'begin', 'end', 'textbf', 'textit', 'cite',
  'label', 'textwidth', 'includegraphics', 'caption', 'bottomrule', 'toprule', 'midrule',
]);

function extractQuickTerms(rawText: string): string[] {
  const cleaned = (rawText || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\\[a-zA-Z]+\*?(\[[^\]]*\])?/g, ' ')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .toLowerCase();

  const counts = new Map<string, number>();
  for (const raw of cleaned.split(/\s+/)) {
    const w = raw.replace(/^-+|-+$/g, '');
    if (w.length < 5 || /^\d+$/.test(w) || STOP_WORDS.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([w]) => w);
}

function formatCitationTooltip(paper: DiscoveredPaper): string {
  if (paper.citationSource === 'crossref') {
    const oaNote =
      typeof paper.openAlexCitationCount === 'number' &&
      paper.openAlexCitationCount !== paper.citationCount
        ? ` (OpenAlex graph: ${paper.openAlexCitationCount})`
        : '';
    return `Crossref publisher-verified citations${oaNote} — click to inspect citing works`;
  }
  return 'OpenAlex graph citation count (includes preprints & repositories) — click to inspect citing works';
}

export function PaperDiscovery({
  references,
  activeDocumentText,
  compact = false,
  headerLeft,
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
  const [seedTrail, setSeedTrail] = useState<RelatedSeed[]>([]);
  const [relatedMode, setRelatedMode] = useState<'related' | 'cited-by' | 'references'>('related');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [importingPdfId, setImportingPdfId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const savedTitles = useMemo(
    () => new Set(references.map((r) => r.title.toLowerCase().trim())),
    [references]
  );

  const draftTerms = useMemo(() => extractQuickTerms(activeDocumentText), [activeDocumentText]);
  const seed = seedTrail.length > 0 ? seedTrail[seedTrail.length - 1] : null;

  async function runQuery(qStr: string) {
    const trimmed = qStr.trim();
    if (!trimmed) return;
    setQuery(trimmed);
    setLoading(true);
    setError('');
    setSeedTrail([]);
    setExtractedTerms([]);
    try {
      const res = await api.discover.search({
        q: trimmed,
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

  async function runSearch(e?: React.FormEvent) {
    e?.preventDefault();
    await runQuery(query);
  }

  async function runFromText(textToAnalyze: string) {
    setLoading(true);
    setError('');
    setSeedTrail([]);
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

  async function runRelated(
    target: RelatedSeed,
    mode: 'related' | 'cited-by' | 'references',
    pushToTrail = true
  ) {
    setLoading(true);
    setError('');
    setRelatedMode(mode);
    setExtractedTerms([]);
    setSeedTrail((prev) => {
      if (!pushToTrail) return prev;
      const existingIdx = prev.findIndex((s) => s.title === target.title);
      if (existingIdx >= 0) return prev.slice(0, existingIdx + 1);
      return [...prev.slice(-3), target];
    });
    try {
      const res = await api.discover.related({
        openAlexId: target.openAlexId,
        doi: target.doi,
        title: target.title,
        mode,
      });
      if (res.resolvedOpenAlexId && !target.openAlexId) {
        setSeedTrail((prev) =>
          prev.map((s) =>
            s.title === target.title ? { ...s, openAlexId: res.resolvedOpenAlexId } : s
          )
        );
      }
      setPapers(res.papers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Related lookup failed');
    } finally {
      setLoading(false);
    }
  }

  function stepBackTrail() {
    if (seedTrail.length <= 1) {
      setSeedTrail([]);
      return;
    }
    const nextTrail = seedTrail.slice(0, -1);
    const prevSeed = nextTrail[nextTrail.length - 1];
    setSeedTrail(nextTrail);
    runRelated(prevSeed, relatedMode, false);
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
    <div className="h-full flex flex-col bg-[var(--bg-canvas)] min-w-0">
      {/* Compact Overleaf Right-Pane Header */}
      {compact ? (
        <div className="no-print shrink-0 h-10 px-3 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">{headerLeft}</div>
          <button
            type="button"
            disabled={loading || !activeDocumentText.trim()}
            onClick={() => runFromText(activeDocumentText)}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white disabled:opacity-40 transition-colors shrink-0"
            title="Extract concepts from your active document and find matching papers"
          >
            <Sparkles className="w-3 h-3" />
            <span>Scan Draft</span>
          </button>
        </div>
      ) : (
        /* Full-Page Discover Header */
        <div className="shrink-0 px-6 sm:px-10 pt-6 pb-4 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              Discover
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Search OpenAlex &amp; arXiv with Crossref-verified citation counts · cite or pull PDFs in one click
            </p>
          </div>
          <button
            type="button"
            disabled={loading || !activeDocumentText.trim()}
            onClick={() => runFromText(activeDocumentText)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white disabled:opacity-40 transition-colors self-start sm:self-auto"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Match Active Draft</span>
          </button>
        </div>
      )}

      {/* Scrollable Body */}
      <div className={`flex-1 overflow-y-auto ${compact ? 'px-3.5 py-3.5' : 'px-6 sm:px-10 py-6'}`}>
        <div className={`${compact ? 'space-y-3.5' : 'max-w-4xl mx-auto space-y-5'}`}>
          {/* Search Bar & Filters */}
          <form onSubmit={runSearch} className="space-y-2.5">
            <div className="flex gap-1.5">
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    compact
                      ? 'Search papers, authors, or topics…'
                      : 'Search OpenAlex & arXiv by topic, method, or author…'
                  }
                  className={`w-full pl-8.5 pr-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none ${
                    compact ? 'py-2 text-xs' : 'py-2.5 text-sm'
                  }`}
                />
              </div>
              <button
                type="submit"
                disabled={loading || !query.trim()}
                className={`rounded-xl text-xs font-medium bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)] disabled:opacity-40 transition-colors shrink-0 ${
                  compact ? 'px-3 py-2' : 'px-4 py-2.5'
                }`}
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Search'}
              </button>
            </div>

            {/* Live Draft Context Chips (innovative zero-typing trigger) */}
            {draftTerms.length > 0 && !seed && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10.5px] text-[var(--text-muted)]">From draft:</span>
                {draftTerms.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => runQuery(term)}
                    className="px-2 py-0.5 rounded-md text-[11px] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
            )}

            {/* Filter Row */}
            <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
              <div className="flex items-center gap-1 flex-wrap">
                <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)]">
                  {(['all', 'openalex', 'arxiv'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSource(s)}
                      className={`px-2 py-0.5 rounded-md capitalize transition-colors ${
                        source === s
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {s === 'all' ? 'All' : s === 'openalex' ? 'OpenAlex' : 'arXiv'}
                    </button>
                  ))}
                </div>

                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as typeof sort)}
                  className="px-2 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] focus:outline-none"
                >
                  <option value="relevance">Relevance</option>
                  <option value="citations">Most Cited</option>
                  <option value="recent">Most Recent</option>
                </select>

                {!compact && (
                  <input
                    type="text"
                    value={yearFrom}
                    onChange={(e) => setYearFrom(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                    placeholder="Year ≥"
                    className="w-16 px-2 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                )}

                <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[var(--text-secondary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={openAccessOnly}
                    onChange={(e) => setOpenAccessOnly(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>PDF</span>
                </label>
              </div>
            </div>
          </form>

          {/* Draft Keyword Match Banner */}
          {extractedTerms.length > 0 && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                <span className="text-[var(--text-muted)]">Matched:</span>
                {extractedTerms.map((t) => (
                  <span
                    key={t}
                    className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                  >
                    {t}
                  </span>
                ))}
              </div>
              <button
                onClick={() => setExtractedTerms([])}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Citation Graph Trail Banner */}
          {seed && (
            <div className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3 py-2.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <button
                    onClick={stepBackTrail}
                    className="p-1 rounded-md hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0"
                    title={seedTrail.length > 1 ? 'Back to previous paper' : 'Exit citation graph'}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--accent)] font-medium">
                      Citation Graph {seedTrail.length > 1 ? `· Depth ${seedTrail.length}` : ''}
                    </div>
                    <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                      {seed.title}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setSeedTrail([])}
                  className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
                  title="Clear graph"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                {([
                  { id: 'related', label: 'Related' },
                  { id: 'cited-by', label: 'Cited By' },
                  { id: 'references', label: 'References' },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => runRelated(seed, tab.id, false)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                      relatedMode === tab.id
                        ? 'bg-[var(--primary-btn)] text-[var(--primary-btn-text)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-400">
              {error}
            </div>
          )}

          {/* Empty State */}
          {!loading && papers.length === 0 && !error && (
            <div
              className={`rounded-2xl border border-dashed border-[var(--border-strong)] text-center space-y-3 ${
                compact ? 'p-6' : 'p-10'
              }`}
            >
              <Compass className="w-6 h-6 mx-auto text-[var(--text-muted)]" />
              {seed && relatedMode === 'cited-by' ? (
                <div className="space-y-1">
                  <div className="text-xs font-medium text-[var(--text-primary)]">
                    No citing papers found in OpenAlex
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] max-w-xs mx-auto">
                    Try switching to <strong>Related</strong> or <strong>References</strong> above to explore adjacent work.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-[var(--text-primary)]">
                      {compact ? 'Find & cite papers without leaving your draft' : 'Search scholarly literature'}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] max-w-sm mx-auto">
                      Click any keyword from your draft above, press <strong>Scan Draft</strong>, or search a topic:
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-1.5 text-[11px]">
                    {[
                      'sparse attention long context',
                      'mechanistic interpretability',
                      'diffusion models scientific computing',
                    ].map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => runQuery(suggestion)}
                        className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] transition-colors"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Loading */}
          {loading ? (
            <div className="py-14 flex flex-col items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
              <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
              <span>Searching &amp; verifying citations…</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {papers.map((paper) => {
                const isSaved = savedTitles.has(paper.title.toLowerCase().trim());
                const isExpanded = expandedId === paper.id;

                return (
                  <div
                    key={paper.id}
                    className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] transition-colors ${
                      compact ? 'p-3.5 space-y-2' : 'p-4 sm:p-5 space-y-3'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <h3
                          className={`font-medium text-[var(--text-primary)] leading-snug ${
                            compact ? 'text-[13px]' : 'text-[15px]'
                          }`}
                        >
                          {paper.title}
                        </h3>
                        <div className="text-[11.5px] text-[var(--text-secondary)] truncate">
                          {paper.authors.slice(0, compact ? 3 : 4).join(', ')}
                          {paper.authors.length > (compact ? 3 : 4) ? ' et al.' : ''}
                          {paper.venue ? ` · ${paper.venue}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 text-[10.5px]">
                        {paper.year && (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-secondary)] font-medium">
                            {paper.year}
                          </span>
                        )}
                        {typeof paper.citationCount === 'number' && (
                          <button
                            type="button"
                            onClick={() =>
                              runRelated(
                                { title: paper.title, openAlexId: paper.openAlexId, doi: paper.doi },
                                'cited-by'
                              )
                            }
                            className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] transition-colors"
                            title={formatCitationTooltip(paper)}
                          >
                            {paper.citationCount.toLocaleString()} {paper.citationCount === 1 ? 'cite' : 'cites'}
                          </button>
                        )}
                      </div>
                    </div>

                    {paper.abstract && (
                      <p
                        onClick={() => setExpandedId(isExpanded ? null : paper.id)}
                        className={`text-[11.5px] text-[var(--text-secondary)] leading-relaxed cursor-pointer ${
                          isExpanded ? '' : 'line-clamp-2'
                        }`}
                        title="Click to expand abstract"
                      >
                        {paper.abstract}
                      </p>
                    )}

                    {/* Action Row */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5 text-[11.5px]">
                      <div className="flex flex-wrap items-center gap-1.5">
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
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)] transition-colors"
                        >
                          <FilePlus2 className="w-3 h-3" />
                          <span>Cite</span>
                        </button>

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
                          className={`flex items-center gap-1 px-2 py-1 rounded-lg font-medium transition-colors ${
                            isSaved
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : 'border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          {isSaved ? <Check className="w-3 h-3" /> : <BookPlus className="w-3 h-3" />}
                          <span>{isSaved ? 'Saved' : 'Save'}</span>
                        </button>

                        {paper.pdfUrl && onImportPdfToVault && (
                          <button
                            disabled={importingPdfId === paper.id}
                            onClick={async () => {
                              setImportingPdfId(paper.id);
                              try {
                                await onImportPdfToVault(paper.pdfUrl, paper.title, compact);
                              } finally {
                                setImportingPdfId(null);
                              }
                            }}
                            className="flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
                            title={compact ? 'Download PDF and open right here' : 'Download OA PDF to Vault'}
                          >
                            {importingPdfId === paper.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : compact ? (
                              <BookOpen className="w-3 h-3" />
                            ) : (
                              <FileDown className="w-3 h-3" />
                            )}
                            <span>{compact ? 'Read PDF' : 'Save PDF'}</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() =>
                            runRelated(
                              { title: paper.title, openAlexId: paper.openAlexId, doi: paper.doi },
                              'related'
                            )
                          }
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                          title="Explore related papers, citations, and references"
                        >
                          <GitBranch className="w-3 h-3" />
                          <span>Graph</span>
                        </button>
                        {paper.url && (
                          <a
                            href={paper.url}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                            title="Open source page"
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
    </div>
  );
}
