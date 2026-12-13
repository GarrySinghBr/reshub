import {
  Columns2,
  Download,
  Loader2,
  Maximize2,
  Minimize2,
  PanelLeft,
  PanelRight,
} from 'lucide-react';
import type { Asset, DocumentRecord, EditorMode } from '@shared/types';
import type { WorkspaceSection } from './Sidebar';

interface TopBarProps {
  activeSection: WorkspaceSection;
  activeDocument: DocumentRecord | null;
  activeAsset: Asset | null;
  onChangeTitle: (title: string) => void;
  onChangeMode: (mode: EditorMode) => void;
  saveState: 'saved' | 'saving' | 'idle';
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  zenMode: boolean;
  onToggleZen: () => void;
  pdfSplitOpen: boolean;
  onTogglePdfSplit: () => void;
  onOpenExport: () => void;
}

const SECTION_LABELS: Record<WorkspaceSection, string> = {
  editor: 'Editor',
  asset: 'File',
  library: 'references.bib',
  vault: 'Vault',
};

export function TopBar({
  activeSection,
  activeDocument,
  activeAsset,
  onChangeTitle,
  onChangeMode,
  saveState,
  sidebarOpen,
  onToggleSidebar,
  inspectorOpen,
  onToggleInspector,
  zenMode,
  onToggleZen,
  pdfSplitOpen,
  onTogglePdfSplit,
  onOpenExport,
}: TopBarProps) {
  const isMacDesktop = typeof window !== 'undefined' && window.reshubDesktop?.platform === 'darwin';

  const modes: { id: EditorMode; label: string }[] = [
    { id: 'prose', label: 'Prose' },
    { id: 'visual-latex', label: 'Write' },
    { id: 'latex', label: 'LaTeX' },
  ];

  const folderPrefix = activeDocument?.filePath?.includes('/')
    ? activeDocument.filePath.split('/')[0]
    : activeDocument?.mode === 'prose'
      ? 'notes'
      : 'papers';

  return (
    <header
      className={`no-print desktop-drag h-11 shrink-0 px-3 flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] ${
        isMacDesktop && !sidebarOpen ? 'pl-20' : ''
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
              className="bg-transparent text-[13px] font-medium text-[var(--text-primary)] focus:outline-none focus:bg-[var(--bg-surface)] px-1.5 py-0.5 rounded-md truncate max-w-[220px] md:max-w-[300px]"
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

      {/* Center: Quiet Mode Switcher */}
      {activeSection === 'editor' && activeDocument && (
        <div className="inline-flex items-center p-0.5 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)]">
          {modes.map((m) => {
            const active = activeDocument.mode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => onChangeMode(m.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Right: Quiet Controls */}
      <div className="flex items-center justify-end gap-1 flex-1">
        {activeSection === 'editor' && activeDocument && (
          <>
            {saveState === 'saving' && (
              <Loader2 className="w-3 h-3 animate-spin text-[var(--text-muted)] mr-1" />
            )}

            <button
              onClick={onTogglePdfSplit}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-colors ${
                pdfSplitOpen
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
              title="Split PDF Reader"
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">PDF</span>
            </button>

            <button
              onClick={onOpenExport}
              className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
              title="Export (.tex, .bib, .md, PDF)"
            >
              <Download className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={onToggleInspector}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-colors ${
                inspectorOpen
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
              title="Toggle Outline & Citations Inspector"
            >
              <PanelRight className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Outline</span>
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
