import { useRef, useState } from 'react';
import {
  Columns2,
  Database,
  ExternalLink,
  File,
  FileText,
  FolderArchive,
  Image as ImageIcon,
  Loader2,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Asset, DocumentRecord } from '@shared/types';
import { api } from '@/lib/api';
import { isPaperDocument } from '@/lib/outline';

interface ResearchVaultProps {
  projectId: string;
  assets: Asset[];
  documents: DocumentRecord[];
  onRefresh: () => Promise<void>;
  onInsertFigure: (asset: Asset) => void;
  onOpenPdfSplit: (asset: Asset) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ResearchVault({
  projectId,
  assets,
  documents,
  onRefresh,
  onInsertFigure,
  onOpenPdfSplit,
}: ResearchVaultProps) {
  const [filter, setFilter] = useState<'all' | Asset['kind']>('all');
  const [paperFilter, setPaperFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const paperDocs = documents.filter((d) => isPaperDocument(d));
  const totalBytes = assets.reduce((sum, a) => sum + a.size, 0);

  const filtered = assets.filter((a) => {
    if (filter !== 'all' && a.kind !== filter) return false;
    if (paperFilter === 'shared' && a.documentId) return false;
    if (paperFilter !== 'all' && paperFilter !== 'shared' && a.documentId !== paperFilter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return a.name.toLowerCase().includes(q) || a.originalName.toLowerCase().includes(q);
  });

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError('');
    try {
      const targetDocId =
        paperFilter !== 'all' && paperFilter !== 'shared' ? paperFilter : null;
      for (const file of Array.from(files)) {
        await api.assets.upload(projectId, file, [], targetDocId);
      }
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleAssignPaper(assetId: string, documentId: string | null) {
    await api.assets.update(assetId, { documentId });
    await onRefresh();
  }

  async function handleDelete(id: string) {
    await api.assets.delete(id);
    await onRefresh();
  }

  return (
    <div className="h-full overflow-y-auto px-6 sm:px-10 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Research Vault
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Local disk storage for PDF papers, figures, diagrams, and datasets ({assets.length} files · {formatBytes(totalBytes)}).
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)] disabled:opacity-40 transition-colors"
            >
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              <span>{uploading ? 'Uploading...' : 'Upload Files'}</span>
            </button>
          </div>
        </div>

        {/* Drag & Drop Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`rounded-2xl border border-dashed p-6 text-center cursor-pointer transition-colors ${
            dragActive
              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
              : 'border-[var(--border-strong)] bg-[var(--bg-surface)]/50 hover:border-[var(--accent)]'
          }`}
        >
          <Upload className="w-5 h-5 mx-auto text-[var(--text-muted)] mb-2" />
          <div className="text-xs font-medium text-[var(--text-primary)]">
            Drop PDFs, PNG/SVG figures, or CSV/JSON datasets here
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
            Stored cleanly inside your connected folder under <code className="font-mono-code">figures/</code> &amp; <code className="font-mono-code">pdfs/</code> · up to 40 MB per file
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-400">
            {error}
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search stored files..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 text-xs flex-wrap">
            <select
              value={paperFilter}
              onChange={(e) => setPaperFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-secondary)] focus:outline-none focus:border-[var(--accent)]"
              title="Filter by paper"
            >
              <option value="all">All papers &amp; shared</option>
              <option value="shared">Shared Vault only</option>
              {paperDocs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.filePath?.split('/').pop() || p.title}
                </option>
              ))}
            </select>

            {([
              { id: 'all', label: 'All' },
              { id: 'pdf', label: 'PDFs' },
              { id: 'image', label: 'Figures' },
              { id: 'data', label: 'Data' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  filter === tab.id
                    ? 'bg-[var(--primary-btn)] text-[var(--primary-btn-text)] font-medium'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Asset Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-10 text-center space-y-2">
            <FolderArchive className="w-7 h-7 mx-auto text-[var(--text-muted)]" />
            <div className="text-sm font-medium text-[var(--text-primary)]">Vault is empty</div>
            <p className="text-xs text-[var(--text-secondary)]">
              Upload local PDFs/figures above or pull open-access PDFs straight from <strong>Discover Papers</strong>.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((asset) => (
              <div
                key={asset.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden flex flex-col hover:border-[var(--border-strong)] transition-colors"
              >
                {asset.kind === 'image' ? (
                  <div className="h-36 bg-[var(--bg-subtle)] flex items-center justify-center overflow-hidden border-b border-[var(--border-subtle)]">
                    <img src={asset.url} alt={asset.name} className="w-full h-full object-contain p-2" />
                  </div>
                ) : (
                  <div className="h-24 bg-[var(--bg-subtle)] flex items-center justify-center border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    {asset.kind === 'pdf' ? (
                      <FileText className="w-8 h-8 text-[var(--accent)]" />
                    ) : asset.kind === 'data' ? (
                      <Database className="w-7 h-7" />
                    ) : (
                      <File className="w-7 h-7" />
                    )}
                  </div>
                )}

                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-[var(--text-primary)] truncate" title={asset.originalName}>
                      {asset.name}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5 flex items-center justify-between">
                      <span className="uppercase">{asset.kind}</span>
                      <span>{formatBytes(asset.size)}</span>
                    </div>
                    {paperDocs.length > 0 && (
                      <div className="mt-2">
                        <select
                          value={asset.documentId ?? ''}
                          onChange={(e) =>
                            handleAssignPaper(asset.id, e.target.value || null)
                          }
                          className="w-full px-2 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-secondary)] focus:outline-none focus:border-[var(--accent)] truncate"
                          title="Assign file to a specific paper"
                        >
                          <option value="">Shared Vault (unassigned)</option>
                          {paperDocs.map((p) => (
                            <option key={p.id} value={p.id}>
                              Paper: {p.filePath?.split('/').pop() || p.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs">
                    <div className="flex items-center gap-1.5">
                      {asset.kind === 'pdf' && (
                        <button
                          onClick={() => onOpenPdfSplit(asset)}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors"
                        >
                          <Columns2 className="w-3.5 h-3.5" />
                          <span>Read Split</span>
                        </button>
                      )}
                      {asset.kind === 'image' && (
                        <button
                          onClick={() => onInsertFigure(asset)}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>Insert Figure</span>
                        </button>
                      )}
                      <a
                        href={asset.url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                        title="Open file"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>

                    <button
                      onClick={() => handleDelete(asset.id)}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-500 transition-colors"
                      title="Delete file"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
