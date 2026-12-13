import { useState } from 'react';
import {
  BookOpen,
  Clock,
  FolderArchive,
  ListTree,
  Plus,
  Settings2,
} from 'lucide-react';
import type {
  Asset,
  CitationStyle,
  DocumentLayout,
  DocumentRecord,
  DocumentSnapshot,
  Reference,
} from '@shared/types';

export type InspectorTab = 'outline' | 'citations' | 'assets' | 'snapshots' | 'settings';

interface InspectorProps {
  document: DocumentRecord;
  references: Reference[];
  assets: Asset[];
  snapshots: DocumentSnapshot[];
  onInsertCitation: (ref: Reference) => void;
  onInsertFigure: (asset: Asset) => void;
  onOpenPdf: (asset: Asset) => void;
  onUpdateDocument: (patch: Partial<DocumentRecord>) => void;
  onCreateSnapshot: (label: string) => void;
  onRestoreSnapshot: (snapshotId: string) => void;
}

function decodeEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function extractOutline(doc: DocumentRecord): { level: number; text: string }[] {
  if (doc.mode === 'prose') {
    const matches = [...doc.proseContent.matchAll(/<h([1-3])[^>]*>(.*?)<\/h\1>/gi)];
    return matches.map((m) => ({
      level: Number(m[1]),
      text: decodeEntities(m[2].replace(/<[^>]+>/g, '').trim()),
    }));
  }
  const matches = [...doc.latexContent.matchAll(/\\(sub)*section\*?\{([^}]+)\}/g)];
  return matches.map((m) => ({
    level: m[1] ? (m[1].length / 3) + 1 : 1,
    text: m[2].trim(),
  }));
}

