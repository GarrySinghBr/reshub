import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import {
  ArrowRight,
  Bold,
  CheckSquare,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Sigma,
  Sparkles,
  Underline as UnderlineIcon,
} from 'lucide-react';

export interface ProseEditorHandle {
  insertText: (text: string) => void;
  insertHtml: (html: string) => void;
  getSelectedText: () => string;
}

interface ProseEditorProps {
  documentId: string;
  content: string;
  onChange: (html: string) => void;
  onConvertToLatex: () => void;
  onFindRelatedFromSelection?: (text: string) => void;
}

export const ProseEditor = forwardRef<ProseEditorHandle, ProseEditorProps>(function ProseEditor(
  { documentId, content, onChange, onConvertToLatex, onFindRelatedFromSelection },
  ref
) {
  const [slashOpen, setSlashOpen] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({
        placeholder: 'Write freely, or click + Insert to add sections, checklists, quotes, or inline math...',
      }),
    ],
    content,
    editorProps: {
      attributes: {
        class: 'prose-canvas focus:outline-none min-h-[580px]',
      },
    },
    onUpdate({ editor: ed }) {
      onChange(ed.getHTML());
    },
  });

  // Sync when switching documents
  useEffect(() => {
    if (!editor) return;
    if (editor.getHTML() !== content) {
      editor.commands.setContent(content || '<p></p>', false);
    }
  }, [documentId, editor]);

  useImperativeHandle(ref, () => ({
    insertText(text: string) {
      editor?.chain().focus().insertContent(text).run();
    },
    insertHtml(html: string) {
      editor?.chain().focus().insertContent(html).run();
    },
    getSelectedText() {
      if (!editor) return '';
      const { from, to } = editor.state.selection;
      return editor.state.doc.textBetween(from, to, ' ').trim();
    },
  }));

  if (!editor) return null;

  const toolBtn = (active: boolean) =>
    `p-1.5 rounded-lg transition-colors ${
      active
        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
    }`;

  function insertEquationSnippet() {
    editor?.chain().focus().insertContent(' $E = mc^2$ ').run();
    setSlashOpen(false);
  }

  return (
    <div className="h-full flex flex-col bg-[var(--bg-canvas)]">
      {/* Minimal Formatting Bar */}
      <div className="no-print shrink-0 px-4 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-0.5 flex-wrap">
          <button
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={toolBtn(editor.isActive('bold'))}
            title="Bold (⌘B)"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={toolBtn(editor.isActive('italic'))}
            title="Italic (⌘I)"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            className={toolBtn(editor.isActive('underline'))}
            title="Underline (⌘U)"
          >
            <UnderlineIcon className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleCode().run()}
            className={toolBtn(editor.isActive('code'))}
            title="Inline Code"
          >
            <Code className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-4 bg-[var(--border-subtle)] mx-1.5" />

          <button
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            className={toolBtn(editor.isActive('heading', { level: 1 }))}
            title="Heading 1"
          >
            <Heading1 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            className={toolBtn(editor.isActive('heading', { level: 2 }))}
            title="Heading 2"
          >
            <Heading2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            className={toolBtn(editor.isActive('heading', { level: 3 }))}
            title="Heading 3"
          >
            <Heading3 className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-4 bg-[var(--border-subtle)] mx-1.5" />

          <button
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={toolBtn(editor.isActive('bulletList'))}
            title="Bullet List"
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={toolBtn(editor.isActive('orderedList'))}
            title="Numbered List"
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleTaskList().run()}
            className={toolBtn(editor.isActive('taskList'))}
            title="Research Checklist"
          >
            <CheckSquare className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            className={toolBtn(editor.isActive('blockquote'))}
            title="Quote / Callout"
          >
            <Quote className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
            className={toolBtn(false)}
            title="Divider"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={insertEquationSnippet}
            className={toolBtn(false)}
            title="Insert Inline Math ($...$)"
          >
            <Sigma className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2 relative">
          {onFindRelatedFromSelection && (
            <button
              onClick={() => {
                const { from, to } = editor.state.selection;
                const sel = editor.state.doc.textBetween(from, to, ' ').trim();
                onFindRelatedFromSelection(sel || editor.getText());
              }}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] transition-colors"
              title="Find scholarly papers related to this draft or highlighted passage"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span className="hidden sm:inline">Find Related Papers</span>
            </button>
          )}

          <button
            onClick={onConvertToLatex}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors"
            title="Convert this Prose draft into structured LaTeX and open in Visual LaTeX mode"
          >
            <span>Convert to LaTeX</span>
            <ArrowRight className="w-3 h-3" />
          </button>

          {slashOpen && (
            <div className="absolute right-0 top-9 z-20 w-48 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] p-1 text-xs">
              <button
                onClick={insertEquationSnippet}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)]"
              >
                Inline Equation
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Editorial Writing Surface */}
      <div className="flex-1 overflow-y-auto px-6 sm:px-10 py-10">
        <div className="print-paper max-w-[740px] mx-auto rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-soft)] px-8 sm:px-14 py-12">
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
});
