import { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Compass,
  FileCode2,
  FileText,
  FolderArchive,
  Moon,
  Plus,
  Search,
  Sparkles,
  StickyNote,
  Sun,
  Trash2,
} from 'lucide-react';
import type { DocumentRecord, Project, ThemeMode } from '@shared/types';
import { DOCUMENT_TEMPLATES, type DocumentTemplate } from '@/lib/templates';

export type WorkspaceSection = 'editor' | 'references' | 'discover' | 'vault' | 'notes';

interface SidebarProps {
  projects: Project[];
  activeProject: Project | null;
  onSelectProject: (projectId: string) => void;
  onOpenNewProject: () => void;
  onDeleteProject: (projectId: string) => void;
  documents: DocumentRecord[];
  activeDocumentId: string | null;
  onSelectDocument: (docId: string) => void;
  onCreateDocument: (template: DocumentTemplate) => void;
  onDeleteDocument: (docId: string) => void;
  activeSection: WorkspaceSection;
  onSelectSection: (section: WorkspaceSection) => void;
  counts: { references: number; assets: number; notes: number };
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenCommandPalette: () => void;
}

export function Sidebar({
  projects,
  activeProject,
  onSelectProject,
  onOpenNewProject,
  onDeleteProject,
  documents,
  activeDocumentId,
  onSelectDocument,
  onCreateDocument,
  onDeleteDocument,
  activeSection,
  onSelectSection,
  counts,
  theme,
  onToggleTheme,
  onOpenCommandPalette,
}: SidebarProps) {
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const isMacDesktop = typeof window !== 'undefined' && window.reshubDesktop?.platform === 'darwin';
  const isDesktop = typeof window !== 'undefined' && Boolean(window.reshubDesktop?.isElectron);

  const navItems: { id: WorkspaceSection; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'references', label: 'References', icon: <BookOpen className="w-4 h-4" />, badge: counts.references },
    { id: 'discover', label: 'Discover Papers', icon: <Compass className="w-4 h-4" /> },
    { id: 'vault', label: 'Research Vault', icon: <FolderArchive className="w-4 h-4" />, badge: counts.assets },
    { id: 'notes', label: 'Scratchpad Notes', icon: <StickyNote className="w-4 h-4" />, badge: counts.notes },
  ];

  function modeIcon(mode: DocumentRecord['mode']) {
    if (mode === 'latex') return <FileCode2 className="w-3.5 h-3.5 shrink-0 text-[var(--accent)]" />;
    if (mode === 'visual-latex') return <Sparkles className="w-3.5 h-3.5 shrink-0 text-[var(--accent)]" />;
    return <FileText className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />;
  }

  return (
    <aside className="no-print w-[244px] shrink-0 h-full flex flex-col bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] select-none">
      {/* Brand & Project Switcher */}
      <div
        className={`desktop-drag px-3.5 pb-2.5 border-b border-[var(--border-subtle)] ${
          isMacDesktop ? 'pt-9' : 'pt-3.5'
        }`}
      >
        <div className="flex items-center justify-between px-1 mb-2.5">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-md bg-[var(--primary-btn)] text-[var(--primary-btn-text)] flex items-center justify-center text-xs font-semibold">
              R
            </span>
            <span className="text-[14px] font-semibold tracking-tight text-[var(--text-primary)]">
              ResHub
            </span>
          </div>
          <button
            onClick={onOpenCommandPalette}
            className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] transition-colors"
            title="Command Palette (⌘K)"
          >
            <Search className="w-3 h-3" />
            <span>⌘K</span>
          </button>
        </div>

        <div className="relative">
          <button
            onClick={() => setProjectMenuOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors text-left"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: activeProject?.color ?? '#748FFC' }}
              />
              <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                {activeProject?.name ?? 'Select Project'}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          </button>

          {projectMenuOpen && (
            <div className="absolute left-0 right-0 mt-1.5 z-30 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] p-1.5 space-y-0.5">
              <div className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Research Projects
              </div>
              {projects.map((p) => (
                <div
                  key={p.id}
                  className={`group flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                    p.id === activeProject?.id
                      ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] font-medium'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }`}
                  onClick={() => {
                    onSelectProject(p.id);
                    setProjectMenuOpen(false);
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
                    <span className="truncate">{p.name}</span>
                  </div>
                  {projects.length > 1 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteProject(p.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded hover:text-red-500 transition-opacity"
                      title="Delete project"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
              <div className="pt-1 mt-1 border-t border-[var(--border-subtle)]">
                <button
                  onClick={() => {
                    setProjectMenuOpen(false);
                    onOpenNewProject();
                  }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Research Project</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Scrollable Nav */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {/* Documents section */}
        <div>
          <div className="flex items-center justify-between px-2 mb-1.5">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Manuscripts &amp; Docs
            </span>
            <div className="relative">
              <button
                onClick={() => setTemplateMenuOpen((v) => !v)}
                className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                title="New Document"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              {templateMenuOpen && (
                <div className="absolute right-0 mt-1 w-64 z-30 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] p-1.5 space-y-0.5">
                  <div className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    Choose Starter Template
                  </div>
                  {DOCUMENT_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      onClick={() => {
                        setTemplateMenuOpen(false);
                        onCreateDocument(tpl);
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--bg-hover)] transition-colors"
                    >
                      <div className="text-xs font-medium text-[var(--text-primary)]">{tpl.name}</div>
                      <div className="text-[11px] text-[var(--text-muted)] leading-snug mt-0.5">
                        {tpl.description}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-0.5">
            {documents.length === 0 ? (
              <button
                onClick={() => onCreateDocument(DOCUMENT_TEMPLATES[2])}
                className="w-full px-2.5 py-2 rounded-lg border border-dashed border-[var(--border-strong)] text-xs text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors text-left"
              >
                + Create your first paper
              </button>
            ) : (
              documents.map((doc) => {
                const isActive = activeSection === 'editor' && doc.id === activeDocumentId;
                return (
                  <div
                    key={doc.id}
                    onClick={() => {
                      onSelectDocument(doc.id);
                      onSelectSection('editor');
                    }}
                    className={`group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[13px] cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.04)] border border-[var(--border-subtle)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {modeIcon(doc.mode)}
                      <span className="truncate">{doc.title}</span>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteDocument(doc.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded text-[var(--text-muted)] hover:text-red-500 transition-opacity"
                      title="Delete document"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Research Tools section */}
        <div>
          <div className="px-2 mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Research Workspace
          </div>
          <div className="space-y-0.5">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectSection(item.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] transition-colors ${
                    isActive
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.04)] border border-[var(--border-subtle)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[var(--bg-hover)] text-[var(--text-secondary)]">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer Utility Strip */}
      <div className="px-3 py-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between">
        {isDesktop ? (
          <button
            onClick={() => window.reshubDesktop?.openDataFolder()}
            className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            title="Reveal local SQLite & Vault files in Finder"
          >
            Local Vault ↗
          </button>
        ) : (
          <span className="text-[11px] text-[var(--text-muted)]">
            Local SQLite Vault
          </span>
        )}
        <button
          onClick={onToggleTheme}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
          title={theme === 'light' ? 'Switch to Graphite Dark' : 'Switch to Parchment Light'}
        >
          {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          <span>{theme === 'light' ? 'Dark' : 'Light'}</span>
        </button>
      </div>
    </aside>
  );
}
