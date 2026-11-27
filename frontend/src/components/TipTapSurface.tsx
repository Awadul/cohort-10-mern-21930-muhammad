import { useEffect, useRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import EditorToolbar from './EditorToolbar';
import styles from './NoteEditor.module.css';

export interface TipTapSurfaceProps {
  noteIdentity: unknown;
  initialContent: string;
  isFocusMode: boolean;
  onContentUpdate: () => void;
  registerContentGetter: (getter: (() => string) | null) => void;
}

export default function TipTapSurface({
  noteIdentity,
  initialContent,
  isFocusMode,
  onContentUpdate,
  registerContentGetter,
}: TipTapSurfaceProps) {
  const syncedIdentityRef = useRef<unknown>(noteIdentity);

  const editor = useEditor({
    extensions: [StarterKit],
    content: initialContent,
    editorProps: { attributes: { class: styles.tiptapEditor } },
    onUpdate: onContentUpdate,
  });

  useEffect(() => {
    registerContentGetter(() => (editor && !editor.isDestroyed ? editor.getHTML() : initialContent));
    return () => registerContentGetter(null);
  }, [editor, initialContent, registerContentGetter]);

  useEffect(() => {
    if (editor && !editor.isDestroyed && syncedIdentityRef.current !== noteIdentity) {
      syncedIdentityRef.current = noteIdentity;
      editor.commands.setContent(initialContent);
    }
  }, [editor, noteIdentity, initialContent]);

  return (
    <>
      {!isFocusMode && <EditorToolbar editor={editor} />}
      <div className={styles.editorContent}>
        <EditorContent editor={editor} />
      </div>
    </>
  );
}
