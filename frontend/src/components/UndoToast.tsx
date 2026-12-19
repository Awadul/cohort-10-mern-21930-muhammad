import { useEffect, useRef, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import styles from './UndoToast.module.css';

export interface UndoToastProps {
  noteTitle: string;
  verb?: string;
  onUndo: () => void;
  onDismiss: () => void;
  durationMs?: number;
}

export default function UndoToast({
  noteTitle,
  verb = 'Deleted',
  onUndo,
  onDismiss,
  durationMs = 10000,
}: UndoToastProps) {
  const [isPaused, setIsPaused] = useState(false);
  const remainingRef = useRef(durationMs);
  const startedAtRef = useRef(0);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (isPaused) return;
    startedAtRef.current = Date.now();
    const timer = window.setTimeout(() => {
      remainingRef.current = 0;
      onDismissRef.current();
    }, remainingRef.current);
    return () => {
      window.clearTimeout(timer);
      remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedAtRef.current));
    };
  }, [isPaused]);

  return (
    <div
      className={styles.toastContainer}
      aria-live="polite"
      aria-atomic="true"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setIsPaused(false);
        }
      }}
    >
      <span className={styles.message}>
        {verb} <strong>{noteTitle || 'Untitled'}</strong>
      </span>
      <button
        type="button"
        className={styles.undoBtn}
        onClick={onUndo}
        title="Undo deletion (press Z)"
      >
        <RotateCcw size={14} />
        <span>Undo</span>
      </button>
      <button
        type="button"
        className={styles.closeBtn}
        onClick={onDismiss}
        aria-label="Dismiss toast"
      >
        <X size={15} />
      </button>
    </div>
  );
}
