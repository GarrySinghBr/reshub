import { Columns2, ExternalLink, FileText, Image as ImageIcon, Plus } from 'lucide-react';
import type { Asset } from '@shared/types';

interface AssetPreviewPaneProps {
  asset: Asset;
  onSplitWithPaper: (asset: Asset) => void;
  onInsertFigure: (asset: Asset) => void;
}

export function AssetPreviewPane({
  asset,
  onSplitWithPaper,
  onInsertFigure,
}: AssetPreviewPaneProps) {
  if (asset.kind === 'pdf') {
    return (
      <div className="h-full flex flex-col bg-[var(--bg-canvas)]">
        <div className="no-print shrink-0 h-10 px-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            <span className="font-medium text-[var(--text-primary)] truncate">{asset.name}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => onSplitWithPaper(asset)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors"
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>Split with Paper</span>
            </button>
            <a
              href={asset.url}
              target="_blank"
              rel="noreferrer"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
              title="Open PDF externally"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="flex-1 min-h-0 bg-[var(--bg-sidebar)]">
          <iframe
            key={asset.id}
            src={`${asset.url}#view=FitH&navpanes=0`}
            title={asset.name}
            className="w-full h-full border-0"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-[var(--bg-canvas)]">
      <div className="no-print shrink-0 h-10 px-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <ImageIcon className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          <span className="font-medium text-[var(--text-primary)] truncate">{asset.name}</span>
          <span className="font-mono-code text-[11px] text-[var(--text-muted)] hidden sm:inline">
            {asset.filename}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {asset.kind === 'image' && (
            <button
              onClick={() => onInsertFigure(asset)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Insert into Paper</span>
            </button>
          )}
          <a
            href={asset.url}
            target="_blank"
            rel="noreferrer"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            title="Open file"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      <div className="flex-1 overflow-auto flex items-center justify-center p-8">
        {asset.kind === 'image' ? (
          <img
            src={asset.url}
            alt={asset.name}
            className="max-w-full max-h-full rounded-xl border border-[var(--border-subtle)] shadow-[var(--shadow-soft)] bg-white p-3"
          />
        ) : (
          <div className="text-center space-y-2 text-xs text-[var(--text-secondary)]">
            <div className="font-medium text-sm text-[var(--text-primary)]">{asset.name}</div>
            <p>Stored at <code className="font-mono-code">{asset.filename}</code></p>
          </div>
        )}
      </div>
    </div>
  );
}
