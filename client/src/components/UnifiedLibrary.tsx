import { useEffect, useState } from 'react';
import type { DiscoveredPaper, Reference } from '@shared/types';
import { ReferenceLibrary } from './ReferenceLibrary';
import { PaperDiscovery, type RelatedSeed } from './PaperDiscovery';

interface UnifiedLibraryProps {
  projectId: string;
  references: Reference[];
  activeDocumentText: string;
  initialTab?: 'saved' | 'discover';
  initialSeed?: RelatedSeed | null;
  initialDraftText?: string | null;
  onClearInitialTrigger?: () => void;
  onRefreshReferences: () => Promise<void>;
  onCiteReference: (ref: Reference) => void;
  onSaveDiscoveredPaper: (paper: DiscoveredPaper) => Promise<Reference>;
  onCiteDiscoveredPaper: (paper: DiscoveredPaper) => Promise<void>;
  onImportPdfToVault?: (pdfUrl: string, title: string) => Promise<void>;
}

export function UnifiedLibrary({
  projectId,
  references,
  activeDocumentText,
  initialTab = 'saved',
  initialSeed,
  initialDraftText,
  onClearInitialTrigger,
  onRefreshReferences,
  onCiteReference,
  onSaveDiscoveredPaper,
  onCiteDiscoveredPaper,
  onImportPdfToVault,
}: UnifiedLibraryProps) {
  const [tab, setTab] = useState<'saved' | 'discover'>(initialTab);
  const [localSeed, setLocalSeed] = useState<RelatedSeed | null>(initialSeed ?? null);

  useEffect(() => {
    if (initialSeed || initialDraftText) {
      setTab('discover');
      if (initialSeed) setLocalSeed(initialSeed);
    }
  }, [initialSeed, initialDraftText]);

  return (
    <div className="h-full flex flex-col bg-[var(--bg-canvas)]">
      {/* Calm Unified Header Switcher */}
      <div className="shrink-0 px-6 sm:px-10 pt-6 pb-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">Library</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Synced with <code className="font-mono-code">references.bib</code> · OpenAlex &amp; arXiv search
          </p>
        </div>

        <div className="inline-flex p-0.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-xs">
          <button
            onClick={() => setTab('saved')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
              tab === 'saved'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Saved ({references.length})
          </button>
          <button
            onClick={() => setTab('discover')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
              tab === 'discover'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Discover
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">
        {tab === 'saved' ? (
          <ReferenceLibrary
            projectId={projectId}
            references={references}
            onRefresh={onRefreshReferences}
            onCiteReference={onCiteReference}
            onExploreRelated={(ref) => {
              setLocalSeed({
                title: ref.title,
                openAlexId: ref.openAlexId || undefined,
                doi: ref.doi || undefined,
              });
              setTab('discover');
            }}
            onImportPdfToVault={onImportPdfToVault}
          />
        ) : (
          <PaperDiscovery
            projectId={projectId}
            references={references}
            activeDocumentText={activeDocumentText}
            initialSeed={localSeed}
            initialDraftText={initialDraftText}
            onClearInitialTrigger={() => {
              setLocalSeed(null);
              onClearInitialTrigger?.();
            }}
            onSaveToLibrary={onSaveDiscoveredPaper}
            onCitePaper={onCiteDiscoveredPaper}
            onImportPdfToVault={onImportPdfToVault}
          />
        )}
      </div>
    </div>
  );
}
