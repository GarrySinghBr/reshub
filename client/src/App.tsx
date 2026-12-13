import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type {
  Asset,
  DiscoveredPaper,
  DocumentRecord,
  DocumentSnapshot,
  EditorMode,
  Project,
  Reference,
  ResearchNote,
  ThemeMode,
  WorkspaceStatus,
} from '@shared/types';
import { api } from '@/lib/api';
import { countWords } from '@/lib/wordCount';
import { DOCUMENT_TEMPLATES, type DocumentTemplate } from '@/lib/templates';
import { Sidebar, type WorkspaceSection } from '@/components/Sidebar';
import { TopBar } from '@/components/TopBar';
import { Inspector } from '@/components/Inspector';
import { NewProjectModal } from '@/components/NewProjectModal';
import type { ProseEditorHandle } from '@/components/ProseEditor';
import type { LatexEditorHandle } from '@/components/LatexEditor';
import type { RelatedSeed } from '@/components/PaperDiscovery';
import { PdfSplitPane } from '@/components/PdfSplitPane';
import { AssetPreviewPane } from '@/components/AssetPreviewPane';
import { SplitPane } from '@/components/SplitPane';
import { CommandPalette } from '@/components/CommandPalette';
import { ExportModal } from '@/components/ExportModal';
import { ConnectFolderScreen } from '@/components/ConnectFolderScreen';
import { convertProseHtmlToLatex } from '@/lib/proseToLatex';

const ProseEditor = lazy(() =>
  import('@/components/ProseEditor').then((m) => ({ default: m.ProseEditor }))
);
const LatexEditor = lazy(() =>
  import('@/components/LatexEditor').then((m) => ({ default: m.LatexEditor }))
);
const VisualLatexEditor = lazy(() =>
  import('@/components/VisualLatexEditor').then((m) => ({ default: m.VisualLatexEditor }))
);
const UnifiedLibrary = lazy(() =>
  import('@/components/UnifiedLibrary').then((m) => ({ default: m.UnifiedLibrary }))
);
const ResearchVault = lazy(() =>
  import('@/components/ResearchVault').then((m) => ({ default: m.ResearchVault }))
);

