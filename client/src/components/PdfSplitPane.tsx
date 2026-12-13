import { ExternalLink, FileText, Upload, X } from 'lucide-react';
import type { Asset } from '@shared/types';

interface PdfSplitPaneProps {
  pdfs: Asset[];
  activePdf: Asset | null;
  onSelectPdf: (asset: Asset) => void;
  onUploadPdf: (file: File) => Promise<void>;
  onClose: () => void;
}

export function PdfSplitPane({ pdfs, activePdf, onSelectPdf, onUploadPdf, onClose }: PdfSplitPaneProps) {
  return (
    <div className="no-print w-[44%] min-w-[320px] max-w-[640px] h-full flex flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
      {/* Header */}
      <div className="h-10 shrink-0 px-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <FileText className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          {pdfs.length > 0 ? (
            <select
              value={activePdf?.id ?? ''}
              onChange={(e) => {
                const found = pdfs.find((p) => p.id === e.target.value);
                if (found) onSelectPdf(found);
              }}
              className="flex-1 min-w-0 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md px-2 py-1 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none truncate"
            >
              {pdfs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-[var(--text-muted)]">PDF Reader</span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <label
            className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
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
          {activePdf && (
            <a
              href={activePdf.url}
              target="_blank"
              rel="noreferrer"
              className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
              title="Open PDF in browser tab"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
            title="Close PDF Split View"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* PDF Frame */}
      <div className="flex-1 min-h-0 bg-[var(--bg-canvas)]">
        {activePdf ? (
          <iframe
            src={activePdf.url}
            title={activePdf.name}
            className="w-full h-full border-0"
          />
        ) : (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-3">
            <FileText className="w-8 h-8 text-[var(--text-muted)]" />
            <div className="text-sm font-medium text-[var(--text-primary)]">No PDF loaded</div>
            <p className="text-xs text-[var(--text-secondary)] max-w-xs">
              Upload a paper PDF here or save an open-access PDF from <strong>Discover Papers</strong> to read side-by-side while you write.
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
