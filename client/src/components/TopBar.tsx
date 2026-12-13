import {
  Check,
  Columns2,
  Download,
  FileCode2,
  FileText,
  Loader2,
  Maximize2,
  Minimize2,
  PanelLeft,
  PanelRight,
  Sparkles,
} from 'lucide-react';
import type { DocumentRecord, EditorMode } from '@shared/types';
import type { WorkspaceSection } from './Sidebar';

interface TopBarProps {
  projectName: string;
  activeSection: WorkspaceSection;
  activeDocument: DocumentRecord | null;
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
  references: 'Reference Library',
  discover: 'Discover Papers',
  vault: 'Research Vault',
  notes: 'Scratchpad Notes',
};

export function TopBar({
  projectName,
  activeSection,
  activeDocument,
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
  const modes: { id: EditorMode; label: string; icon: React.ReactNode }[] = [
    { id: 'prose', label: 'Prose', icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'visual-latex', label: 'Visual LaTeX', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'latex', label: 'LaTeX', icon: <FileCode2 className="w-3.5 h-3.5" /> },
  ];

  const isMacDesktop = typeof window !== 'undefined' && window.reshubDesktop?.platform === 'darwin';

  return (
    <header
      className={`no-print desktop-drag h-12 shrink-0 px-3 flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 backdrop-blur-sm ${
        isMacDesktop && !sidebarOpen ? 'pl-20' : ''
      }`}
    >
      {/* Left: Sidebar toggle & Document Title */}
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <button
          onClick={onToggleSidebar}
          className={`p-1.5 rounded-lg transition-colors ${
            sidebarOpen
              ? 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              : 'text-[var(--accent)] bg-[var(--accent-soft)]'
          }`}
          title="Toggle Sidebar"
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1.5 min-w-0 text-xs">
          <span className="text-[var(--text-muted)] truncate max-w-[140px] hidden sm:inline">
            {projectName}
          </span>
          <span className="text-[var(--border-strong)] hidden sm:inline">/</span>
          {activeSection === 'editor' && activeDocument ? (
            <input
              type="text"
              value={activeDocument.title}
              onChange={(e) => onChangeTitle(e.target.value)}
              className="bg-transparent text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:bg-[var(--bg-surface)] px-1.5 py-0.5 rounded-md truncate max-w-[240px] md:max-w-[320px] border border-transparent focus:border-[var(--border-subtle)]"
              aria-label="Document title"
            />
          ) : (
            <span className="text-sm font-medium text-[var(--text-primary)]">
              {SECTION_LABELS[activeSection]}
            </span>
          )}
        </div>
      </div>

      {/* Center: Mode Switcher Pill (only in Editor view) */}
      {activeSection === 'editor' && activeDocument && (
        <div className="flex items-center p-0.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)]">
          {modes.map((m) => {
            const active = activeDocument.mode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => onChangeMode(m.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[10px] text-xs font-medium transition-all ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className={active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}>
                  {m.icon}
                </span>
                <span className="hidden md:inline">{m.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Right: Status & View Controls */}
      <div className="flex items-center justify-end gap-1.5 flex-1">
        {activeSection === 'editor' && activeDocument && (
          <>
            <span className="hidden lg:flex items-center gap-1 text-[11px] text-[var(--text-muted)] mr-1.5">
              {saveState === 'saving' ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Saving
                </>
              ) : saveState === 'saved' ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  Saved
                </>
              ) : null}
            </span>

            <button
              onClick={onTogglePdfSplit}
              className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs transition-colors ${
                pdfSplitOpen
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
              title="Side-by-side PDF Reader"
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">PDF Split</span>
            </button>

            <button
              onClick={onOpenExport}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] transition-colors"
              title="Export .tex, .bib, .md or Print PDF"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
          </>
        )}

        <button
          onClick={onToggleZen}
          className={`p-1.5 rounded-lg transition-colors ${
            zenMode
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
          }`}
          title="Zen Focus Mode (⌘\)"
        >
          {zenMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        {activeSection === 'editor' && (
          <button
            onClick={onToggleInspector}
            className={`p-1.5 rounded-lg transition-colors ${
              inspectorOpen
                ? 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)]'
            }`}
            title="Toggle Inspector"
          >
            <PanelRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </header>
  );
}