export function Inspector({
  document,
  references,
  assets,
  snapshots,
  onInsertCitation,
  onInsertFigure,
  onOpenPdf,
  onUpdateDocument,
  onCreateSnapshot,
  onRestoreSnapshot,
}: InspectorProps) {
  const [tab, setTab] = useState<InspectorTab>('outline');
  const [snapshotLabel, setSnapshotLabel] = useState('');

  const outline = extractOutline(document);
  const readingMinutes = Math.max(1, Math.ceil((document.wordCount || 0) / 220));
  const citedKeys = new Set(
    [...document.latexContent.matchAll(/\\cite\{([^}]+)\}/g)]
      .flatMap((m) => m[1].split(',').map((k) => k.trim()))
      .filter(Boolean)
  );

  const tabs: { id: InspectorTab; icon: React.ReactNode; label: string }[] = [
    { id: 'outline', icon: <ListTree className="w-3.5 h-3.5" />, label: 'Outline' },
    { id: 'citations', icon: <BookOpen className="w-3.5 h-3.5" />, label: 'Cite' },
    { id: 'assets', icon: <FolderArchive className="w-3.5 h-3.5" />, label: 'Assets' },
    { id: 'snapshots', icon: <Clock className="w-3.5 h-3.5" />, label: 'History' },
    { id: 'settings', icon: <Settings2 className="w-3.5 h-3.5" />, label: 'Style' },
  ];

  return (
    <aside className="no-print w-[276px] shrink-0 h-full flex flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
      {/* Tab Strip */}
      <div className="flex items-center border-b border-[var(--border-subtle)] px-1.5 py-1.5 gap-0.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
              tab === t.id
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            }`}
            title={t.label}
          >
            <span className={tab === t.id ? 'text-[var(--accent)]' : ''}>{t.icon}</span>
            <span className="hidden xl:inline">{t.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3.5 text-xs space-y-4">
        {tab === 'outline' && (
          <>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5">
                <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">Words</div>
                <div className="text-base font-semibold text-[var(--text-primary)] mt-0.5">
                  {document.wordCount.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5">
                <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">Read</div>
                <div className="text-base font-semibold text-[var(--text-primary)] mt-0.5">
                  {readingMinutes}m
                </div>
              </div>
              <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5">
                <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">Cited</div>
                <div className="text-base font-semibold text-[var(--text-primary)] mt-0.5">
                  {citedKeys.size}
                </div>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Document Structure
              </div>
              {outline.length === 0 ? (
                <p className="text-[var(--text-muted)] leading-relaxed">
                  Add headings or <code className="font-mono-code text-[11px]">\section&#123;...&#125;</code> blocks to see your outline here.
                </p>
              ) : (
                <ul className="space-y-1">
                  {outline.map((item, idx) => (
                    <li
                      key={`${item.text}-${idx}`}
                      className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] py-1 px-2 rounded-lg hover:bg-[var(--bg-hover)] truncate transition-colors"
                      style={{ paddingLeft: `${8 + (item.level - 1) * 12}px` }}
                    >
                      {item.text}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}

        {tab === 'citations' && (
          <div className="space-y-2.5">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Quick Cite ({references.length})
            </div>
            {references.length === 0 ? (
              <p className="text-[var(--text-muted)] leading-relaxed">
                No references saved yet. Add papers in <strong>References</strong> or search in <strong>Discover Papers</strong>.
              </p>
            ) : (
              references.map((ref) => (
                <div
                  key={ref.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 space-y-1.5"
                >
                  <div className="font-medium text-[var(--text-primary)] leading-snug line-clamp-2">
                    {ref.title}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    {ref.authors.slice(0, 2).join(', ')}
                    {ref.authors.length > 2 ? ' et al.' : ''} {ref.year ? `(${ref.year})` : ''}
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <code className="font-mono-code text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                      {ref.citeKey}
                    </code>
                    <button
                      onClick={() => onInsertCitation(ref)}
                      className="px-2 py-1 rounded-md text-[11px] font-medium bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors"
                    >
                      + Cite
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'assets' && (
          <div className="space-y-2.5">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Project Figures &amp; PDFs ({assets.length})
            </div>
            {assets.length === 0 ? (
              <p className="text-[var(--text-muted)] leading-relaxed">
                Upload PDFs or figures in the <strong>Research Vault</strong> to insert figures or open PDFs side-by-side.
              </p>
            ) : (
              assets.map((asset) => (
                <div
                  key={asset.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 space-y-2"
                >
                  {asset.kind === 'image' && (
                    <img
                      src={asset.url}
                      alt={asset.name}
                      className="w-full h-24 object-cover rounded-lg border border-[var(--border-subtle)]"
                    />
                  )}
                  <div className="font-medium text-[var(--text-primary)] truncate">{asset.name}</div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                      {asset.kind}
                    </span>
                    {asset.kind === 'image' ? (
                      <button
                        onClick={() => onInsertFigure(asset)}
                        className="px-2 py-1 rounded-md text-[11px] font-medium bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors"
                      >
                        Insert Figure
                      </button>
                    ) : asset.kind === 'pdf' ? (
                      <button
                        onClick={() => onOpenPdf(asset)}
                        className="px-2 py-1 rounded-md text-[11px] font-medium bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors"
                      >
                        Read Split
                      </button>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'snapshots' && (
          <div className="space-y-3">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Version Snapshots
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onCreateSnapshot(snapshotLabel.trim() || `Draft checkpoint`);
                setSnapshotLabel('');
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={snapshotLabel}
                onChange={(e) => setSnapshotLabel(e.target.value)}
                placeholder="Checkpoint label..."
                className="flex-1 min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-lg bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)] transition-colors"
                title="Save Snapshot"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>

            {snapshots.length === 0 ? (
              <p className="text-[var(--text-muted)] leading-relaxed">
                Save named checkpoints of your manuscript before major edits.
              </p>
            ) : (
              <div className="space-y-2">
                {snapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[var(--text-primary)] truncate">{snap.label}</span>
                      <button
                        onClick={() => onRestoreSnapshot(snap.id)}
                        className="text-[11px] text-[var(--accent)] hover:underline shrink-0"
                      >
                        Restore
                      </button>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {new Date(snap.createdAt).toLocaleString()} · {snap.wordCount} words
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'settings' && (
          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Paper Preview Layout
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['single', 'two-column'] as DocumentLayout[]).map((layout) => (
                  <button
                    key={layout}
                    onClick={() => onUpdateDocument({ layout })}
                    className={`px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors ${
                      document.layout === layout
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {layout === 'single' ? 'Single Column' : 'Two Column'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Citation Style
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['ieee', 'apa', 'plain'] as CitationStyle[]).map((style) => (
                  <button
                    key={style}
                    onClick={() => onUpdateDocument({ citationStyle: style })}
                    className={`px-2 py-2 rounded-xl border text-xs uppercase font-medium transition-colors ${
                      document.citationStyle === style
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
