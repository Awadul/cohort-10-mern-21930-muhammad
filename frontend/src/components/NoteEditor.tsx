import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import NoteEditorHeader from './NoteEditorHeader';
import FolderComboboxRow from './FolderComboboxRow';
import { useDebouncedAutosave } from '../hooks/useDebouncedAutosave';
import { downloadExportedNotes } from '../utils/noteExport';
import type { Note, NoteInput, NoteColor, NoteStatus } from '../types';
import styles from './NoteEditor.module.css';

const TipTapSurface = lazy(() => import('./TipTapSurface'));

export interface NoteEditorProps {
  note: Note | NoteInput | null;
  isOpen: boolean;
  availableFolders?: string[];
  onClose: () => void;
  onSave: (notePayload: NoteInput) => Promise<void>;
}

export default function NoteEditor(props: NoteEditorProps) {
  if (!props.isOpen) return null;
  return <NoteEditorDrawer {...props} />;
}

function NoteEditorDrawer({
  note,
  isOpen,
  availableFolders = [],
  onClose,
  onSave,
}: NoteEditorProps) {
  const [title, setTitle] = useState<string>(() => note?.title || '');
  const [color, setColor] = useState<NoteColor>(() => note?.color || 'slate');
  const [status, setStatus] = useState<NoteStatus | null>(() => note?.status ?? null);
  const [isPinned, setIsPinned] = useState<boolean>(() => Boolean(note?.isPinned));
  const [tags, setTags] = useState<string[]>(() => (Array.isArray(note?.tags) ? note.tags : []));
  const [contentVersion, setContentVersion] = useState<number>(0);
  const [isFocusMode, setIsFocusMode] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string>('');
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState<boolean>(false);
  const [isBodyMountReady, setIsBodyMountReady] = useState<boolean>(false);

  const editorGetterRef = useRef<(() => string) | null>(null);
  const hasFocusedTitleRef = useRef<boolean>(false);
  const initializedNoteRef = useRef<Note | NoteInput | null | undefined>(note);

  useEffect(() => {
    setIsBodyMountReady(true);
  }, []);

  const attachTitleRef = (node: HTMLInputElement | null) => {
    if (node && isOpen && !hasFocusedTitleRef.current && !note?.id) {
      hasFocusedTitleRef.current = true;
      node.focus();
    }
  };

  const registerContentGetter = useCallback((getter: (() => string) | null) => {
    editorGetterRef.current = getter;
  }, []);

  const handleContentUpdate = useCallback(() => {
    setContentVersion((prev) => prev + 1);
  }, []);

  const getEditorContent = useCallback(
    () => (editorGetterRef.current ? editorGetterRef.current() : (note?.content || '')),
    [note?.content]
  );

  const { saveStatus, setSaveStatus, clearTimer, flushSave, retrySave } = useDebouncedAutosave({
    noteId: note?.id,
    isOpen,
    title,
    contentVersion,
    color,
    status,
    isPinned,
    tags,
    getContent: getEditorContent,
    onSave,
    onError: (msg) => setSaveError(msg),
  });

  useEffect(() => {
    if (initializedNoteRef.current !== note) {
      initializedNoteRef.current = note;
      hasFocusedTitleRef.current = false;
      setTitle(note?.title || '');
      setColor(note?.color || 'slate');
      setStatus(note?.status ?? null);
      setIsPinned(Boolean(note?.isPinned));
      setTags(Array.isArray(note?.tags) ? note.tags : []);
      setContentVersion(0);
      setSaveError('');
      setIsConfirmingDiscard(false);
    }
  }, [note]);

  const requestClose = useCallback(async () => {
    if (saveStatus === 'saving') return;
    if (note?.id && (saveStatus === 'draft' || saveStatus === 'error')) {
      const ok = await flushSave();
      if (!ok && !isConfirmingDiscard) {
        setIsConfirmingDiscard(true);
        return;
      }
      onClose();
      return;
    }
    const strippedBody = getEditorContent().replace(/<[^>]+>/g, '').trim();
    const isUnsavedNewDraft = !note?.id && (title.trim().length > 0 || strippedBody.length > 0);
    if (isUnsavedNewDraft && !isConfirmingDiscard) {
      setIsConfirmingDiscard(true);
      return;
    }
    onClose();
  }, [saveStatus, flushSave, getEditorContent, note?.id, title, isConfirmingDiscard, onClose]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && saveStatus !== 'saving') {
        event.preventDefault();
        void requestClose();
      } else if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        setIsFocusMode((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [requestClose, saveStatus]);

  const isArchived = tags.includes('archive');
  const canToggleArchive = Boolean(note?.id && !note.id.startsWith('guest-'));

  const handleManualSave = async () => {
    clearTimer();
    setSaveError('');
    setSaveStatus('saving');
    try {
      await onSave({
        id: note?.id,
        title: title.trim() || 'Untitled',
        content: getEditorContent(),
        color,
        status,
        isPinned,
        tags,
      });
      setSaveStatus('saved');
      onClose();
    } catch (err) {
      console.error('Failed to save note:', err);
      setSaveStatus('error');
      setSaveError('Failed to save note. Check your connection and try again.');
    }
  };

  const handleToggleArchive = async () => {
    if (!canToggleArchive || !note?.id || saveStatus === 'saving') return;
    clearTimer();
    const nextTags = isArchived
      ? tags.filter((tag) => tag !== 'archive')
      : [...tags, 'archive'];
    setSaveError('');
    setSaveStatus('saving');
    try {
      await onSave({
        id: note.id,
        title: title.trim() || 'Untitled',
        content: getEditorContent(),
        color,
        status,
        isPinned,
        tags: nextTags,
      });
      setTags(nextTags);
      setSaveStatus('saved');
      onClose();
    } catch (err) {
      console.error('Failed to update archive status:', err);
      setSaveStatus('error');
      setSaveError('Could not update archive status. Please try again.');
    }
  };

  const drawerMarkup = (
    <div
      className={`inkWorkspace ${styles.overlay}`}
      onClick={() => void requestClose()}
    >
      <div
        className={`${styles.drawer} ${isFocusMode ? styles.drawerFocus : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={note?.id ? 'Edit Note' : 'Create Note'}
        onClick={(e) => e.stopPropagation()}
      >
        <NoteEditorHeader
          isEditing={Boolean(note?.id)}
          isFocusMode={isFocusMode}
          saveStatus={saveStatus}
          status={status}
          isPinned={isPinned}
          color={color}
          isArchived={isArchived}
          onStatusChange={setStatus}
          onTogglePin={() => setIsPinned((prev) => !prev)}
          onColorChange={setColor}
          onToggleFocusMode={() => setIsFocusMode((prev) => !prev)}
          onToggleArchive={canToggleArchive ? () => void handleToggleArchive() : undefined}
          onExportCurrentNote={
            note?.id
              ? (format) => {
                  downloadExportedNotes(
                    [
                      {
                        ...(note as Note),
                        title: title.trim() || 'Untitled',
                        content: getEditorContent(),
                        color,
                        status,
                        isPinned,
                        tags,
                      },
                    ],
                    format,
                    'single',
                    title.trim() || 'note'
                  );
                }
              : undefined
          }
          onClose={() => void requestClose()}
        />

        <div className={styles.drawerBody}>
          {saveError && (
            <div className={styles.saveErrorBanner} role="alert">
              <span>{saveError}</span>
              {note?.id && (
                <button
                  type="button"
                  className={styles.confirmCancelBtn}
                  onClick={() => void retrySave()}
                >
                  Retry
                </button>
              )}
            </div>
          )}
          {isConfirmingDiscard && (
            <div className={styles.saveErrorBanner} role="alertdialog" aria-label="Confirm discard unsaved changes">
              <span>{note?.id ? 'Discard unsaved changes?' : 'Discard unsaved draft?'}</span>
              <div className={styles.confirmActionsRow}>
                <button
                  type="button"
                  className={styles.confirmCancelBtn}
                  onClick={() => setIsConfirmingDiscard(false)}
                >
                  Keep editing
                </button>
                <button
                  type="button"
                  className={styles.confirmDangerBtn}
                  onClick={onClose}
                >
                  Discard
                </button>
              </div>
            </div>
          )}
          <input
            ref={attachTitleRef}
            type="text"
            className={styles.titleInput}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Note title..."
            aria-label="Note title"
          />

          <FolderComboboxRow
            tags={tags}
            availableFolders={availableFolders}
            onAddFolder={(folder) => !tags.includes(folder) && setTags([...tags, folder])}
            onRemoveFolder={(folder) => setTags(tags.filter((t) => t !== folder))}
          />

          {isBodyMountReady ? (
            <Suspense fallback={<div className={styles.editorLoading}>Loading editor...</div>}>
              <TipTapSurface
                noteIdentity={note}
                initialContent={note?.content || ''}
                isFocusMode={isFocusMode}
                onContentUpdate={handleContentUpdate}
                registerContentGetter={registerContentGetter}
              />
            </Suspense>
          ) : (
            <div className={styles.editorLoading}>Loading editor...</div>
          )}
        </div>

        <div className={styles.drawerFooter}>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={() => void requestClose()}
            disabled={saveStatus === 'saving'}
          >
            {note?.id && saveStatus === 'saved' ? 'Close' : 'Cancel'}
          </button>
          <button
            type="button"
            className={styles.saveBtn}
            onClick={() => void handleManualSave()}
            disabled={saveStatus === 'saving'}
          >
            {saveStatus === 'saving' ? 'Saving...' : 'Save Note'}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(drawerMarkup, document.body) : drawerMarkup;
}
