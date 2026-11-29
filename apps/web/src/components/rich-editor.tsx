'use client';

import { useEffect, useRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import 'katex/dist/katex.min.css';
import { cn } from '@examora/ui';
import { Bold, Italic, Code, List, ListOrdered, Quote, Heading2, Undo, Redo } from 'lucide-react';

interface RichEditorProps {
  content?: string;
  onChange?: (html: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  className?: string;
}

export function RichEditor({ content, onChange, placeholder, readOnly, className }: RichEditorProps) {
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Image,
      Placeholder.configure({ placeholder: placeholder ?? 'Start writing...' }),
    ],
    content: content ?? '',
    editable: !readOnly,
    onUpdate: ({ editor }) => onChangeRef.current?.(editor.getHTML()),
  });

  if (readOnly) {
    return <div className={cn('prose prose-sm max-w-none', className)} dangerouslySetInnerHTML={{ __html: content ?? '' }} />;
  }

  const toolbarButtons = [
    { icon: Bold, title: 'Bold', action: () => editor?.chain().focus().toggleBold().run(), active: () => !!editor?.isActive('bold') },
    { icon: Italic, title: 'Italic', action: () => editor?.chain().focus().toggleItalic().run(), active: () => !!editor?.isActive('italic') },
    { icon: Code, title: 'Code', action: () => editor?.chain().focus().toggleCode().run(), active: () => !!editor?.isActive('code') },
    { icon: Heading2, title: 'Heading', action: () => editor?.chain().focus().toggleHeading({ level: 2 }).run(), active: () => !!editor?.isActive('heading') },
    { icon: List, title: 'Bullet List', action: () => editor?.chain().focus().toggleBulletList().run(), active: () => !!editor?.isActive('bulletList') },
    { icon: ListOrdered, title: 'Ordered List', action: () => editor?.chain().focus().toggleOrderedList().run(), active: () => !!editor?.isActive('orderedList') },
    { icon: Quote, title: 'Blockquote', action: () => editor?.chain().focus().toggleBlockquote().run(), active: () => !!editor?.isActive('blockquote') },
    { icon: Undo, title: 'Undo', action: () => editor?.chain().focus().undo().run(), active: () => false },
    { icon: Redo, title: 'Redo', action: () => editor?.chain().focus().redo().run(), active: () => false },
  ];

  return (
    <div className={cn('border rounded-md overflow-hidden', className)}>
      <div className="flex flex-wrap gap-1 p-2 border-b bg-muted/30">
        {toolbarButtons.map((btn) => (
          <button key={btn.title} type="button" title={btn.title} onClick={btn.action}
            className={cn('p-1.5 rounded hover:bg-muted transition-colors', btn.active() && 'bg-primary text-primary-foreground')}>
            <btn.icon className="h-3.5 w-3.5" />
          </button>
        ))}
        <button type="button" title="Insert Math"
          onClick={() => { const tex = prompt('LaTeX (e.g. x^2):'); if (tex && editor) editor.chain().focus().insertContent(`$$${tex}$$`).run(); }}
          className="px-2 py-1 text-xs rounded hover:bg-muted font-mono">∑ Math</button>
      </div>
      <EditorContent editor={editor} className="prose prose-sm max-w-none p-3 min-h-[100px] focus-within:outline-none" />
    </div>
  );
}
