import { useState } from 'react';
import { BookOpen, FileCode2, FileText, FlaskConical, X } from 'lucide-react';

const PROJECT_COLORS = [
  '#748FFC',
  '#E2E6EF',
  '#3B5BDB',
  '#5C7C89',
  '#6BA98A',
  '#8A7BA8',
];

const PROJECT_TEMPLATES = [
  {
    id: 'paper-kit',
    name: 'Paper Writing Kit',
    desc: 'Visual LaTeX manuscript, prose outline & initial snapshot',
    icon: <FileCode2 className="w-4 h-4" />,
  },
  {
    id: 'lit-review-kit',
    name: 'Literature Survey',
    desc: 'Structured review draft, reading queue & search notes',
    icon: <BookOpen className="w-4 h-4" />,
  },
  {
    id: 'experiment-kit',
    name: 'Experiment & Lab Log',
    desc: 'Ablation tracker, checklist & hyperparameter notes',
    icon: <FlaskConical className="w-4 h-4" />,
  },
  {
    id: 'blank',
    name: 'Blank Workspace',
    desc: 'Start minimal with a single clean draft',
    icon: <FileText className="w-4 h-4" />,
  },
];

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (data: { name: string; description: string; color: string; template: string }) => Promise<void>;
}

export function NewProjectModal({ open, onClose, onCreate }: NewProjectModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(PROJECT_COLORS[0]);
  const [template, setTemplate] = useState('paper-kit');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onCreate({ name: name.trim(), description: description.trim(), color, template });
      setName('');
      setDescription('');
      setColor(PROJECT_COLORS[0]);
      setTemplate('paper-kit');
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-float)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              New Research Project
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Choose a starter kit to pre-load structured templates and notes.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Project Name
            </label>
            <input
              autoFocus
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Sparse Attention Survey"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Starter Kit
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PROJECT_TEMPLATES.map((tpl) => {
                const active = template === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplate(tpl.id)}
                    className={`text-left rounded-xl border p-3 transition-colors space-y-1 ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                      <span className={active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}>
                        {tpl.icon}
                      </span>
                      <span>{tpl.name}</span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] leading-snug">{tpl.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Description <span className="text-[var(--text-muted)] font-normal">(optional)</span>
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Core hypothesis, venue target, or notes..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none resize-none transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
              Project Accent
            </label>
            <div className="flex items-center gap-2.5">
              {PROJECT_COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  className={`w-6 h-6 rounded-full transition-transform ${
                    color === swatch
                      ? 'scale-110 ring-2 ring-offset-2 ring-[var(--text-primary)] ring-offset-[var(--bg-surface)]'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: swatch }}
                  aria-label={`Select color ${swatch}`}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim() || submitting}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-[var(--primary-btn)] text-[var(--primary-btn-text)] hover:bg-[var(--primary-btn-hover)] disabled:opacity-40 transition-colors"
            >
              {submitting ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
