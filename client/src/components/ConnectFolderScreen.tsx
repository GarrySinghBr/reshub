import { useState } from 'react';
import { ArrowRight, FolderOpen, Loader2 } from 'lucide-react';
import type { WorkspaceStatus } from '@shared/types';

interface ConnectFolderScreenProps {
  status: WorkspaceStatus;
  onConnect: (folderPath: string, includeStarter: boolean) => Promise<void>;
}

export function ConnectFolderScreen({ status, onConnect }: ConnectFolderScreenProps) {
  const isElectron = typeof window !== 'undefined' && Boolean(window.reshubDesktop?.isElectron);
  const isMacDesktop = typeof window !== 'undefined' && window.reshubDesktop?.platform === 'darwin';

  const [manualPath, setManualPath] = useState(status.suggestedPath || '~/Documents/ResHub');
  const [includeStarter, setIncludeStarter] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState('');

  async function connectPath(target: string) {
    if (!target.trim() || connecting) return;
    setConnecting(true);
    setError('');
    try {
      await onConnect(target.trim(), includeStarter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open folder');
    } finally {
      setConnecting(false);
    }
  }

  async function handleChooseNative() {
    if (!window.reshubDesktop?.pickFolder) return;
    const picked = await window.reshubDesktop.pickFolder();
    if (picked) {
      await connectPath(picked);
    }
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] select-none">
      {/* Quiet draggable top strip for macOS desktop window */}
      <div className={`desktop-drag h-11 shrink-0 px-4 flex items-center justify-end ${isMacDesktop ? 'pl-20' : ''}`}>
        <span className="text-[11px] text-[var(--text-muted)]">ResHub</span>
      </div>

      <div className="flex-1 overflow-y-auto flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-7">
          {/* Geometric RH▪ Brand Mark */}
          <div className="text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] flex items-center justify-center shadow-[var(--shadow-soft)]">
              <span className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                RH<span className="inline-block w-1.5 h-1.5 ml-0.5 mb-0.5 bg-[var(--accent)] align-baseline" />
              </span>
            </div>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                Connect a research folder
              </h1>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Your papers, notes, figures, PDFs, and <code className="font-mono-code text-xs">references.bib</code> live as plain files you own.
              </p>
            </div>
          </div>

          {/* Folder Picker Card */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3.5 shadow-[var(--shadow-soft)]">
            {isElectron ? (
              <button
                onClick={handleChooseNative}
                disabled={connecting}
                className="w-full py-2.5 px-4 rounded-xl text-sm font-medium bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)] disabled:opacity-40 flex items-center justify-center gap-2 transition-colors"
              >
                {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FolderOpen className="w-4 h-4" />}
                <span>{connecting ? 'Connecting…' : 'Choose Folder…'}</span>
              </button>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  connectPath(manualPath);
                }}
                className="space-y-2.5"
              >
                <label className="block text-xs text-[var(--text-secondary)]">
                  Local folder path
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={manualPath}
                    onChange={(e) => setManualPath(e.target.value)}
                    placeholder="~/Documents/ResHub"
                    className="flex-1 min-w-0 font-mono-code text-xs rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={connecting || !manualPath.trim()}
                    className="px-4 py-2.5 rounded-xl text-xs font-medium bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)] disabled:opacity-40 flex items-center gap-1.5 transition-colors shrink-0"
                  >
                    {connecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Connect'}
                  </button>
                </div>
              </form>
            )}

            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer px-0.5">
              <input
                type="checkbox"
                checked={includeStarter}
                onChange={(e) => setIncludeStarter(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>Include starter paper, sample figure &amp; guide if empty</span>
            </label>

            {error && <p className="text-xs text-red-400 px-0.5">{error}</p>}
          </div>

          {/* Transparent Disk Structure Preview */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-4 py-3 font-mono-code text-[11px] text-[var(--text-muted)] space-y-1">
            <div className="text-[var(--text-secondary)]">YourFolder/</div>
            <div className="pl-3">├── papers/ <span className="font-sans opacity-75">(.tex manuscripts)</span></div>
            <div className="pl-3">├── notes/ <span className="font-sans opacity-75">(.md drafts &amp; logs)</span></div>
            <div className="pl-3">├── figures/ &amp; pdfs/</div>
            <div className="pl-3">└── references.bib</div>
          </div>

          {/* Recent Folders */}
          {status.recent.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] uppercase tracking-wider font-medium text-[var(--text-muted)] px-1">
                Recent Folders
              </div>
              <div className="space-y-1.5">
                {status.recent.map((item) => (
                  <button
                    key={item.path}
                    disabled={connecting}
                    onClick={() => connectPath(item.path)}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[var(--text-primary)] truncate">{item.name}</div>
                      <div className="text-[11px] font-mono-code text-[var(--text-muted)] truncate">{item.path}</div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