function ViewFallback() {
  return (
    <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
      Loading view…
    </div>
  );
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('reshub-theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  const [workspace, setWorkspace] = useState<WorkspaceStatus | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);
  const [references, setReferences] = useState<Reference[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [notes, setNotes] = useState<ResearchNote[]>([]);
  const [snapshots, setSnapshots] = useState<DocumentSnapshot[]>([]);

  const [activeSection, setActiveSection] = useState<WorkspaceSection>('editor');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [pdfSplitOpen, setPdfSplitOpen] = useState(false);
  const [activePdfId, setActivePdfId] = useState<string | null>(null);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [newProjectModalOpen, setNewProjectModalOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [discoverSeed, setDiscoverSeed] = useState<RelatedSeed | null>(null);
  const [discoverDraftText, setDiscoverDraftText] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const saveTimerRef = useRef<number | null>(null);
  const proseEditorRef = useRef<ProseEditorHandle | null>(null);
  const latexEditorRef = useRef<LatexEditorHandle | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('reshub-theme', theme);
  }, [theme]);

  // Global keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        setZenMode((z) => !z);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Native desktop menu bar bridge
  useEffect(() => {
    const bridge = window.reshubDesktop;
    if (!bridge?.onMenuAction) return;
    return bridge.onMenuAction((action) => {
      if (action === 'switch-folder') {
        api.workspace.disconnect().then((status) => {
          setWorkspace(status);
          setProjects([]);
          setActiveProjectId(null);
          setDocuments([]);
          setActiveDocumentId(null);
        });
      } else if (action === 'new-project') setNewProjectModalOpen(true);
      else if (action === 'export') setExportOpen(true);
      else if (action === 'command-palette') setCommandOpen((o) => !o);
      else if (action === 'toggle-zen') setZenMode((z) => !z);
      else if (action === 'toggle-theme') setTheme((t) => (t === 'light' ? 'dark' : 'light'));
    });
  }, []);

  const loadWorkspaceProjects = useCallback(async () => {
    let list = await api.projects.list();
    if (list.length === 0) {
      const created = await api.projects.create({
        name: 'Research',
        description: 'Connected local research workspace.',
        color: '#748FFC',
      });
      list = [created];
    }
    setProjects(list);
    setActiveProjectId(list[0].id);
  }, []);

  // Check connected folder on boot
  useEffect(() => {
    async function boot() {
      try {
        const ws = await api.workspace.status();
        setWorkspace(ws);
        if (ws.connected) {
          await loadWorkspaceProjects();
        }
      } finally {
        setLoading(false);
      }
    }
    boot();
  }, [loadWorkspaceProjects]);

  // Load project documents & references when activeProjectId changes
  const refreshReferences = useCallback(async (projectId: string) => {
    const refs = await api.references.list(projectId);
    setReferences(refs);
  }, []);

  const refreshAssets = useCallback(async (projectId: string) => {
    const list = await api.assets.list(projectId);
    setAssets(list);
  }, []);

  const refreshNotes = useCallback(async (projectId: string) => {
    const list = await api.notes.list(projectId);
    setNotes(list);
  }, []);

  const refreshSnapshots = useCallback(async (documentId: string) => {
    const list = await api.snapshots.list(documentId);
    setSnapshots(list);
  }, []);

  useEffect(() => {
    if (!activeProjectId) return;
    let cancelled = false;
    async function loadProjectData() {
      const [docs, refs, projectAssets, projectNotes] = await Promise.all([
        api.documents.list(activeProjectId!),
        api.references.list(activeProjectId!),
        api.assets.list(activeProjectId!),
        api.notes.list(activeProjectId!),
      ]);
      if (cancelled) return;
      setReferences(refs);
      setAssets(projectAssets);
      setNotes(projectNotes);
      const firstPdf = projectAssets.find((a) => a.kind === 'pdf');
      setActivePdfId((prev) =>
        prev && projectAssets.some((a) => a.id === prev) ? prev : firstPdf?.id ?? null
      );
      if (docs.length === 0) {
        const tpl = DOCUMENT_TEMPLATES[2];
        const created = await api.documents.create({
          projectId: activeProjectId!,
          title: 'Untitled Research Paper',
          mode: tpl.mode,
          layout: tpl.layout,
          proseContent: tpl.proseContent,
          latexContent: tpl.latexContent,
          wordCount: countWords(tpl.latexContent),
        });
        if (!cancelled) {
          setDocuments([created]);
          setActiveDocumentId(created.id);
        }
      } else {
        setDocuments(docs);
        setActiveDocumentId((prev) => (prev && docs.some((d) => d.id === prev) ? prev : docs[0].id));
      }
    }
    loadProjectData();
    return () => {
      cancelled = true;
    };
  }, [activeProjectId]);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? null;
  const activeDocument = documents.find((d) => d.id === activeDocumentId) ?? null;

  useEffect(() => {
    if (!activeDocumentId) {
      setSnapshots([]);
      return;
    }
    refreshSnapshots(activeDocumentId).catch(() => setSnapshots([]));
  }, [activeDocumentId, refreshSnapshots]);

  const scheduleDocumentPatch = useCallback((docId: string, patch: Partial<DocumentRecord>) => {
    setDocuments((prev) => prev.map((d) => (d.id === docId ? { ...d, ...patch } : d)));
    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await api.documents.update(docId, patch);
        setSaveState('saved');
      } catch {
        setSaveState('idle');
      }
    }, 450);
  }, []);

  async function handleCreateProject(data: {
    name: string;
    description: string;
    color: string;
    template: string;
  }) {
    const created = await api.projects.create(data);
    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(created.id);
    setActiveSection('editor');
    showToast(`Created "${created.name}" with starter templates`);
  }

  async function handleDeleteProject(projectId: string) {
    await api.projects.delete(projectId);
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== projectId);
      if (activeProjectId === projectId) {
        setActiveProjectId(next[0]?.id ?? null);
      }
      return next;
    });
  }

  async function handleCreateDocument(tpl: DocumentTemplate) {
    if (!activeProjectId) return;
    const contentForWords = tpl.mode === 'prose' ? tpl.proseContent : tpl.latexContent;
    const created = await api.documents.create({
      projectId: activeProjectId,
      title: tpl.name,
      mode: tpl.mode,
      layout: tpl.layout,
      proseContent: tpl.proseContent,
      latexContent: tpl.latexContent,
      wordCount: countWords(contentForWords),
    });
    setDocuments((prev) => [created, ...prev]);
    setActiveDocumentId(created.id);
    setActiveSection('editor');
  }

  async function handleDeleteDocument(docId: string) {
    await api.documents.delete(docId);
    setDocuments((prev) => {
      const next = prev.filter((d) => d.id !== docId);
      if (activeDocumentId === docId) {
        setActiveDocumentId(next[0]?.id ?? null);
      }
      return next;
    });
  }

  async function handleSaveDiscoveredPaper(paper: DiscoveredPaper): Promise<Reference> {
    if (!activeProjectId) throw new Error('No active project');
    const existing = references.find((r) => r.title.toLowerCase().trim() === paper.title.toLowerCase().trim());
    if (existing) return existing;
    const created = await api.references.create({
      projectId: activeProjectId,
      title: paper.title,
      authors: paper.authors,
      year: paper.year,
      venue: paper.venue,
      doi: paper.doi || '',
      arxivId: paper.arxivId || '',
      url: paper.url,
      pdfUrl: paper.pdfUrl,
      abstract: paper.abstract,
      openAlexId: paper.openAlexId || '',
      citationCount: paper.citationCount,
      tags: paper.topics,
    });
    await refreshReferences(activeProjectId);
    return created;
  }

  function handleTriggerDraftDiscovery(text: string) {
    setDiscoverSeed(null);
    setDiscoverDraftText(text);
    setActiveSection('library');
  }

  function handleOpenPdfSplit(asset: Asset) {
    setActivePdfId(asset.id);
    setPdfSplitOpen(true);
    setInspectorOpen(false);
    setActiveSection('editor');
  }

  function handleSelectAssetFromTree(asset: Asset) {
    setSelectedAssetId(asset.id);
    if (asset.kind === 'pdf') setActivePdfId(asset.id);
    setActiveSection('asset');
  }

  function handleInsertFigure(asset: Asset) {
    if (!activeDocument) return;
    setActiveSection('editor');
    if (activeDocument.mode === 'prose') {
      proseEditorRef.current?.insertHtml(`<p><img src="${asset.url}" alt="${asset.name}" /></p>`);
    } else {
      const labelSlug = asset.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24) || 'figure';
      const snippet = `\n\\begin{figure}\n  \\includegraphics[width=0.8\\textwidth]{${asset.url}}\n  \\caption{${asset.name}}\n  \\label{fig:${labelSlug}}\n\\end{figure}\n`;
      if (activeDocument.mode === 'latex' && latexEditorRef.current) {
        latexEditorRef.current.insertAtCursor(snippet);
      } else {
        const updated = `${activeDocument.latexContent.trimEnd()}\n${snippet}`;
        scheduleDocumentPatch(activeDocument.id, {
          latexContent: updated,
          wordCount: countWords(updated),
        });
      }
    }
  }

  async function handleImportPdfToVault(pdfUrl: string, title: string) {
    if (!activeProjectId) return;
    const saved = await api.assets.importFromUrl(activeProjectId, pdfUrl, title, ['paper']);
    await refreshAssets(activeProjectId);
    setActivePdfId(saved.id);
    showToast(`Saved PDF to Vault: ${saved.name}`);
  }

  async function handleCreateSnapshot(label: string) {
    if (!activeDocument) return;
    await api.documents.update(activeDocument.id, {
      proseContent: activeDocument.proseContent,
      latexContent: activeDocument.latexContent,
      mode: activeDocument.mode,
      wordCount: activeDocument.wordCount,
    });
    await api.snapshots.create(activeDocument.id, label);
    await refreshSnapshots(activeDocument.id);
    showToast(`Saved snapshot "${label}"`);
  }

  async function handleRestoreSnapshot(snapshotId: string) {
    const restored = await api.snapshots.restore(snapshotId);
    setDocuments((prev) => prev.map((d) => (d.id === restored.id ? restored : d)));
    showToast('Restored document snapshot');
  }

  function handleChangeMode(mode: EditorMode) {
    if (!activeDocument) return;
    scheduleDocumentPatch(activeDocument.id, { mode });
  }

  function handleInsertCitation(ref: Reference) {
    if (!activeDocument) return;
    setActiveSection('editor');
    if (activeDocument.mode === 'prose') {
      const firstLast = ref.authors[0]?.split(/\s+/).slice(-1)[0] || ref.citeKey;
      const citationText = ` (${firstLast}${ref.authors.length > 1 ? ' et al.' : ''}, ${ref.year || 'n.d.'})`;
      proseEditorRef.current?.insertText(citationText);
    } else if (activeDocument.mode === 'latex' && latexEditorRef.current) {
      latexEditorRef.current.insertAtCursor(`\\cite{${ref.citeKey}}`);
    } else {
      const updated = `${activeDocument.latexContent.trimEnd()} \\cite{${ref.citeKey}}\n`;
      scheduleDocumentPatch(activeDocument.id, {
        latexContent: updated,
        wordCount: countWords(updated),
      });
    }
  }

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-secondary)] text-sm">
        Loading ResHub…
      </div>
    );
  }

  if (!workspace?.connected) {
    return (
      <ConnectFolderScreen
        status={workspace ?? { connected: false, activePath: null, name: null, recent: [] }}
        onConnect={async (folderPath, includeStarter) => {
          const next = await api.workspace.connect(folderPath, includeStarter);
          setWorkspace(next);
          await loadWorkspaceProjects();
        }}
      />
    );
  }

  const showSidebar = sidebarOpen && !zenMode;
  const showInspector = inspectorOpen && !zenMode && activeSection === 'editor' && Boolean(activeDocument);
  const selectedAsset = assets.find((a) => a.id === selectedAssetId) ?? null;

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {showSidebar && (
        <Sidebar
          workspace={workspace}
          onSwitchFolder={async () => {
            const next = await api.workspace.disconnect();
            setWorkspace(next);
            setProjects([]);
            setActiveProjectId(null);
            setDocuments([]);
            setActiveDocumentId(null);
          }}
          documents={documents}
          activeDocumentId={activeDocumentId}
          onSelectDocument={setActiveDocumentId}
          onCreateDocument={handleCreateDocument}
          onDeleteDocument={handleDeleteDocument}
          assets={assets}
          activeAssetId={selectedAssetId}
          onSelectAsset={handleSelectAssetFromTree}
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          counts={{ references: references.length, assets: assets.length }}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          onOpenCommandPalette={() => setCommandOpen(true)}
        />
      )}

      <div className="flex-1 min-w-0 h-full flex flex-col">
        <TopBar
          activeSection={activeSection}
          activeDocument={activeDocument}
          activeAsset={selectedAsset}
          onChangeTitle={(title) => activeDocument && scheduleDocumentPatch(activeDocument.id, { title })}
          onChangeMode={handleChangeMode}
          saveState={saveState}
          sidebarOpen={showSidebar}
          onToggleSidebar={() => {
            if (zenMode) {
              setZenMode(false);
              setSidebarOpen(true);
            } else {
              setSidebarOpen((v) => !v);
            }
          }}
          inspectorOpen={showInspector}
          onToggleInspector={() => {
            if (zenMode) {
              setZenMode(false);
              setInspectorOpen(true);
            } else {
              setInspectorOpen((v) => !v);
            }
          }}
          zenMode={zenMode}
          onToggleZen={() => setZenMode((z) => !z)}
          pdfSplitOpen={pdfSplitOpen}
          onTogglePdfSplit={() => {
            setPdfSplitOpen((v) => {
              const next = !v;
              if (next) setInspectorOpen(false);
              return next;
            });
          }}
          onOpenExport={() => setExportOpen(true)}
        />

        <main className="flex-1 min-h-0 flex overflow-hidden">
          {activeSection === 'editor' && pdfSplitOpen ? (
            <div className="flex-1 min-w-0 h-full overflow-hidden">
              <SplitPane
                initialRatio={46}
                minRatio={28}
                maxRatio={68}
                left={
                  <PdfSplitPane
                    pdfs={assets.filter((a) => a.kind === 'pdf')}
                    activePdf={
                      assets.find((a) => a.id === activePdfId && a.kind === 'pdf') ??
                      assets.find((a) => a.kind === 'pdf') ??
                      null
                    }
                    onSelectPdf={(pdf) => setActivePdfId(pdf.id)}
                    onUploadPdf={async (file) => {
                      if (!activeProjectId) return;
                      const uploaded = await api.assets.upload(activeProjectId, file, ['pdf']);
                      await refreshAssets(activeProjectId);
                      setActivePdfId(uploaded.id);
                    }}
                    onExpandFull={(pdf) => {
                      setPdfSplitOpen(false);
                      handleSelectAssetFromTree(pdf);
                    }}
                    onClose={() => setPdfSplitOpen(false)}
                  />
                }
                right={
                  <div className="h-full overflow-hidden">
                    <Suspense fallback={<ViewFallback />}>
                      {activeDocument ? (
                        activeDocument.mode === 'prose' ? (
                          <ProseEditor
                            ref={proseEditorRef}
                            documentId={activeDocument.id}
                            content={activeDocument.proseContent}
                            onChange={(proseContent) =>
                              scheduleDocumentPatch(activeDocument.id, {
                                proseContent,
                                wordCount: countWords(proseContent),
                              })
                            }
                            onConvertToLatex={() => {
                              const latexContent = convertProseHtmlToLatex(
                                activeDocument.proseContent,
                                activeDocument.title
                              );
                              scheduleDocumentPatch(activeDocument.id, {
                                latexContent,
                                mode: 'visual-latex',
                                wordCount: countWords(latexContent),
                              });
                            }}
                            onFindRelatedFromSelection={handleTriggerDraftDiscovery}
                          />
                        ) : activeDocument.mode === 'latex' ? (
                          <LatexEditor
                            ref={latexEditorRef}
                            documentId={activeDocument.id}
                            value={activeDocument.latexContent}
                            onChange={(latexContent) =>
                              scheduleDocumentPatch(activeDocument.id, {
                                latexContent,
                                wordCount: countWords(latexContent),
                              })
                            }
                            references={references}
                            assets={assets}
                            layout={activeDocument.layout}
                            citationStyle={activeDocument.citationStyle}
                            onChangeLayout={(layout) => scheduleDocumentPatch(activeDocument.id, { layout })}
                            onFindRelatedFromText={handleTriggerDraftDiscovery}
                          />
                        ) : (
                          <VisualLatexEditor
                            documentId={activeDocument.id}
                            latex={activeDocument.latexContent}
                            onChangeLatex={(latexContent) =>
                              scheduleDocumentPatch(activeDocument.id, {
                                latexContent,
                                wordCount: countWords(latexContent),
                              })
                            }
                            references={references}
                            assets={assets}
                            layout={activeDocument.layout}
                            citationStyle={activeDocument.citationStyle}
                            onChangeLayout={(layout) => scheduleDocumentPatch(activeDocument.id, { layout })}
                          />
                        )
                      ) : null}
                    </Suspense>
                  </div>
                }
              />
            </div>
          ) : (
          <div className="flex-1 min-w-0 h-full overflow-hidden">
            <Suspense fallback={<ViewFallback />}>
            {activeSection === 'editor' && activeDocument ? (
              activeDocument.mode === 'prose' ? (
                <ProseEditor
                  ref={proseEditorRef}
                  documentId={activeDocument.id}
                  content={activeDocument.proseContent}
                  onChange={(proseContent) =>
                    scheduleDocumentPatch(activeDocument.id, {
                      proseContent,
                      wordCount: countWords(proseContent),
                    })
                  }
                  onConvertToLatex={() => {
                    const latexContent = convertProseHtmlToLatex(
                      activeDocument.proseContent,
                      activeDocument.title
                    );
                    scheduleDocumentPatch(activeDocument.id, {
                      latexContent,
                      mode: 'visual-latex',
                      wordCount: countWords(latexContent),
                    });
                  }}
                  onFindRelatedFromSelection={handleTriggerDraftDiscovery}
                />
              ) : activeDocument.mode === 'latex' ? (
                <LatexEditor
                  ref={latexEditorRef}
                  documentId={activeDocument.id}
                  value={activeDocument.latexContent}
                  onChange={(latexContent) =>
                    scheduleDocumentPatch(activeDocument.id, {
                      latexContent,
                      wordCount: countWords(latexContent),
                    })
                  }
                  references={references}
                  assets={assets}
                  layout={activeDocument.layout}
                  citationStyle={activeDocument.citationStyle}
                  onChangeLayout={(layout) => scheduleDocumentPatch(activeDocument.id, { layout })}
                  onFindRelatedFromText={handleTriggerDraftDiscovery}
                />
              ) : (
                <VisualLatexEditor
                  documentId={activeDocument.id}
                  latex={activeDocument.latexContent}
                  onChangeLatex={(latexContent) =>
                    scheduleDocumentPatch(activeDocument.id, {
                      latexContent,
                      wordCount: countWords(latexContent),
                    })
                  }
                  references={references}
                  assets={assets}
                  layout={activeDocument.layout}
                  citationStyle={activeDocument.citationStyle}
                  onChangeLayout={(layout) => scheduleDocumentPatch(activeDocument.id, { layout })}
                />
              )
            ) : activeSection === 'asset' && selectedAsset ? (
              <AssetPreviewPane
                asset={selectedAsset}
                onSplitWithPaper={handleOpenPdfSplit}
                onInsertFigure={handleInsertFigure}
              />
            ) : activeSection === 'library' && activeProjectId ? (
              <UnifiedLibrary
                projectId={activeProjectId}
                references={references}
                activeDocumentText={
                  activeDocument
                    ? activeDocument.mode === 'prose'
                      ? activeDocument.proseContent
                      : activeDocument.latexContent
                    : ''
                }
                initialSeed={discoverSeed}
                initialDraftText={discoverDraftText}
                onClearInitialTrigger={() => {
                  setDiscoverSeed(null);
                  setDiscoverDraftText(null);
                }}
                onRefreshReferences={() => refreshReferences(activeProjectId)}
                onCiteReference={handleInsertCitation}
                onSaveDiscoveredPaper={handleSaveDiscoveredPaper}
                onCiteDiscoveredPaper={async (paper) => {
                  const saved = await handleSaveDiscoveredPaper(paper);
                  handleInsertCitation(saved);
                }}
                onImportPdfToVault={handleImportPdfToVault}
              />
            ) : activeSection === 'vault' && activeProjectId ? (
              <ResearchVault
                projectId={activeProjectId}
                assets={assets}
                onRefresh={() => refreshAssets(activeProjectId)}
                onInsertFigure={handleInsertFigure}
                onOpenPdfSplit={handleOpenPdfSplit}
              />
            ) : null}
            </Suspense>
          </div>
          )}

          {showInspector && activeDocument && (
            <Inspector
              document={activeDocument}
              references={references}
              assets={assets}
              snapshots={snapshots}
              onInsertCitation={handleInsertCitation}
              onInsertFigure={handleInsertFigure}
              onOpenPdf={handleOpenPdfSplit}
              onUpdateDocument={(patch) => scheduleDocumentPatch(activeDocument.id, patch)}
              onCreateSnapshot={handleCreateSnapshot}
              onRestoreSnapshot={handleRestoreSnapshot}
            />
          )}
        </main>
      </div>

      <NewProjectModal
        open={newProjectModalOpen}
        onClose={() => setNewProjectModalOpen(false)}
        onCreate={handleCreateProject}
      />

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        documents={documents}
        references={references}
        assets={assets}
        onSelectDocument={setActiveDocumentId}
        onSelectSection={setActiveSection}
        onSwitchMode={handleChangeMode}
        onCiteReference={handleInsertCitation}
        onOpenPdf={handleOpenPdfSplit}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onToggleZen={() => setZenMode((z) => !z)}
        onOpenExport={() => setExportOpen(true)}
      />

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        document={activeDocument}
        references={references}
      />

      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-50 px-3.5 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] shadow-[var(--shadow-float)]">
          {toast}
        </div>
      )}
    </div>
  );
}
