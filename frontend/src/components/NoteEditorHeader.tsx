import { useState, useRef, useEffect } from 'react';
import {
  X,
  Pin,
  MoreHorizontal,
  Maximize2,
  Minimize2,
  Download,
  Archive,
  ArchiveRestore,
  Check,
} from 'lucide-react';
import { BOARD_STAGES } from '../utils/stages';
import type { ExportFormat } from '../utils/noteExport';
import type { NoteColor, NoteStatus } from '../types';
import styles from './NoteEditor.module.css';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'draft' | 'error';

const COLOR_SWATCHES: Array<{ key: NoteColor; label: string; className: string }> = [
  { key: 'slate', label: 'Slate', className: styles.colorSlate },
  { key: 'sage', label: 'Sage', className: styles.colorSage },
  { key: 'teal', label: 'Teal', className: styles.colorTeal },
  { key: 'sand', label: 'Sand', className: styles.colorSand },
  { key: 'lavender', label: 'Lavender', className: styles.colorLavender },
  { key: 'rose', label: 'Rose', className: styles.colorRose },
];

export interface NoteEditorHeaderProps {
  isEditing: boolean;
  isFocusMode: boolean;
  saveStatus?: SaveStatus;
  status: NoteStatus | null;
  isPinned: boolean;
  color: NoteColor;
  isArchived?: boolean;
  onStatusChange: (status: NoteStatus | null) => void;
  onTogglePin: () => void;
  onColorChange: (color: NoteColor) => void;
  onToggleFocusMode: () => void;
  onToggleArchive?: () => void;
  onExportCurrentNote?: (format: ExportFormat) => void;
  onClose: () => void;
}

export default function NoteEditorHeader({
  isEditing,
  isFocusMode,
  saveStatus = 'idle',
  status,
  isPinned,
  color,
  isArchived = false,
  onStatusChange,
  onTogglePin,
  onColorChange,
  onToggleFocusMode,
  onToggleArchive,
  onExportCurrentNote,
  onClose,
}: NoteEditorHeaderProps) {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const moreTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isMoreOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setIsMoreOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [isMoreOpen]);

  let stampLabel = '';
  let stampClass = styles.saveStamp;

  if (saveStatus === 'saving') {
    stampLabel = '[ SAVING... ]';
    stampClass = `${styles.saveStamp} ${styles.saveStampActive}`;
  } else if (saveStatus === 'saved') {
    stampLabel = '[ STAMPED ]';
    stampClass = `${styles.saveStamp} ${styles.saveStampSaved}`;
  } else if (saveStatus === 'error') {
    stampLabel = '[ SAVE FAILED ]';
    stampClass = `${styles.saveStamp} ${styles.saveStampError}`;
  } else if (saveStatus === 'draft') {
    stampLabel = '[ DRAFT ]';
  }

  return (
    <div className={styles.drawerHeader}>
      <div className={styles.headerLeft}>
        <span className={styles.headerTitle}>{isEditing ? 'Edit Note' : 'Create Note'}</span>
        {stampLabel && <span className={stampClass}>{stampLabel}</span>}
      </div>

      <div className={styles.headerActions}>
        <select
          aria-label="Board stage"
          className={styles.headerStageSelect}
          value={status || ''}
          onChange={(e) => onStatusChange((e.target.value || null) as NoteStatus | null)}
        >
          <option value="">No stage</option>
          {BOARD_STAGES.map((stage) => (
            <option key={stage.status} value={stage.status}>
              {stage.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          className={`${styles.iconButton} ${isPinned ? styles.headerPinActive : ''}`}
          onClick={onTogglePin}
          aria-pressed={isPinned}
          aria-label={isPinned ? 'Unpin note' : 'Pin note'}
          title={isPinned ? 'Unpin note' : 'Pin note'}
        >
          <Pin size={16} fill={isPinned ? 'currentColor' : 'none'} />
        </button>

        <div ref={moreMenuRef} className={styles.exportWrap}>
          <button
            ref={moreTriggerRef}
            type="button"
            className={styles.iconButton}
            onClick={() => setIsMoreOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={isMoreOpen}
            aria-label="More editor actions"
            title="More editor actions"
          >
            <MoreHorizontal size={16} />
          </button>

          {isMoreOpen && (
            <div
              className={styles.exportDropdown}
              role="menu"
              aria-label="More editor actions"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setIsMoreOpen(false);
                  moreTriggerRef.current?.focus();
                }
              }}
            >
              <div className={styles.menuSectionLabel}>Color</div>
              <div className={styles.colorSwatchesMenu} role="group" aria-label="Note color">
                {COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.key}
                    type="button"
                    role="menuitemradio"
                    aria-checked={color === swatch.key}
                    aria-label={`Color ${swatch.label}`}
                    title={swatch.label}
                    className={`${styles.colorDot} ${swatch.className} ${
                      color === swatch.key ? styles.colorDotActive : ''
                    }`}
                    onClick={() => {
                      onColorChange(swatch.key);
                      setIsMoreOpen(false);
                    }}
                  >
                    {color === swatch.key && <Check size={11} aria-hidden="true" />}
                  </button>
                ))}
              </div>

              <div className={styles.menuDivider} />

              <button
                type="button"
                role="menuitem"
                className={styles.exportOption}
                onClick={() => {
                  setIsMoreOpen(false);
                  onToggleFocusMode();
                }}
              >
                {isFocusMode ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                <span>{isFocusMode ? 'Exit focus mode' : 'Focus mode'}</span>
              </button>

              {isEditing && onExportCurrentNote && (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    className={styles.exportOption}
                    onClick={() => {
                      setIsMoreOpen(false);
                      onExportCurrentNote('json');
                    }}
                  >
                    <Download size={14} />
                    <span>Export JSON</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className={styles.exportOption}
                    onClick={() => {
                      setIsMoreOpen(false);
                      onExportCurrentNote('markdown');
                    }}
                  >
                    <Download size={14} />
                    <span>Export Markdown</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className={styles.exportOption}
                    onClick={() => {
                      setIsMoreOpen(false);
                      onExportCurrentNote('txt');
                    }}
                  >
                    <Download size={14} />
                    <span>Export Plain Text</span>
                  </button>
                </>
              )}

              {isEditing && onToggleArchive && (
                <>
                  <div className={styles.menuDivider} />
                  <button
                    type="button"
                    role="menuitem"
                    className={styles.exportOption}
                    onClick={() => {
                      setIsMoreOpen(false);
                      onToggleArchive();
                    }}
                  >
                    {isArchived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                    <span>{isArchived ? 'Restore from Archive' : 'Move to Archive'}</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          className={styles.closeButton}
          onClick={onClose}
          aria-label="Close editor"
        >
          <X size={18} />
        </button>
      </div>
    </div>
  );
}
