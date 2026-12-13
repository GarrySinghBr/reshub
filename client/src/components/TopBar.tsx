import { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Download,
  Maximize2,
  Minimize2,
  PanelLeft,
  Plus,
} from 'lucide-react';
import type { Asset, DocumentRecord, DocumentSnapshot } from '@shared/types';
import type { WorkspaceSection } from './Sidebar';

interface TopBarProps {
  activeSection: WorkspaceSection;
  activeDocument: DocumentRecord | null;
  activeAsset: Asset | null;
  snapshots: DocumentSnapshot[];
  onCreateSnapshot: (label: string) => void;
  onRestoreSnapshot: (snapshotId: string) => void;
  onChangeTitle: (title: string) => void;
  needsTrafficLightInset: boolean;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  zenMode: boolean;
  onToggleZen: () => void;
  onOpenExport: () => void;
}

const SECTION_LABELS: Record<WorkspaceSection, string> = {
  editor: 'Editor',
  asset: 'File',
  discover: 'Discover',
  library: 'references.bib',
  vault: 'Vault',
};

export function TopBar({
  activeSection,
  activeDocument,
  activeAsset,
  snapshots,
  onCreateSnapshot,
  onRestoreSnapshot,
  onChangeTitle,
  needsTrafficLightInset,
  sidebarOpen,
  onToggleSidebar,
  zenMode,
  onToggleZen,
  onOpenExport,
}: TopBarProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const historyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (historyRef.current && !historyRef.current.contains(e.target as Node)) {
        setHistoryOpen(false);
      }
    }
    if (historyOpen) {
      window.addEventListener('mousedown', handleOutside);
      return () => window.removeEventListener('mousedown', handleOutside);
    }
  }, [historyOpen]);

  const folderPrefix = activeDocument?.filePath?.includes('/')
    ? activeDocument.filePath.split('/')[0]
    : activeDocument?.mode === 'prose'
      ? 'notes'
      : 'papers';

  return (
    <header
      className={`no-print desktop-drag h-11 shrink-0 px-3 flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] transition-[padding] duration-150 ${
        needsTrafficLightInset && !sidebarOpen ? 'pl-20' : ''
      }`}
    >
      {/* Left: Sidebar toggle + Clean Breadcrumb */}
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <button
          onClick={onToggleSidebar}
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
          title="Toggle Sidebar"
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        {activeSection === 'editor' && activeDocument ? (
          <div className="flex items-center gap-1.5 min-w-0 text-xs">
            <span className="text-[var(--text-muted)] hidden sm:inline">{folderPrefix}</span>
            <span className="text-[var(--text-muted)] opacity-50 hidden sm:inline">/</span>
            <input
              type="text"
              value={activeDocument.title}
              onChange={(e) => onChangeTitle(e.target.value)}
              className="bg-transparent text-[13px] font-medium text-[var(--text-primary)] focus:outline-none focus:bg-[var(--bg-surface)] px-1.5 py-0.5 rounded-md truncate max-w-[260px] md:max-w-[380px]"
              aria-label="Document title"
            />
          </div>
        ) : activeSection === 'asset' && activeAsset ? (
          <div className="flex items-center gap-1.5 min-w-0 text-xs">
            <span className="text-[var(--text-muted)] hidden sm:inline">
              {activeAsset.kind === 'pdf' ? 'pdfs' : 'figures'}
            </span>
            <span className="text-[var(--text-muted)] opacity-50 hidden sm:inline">/</span>
            <span className="text-[13px] font-medium text-[var(--text-primary)] truncate">
              {activeAsset.name}
            </span>
          </div>
        ) : (
          <span className="text-[13px] font-medium text-[var(--text-primary)]">
            {SECTION_LABELS[activeSection]}
          </span>
        )}
      </div>

      {/* Right: Quiet Overleaf-style Controls (History, Export, Focus) */}
      <div className="flex items-center justify-end gap-1 shrink-0">
        {activeSection === 'editor' && activeDocument && (
          <>
            {/* History / Snapshots Popover */}
            <div ref={historyRef} className="relative">
              <button
                onClick={() => setHistoryOpen((v) => !v)}
                className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-xs transition-colors ${
                  historyOpen
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
                title="Version Snapshots"
              >
                <Clock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">History</span>
              </button>

              {historyOpen && (
                <div className="absolute right-0 top-9 z-50 w-72 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] p-3 space-y-3">
                  <div className="text-[11px] font-medium text-[var(--text-muted)]">
                    Version Snapshots
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onCreateSnapshot(snapshotLabel.trim() || 'Draft checkpoint');
                      setSnapshotLabel('');
                    }}
                    className="flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={snapshotLabel}
                      onChange={(e) => setSnapshotLabel(e.target.value)}
                      placeholder="Checkpoint label…"
                      className="flex-1 min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)] transition-colors"
                      title="Save Snapshot"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </form>

                  <div className="max-h-56 overflow-y-auto space-y-1.5">
                    {snapshots.length === 0 ? (
                      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                        Save named checkpoints before major edits.
                      </p>
                    ) : (
                      snapshots.map((snap) => (
                        <div
                          key={snap.id}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                              {snap.label}
                            </span>
                            <button
                              onClick={() => {
                                onRestoreSnapshot(snap.id);
                                setHistoryOpen(false);
                              }}
                              className="text-[11px] text-[var(--accent)] hover:underline shrink-0"
                            >
                              Restore
                            </button>
                          </div>
                          <div className="text-[10.5px] text-[var(--text-muted)]">
                            {new Date(snap.createdAt).toLocaleString()} · {snap.wordCount} words
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={onOpenExport}
              className="flex items-center gap-1.5 px-2 py-1 rounded-md text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
              title="Export (.tex, .bib, .md, PDF)"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
          </>
        )}

        <button
          onClick={onToggleZen}
          className={`p-1.5 rounded-md transition-colors ${
            zenMode
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
          }`}
          title="Zen Focus Mode (⌘\)"
        >
          {zenMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    </header>
  );
}
