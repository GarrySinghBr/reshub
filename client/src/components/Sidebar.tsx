import { useState } from 'react';
import {
  BookOpen,
  FileCode2,
  FileText,
  FolderArchive,
  FolderOpen,
  Image as ImageIcon,
  Moon,
  Plus,
  Search,
  Sun,
  Trash2,
} from 'lucide-react';
import type { Asset, DocumentRecord, ThemeMode, WorkspaceStatus } from '@shared/types';
import { DOCUMENT_TEMPLATES, type DocumentTemplate } from '@/lib/templates';

export type WorkspaceSection = 'editor' | 'asset' | 'library' | 'vault';

interface SidebarProps {
  workspace: WorkspaceStatus;
  onSwitchFolder: () => void;
  documents: DocumentRecord[];
  activeDocumentId: string | null;
  onSelectDocument: (docId: string) => void;
  onCreateDocument: (template: DocumentTemplate) => void;
  onDeleteDocument: (docId: string) => void;
  assets: Asset[];
  activeAssetId: string | null;
  onSelectAsset: (asset: Asset) => void;
  activeSection: WorkspaceSection;
  onSelectSection: (section: WorkspaceSection) => void;
  counts: { references: number; assets: number };
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenCommandPalette: () => void;
}

function shortenPath(p: string | null): string {
  if (!p) return 'Local folder';
  const homeMatch = p.replace(/^\/Users\/[^/]+/, '~');
  return homeMatch.length > 24 ? `…${homeMatch.slice(-22)}` : homeMatch;
}

