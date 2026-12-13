import { useState } from 'react';
import {
  BookOpen,
  Check,
  Compass,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  FilePlus2,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ReadingStatus, Reference } from '@shared/types';
import { api } from '@/lib/api';

interface ReferenceLibraryProps {
  projectId: string;
  references: Reference[];
  onRefresh: () => Promise<void>;
  onCiteReference: (ref: Reference) => void;
  onExploreRelated: (ref: Reference) => void;
  onImportPdfToVault?: (pdfUrl: string, title: string) => Promise<void>;
}

const STATUS_OPTIONS: { id: ReadingStatus; label: string }[] = [
  { id: 'to-read', label: 'To Read' },
  { id: 'reading', label: 'Reading' },
  { id: 'annotated', label: 'Annotated' },
  { id: 'cited', label: 'Cited' },
];

export function ReferenceLibrary({
  projectId,
  references,
  onRefresh,
  onCiteReference,
  onExploreRelated,
  onImportPdfToVault,
}: ReferenceLibraryProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ReadingStatus | 'all'>('all');
  const [addMode, setAddMode] = useState<'none' | 'manual' | 'bibtex'>('none');

  // Lookup & Manual form state
  const [lookupInput, setLookupInput] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [title, setTitle] = useState('');
  const [authorsText, setAuthorsText] = useState('');
  const [year, setYear] = useState('');
  const [venue, setVenue] = useState('');
  const [doi, setDoi] = useState('');
  const [arxivId, setArxivId] = useState('');
  const [url, setUrl] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [abstract, setAbstract] = useState('');
  const [citeKey, setCiteKey] = useState('');

  // BibTeX import state
  const [bibtexInput, setBibtexInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [importingPdfId, setImportingPdfId] = useState<string | null>(null);

  const filtered = references.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      r.title.toLowerCase().includes(q) ||
      r.citeKey.toLowerCase().includes(q) ||
      r.venue.toLowerCase().includes(q) ||
      r.authors.some((a) => a.toLowerCase().includes(q)) ||
      r.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  async function handleLookup() {
    if (!lookupInput.trim()) return;
    setLookingUp(true);
    setLookupError('');
    try {
      const meta = await api.references.lookupIdentifier(lookupInput.trim());
      if (meta.title) setTitle(meta.title);
      if (meta.authors) setAuthorsText(meta.authors.join(', '));
      if (meta.year) setYear(meta.year);
      if (meta.venue) setVenue(meta.venue);
      if (meta.doi) setDoi(meta.doi);
      if (meta.arxivId) setArxivId(meta.arxivId);
      if (meta.url) setUrl(meta.url);
      if (meta.pdfUrl) setPdfUrl(meta.pdfUrl);
      if (meta.abstract) setAbstract(meta.abstract);
      if (meta.citeKey) setCiteKey(meta.citeKey);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Lookup failed');
    } finally {
      setLookingUp(false);
    }
  }

  async function handleCreateManual(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      await api.references.create({
        projectId,
        title: title.trim(),
        authors: authorsText
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean),
        year: year.trim(),
        venue: venue.trim(),
        doi: doi.trim(),
        arxivId: arxivId.trim(),
        url: url.trim(),
        pdfUrl: pdfUrl.trim(),
        abstract: abstract.trim(),
        citeKey: citeKey.trim() || undefined,
      });
      await onRefresh();
      setTitle('');
      setAuthorsText('');
      setYear('');
      setVenue('');
      setDoi('');
      setArxivId('');
      setUrl('');
      setPdfUrl('');
      setAbstract('');
      setCiteKey('');
      setLookupInput('');
      setAddMode('none');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleImportBibtex(e: React.FormEvent) {
    e.preventDefault();
    if (!bibtexInput.trim() || submitting) return;
    setSubmitting(true);
    setLookupError('');
    try {
      await api.references.importBibtex(projectId, bibtexInput);
      await onRefresh();
      setBibtexInput('');
      setAddMode('none');
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Failed to parse BibTeX');
    } finally {
      setSubmitting(false);
    }
  }

  function handleExportBibtex() {
    const content = references.map((r) => r.bibtex).join('\n\n') + '\n';
    const blob = new Blob([content], { type: 'application/x-bibtex' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'references.bib';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async function handleStatusChange(ref: Reference, status: ReadingStatus) {
    await api.references.update(ref.id, { status });
    await onRefresh();
  }

  async function handleDelete(id: string) {
    await api.references.delete(id);
    await onRefresh();
  }

  return (
    <div className="h-full overflow-y-auto px-6 sm:px-10 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Reference Library
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Manage citations, resolve DOIs &amp; arXiv IDs, import BibTeX, and cite directly in your papers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setAddMode(addMode === 'manual' ? 'none' : 'manual')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add / DOI Lookup</span>
            </button>
            <button
              onClick={() => setAddMode(addMode === 'bibtex' ? 'none' : 'bibtex')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import BibTeX</span>
            </button>
            {references.length > 0 && (
              <button
                onClick={handleExportBibtex}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export .bib</span>
              </button>
            )}
          </div>
        </div>

        {/* Add Reference / DOI / arXiv Panel */}
        {addMode === 'manual' && (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-[var(--shadow-soft)]">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Quick Autofill by DOI or arXiv ID
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value)}
                  placeholder="e.g., 1706.03762 or 10.1145/3292500.3330701"
                  className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleLookup}
                  disabled={lookingUp || !lookupInput.trim()}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white disabled:opacity-40 transition-colors"
                >
                  {lookingUp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  <span>Resolve</span>
                </button>
              </div>
              {lookupError && <p className="text-xs text-red-400">{lookupError}</p>}
            </div>

            <form onSubmit={handleCreateManual} className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Paper title *"
                  className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
                />
                <input
                  type="text"
                  value={citeKey}
                  onChange={(e) => setCiteKey(e.target.value)}
                  placeholder="Cite key (auto)"
                  className="font-mono-code rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={authorsText}
                  onChange={(e) => setAuthorsText(e.target.value)}
                  placeholder="Authors (comma-separated)"
                  className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
                />
                <input
                  type="text"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder="Year (e.g. 2024)"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="Venue / Journal (e.g. NeurIPS)"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
                />
                <input
                  type="text"
                  value={doi}
                  onChange={(e) => setDoi(e.target.value)}
                  placeholder="DOI"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
                />
                <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="Paper URL"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <textarea
                rows={2}
                value={abstract}
                onChange={(e) => setAbstract(e.target.value)}
                placeholder="Abstract (optional)"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none resize-y"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddMode('none')}
                  className="px-3 py-1.5 rounded-xl text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!title.trim() || submitting}
                  className="px-4 py-1.5 rounded-xl text-xs font-medium bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)] disabled:opacity-40"
                >
                  Save Reference
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Import BibTeX Panel */}
        {addMode === 'bibtex' && (
          <form
            onSubmit={handleImportBibtex}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3 shadow-[var(--shadow-soft)]"
          >
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              Paste one or more BibTeX entries
            </label>
            <textarea
              rows={6}
              value={bibtexInput}
              onChange={(e) => setBibtexInput(e.target.value)}
              placeholder={`@inproceedings{vaswani2017attention,\n  title={Attention Is All You Need},\n  author={Vaswani, Ashish and Shazeer, Noam},\n  booktitle={NeurIPS},\n  year={2017}\n}`}
              className="w-full font-mono-code rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs focus:border-[var(--accent)] focus:outline-none"
            />
            {lookupError && <p className="text-xs text-red-400">{lookupError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddMode('none')}
                className="px-3 py-1.5 rounded-xl text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!bibtexInput.trim() || submitting}
                className="px-4 py-1.5 rounded-xl text-xs font-medium bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)] disabled:opacity-40"
              >
                Parse &amp; Import
              </button>
            </div>
          </form>
        )}

        {/* Search & Status Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by title, author, venue, or cite key..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 flex-wrap text-xs">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-2.5 py-1 rounded-lg transition-colors ${
                statusFilter === 'all'
                  ? 'bg-[var(--primary-btn)] text-[var(--primary-btn-text)] font-medium'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              All ({references.length})
            </button>
            {STATUS_OPTIONS.map((st) => (
              <button
                key={st.id}
                onClick={() => setStatusFilter(st.id)}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  statusFilter === st.id
                    ? 'bg-[var(--primary-btn)] text-[var(--primary-btn-text)] font-medium'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        {/* Reference Cards */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-10 text-center space-y-2">
            <BookOpen className="w-7 h-7 mx-auto text-[var(--text-muted)]" />
            <div className="text-sm font-medium text-[var(--text-primary)]">No references yet</div>
            <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
              Add a paper by DOI/arXiv ID, paste BibTeX, or use <strong>Discover Papers</strong> to search OpenAlex and arXiv.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((ref) => {
              const isExpanded = expandedId === ref.id;
              return (
                <div
                  key={ref.id}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3 hover:border-[var(--border-strong)] transition-colors"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <h3 className="text-[15px] font-medium text-[var(--text-primary)] leading-snug">
                        {ref.title}
                      </h3>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {ref.authors.length ? ref.authors.join(', ') : 'Unknown authors'}
                        {ref.venue ? ` · ${ref.venue}` : ''}
                        {ref.year ? ` (${ref.year})` : ''}
                        {typeof ref.citationCount === 'number' ? ` · ${ref.citationCount.toLocaleString()} cites` : ''}
                      </div>
                    </div>

                    <select
                      value={ref.status}
                      onChange={(e) => handleStatusChange(ref, e.target.value as ReadingStatus)}
                      className="shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px] text-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Action Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        onClick={() => onCiteReference(ref)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors"
                      >
                        <FilePlus2 className="w-3.5 h-3.5" />
                        <span>Cite</span>
                      </button>

                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(`\\cite{${ref.citeKey}}`);
                          setCopiedId(ref.id);
                          setTimeout(() => setCopiedId(null), 1400);
                        }}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg font-mono-code text-[11px] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                        title="Copy \cite{key}"
                      >
                        {copiedId === ref.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        <span>{ref.citeKey}</span>
                      </button>

                      <button
                        onClick={() => onExploreRelated(ref)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
                      >
                        <Compass className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>Related</span>
                      </button>

                      {ref.pdfUrl && onImportPdfToVault && (
                        <button
                          disabled={importingPdfId === ref.id}
                          onClick={async () => {
                            setImportingPdfId(ref.id);
                            try {
                              await onImportPdfToVault(ref.pdfUrl, ref.title);
                            } finally {
                              setImportingPdfId(null);
                            }
                          }}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                        >
                          {importingPdfId === ref.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <FileDown className="w-3.5 h-3.5" />
                          )}
                          <span>Save PDF</span>
                        </button>
                      )}

                      {ref.url && (
                        <a
                          href={ref.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : ref.id)}
                        className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        {isExpanded ? 'Hide Details' : 'Abstract & BibTeX'}
                      </button>
                      <button
                        onClick={() => handleDelete(ref.id)}
                        className="p-1 rounded text-[var(--text-muted)] hover:text-red-500 transition-colors"
                        title="Remove reference"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3 text-xs">
                      {ref.abstract && (
                        <p className="text-[var(--text-secondary)] leading-relaxed">{ref.abstract}</p>
                      )}
                      <pre className="font-mono-code text-[11px] rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3 overflow-x-auto text-[var(--text-secondary)]">
                        {ref.bibtex}
                      </pre>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
