import { useState, useRef, type KeyboardEvent } from 'react';
import styles from '../pages/DashboardPage.module.css';

export interface NotesEmptyStateProps {
  searchQuery: string;
  activeFolder?: string;
  isPinnedFilter?: boolean;
  onCreateNote: () => void;
  onQuickFirstSave?: (title: string) => Promise<void>;
  onClearSearch?: () => void;
  onShowAllNotes?: () => void;
}

export default function NotesEmptyState({
  searchQuery,
  activeFolder = '',
  isPinnedFilter = false,
  onCreateNote,
  onQuickFirstSave,
  onClearSearch,
  onShowAllNotes,
}: NotesEmptyStateProps) {
  const [firstNoteTitle, setFirstNoteTitle] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const hasAutoFocusedRef = useRef(false);

  const attachFirstInputRef = (node: HTMLInputElement | null) => {
    if (node && !hasAutoFocusedRef.current) {
      hasAutoFocusedRef.current = true;
      node.focus();
    }
  };

  if (searchQuery) {
    return (
      <div className={styles.emptyState}>
        <p className={styles.emptyTitle}>No notes match your search.</p>
        {onClearSearch && (
          <button type="button" className={styles.secondaryBtn} onClick={onClearSearch}>
            Clear search
          </button>
        )}
      </div>
    );
  }

  if (isPinnedFilter) {
    return (
      <div className={styles.emptyState}>
        <p className={styles.emptyTitle}>No pinned notes yet.</p>
        {onShowAllNotes && (
          <button type="button" className={styles.secondaryBtn} onClick={onShowAllNotes}>
            Show all notes
          </button>
        )}
      </div>
    );
  }

  if (activeFolder) {
    return (
      <div className={styles.emptyState}>
        <p className={styles.emptyTitle}>No notes in #{activeFolder} yet.</p>
        <button type="button" className={styles.primaryButton} onClick={onCreateNote}>
          New note
        </button>
      </div>
    );
  }

  const handleKeyDown = async (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || !firstNoteTitle.trim() || isSaving || !onQuickFirstSave) return;
    event.preventDefault();
    const titleToSave = firstNoteTitle.trim();
    setIsSaving(true);
    setSaveError('');
    try {
      await onQuickFirstSave(titleToSave);
      setFirstNoteTitle('');
    } catch (err) {
      console.error('Failed to save first note:', err);
      setSaveError('Could not save note. Try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={styles.emptyState}>
      <div className={styles.firstRunBox}>
        <input
          ref={attachFirstInputRef}
          type="text"
          className={styles.firstRunInput}
          placeholder="Write your first note..."
          aria-label="First note input"
          value={firstNoteTitle}
          disabled={isSaving}
          onChange={(e) => {
            setFirstNoteTitle(e.target.value);
            if (saveError) setSaveError('');
          }}
          onKeyDown={handleKeyDown}
        />
        <p className={styles.emptySubtitle}>
          {saveError || 'Press Enter to save.'}
        </p>
      </div>
    </div>
  );
}
