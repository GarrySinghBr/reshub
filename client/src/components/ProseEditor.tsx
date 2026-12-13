import { forwardRef, useEffect, useImperativeHandle } from 'react';
import { BubbleMenu, EditorContent, useEditor } from '@tiptap/react';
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
  Italic,
  List,
  Quote,
  Sigma,
  Sparkles,
  Underline as UnderlineIcon,
} from 'lucide-react';

export interface ProseEditorHandle {
  insertText: (text: string) => void;
  insertHtml: (html: string) => void;
  getSelectedText: () => string;
  scrollToHeading: (index: number) => void;
}

interface ProseEditorProps {
  documentId: string;
  content: string;
  onChange: (html: string) => void;
  onConvertToLatex?: () => void;
  onFindRelatedFromSelection?: (text: string) => void;
  hideFloatingActions?: boolean;
}

export const ProseEditor = forwardRef<ProseEditorHandle, ProseEditorProps>(function ProseEditor(
  { documentId, content, onChange, onConvertToLatex, onFindRelatedFromSelection, hideFloatingActions = false },
  ref
) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({
        placeholder: 'Start writing… select any text for formatting, or use Markdown shortcuts (#, >, -).',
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
    scrollToHeading(index: number) {
      const dom = editor?.view.dom;
      if (!dom) return;
      const headings = dom.querySelectorAll('h1, h2, h3');
      const target = headings[index];
      if (target instanceof HTMLElement) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    },
  }));

  if (!editor) return null;

  const bubbleBtn = (active: boolean) =>
    `p-1.5 rounded-md transition-colors ${
      active
        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
    }`;

  return (
    <div className="h-full overflow-y-auto relative bg-[var(--bg-canvas)]">
      {/* Selection-only Floating Formatting Bubble (Zero Permanent Toolbar Clutter) */}
      <BubbleMenu
        editor={editor}
        tippyOptions={{ duration: 120 }}
        className="no-print flex items-center gap-0.5 p-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)]"
      >
        <button onClick={() => editor.chain().focus().toggleBold().run()} className={bubbleBtn(editor.isActive('bold'))} title="Bold">
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => editor.chain().focus().toggleItalic().run()} className={bubbleBtn(editor.isActive('italic'))} title="Italic">
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => editor.chain().focus().toggleUnderline().run()} className={bubbleBtn(editor.isActive('underline'))} title="Underline">
          <UnderlineIcon className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => editor.chain().focus().toggleCode().run()} className={bubbleBtn(editor.isActive('code'))} title="Code">
          <Code className="w-3.5 h-3.5" />
        </button>
        <span className="w-px h-3.5 bg-[var(--border-subtle)] mx-0.5" />
        <button onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} className={bubbleBtn(editor.isActive('heading', { level: 1 }))} title="Heading 1">
          <Heading1 className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={bubbleBtn(editor.isActive('heading', { level: 2 }))} title="Heading 2">
          <Heading2 className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => editor.chain().focus().toggleBulletList().run()} className={bubbleBtn(editor.isActive('bulletList'))} title="List">
          <List className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => editor.chain().focus().toggleTaskList().run()} className={bubbleBtn(editor.isActive('taskList'))} title="Checklist">
          <CheckSquare className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => editor.chain().focus().toggleBlockquote().run()} className={bubbleBtn(editor.isActive('blockquote'))} title="Quote">
          <Quote className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => editor.chain().focus().insertContent(' $E = mc^2$ ').run()}
          className={bubbleBtn(false)}
          title="Inline Math"
        >
          <Sigma className="w-3.5 h-3.5" />
        </button>
      </BubbleMenu>

      {/* Borderless Editorial Page */}
      <div className="print-paper max-w-[680px] mx-auto px-8 sm:px-14 pt-10 pb-28">
        <EditorContent editor={editor} />
      </div>

      {/* Quiet Floating Quick Actions (only when standalone, hidden in unified workspace) */}
      {!hideFloatingActions && (
        <div className="no-print fixed bottom-5 right-5 z-20 flex items-center gap-1.5">
          {onFindRelatedFromSelection && (
            <button
              onClick={() => {
                const { from, to } = editor.state.selection;
                const sel = editor.state.doc.textBetween(from, to, ' ').trim();
                onFindRelatedFromSelection(sel || editor.getText());
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] shadow-[var(--shadow-soft)] transition-colors"
              title="Find scholarly papers related to this note"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Related Papers</span>
            </button>
          )}
          {onConvertToLatex && (
            <button
              onClick={onConvertToLatex}
              className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] shadow-[var(--shadow-soft)] transition-colors"
            >
              <span>To LaTeX</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
});
