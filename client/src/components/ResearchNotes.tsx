import { useEffect, useRef, useState } from 'react';
import { BookOpen, Pin, Plus, StickyNote, Trash2 } from 'lucide-react';
import type { Reference, ResearchNote } from '@shared/types';
import { api } from '@/lib/api';

interface ResearchNotesProps {
  projectId: string;
  notes: ResearchNote[];
  references: Reference[];
  onRefresh: () => Promise<void>;
}

export function ResearchNotes({ projectId, notes, references, onRefresh }: ResearchNotesProps) {
  const [selectedId, setSelectedId] = useState<string | null>(notes[0]?.id ?? null);
  const [localTitle, setLocalTitle] = useState('');
  const [localContent, setLocalContent] = useState('');
  const saveRef = useRef<number | null>(null);

  const selected = notes.find((n) => n.id === selectedId) ?? notes[0] ?? null;

  useEffect(() => {
    if (selected) {
      setSelectedId(selected.id);
      setLocalTitle(selected.title);
      setLocalContent(selected.content);
    } else {
      setSelectedId(null);
      setLocalTitle('');
      setLocalContent('');
    }
  }, [selected?.id]);

  function scheduleSave(id: string, patch: Partial<Pick<ResearchNote, 'title' | 'content'>>) {
    if (saveRef.current) window.clearTimeout(saveRef.current);
    saveRef.current = window.setTimeout(async () => {
      await api.notes.update(id, patch);
      await onRefresh();
    }, 450);
  }

  async function handleCreate() {
    const created = await api.notes.create({
      projectId,
      title: 'New Research Note',
      content: '',
    });
    await onRefresh();
    setSelectedId(created.id);
  }

  async function handleTogglePin(note: ResearchNote) {
    await api.notes.update(note.id, { pinned: !note.pinned });
    await onRefresh();
  }

  async function handleLinkRef(note: ResearchNote, referenceId: string) {
    await api.notes.update(note.id, { referenceId: referenceId || null });
    await onRefresh();
  }

  async function handleDelete(id: string) {
    await api.notes.delete(id);
    await onRefresh();
  }

  return (
    <div className="h-full flex overflow-hidden">
      {/* Left Notes List */}
      <div className="w-72 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] flex flex-col">
        <div className="p-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Notes ({notes.length})
          </span>
          <button
            onClick={handleCreate}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {notes.length === 0 ? (
            <div className="p-4 text-center text-xs text-[var(--text-muted)]">
              Capture reading takeaways, experimental observations, or paper highlights here.
            </div>
          ) : (
            notes.map((n) => {
              const linkedRef = references.find((r) => r.id === n.referenceId);
              const active = selected?.id === n.id;
              return (
                <button
                  key={n.id}
                  onClick={() => setSelectedId(n.id)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-colors space-y-1 ${
                    active
                      ? 'bg-[var(--bg-surface)] border-[var(--border-strong)]'
                      : 'border-transparent hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-primary)] truncate">{n.title}</span>
                    {n.pinned && <Pin className="w-3 h-3 text-[var(--accent)] shrink-0" />}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] line-clamp-2">
                    {n.content || 'Empty note...'}
                  </p>
                  {linkedRef && (
                    <div className="flex items-center gap-1 text-[10px] text-[var(--accent)] truncate">
                      <BookOpen className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">{linkedRef.citeKey}</span>
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Note Canvas */}
      <div className="flex-1 min-w-0 h-full overflow-y-auto px-6 sm:px-10 py-8">
        {selected ? (
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2 text-xs">
                <BookOpen className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <select
                  value={selected.referenceId ?? ''}
                  onChange={(e) => handleLinkRef(selected, e.target.value)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs text-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none max-w-[260px]"
                >
                  <option value="">General project note (no linked paper)</option>
                  {references.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.citeKey} — {r.title.slice(0, 48)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => handleTogglePin(selected)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                    selected.pinned
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Pin className="w-3 h-3" />
                  <span>{selected.pinned ? 'Pinned' : 'Pin'}</span>
                </button>
                <button
                  onClick={() => handleDelete(selected.id)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-500 hover:bg-[var(--bg-hover)] transition-colors"
                  title="Delete note"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <input
              type="text"
              value={localTitle}
              onChange={(e) => {
                setLocalTitle(e.target.value);
                scheduleSave(selected.id, { title: e.target.value });
              }}
              placeholder="Note title..."
              className="w-full bg-transparent text-2xl font-semibold tracking-tight text-[var(--text-primary)] focus:outline-none"
            />

            <textarea
              value={localContent}
              onChange={(e) => {
                setLocalContent(e.target.value);
                scheduleSave(selected.id, { content: e.target.value });
              }}
              placeholder="Jot down key findings, critiques, experimental hyperparameters, or quotes..."
              className="w-full min-h-[460px] bg-transparent text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none resize-none"
            />
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-3">
            <StickyNote className="w-8 h-8 text-[var(--text-muted)]" />
            <div className="text-sm font-medium text-[var(--text-primary)]">No note selected</div>
            <button
              onClick={handleCreate}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)] transition-colors"
            >
              Create First Note
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
