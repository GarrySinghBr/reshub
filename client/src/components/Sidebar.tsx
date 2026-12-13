import { useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Compass,
  FileCode2,
  FileText,
  FolderArchive,
  FolderOpen,
  Image as ImageIcon,
  ListTree,
  Moon,
  Paperclip,
  Plus,
  Search,
  Sun,
  Trash2,
} from 'lucide-react';
import type { Asset, DocumentRecord, ThemeMode, WorkspaceStatus } from '@shared/types';
import { DOCUMENT_TEMPLATES, type DocumentTemplate } from '@/lib/templates';
import { isPaperDocument, type OutlineItem } from '@/lib/outline';

export type WorkspaceSection = 'editor' | 'asset' | 'discover' | 'library' | 'vault';

interface SidebarProps {
  workspace: WorkspaceStatus;
  needsTrafficLightInset: boolean;
  onSwitchFolder: () => void;
  documents: DocumentRecord[];
  activeDocumentId: string | null;
  onSelectDocument: (docId: string) => void;
  onCreateDocument: (template: DocumentTemplate) => void;
  onDeleteDocument: (docId: string) => void;
  assets: Asset[];
  activeAssetId: string | null;
  onSelectAsset: (asset: Asset) => void;
  onUploadAssetForDocument: (docId: string, file: File) => void;
  outline: OutlineItem[];
  onJumpToOutline: (item: OutlineItem) => void;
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
  return homeMatch.length > 20 ? `…${homeMatch.slice(-18)}` : homeMatch;
}

