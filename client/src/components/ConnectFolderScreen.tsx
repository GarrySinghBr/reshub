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
      {/* Quiet draggable top strip for macOS traffic lights */}
      <div className={`desktop-drag h-11 shrink-0 px-5 flex items-center justify-end ${isMacDesktop ? 'pl-20' : ''}`} />

      <div className="flex-1 overflow-y-auto flex items-center justify-center px-8 py-10">
        <div className="w-full max-w-[840px] grid grid-cols-1 md:grid-cols-12 gap-12 items-center">
          {/* Left Column: Calm, Human Welcome */}
          <div className="md:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] flex items-center justify-center shadow-[var(--shadow-soft)]">
                <span className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
                  RH<span className="inline-block w-1.5 h-1.5 ml-0.5 mb-0.5 bg-[var(--accent)] align-baseline" />
                </span>
              </div>
              <span className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                ResHub
              </span>
            </div>

            <h1 className="font-serif-editorial text-4xl sm:text-[42px] font-medium tracking-tight leading-[1.14] text-[var(--text-primary)]">
              A quiet desk for reading papers and writing research.
            </h1>

            <p className="text-[15px] text-[var(--text-secondary)] leading-[1.7] max-w-md">
              Write in prose or LaTeX, keep your papers and citations in one place, and pick up right where you left off. Everything lives in a plain folder on your Mac.
            </p>
          </div>

          {/* Right Column: Connect Folder Card */}
          <div className="md:col-span-6 space-y-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-[var(--shadow-soft)]">
              <div className="space-y-1">
                <h2 className="text-sm font-medium text-[var(--text-primary)]">
                  Choose where your files live
                </h2>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Open an existing research folder or create a new one.
                </p>
              </div>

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
                  className="flex gap-2"
                >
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
                </form>
              )}

              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeStarter}
                  onChange={(e) => setIncludeStarter(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                <span>Start with a sample paper if the folder is empty</span>
              </label>

              {error && <p className="text-xs text-red-400 break-words">{error}</p>}

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 font-mono-code text-[11px] text-[var(--text-muted)] space-y-0.5">
                <div className="text-[var(--text-secondary)]">YourFolder/</div>
                <div className="pl-3">├── papers/</div>
                <div className="pl-3">├── notes/</div>
                <div className="pl-3">├── figures/ &amp; pdfs/</div>
                <div className="pl-3">└── references.bib</div>
              </div>
            </div>

            {status.recent.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-[var(--text-muted)] px-1">
                  Recent
                </div>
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
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
