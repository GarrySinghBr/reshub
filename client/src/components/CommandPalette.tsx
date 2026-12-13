import { useEffect, useState } from 'react';
import {
  BookOpen,
  Compass,
  Download,
  FileCode2,
  FileText,
  FolderArchive,
  Maximize2,
  Moon,
  Search,
  Sparkles,
  StickyNote,
} from 'lucide-react';
import type { Asset, DocumentRecord, EditorMode, Reference } from '@shared/types';
import type { WorkspaceSection } from './Sidebar';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  documents: DocumentRecord[];
  references: Reference[];
  assets: Asset[];
  onSelectDocument: (docId: string) => void;
  onSelectSection: (section: WorkspaceSection) => void;
  onSwitchMode: (mode: EditorMode) => void;
  onCiteReference: (ref: Reference) => void;
  onOpenPdf: (asset: Asset) => void;
  onToggleTheme: () => void;
  onToggleZen: () => void;
  onOpenExport: () => void;
}

export function CommandPalette({
  open,
  onClose,
  documents,
  references,
  assets,
  onSelectDocument,
  onSelectSection,
  onSwitchMode,
  onCiteReference,
  onOpenPdf,
  onToggleTheme,
  onToggleZen,
  onOpenExport,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open]);

  if (!open) return null;

  const items: CommandItem[] = [
    ...documents.map((d) => ({
      id: `doc:${d.id}`,
      group: 'Documents',
      label: d.title,
      hint: d.mode,
      icon: d.mode === 'latex' ? <FileCode2 className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />,
      run: () => {
        onSelectDocument(d.id);
        onSelectSection('editor');
      },
    })),
    {
      id: 'nav:discover',
      group: 'Navigation',
      label: 'Discover Related Papers (OpenAlex & arXiv)',
      icon: <Compass className="w-3.5 h-3.5" />,
      run: () => onSelectSection('discover'),
    },
    {
      id: 'nav:refs',
      group: 'Navigation',
      label: 'Open Reference Library',
      icon: <BookOpen className="w-3.5 h-3.5" />,
      run: () => onSelectSection('references'),
    },
    {
      id: 'nav:vault',
      group: 'Navigation',
      label: 'Open Research Vault (PDFs & Figures)',
      icon: <FolderArchive className="w-3.5 h-3.5" />,
      run: () => onSelectSection('vault'),
    },
    {
      id: 'nav:notes',
      group: 'Navigation',
      label: 'Open Scratchpad Notes',
      icon: <StickyNote className="w-3.5 h-3.5" />,
      run: () => onSelectSection('notes'),
    },
    {
      id: 'mode:prose',
      group: 'Editor Mode',
      label: 'Switch to Prose Writing Mode',
      icon: <FileText className="w-3.5 h-3.5" />,
      run: () => {
        onSelectSection('editor');
        onSwitchMode('prose');
      },
    },
    {
      id: 'mode:visual',
      group: 'Editor Mode',
      label: 'Switch to Visual LaTeX Builder Mode',
      icon: <Sparkles className="w-3.5 h-3.5" />,
      run: () => {
        onSelectSection('editor');
        onSwitchMode('visual-latex');
      },
    },
    {
      id: 'mode:latex',
      group: 'Editor Mode',
      label: 'Switch to LaTeX Source Mode',
      icon: <FileCode2 className="w-3.5 h-3.5" />,
      run: () => {
        onSelectSection('editor');
        onSwitchMode('latex');
      },
    },
    {
      id: 'act:export',
      group: 'Actions',
      label: 'Export Document (.tex / .bib / .md / Print PDF)',
      icon: <Download className="w-3.5 h-3.5" />,
      run: onOpenExport,
    },
    {
      id: 'act:zen',
      group: 'Actions',
      label: 'Toggle Zen Focus Mode',
      hint: '⌘\\',
      icon: <Maximize2 className="w-3.5 h-3.5" />,
      run: onToggleZen,
    },
    {
      id: 'act:theme',
      group: 'Actions',
      label: 'Toggle Dark / Light Theme',
      icon: <Moon className="w-3.5 h-3.5" />,
      run: onToggleTheme,
    },
    ...references.slice(0, 8).map((r) => ({
      id: `ref:${r.id}`,
      group: 'Insert Citation',
      label: `Cite: ${r.title}`,
      hint: r.citeKey,
      icon: <BookOpen className="w-3.5 h-3.5" />,
      run: () => onCiteReference(r),
    })),
    ...assets
      .filter((a) => a.kind === 'pdf')
      .slice(0, 5)
      .map((a) => ({
        id: `pdf:${a.id}`,
        group: 'Read PDF Split',
        label: a.name,
        hint: 'PDF',
        icon: <FileText className="w-3.5 h-3.5" />,
        run: () => onOpenPdf(a),
      })),
  ];

  const q = query.toLowerCase().trim();
  const filtered = q
    ? items.filter(
        (it) =>
          it.label.toLowerCase().includes(q) ||
          it.group.toLowerCase().includes(q) ||
          (it.hint && it.hint.toLowerCase().includes(q))
      )
    : items;

  function execute(item: CommandItem) {
    onClose();
    item.run();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] bg-black/45 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-muted)]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && filtered[selectedIndex]) {
                e.preventDefault();
                execute(filtered[selectedIndex]);
              }
            }}
            placeholder="Jump to document, reference, PDF, or action..."
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)]">ESC</kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">No matching commands</div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => execute(item)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-xs transition-colors ${
                  idx === selectedIndex
                    ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={idx === selectedIndex ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}>
                    {item.icon}
                  </span>
                  <span className="truncate font-medium">{item.label}</span>
                </span>
                <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                  {item.hint || item.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
