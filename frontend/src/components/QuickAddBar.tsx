import {
  useState,
  useEffect,
  useRef,
  useImperativeHandle,
  forwardRef,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import { Plus, X, Columns3 } from 'lucide-react';
import {
  beginCaptureFlow,
  recordCaptureStep,
  cancelCaptureFlow,
  completeCaptureFlow,
} from '../utils/localMetrics';
import {
  areSingleKeyShortcutsEnabled,
  shouldIgnoreSingleKeyShortcut,
} from '../utils/shortcutPreferences';
import { BOARD_STAGES } from '../utils/stages';
import type { NoteStatus } from '../types';
import styles from './QuickAddBar.module.css';

export interface QuickAddBarProps {
  activeTag: string;
  onQuickCreate: (title: string, tag: string, status?: NoteStatus) => Promise<void>;
  inputRef?: RefObject<HTMLInputElement | null>;
  expandSignal?: number;
}

export interface QuickAddBarHandle {
  openSynchronously: () => void;
}

const QuickAddBar = forwardRef<QuickAddBarHandle, QuickAddBarProps>(function QuickAddBar(
  { activeTag, onQuickCreate, inputRef, expandSignal = 0 },
  forwardedRef
) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [content, setContent] = useState('');
  const [addToBoard, setAddToBoard] = useState(false);
  const [boardStage, setBoardStage] = useState<NoteStatus>('todo');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [savedNotice, setSavedNotice] = useState('');
  const localInputRef = useRef<HTMLInputElement>(null);
  const resolvedRef = inputRef || localInputRef;

  const openAndFocusSynchronously = useRef<() => void>(() => {});
  openAndFocusSynchronously.current = () => {
    flushSync(() => {
      beginCaptureFlow('quick_add');
      setIsExpanded(true);
    });
    resolvedRef.current?.focus();
  };

  useImperativeHandle(forwardedRef, () => ({
    openSynchronously: () => openAndFocusSynchronously.current(),
  }));

  useEffect(() => {
    const handleGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      const pressedKey = event.key?.toLowerCase();
      if (pressedKey !== 'q' && pressedKey !== 't') return;
      if (shouldIgnoreSingleKeyShortcut(event, { singleKeyEnabled: areSingleKeyShortcutsEnabled() })) {
        return;
      }

      event.preventDefault();
      openAndFocusSynchronously.current();
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  useEffect(() => {
    if (expandSignal > 0) {
      beginCaptureFlow('quick_add');
      setIsExpanded(true);
      resolvedRef.current?.focus();
    }
  }, [expandSignal, resolvedRef]);

  const handleKeyDown = async (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      cancelCaptureFlow();
      setSavedNotice('');
      setIsExpanded(false);
      return;
    }

    if (event.key === 'Enter' && content.trim() && !isSubmitting) {
      event.preventDefault();
      const textToSave = content.trim();
      setIsSubmitting(true);
      setErrorText('');
      setSavedNotice('');
      try {
        if (addToBoard) {
          await onQuickCreate(textToSave, activeTag, boardStage);
          setSavedNotice(`Added to ${BOARD_STAGES.find((s) => s.status === boardStage)?.label || 'Board'}`);
        } else {
          await onQuickCreate(textToSave, activeTag);
          setSavedNotice('Saved to Notes');
        }
        completeCaptureFlow('quick_add', 1);
        setContent('');
        resolvedRef.current?.focus();
      } catch (err) {
        console.error('Quick add failed:', err);
        setErrorText('Failed to save note. Try again.');
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const placeholderText = activeTag
    ? `Quick add a note to #${activeTag}... (press Enter)`
    : 'Quick add a note... (press Enter)';

  if (!isExpanded) {
    return (
      <div className={styles.pillWrapper}>
        <button
          type="button"
          className={styles.collapsedPill}
          onClick={() => openAndFocusSynchronously.current()}
          aria-label="Quick add a note"
          title="Quick add a note (Q)"
        >
          <Plus size={16} />
          <span>Quick add</span>
          <kbd className={styles.pillKbd}>Q</kbd>
        </button>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      {errorText && (
        <div className={styles.errorBanner} role="alert">
          {errorText}
        </div>
      )}
      {!errorText && savedNotice && (
        <div className={styles.savedNotice} role="status">
          {savedNotice}
        </div>
      )}
      <div className={styles.container}>
        <span className={styles.pinIcon} aria-hidden="true">
          <Plus size={18} />
        </span>
        <input
          ref={resolvedRef}
          type="text"
          className={styles.input}
          placeholder={placeholderText}
          value={content}
          disabled={isSubmitting}
          onChange={(event) => {
            setContent(event.target.value);
            if (errorText) setErrorText('');
            if (savedNotice) setSavedNotice('');
          }}
          onKeyDown={handleKeyDown}
          aria-label="Quick note input"
        />
        <button
          type="button"
          className={`${styles.stageChipBtn} ${addToBoard ? styles.stageChipActive : ''}`}
          onClick={() => {
            recordCaptureStep('quick_add', 'toggle_board');
            setAddToBoard((prev) => {
              if (!prev) setBoardStage('todo');
              return !prev;
            });
          }}
          aria-pressed={addToBoard}
          title="Add straight to Board (To Do)"
        >
          <Columns3 size={12} />
          <span>{addToBoard ? 'Board:' : 'Add to board'}</span>
        </button>
        {addToBoard && (
          <select
            className={styles.stageSelect}
            aria-label="Board stage"
            value={boardStage}
            onChange={(e) => setBoardStage(e.target.value as NoteStatus)}
          >
            {BOARD_STAGES.map((stage) => (
              <option key={stage.status} value={stage.status}>
                {stage.label}
              </option>
            ))}
          </select>
        )}
        <kbd className={styles.hintKey}>{isSubmitting ? 'SAVING' : 'ENTER'}</kbd>
        <button
          type="button"
          className={styles.closeBtn}
          onClick={() => {
            cancelCaptureFlow();
            setSavedNotice('');
            setIsExpanded(false);
          }}
          aria-label="Collapse quick add"
          title="Collapse (Esc)"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
});

export default QuickAddBar;
