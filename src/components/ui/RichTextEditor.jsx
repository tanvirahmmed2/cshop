'use client';

import { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Link from '@tiptap/extension-link';
import {
  BiBlock,
  BiBold,
  BiCode,
  BiItalic,
  BiLink,
  BiListOl,
  BiListUl,
  BiRedo,
  BiStrikethrough,
  BiUndo,
  BiUnlink,
} from 'react-icons/bi';

function normalizeHtml(val) {
  const str = String(val ?? '');
  return str === '<p></p>' ? '' : str;
}

function ToolbarButton({ active = false, disabled = false, title, onClick, children }) {
  return (
    <button
      type="button"
      disabled={disabled}
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`inline-flex h-7 w-7 items-center justify-center rounded border text-sm transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
        active
          ? 'border-[var(--primary)] text-[var(--primary)] bg-[var(--bg)]'
          : 'border-transparent text-[var(--fg-muted)] hover:border-[var(--border)] hover:text-[var(--fg)]'
      }`}
    >
      {children}
    </button>
  );
}

export default function RichTextEditor({
  value = '',
  onChange,
  placeholder = 'Write description...',
  minHeight = 110,
  disabled = false,
}) {
  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: false,
      }),
      Placeholder.configure({
        placeholder,
      }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: {
          rel: 'noopener noreferrer',
          target: '_blank',
        },
      }),
    ],
    content: value || '',
    editorProps: {
      attributes: {
        class: 'tiptap-editor-content focus:outline-none',
        style: `min-height: ${minHeight}px;`,
      },
    },
    onUpdate: ({ editor: ed }) => {
      if (!onChange) return;
      const html = normalizeHtml(ed.getHTML());
      onChange(html);
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  useEffect(() => {
    if (!editor) return;
    const incoming = normalizeHtml(value);
    const current = normalizeHtml(editor.getHTML());
    if (incoming !== current) {
      editor.commands.setContent(incoming || '', { emitUpdate: false });
    }
  }, [editor, value]);

  function setLink() {
    if (!editor) return;
    const previousUrl = editor.getAttributes('link').href || '';
    const url = window.prompt('Enter URL', previousUrl);
    if (url === null) return;
    if (url.trim() === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    const safeUrl = /^https?:\/\//i.test(url.trim()) || url.trim().startsWith('/')
      ? url.trim()
      : `https://${url.trim()}`;
    editor.chain().focus().extendMarkRange('link').setLink({ href: safeUrl }).run();
  }

  return (
    <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] focus-within:border-[var(--primary)] transition-colors overflow-hidden">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-[var(--border)] px-2 py-1">
        <ToolbarButton
          title="Bold"
          active={Boolean(editor?.isActive('bold'))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          <BiBold />
        </ToolbarButton>
        <ToolbarButton
          title="Italic"
          active={Boolean(editor?.isActive('italic'))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <BiItalic />
        </ToolbarButton>
        <ToolbarButton
          title="Strikethrough"
          active={Boolean(editor?.isActive('strike'))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleStrike().run()}
        >
          <BiStrikethrough />
        </ToolbarButton>
        <ToolbarButton
          title="Code"
          active={Boolean(editor?.isActive('code'))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleCode().run()}
        >
          <BiCode />
        </ToolbarButton>

        <span className="mx-1 h-4 w-px bg-[var(--border)]" />

        <ToolbarButton
          title="Heading 2"
          active={Boolean(editor?.isActive('heading', { level: 2 }))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          <span className="text-[11px] font-medium">H2</span>
        </ToolbarButton>
        <ToolbarButton
          title="Heading 3"
          active={Boolean(editor?.isActive('heading', { level: 3 }))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
        >
          <span className="text-[11px] font-medium">H3</span>
        </ToolbarButton>

        <span className="mx-1 h-4 w-px bg-[var(--border)]" />

        <ToolbarButton
          title="Bullet list"
          active={Boolean(editor?.isActive('bulletList'))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <BiListUl />
        </ToolbarButton>
        <ToolbarButton
          title="Numbered list"
          active={Boolean(editor?.isActive('orderedList'))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        >
          <BiListOl />
        </ToolbarButton>
        <ToolbarButton
          title="Quote"
          active={Boolean(editor?.isActive('blockquote'))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        >
          <BiBlock />
        </ToolbarButton>

        <span className="mx-1 h-4 w-px bg-[var(--border)]" />

        <ToolbarButton
          title="Add or edit link"
          active={Boolean(editor?.isActive('link'))}
          disabled={disabled || !editor}
          onClick={setLink}
        >
          <BiLink />
        </ToolbarButton>
        <ToolbarButton
          title="Remove link"
          disabled={disabled || !editor || !editor?.isActive('link')}
          onClick={() => editor?.chain().focus().unsetLink().run()}
        >
          <BiUnlink />
        </ToolbarButton>

        <span className="mx-1 h-4 w-px bg-[var(--border)]" />

        <ToolbarButton
          title="Undo"
          disabled={disabled || !editor || !editor?.can().undo()}
          onClick={() => editor?.chain().focus().undo().run()}
        >
          <BiUndo />
        </ToolbarButton>
        <ToolbarButton
          title="Redo"
          disabled={disabled || !editor || !editor?.can().redo()}
          onClick={() => editor?.chain().focus().redo().run()}
        >
          <BiRedo />
        </ToolbarButton>
      </div>

      <EditorContent editor={editor} />
    </div>
  );
}
