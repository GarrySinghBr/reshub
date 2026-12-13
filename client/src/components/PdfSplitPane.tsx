import { ExternalLink, FileText, Maximize2, Upload, X } from 'lucide-react';
import type { Asset } from '@shared/types';

interface PdfSplitPaneProps {
  pdfs: Asset[];
  activePdf: Asset | null;
  onSelectPdf: (asset: Asset) => void;
  onUploadPdf: (file: File) => Promise<void>;
  onExpandFull?: (asset: Asset) => void;
  onClose?: () => void;
  headerLeft?: React.ReactNode;
}

export function PdfSplitPane({
  pdfs,
  activePdf,
  onSelectPdf,
  onUploadPdf,
  onExpandFull,
  onClose,
  headerLeft,
}: PdfSplitPaneProps) {
  return (
    <div className="no-print h-full w-full flex flex-col bg-[var(--bg-sidebar)]">
      {/* Slim Single-Line Header matching Preview bar height */}
      <div className="h-10 shrink-0 px-3 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {headerLeft}
          {!headerLeft && <FileText className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
          {pdfs.length > 0 ? (
            <select
              value={activePdf?.id ?? ''}
              onChange={(e) => {
                const found = pdfs.find((p) => p.id === e.target.value);
                if (found) onSelectPdf(found);
              }}
              className="flex-1 min-w-0 bg-transparent text-xs font-medium text-[var(--text-primary)] focus:outline-none truncate cursor-pointer"
            >
              {pdfs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-[var(--text-muted)] text-[11px]">No PDFs yet</span>
          )}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <label
            className="p-1 rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
            title="Upload PDF"
          >
            <Upload className="w-3.5 h-3.5" />
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadPdf(file);
                e.target.value = '';
              }}
            />
          </label>
          {activePdf && onExpandFull && (
            <button
              onClick={() => onExpandFull(activePdf)}
              className="p-1 rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
              title="Open PDF full width"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
          {activePdf && (
            <a
              href={activePdf.url}
              target="_blank"
              rel="noreferrer"
              className="p-1 rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
              title="Open in external viewer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          {onClose && (
            <button
              onClick={onClose}
              className="p-1 rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
              title="Close PDF Split"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* PDF Viewer — FitH fills pane width cleanly */}
      <div className="flex-1 min-h-0 bg-[var(--bg-canvas)]">
        {activePdf ? (
          <iframe
            key={activePdf.id}
            src={`${activePdf.url}#view=FitH&navpanes=0`}
            title={activePdf.name}
            className="w-full h-full border-0"
          />
        ) : (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-3">
            <FileText className="w-7 h-7 text-[var(--text-muted)]" />
            <div className="text-sm font-medium text-[var(--text-primary)]">No PDF loaded</div>
            <p className="text-xs text-[var(--text-secondary)] max-w-xs">
              Upload a paper PDF here or save an open-access PDF from Library → Discover.
            </p>
            <label className="px-3.5 py-2 rounded-xl text-xs font-medium bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)] cursor-pointer transition-colors">
              Upload PDF
              <input
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadPdf(file);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
