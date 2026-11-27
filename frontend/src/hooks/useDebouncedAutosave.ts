import { useState, useEffect, useRef, useCallback } from 'react';
import type { NoteInput, NoteStatus } from '../types';
import type { SaveStatus } from '../components/NoteEditorHeader';

export interface UseDebouncedAutosaveOptions {
  noteId?: string;
  isOpen: boolean;
  title: string;
  contentVersion?: number;
  color: NoteInput['color'];
  status?: NoteStatus | null;
  isPinned: boolean;
  tags: string[];
  getContent: () => string;
  onSave: (payload: NoteInput) => Promise<void>;
  onError?: (message: string) => void;
  delayMs?: number;
  retryDelayMs?: number;
  maxAutoRetries?: number;
}

export function useDebouncedAutosave({
  noteId,
  isOpen,
  title,
  contentVersion = 0,
  color,
  status = null,
  isPinned,
  tags,
  getContent,
  onSave,
  onError,
  delayMs = 1500,
  retryDelayMs = 3000,
  maxAutoRetries = 2,
}: UseDebouncedAutosaveOptions) {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryCountRef = useRef<number>(0);
  const isInitialMount = useRef<boolean>(true);
  const isDirtyRef = useRef<boolean>(false);
  const isSavingRef = useRef<boolean>(false);
  const lastSavedSignatureRef = useRef<string>('');

  const onSaveRef = useRef(onSave);
  const onErrorRef = useRef(onError);
  const getContentRef = useRef(getContent);
  const latestStateRef = useRef({ noteId, title, color, status, isPinned, tags, signature: '' });

  onSaveRef.current = onSave;
  onErrorRef.current = onError;
  getContentRef.current = getContent;

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const executeSave = useCallback(async (): Promise<boolean> => {
    const snap = latestStateRef.current;
    if (!snap.noteId || isSavingRef.current) return true;
    clearTimers();
    isSavingRef.current = true;
    setSaveStatus('saving');
    try {
      await onSaveRef.current({
        id: snap.noteId,
        title: snap.title.trim() || 'Untitled',
        content: getContentRef.current(),
        color: snap.color,
        status: snap.status,
        isPinned: snap.isPinned,
        tags: snap.tags,
      });
      lastSavedSignatureRef.current = snap.signature;
      isDirtyRef.current = false;
      retryCountRef.current = 0;
      setSaveStatus('saved');
      onErrorRef.current?.('');
      return true;
    } catch (err) {
      console.error('Autosave error:', err);
      setSaveStatus('error');
      onErrorRef.current?.('Autosave failed. Your text is kept.');
      if (retryCountRef.current < maxAutoRetries) {
        retryCountRef.current += 1;
        retryTimerRef.current = setTimeout(() => {
          void executeSave();
        }, retryDelayMs);
      }
      return false;
    } finally {
      isSavingRef.current = false;
    }
  }, [clearTimers, maxAutoRetries, retryDelayMs]);

  useEffect(() => {
    setSaveStatus(noteId ? 'idle' : 'draft');
    isInitialMount.current = true;
    isDirtyRef.current = false;
    retryCountRef.current = 0;
    lastSavedSignatureRef.current = '';
    clearTimers();
  }, [noteId, clearTimers]);

  useEffect(() => {
    if (!isOpen || !noteId) return;

    const snapshotSignature = JSON.stringify({
      noteId,
      title,
      contentVersion,
      color,
      status,
      isPinned,
      tags,
    });
    latestStateRef.current = {
      noteId,
      title,
      color,
      status,
      isPinned,
      tags,
      signature: snapshotSignature,
    };

    if (isInitialMount.current) {
      isInitialMount.current = false;
      lastSavedSignatureRef.current = snapshotSignature;
      return;
    }

    if (snapshotSignature === lastSavedSignatureRef.current) {
      return;
    }

    isDirtyRef.current = true;
    retryCountRef.current = 0;
    clearTimers();
    setSaveStatus('draft');

    timerRef.current = setTimeout(() => {
      void executeSave();
    }, delayMs);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [noteId, isOpen, title, contentVersion, color, status, isPinned, tags, delayMs, clearTimers, executeSave]);

  const flushSave = useCallback(async (): Promise<boolean> => {
    if (!latestStateRef.current.noteId || !isDirtyRef.current) return true;
    return executeSave();
  }, [executeSave]);

  useEffect(() => {
    if (!isOpen || !noteId) return;
    const handleBeforeUnload = () => {
      if (isDirtyRef.current) {
        void executeSave();
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (isDirtyRef.current) {
        void executeSave();
      }
      clearTimers();
    };
  }, [isOpen, noteId, executeSave, clearTimers]);

  return {
    saveStatus,
    setSaveStatus,
    clearTimer: clearTimers,
    flushSave,
    retrySave: executeSave,
  };
}