export function Sidebar({
  workspace,
  needsTrafficLightInset,
  onSwitchFolder,
  documents,
  activeDocumentId,
  onSelectDocument,
  onCreateDocument,
  onDeleteDocument,
  assets,
  activeAssetId,
  onSelectAsset,
  onUploadAssetForDocument,
  outline,
  onJumpToOutline,
  activeSection,
  onSelectSection,
  counts,
  theme,
  onToggleTheme,
  onOpenCommandPalette,
}: SidebarProps) {
  const [templateMenuFor, setTemplateMenuFor] = useState<'papers' | 'notes' | null>(null);
  const [expandedPaperIds, setExpandedPaperIds] = useState<Record<string, boolean>>({});
  const [outlineOpen, setOutlineOpen] = useState(true);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetDocRef = useRef<string | null>(null);

  const isDesktop = typeof window !== 'undefined' && Boolean(window.reshubDesktop?.isElectron);

  const paperDocs = documents.filter((d) => isPaperDocument(d));
  const noteDocs = documents.filter((d) => !isPaperDocument(d));

  const paperTemplates = DOCUMENT_TEMPLATES.filter((t) => t.mode !== 'prose');
  const noteTemplates = DOCUMENT_TEMPLATES.filter((t) => t.mode === 'prose');

  function togglePaperExpanded(docId: string) {
    setExpandedPaperIds((prev) => ({ ...prev, [docId]: !prev[docId] }));
  }

  function triggerAttachForPaper(docId: string) {
    uploadTargetDocRef.current = docId;
    setExpandedPaperIds((prev) => ({ ...prev, [docId]: true }));
    uploadInputRef.current?.click();
  }

  function renderPaperRow(doc: DocumentRecord) {
    const isActive = activeSection === 'editor' && doc.id === activeDocumentId;
    const displayName = doc.filePath ? doc.filePath.split('/').pop() || doc.title : doc.title;
    const paperAssets = assets.filter((a) => a.documentId === doc.id);
    const hasAttachedSelected =
      activeSection === 'asset' && paperAssets.some((a) => a.id === activeAssetId);
    const isExpanded = Boolean(expandedPaperIds[doc.id]) || hasAttachedSelected;

    return (
      <div key={doc.id} className="space-y-0.5">
        <div
          onClick={() => {
            onSelectDocument(doc.id);
            onSelectSection('editor');
          }}
          className={`group relative flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg text-[12.5px] cursor-pointer transition-colors ${
            isActive
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-[var(--border-subtle)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          {isActive && (
            <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[var(--accent)]" />
          )}

          <span className="flex items-center gap-1.5 min-w-0">
            {paperAssets.length > 0 ? (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  togglePaperExpanded(doc.id);
                }}
                className="p-0.5 -ml-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
                title={isExpanded ? 'Collapse paper files' : 'Expand paper files'}
              >
                {isExpanded ? (
                  <ChevronDown className="w-3 h-3" />
                ) : (
                  <ChevronRight className="w-3 h-3" />
                )}
              </button>
            ) : (
              <span className="w-1 shrink-0" />
            )}
            <FileCode2
              className={`w-3.5 h-3.5 shrink-0 ${
                isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`}
            />
            <span className="truncate">{displayName}</span>
          </span>

          <div className="flex items-center gap-0.5 shrink-0">
            {paperAssets.length > 0 && (
              <span className="text-[10px] text-[var(--text-muted)] px-1 group-hover:hidden">
                {paperAssets.length}
              </span>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                triggerAttachForPaper(doc.id);
              }}
              className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-opacity"
              title="Attach figure or PDF to this paper"
            >
              <Paperclip className="w-3 h-3" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDeleteDocument(doc.id);
              }}
              className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-[var(--text-muted)] hover:text-red-400 transition-opacity"
              title="Delete paper"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Nested per-paper figures & PDFs */}
        {isExpanded && paperAssets.length > 0 && (
          <div className="ml-4 pl-2 border-l border-[var(--border-subtle)] space-y-0.5 py-0.5">
            {paperAssets.map((asset) => {
              const isSelected = activeSection === 'asset' && activeAssetId === asset.id;
              return (
                <button
                  key={asset.id}
                  onClick={() => onSelectAsset(asset)}
                  className={`relative w-full flex items-center gap-2 px-2 py-1 rounded-md text-[12px] transition-colors text-left ${
                    isSelected
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium ring-1 ring-[var(--border-subtle)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute left-0 top-1 bottom-1 w-[2px] rounded-full bg-[var(--accent)]" />
                  )}
                  {asset.kind === 'image' ? (
                    <ImageIcon
                      className={`w-3 h-3 shrink-0 ${
                        isSelected ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                      }`}
                    />
                  ) : (
                    <FileText
                      className={`w-3 h-3 shrink-0 ${
                        isSelected ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                      }`}
                    />
                  )}
                  <span className="truncate">{asset.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  function renderNoteRow(doc: DocumentRecord) {
    const isActive = activeSection === 'editor' && doc.id === activeDocumentId;
    const displayName = doc.filePath ? doc.filePath.split('/').pop() || doc.title : doc.title;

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
          <FileText
            className={`w-3.5 h-3.5 shrink-0 ${
              isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
            }`}
          />
          <span className="truncate">{displayName}</span>
        </span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDeleteDocument(doc.id);
          }}
          className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-[var(--text-muted)] hover:text-red-400 transition-opacity"
          title="Delete note"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
    );
  }

  return (
    <aside className="no-print w-[240px] shrink-0 h-full flex flex-col bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] select-none">
      {/* Hidden input for attaching figures/PDFs straight to a specific paper */}
      <input
        ref={uploadInputRef}
        type="file"
        className="hidden"
        accept=".pdf,image/*,.svg,.csv,.json,.bib"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const targetDocId = uploadTargetDocRef.current;
          if (file && targetDocId) {
            onUploadAssetForDocument(targetDocId, file);
          }
          e.target.value = '';
        }}
      />

      {/* Aligned 44px Top Header — drops traffic-light inset cleanly in macOS Fullscreen */}
      <div
        className={`desktop-drag h-11 shrink-0 px-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 transition-[padding] duration-150 ${
          needsTrafficLightInset ? 'pl-[74px]' : ''
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-5 h-5 rounded-md bg-[var(--primary-btn)] text-[var(--primary-btn-text)] flex items-center justify-center text-[10px] font-semibold tracking-tighter shrink-0">
            RH
          </span>
          <span className="text-[13px] font-semibold tracking-tight text-[var(--text-primary)] truncate">
            ResHub
          </span>
        </div>

        <button
          onClick={onOpenCommandPalette}
          className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors shrink-0"
          title="Command Palette (⌘K)"
        >
          <Search className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Upper File Tree: Papers (with per-paper attachments) & Notes */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2 py-3 space-y-4">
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
              paperDocs.map(renderPaperRow)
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
              noteDocs.map(renderNoteRow)
            )}
          </div>
        </div>
      </div>

      {/* Overleaf-Style Clickable File Outline Panel (Lower Left Sidebar) */}
      {activeSection === 'editor' && (
        <div className="shrink-0 border-t border-[var(--border-subtle)] flex flex-col max-h-[34%]">
          <button
            onClick={() => setOutlineOpen((v) => !v)}
            className="px-3 py-2 flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <ListTree className="w-3.5 h-3.5" />
              <span>File outline</span>
            </span>
            <span className="flex items-center gap-1">
              {outline.length > 0 && <span className="text-[10px] opacity-75">{outline.length}</span>}
              {outlineOpen ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </span>
          </button>

          {outlineOpen && (
            <div className="overflow-y-auto px-2 pb-2 space-y-0.5">
              {outline.length === 0 ? (
                <div className="px-2 py-1 text-[11px] text-[var(--text-muted)] opacity-75">
                  No sections yet
                </div>
              ) : (
                outline.map((item) => (
                  <button
                    key={`${item.index}-${item.text}`}
                    onClick={() => onJumpToOutline(item)}
                    className="w-full text-left flex items-baseline gap-1.5 py-1 pr-2 rounded-md text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                    style={{ paddingLeft: `${8 + (item.level - 1) * 12}px` }}
                    title={item.text}
                  >
                    {item.number && (
                      <span className="text-[10.5px] font-mono-code text-[var(--text-muted)] shrink-0">
                        {item.number}
                      </span>
                    )}
                    <span className="truncate">{item.text}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Quiet Bottom Switchers — Discover, Library & Vault */}
      <div className="px-2 py-2 border-t border-[var(--border-subtle)] space-y-0.5 text-[12.5px]">
        <button
          onClick={() => onSelectSection('discover')}
          className={`relative w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors ${
            activeSection === 'discover'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium ring-1 ring-[var(--border-subtle)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          {activeSection === 'discover' && (
            <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[var(--accent)]" />
          )}
          <span className="flex items-center gap-2">
            <Compass
              className={`w-3.5 h-3.5 ${
                activeSection === 'discover' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`}
            />
            <span>Discover</span>
          </span>
        </button>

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
            <BookOpen
              className={`w-3.5 h-3.5 ${
                activeSection === 'library' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`}
            />
            <span>Library</span>
          </span>
          {counts.references > 0 && (
            <span className="text-[11px] text-[var(--text-muted)]">{counts.references}</span>
          )}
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
            <FolderArchive
              className={`w-3.5 h-3.5 ${
                activeSection === 'vault' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`}
            />
            <span>Vault</span>
          </span>
          {counts.assets > 0 && (
            <span className="text-[11px] text-[var(--text-muted)]">{counts.assets}</span>
          )}
        </button>
      </div>

      {/* Minimal Path + Switch + Theme Footer */}
      <div className="px-3 py-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-1.5">
        <button
          onClick={() => {
            if (isDesktop && workspace.activePath) {
              window.reshubDesktop?.openDataFolder(workspace.activePath);
            } else {
              onSwitchFolder();
            }
          }}
          className="flex items-center gap-1.5 text-[11px] font-mono-code text-[var(--text-muted)] hover:text-[var(--text-primary)] truncate transition-colors min-w-0"
          title={workspace.activePath ? `${workspace.activePath} (click to reveal)` : 'Switch folder'}
        >
          <FolderOpen className="w-3 h-3 shrink-0" />
          <span className="truncate">{shortenPath(workspace.activePath)}</span>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={onSwitchFolder}
            className="px-1.5 py-0.5 rounded text-[10.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            title="Switch connected research folder"
          >
            Switch
          </button>
          <button
            onClick={onToggleTheme}
            className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            title={theme === 'light' ? 'Dark theme' : 'Light theme'}
          >
            {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </aside>
  );
}
