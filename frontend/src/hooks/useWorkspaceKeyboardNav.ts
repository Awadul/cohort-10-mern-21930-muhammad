import { useEffect, useState } from 'react';
import {
  hasOpenModalOrPalette,
  shouldIgnoreSingleKeyShortcut,
  useSingleKeyShortcutsEnabled,
} from '../utils/shortcutPreferences';
import type { Note } from '../types';

export interface UseWorkspaceKeyboardNavOptions {
  notes: Note[];
  isModalOpen: boolean;
  isDisabled?: boolean;
  onSelectNote: (note: Note) => void;
  onTogglePin: (id: string, isPinned: boolean) => void;
  onDeleteNote: (id: string) => void;
  onUndoDelete?: () => void;
  onOpenNewNote: () => void;
  onToggleHelp: () => void;
  onFocusSearch: () => void;
  onFocusQuickAdd: () => void;
}

export function useWorkspaceKeyboardNav({
  notes,
  isModalOpen,
  isDisabled = false,
  onSelectNote,
  onTogglePin,
  onDeleteNote,
  onUndoDelete,
  onOpenNewNote,
  onToggleHelp,
  onFocusSearch,
  onFocusQuickAdd,
}: UseWorkspaceKeyboardNavOptions) {
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [singleKeyEnabled] = useSingleKeyShortcutsEnabled();

  useEffect(() => {
    if (notes.length === 0) {
      setFocusedIndex(-1);
    } else if (focusedIndex >= notes.length) {
      setFocusedIndex(notes.length - 1);
    }
  }, [notes.length, focusedIndex]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isModalOpen || isDisabled || hasOpenModalOrPalette() || !event.key) return;

      const activeEl = document.activeElement;
      const isInteractiveElement =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        activeEl instanceof HTMLSelectElement ||
        activeEl instanceof HTMLButtonElement ||
        (activeEl instanceof HTMLElement &&
          (activeEl.isContentEditable ||
            Boolean(activeEl.closest('[role="menu"], [role="dialog"], [aria-modal="true"]'))));

      if (isInteractiveElement) return;

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setFocusedIndex((prev) => (notes.length === 0 ? -1 : (prev + 1) % notes.length));
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setFocusedIndex((prev) => (notes.length === 0 ? -1 : (prev - 1 + notes.length) % notes.length));
        return;
      }
      if (event.key === 'Enter' && focusedIndex >= 0 && notes[focusedIndex]) {
        event.preventDefault();
        onSelectNote(notes[focusedIndex]);
        return;
      }

      if (shouldIgnoreSingleKeyShortcut(event, { singleKeyEnabled, isModalOpen })) {
        return;
      }

      const keyLower = event.key.toLowerCase();

      if (event.key === 'j') {
        event.preventDefault();
        setFocusedIndex((prev) => (notes.length === 0 ? -1 : (prev + 1) % notes.length));
      } else if (event.key === 'k') {
        event.preventDefault();
        setFocusedIndex((prev) => (notes.length === 0 ? -1 : (prev - 1 + notes.length) % notes.length));
      } else if (keyLower === 'p' && focusedIndex >= 0 && notes[focusedIndex]) {
        event.preventDefault();
        const note = notes[focusedIndex];
        onTogglePin(note.id, !note.isPinned);
      } else if (keyLower === 'd' && focusedIndex >= 0 && notes[focusedIndex]) {
        event.preventDefault();
        onDeleteNote(notes[focusedIndex].id);
      } else if (keyLower === 'z' && onUndoDelete) {
        event.preventDefault();
        onUndoDelete();
      } else if (keyLower === 't') {
        event.preventDefault();
        onFocusQuickAdd();
      } else if (keyLower === 'n') {
        event.preventDefault();
        onOpenNewNote();
      } else if (event.key === '/') {
        event.preventDefault();
        onFocusSearch();
      } else if (event.key === '?') {
        event.preventDefault();
        onToggleHelp();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    notes,
    focusedIndex,
    isModalOpen,
    isDisabled,
    singleKeyEnabled,
    onSelectNote,
    onTogglePin,
    onDeleteNote,
    onUndoDelete,
    onOpenNewNote,
    onToggleHelp,
    onFocusSearch,
    onFocusQuickAdd,
  ]);

  return {
    focusedIndex,
    setFocusedIndex,
  };
}