export function Sidebar({
  workspace,
  onSwitchFolder,
  documents,
  activeDocumentId,
  onSelectDocument,
  onCreateDocument,
  onDeleteDocument,
  assets,
  activeAssetId,
  onSelectAsset,
  activeSection,
  onSelectSection,
  counts,
  theme,
  onToggleTheme,
  onOpenCommandPalette,
}: SidebarProps) {
  const [templateMenuFor, setTemplateMenuFor] = useState<'papers' | 'notes' | null>(null);
  const isMacDesktop = typeof window !== 'undefined' && window.reshubDesktop?.platform === 'darwin';
  const isDesktop = typeof window !== 'undefined' && Boolean(window.reshubDesktop?.isElectron);

  const paperDocs = documents.filter((d) => d.mode !== 'prose' || d.filePath?.startsWith('papers/'));
  const noteDocs = documents.filter((d) => !paperDocs.some((p) => p.id === d.id));

  const paperTemplates = DOCUMENT_TEMPLATES.filter((t) => t.mode !== 'prose');
  const noteTemplates = DOCUMENT_TEMPLATES.filter((t) => t.mode === 'prose');

  function renderDocRow(doc: DocumentRecord) {
    const isActive = activeSection === 'editor' && doc.id === activeDocumentId;
    const displayName = doc.filePath
      ? doc.filePath.split('/').pop() || doc.title
      : doc.title;

    return (
      <div
        key={doc.id}
        onClick={() => {
          onSelectDocument(doc.id);
          onSelectSection('editor');
        }}
        className={`group relative flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] cursor-pointer transition-colors ${
          isActive
            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-[var(--border-subtle)]'
            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
        }`}
      >
        {isActive && (
          <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[var(--accent)]" />
        )}
        <span className="flex items-center gap-2 min-w-0">
          {doc.mode === 'prose' ? (
            <FileText className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`} />
          ) : (
            <FileCode2 className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`} />
          )}
          <span className="truncate">{displayName}</span>
        </span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDeleteDocument(doc.id);
          }}
          className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-[var(--text-muted)] hover:text-red-400 transition-opacity"
          title="Delete file"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
    );
  }

  return (
    <aside className="no-print w-[240px] shrink-0 h-full flex flex-col bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] select-none">
      {/* Aligned 44px Top Header matching TopBar height seamlessly */}
      <div
        className={`desktop-drag h-11 shrink-0 px-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-1.5 ${
          isMacDesktop ? 'pl-[76px]' : ''
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {!isMacDesktop && (
            <span className="w-5 h-5 rounded-md bg-[var(--primary-btn)] text-[var(--primary-btn-text)] flex items-center justify-center text-[10px] font-semibold tracking-tighter shrink-0">
              RH
            </span>
          )}
          <span className="text-xs font-semibold tracking-tight text-[var(--text-primary)] truncate">
            {workspace.name || 'ResHub'}
          </span>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            onClick={onSwitchFolder}
            className="px-1.5 py-1 rounded-md text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            title="Switch connected research folder"
          >
            Switch
          </button>
          <button
            onClick={onOpenCommandPalette}
            className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            title="Command Palette (⌘K)"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Real Folder File Tree */}
      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-4">
        {/* papers/ */}
        <div>
          <div className="flex items-center justify-between px-2 mb-1 relative">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">papers/</span>
            <button
              onClick={() => setTemplateMenuFor(templateMenuFor === 'papers' ? null : 'papers')}
              className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
              title="New LaTeX Paper"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>

            {templateMenuFor === 'papers' && (
              <div className="absolute left-2 right-0 top-6 z-30 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] p-1 space-y-0.5">
                {paperTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    onClick={() => {
                      setTemplateMenuFor(null);
                      onCreateDocument(tpl);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <div className="text-xs font-medium text-[var(--text-primary)]">{tpl.name}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="space-y-0.5">
            {paperDocs.length === 0 ? (
              <button
                onClick={() => onCreateDocument(paperTemplates[0])}
                className="w-full px-2.5 py-1.5 rounded-lg text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-left transition-colors"
              >
                + New .tex paper
              </button>
            ) : (
              paperDocs.map(renderDocRow)
            )}
          </div>
        </div>

        {/* notes/ */}
        <div>
          <div className="flex items-center justify-between px-2 mb-1 relative">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">notes/</span>
            <button
              onClick={() => setTemplateMenuFor(templateMenuFor === 'notes' ? null : 'notes')}
              className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
              title="New Markdown Note"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>

            {templateMenuFor === 'notes' && (
              <div className="absolute left-2 right-0 top-6 z-30 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] p-1 space-y-0.5">
                {noteTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    onClick={() => {
                      setTemplateMenuFor(null);
                      onCreateDocument(tpl);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <div className="text-xs font-medium text-[var(--text-primary)]">{tpl.name}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="space-y-0.5">
            {noteDocs.length === 0 ? (
              <button
                onClick={() => onCreateDocument(noteTemplates[0])}
                className="w-full px-2.5 py-1.5 rounded-lg text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-left transition-colors"
              >
                + New .md note
              </button>
            ) : (
              noteDocs.map(renderDocRow)
            )}
          </div>
        </div>

        {/* files/ (figures & pdfs) */}
        <div>
          <div className="flex items-center justify-between px-2 mb-1">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">files/</span>
            <button
              onClick={() => onSelectSection('vault')}
              className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
              title="Upload files to Vault"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-0.5">
            {assets.slice(0, 8).map((asset) => {
              const isSelected = activeSection === 'asset' && activeAssetId === asset.id;
              return (
                <button
                  key={asset.id}
                  onClick={() => onSelectAsset(asset)}
                  className={`relative w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] transition-colors text-left ${
                    isSelected
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-[var(--border-subtle)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[var(--accent)]" />
                  )}
                  {asset.kind === 'image' ? (
                    <ImageIcon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`} />
                  ) : (
                    <FileText className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`} />
                  )}
                  <span className="truncate">{asset.name}</span>
                </button>
              );
            })}
            {assets.length === 0 && (
              <button
                onClick={() => onSelectSection('vault')}
                className="w-full px-2.5 py-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] text-left"
              >
                Drop PDFs or figures…
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Quiet Bottom Switchers — Library & Vault only (no redundant Scratchpad!) */}
      <div className="px-2 py-2 border-t border-[var(--border-subtle)] space-y-0.5 text-[12.5px]">
        <button
          onClick={() => onSelectSection('library')}
          className={`relative w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors ${
            activeSection === 'library'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium ring-1 ring-[var(--border-subtle)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          {activeSection === 'library' && (
            <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[var(--accent)]" />
          )}
          <span className="flex items-center gap-2">
            <BookOpen className={`w-3.5 h-3.5 ${activeSection === 'library' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`} />
            <span>Library &amp; Discover</span>
          </span>
          {counts.references > 0 && <span className="text-[11px] text-[var(--text-muted)]">{counts.references}</span>}
        </button>

        <button
          onClick={() => onSelectSection('vault')}
          className={`relative w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors ${
            activeSection === 'vault'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium ring-1 ring-[var(--border-subtle)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          {activeSection === 'vault' && (
            <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[var(--accent)]" />
          )}
          <span className="flex items-center gap-2">
            <FolderArchive className={`w-3.5 h-3.5 ${activeSection === 'vault' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`} />
            <span>Vault</span>
          </span>
          {counts.assets > 0 && <span className="text-[11px] text-[var(--text-muted)]">{counts.assets}</span>}
        </button>
      </div>

      {/* Minimal Path + Theme Footer */}
      <div className="px-3 py-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
        <button
          onClick={() => {
            if (isDesktop && workspace.activePath) {
              window.reshubDesktop?.openDataFolder(workspace.activePath);
            } else {
              onSwitchFolder();
            }
          }}
          className="flex items-center gap-1.5 text-[11px] font-mono-code text-[var(--text-muted)] hover:text-[var(--text-primary)] truncate transition-colors"
          title={workspace.activePath || 'Switch folder'}
        >
          <FolderOpen className="w-3 h-3 shrink-0" />
          <span className="truncate">{shortenPath(workspace.activePath)}</span>
        </button>

        <button
          onClick={onToggleTheme}
          className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors shrink-0"
          title={theme === 'light' ? 'Dark theme' : 'Light theme'}
        >
          {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
        </button>
      </div>
    </aside>
  );
}
