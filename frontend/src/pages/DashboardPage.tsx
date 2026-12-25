import { useState, useRef, useEffect, useCallback, type ChangeEvent } from 'react';
import { flushSync } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { Pin, Plus, Archive, Trash2, Minimize2 } from 'lucide-react';
import Layout from '../components/Layout';
import SearchBar from '../components/SearchBar';
import NoteCard from '../components/NoteCard';
import NoteEditor from '../components/NoteEditor';
import ExportImportActions from '../components/ExportImportActions';
import NotesEmptyState from '../components/NotesEmptyState';
import BentoStatsBar from '../components/BentoStatsBar';
import CommandPalette, { type CommandPaletteHandle } from '../components/CommandPalette';
import type { QuickAddBarHandle } from '../components/QuickAddBar';
import UndoToast from '../components/UndoToast';
import ViewModeToggle, { type ViewMode } from '../components/ViewModeToggle';
import KanbanBoard from '../components/KanbanBoard';
import KeyboardHelpModal from '../components/KeyboardHelpModal';
import AddFolderModal from '../components/AddFolderModal';
import { useNotes } from '../hooks/useNotes';
import { usePaletteShortcut } from '../hooks/usePaletteShortcut';
import { useWorkspaceKeyboardNav } from '../hooks/useWorkspaceKeyboardNav';
import { useSoftDelete } from '../hooks/useSoftDelete';
import { useAuth, GUEST_SYNC_COUNT_KEY, GUEST_SYNC_ERROR_KEY } from '../context/AuthContext';
import { downloadExportedNotes, type ExportFormat, type ExportScope } from '../utils/noteExport';
import {
  markDashboardMount,
  beginCaptureFlow,
  cancelCaptureFlow,
  completeCaptureFlow,
  beginStageMoveFlow,
  cancelStageMoveFlow,
  completeStageMoveFlow,
} from '../utils/localMetrics';
import { hasOpenModalOrPalette } from '../utils/shortcutPreferences';
import type { Note, NoteInput, NoteStatus } from '../types';
import styles from './DashboardPage.module.css';

const FOCUS_MODE_STORAGE_KEY = 'notes_focus_mode';

export default function DashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialUrlTag = searchParams.get('tag') || '';

  const {
    notes, isLoading, errorMessage, pendingOfflineCount, isOffline, fetchNotes, searchQuery, setSearchQuery, selectedTag, setSelectedTag,
    allTags, addCustomFolder, createNote, updateNote, deleteNote, togglePin, exportNotes, importNotes,
    removeNoteLocally, restoreNoteLocally,
  } = useNotes({ initialTag: initialUrlTag });
  const { logout } = useAuth();

  useEffect(() => {
    const urlTag = searchParams.get('tag') || '';
    setSelectedTag(urlTag);
  }, [searchParams, setSelectedTag]);

  const handleSelectFolder = (tag: string) => {
    setFilterMode('all');
    setSearchParams(tag ? { tag } : {});
  };

  const [activeNoteForEdit, setActiveNoteForEdit] = useState<Note | NoteInput | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isMobileFolderModalOpen, setIsMobileFolderModalOpen] = useState(false);
  const [archivedUndo, setArchivedUndo] = useState<{ label: string; items: Array<{ id: string; prevTags: string[] }> } | null>(null);
  const [statusNotice, setStatusNotice] = useState<{ text: string; isError?: boolean; actionLabel?: string; onAction?: () => void } | null>(null);
  const [filterMode, setFilterMode] = useState('all');
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [isConfirmingBatchDelete, setIsConfirmingBatchDelete] = useState(false);
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>([]);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    try {
      return (localStorage.getItem('notes_view_mode') as ViewMode) || 'grid';
    } catch {
      return 'grid';
    }
  });
  const [isFocusMode, setIsFocusMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(FOCUS_MODE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const searchInputRef = useRef<HTMLInputElement>(null);
  const quickAddRef = useRef<QuickAddBarHandle>(null);
  const commandPaletteRef = useRef<CommandPaletteHandle>(null);
  const exitFocusBtnRef = useRef<HTMLButtonElement>(null);
  const wasFocusModeRef = useRef(isFocusMode);

  const applyFocusMode = useCallback((next: boolean) => {
    setIsFocusMode(next);
    try {
      localStorage.setItem(FOCUS_MODE_STORAGE_KEY, String(next));
    } catch {
      /* ignore */
    }
  }, []);

  const toggleFocusMode = useCallback(() => {
    applyFocusMode(!isFocusMode);
  }, [applyFocusMode, isFocusMode]);

  useEffect(() => {
    if (isFocusMode && !wasFocusModeRef.current) {
      exitFocusBtnRef.current?.focus();
    }
    wasFocusModeRef.current = isFocusMode;
  }, [isFocusMode]);

  useEffect(() => {
    if (!isFocusMode) return;
    const handleEscapeFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (isEditorOpen || isHelpOpen || isMobileFolderModalOpen || isSelectionMode || isExportMenuOpen) return;
      if (hasOpenModalOrPalette() || document.querySelector('[role="menu"]')) return;
      event.preventDefault();
      applyFocusMode(false);
    };
    window.addEventListener('keydown', handleEscapeFocus);
    return () => window.removeEventListener('keydown', handleEscapeFocus);
  }, [isFocusMode, isEditorOpen, isHelpOpen, isMobileFolderModalOpen, isSelectionMode, isExportMenuOpen, applyFocusMode]);

  useEffect(() => {
    try {
      const hasSyncError = sessionStorage.getItem(GUEST_SYNC_ERROR_KEY);
      if (hasSyncError) {
        sessionStorage.removeItem(GUEST_SYNC_ERROR_KEY);
        setStatusNotice({
          text: 'Your local Scratchpad drafts could not sync automatically. Open Scratchpad to add them when ready.',
          isError: true,
        });
        return;
      }
      const rawCount = sessionStorage.getItem(GUEST_SYNC_COUNT_KEY);
      if (rawCount) {
        sessionStorage.removeItem(GUEST_SYNC_COUNT_KEY);
        const parsed = Number.parseInt(rawCount, 10);
        if (Number.isFinite(parsed) && parsed > 0) {
          setStatusNotice({
            text: `Synced ${parsed} Scratchpad ${parsed === 1 ? 'note' : 'notes'} to your account.`,
          });
        }
      }
    } catch {
      /* sessionStorage unavailable */
    }
  }, []);

  useEffect(() => {
    if (!statusNotice || statusNotice.isError) return;
    const timer = window.setTimeout(() => setStatusNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [statusNotice]);

  const openCommandPalette = useCallback(() => {
    commandPaletteRef.current?.openSynchronously();
  }, []);

  usePaletteShortcut(openCommandPalette);

  const { deletedNote, triggerSoftDelete, undoDelete, dismissToast } = useSoftDelete({
    onPermanentDelete: deleteNote, onRestoreNote: restoreNoteLocally, onRemoveFromState: removeNoteLocally,
  });

  const safeNotes = Array.isArray(notes)
    ? notes.filter((n): n is Note => Boolean(n && typeof n === 'object' && n.id))
    : [];
  const activeNotes = safeNotes.filter((n) => !(Array.isArray(n.tags) && n.tags.includes('archive')));

  const hasMarkedMountRef = useRef(false);
  const activeNotesCount = activeNotes.length;
  useEffect(() => {
    if (!isLoading && !hasMarkedMountRef.current) {
      hasMarkedMountRef.current = true;
      markDashboardMount(activeNotesCount);
    }
  }, [isLoading, activeNotesCount]);
  const safeTags = (Array.isArray(allTags) ? allTags : []).filter((tag) => tag !== 'archive');
  const displayedNotes = safeNotes.filter((n: Note) =>
    !selectedTag && Array.isArray(n.tags) && n.tags.includes('archive')
      ? false
      : filterMode === 'pinned'
        ? n.isPinned
        : true
  );
  const pinnedNotes = filterMode === 'all' ? displayedNotes.filter((n) => n.isPinned) : [];
  const regularNotes = filterMode === 'all' && pinnedNotes.length > 0
    ? displayedNotes.filter((n) => !n.isPinned)
    : displayedNotes;
  const orderedNotes = [...pinnedNotes, ...regularNotes];
  const pinnedCount = activeNotes.filter((n) => n.isPinned).length;

  const handleChangeViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem('notes_view_mode', mode);
    } catch {
      /* ignore */
    }
    if (mode === 'board') {
      setIsSelectionMode(false);
      setIsConfirmingBatchDelete(false);
      setSelectedNoteIds([]);
    }
  };

  const openEditor = (targetNote: Note | NoteInput | null = null) => {
    flushSync(() => {
      if (targetNote && 'id' in targetNote && targetNote.id) {
        beginStageMoveFlow('editor');
        setActiveNoteForEdit(targetNote);
      } else if (targetNote) {
        beginCaptureFlow('editor');
        setActiveNoteForEdit(targetNote);
      } else if (selectedTag) {
        beginCaptureFlow('editor');
        setActiveNoteForEdit({ tags: [selectedTag] });
      } else {
        beginCaptureFlow('editor');
        setActiveNoteForEdit(null);
      }
      setIsEditorOpen(true);
    });
  };

  const { focusedIndex } = useWorkspaceKeyboardNav({
    notes: orderedNotes,
    isModalOpen: isEditorOpen || isHelpOpen || isMobileFolderModalOpen,
    isDisabled: viewMode === 'board',
    onSelectNote: openEditor,
    onTogglePin: togglePin,
    onDeleteNote: (id) => { const n = orderedNotes.find((item) => item.id === id); if (n) triggerSoftDelete(n); },
    onUndoDelete: undoDelete,
    onOpenNewNote: () => openEditor(null),
    onToggleHelp: () => setIsHelpOpen((prev) => !prev),
    onFocusSearch: () => searchInputRef.current?.focus(),
    onFocusQuickAdd: () => {
      quickAddRef.current?.openSynchronously();
    },
  });

  const handleImportFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const imported = await importNotes(file);
      setStatusNotice({
        text: `Imported ${imported.length} ${imported.length === 1 ? 'note' : 'notes'}.`,
      });
    } catch (err) {
      console.error('Import notes failed:', err);
      setStatusNotice({
        text: err instanceof Error ? err.message : 'Could not import notes file.',
        isError: true,
      });
    } finally {
      event.target.value = '';
    }
  };

  useEffect(() => {
    if (!isSelectionMode) return;
    const handleEscapeSelection = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isEditorOpen && !isHelpOpen && !hasOpenModalOrPalette()) {
        setIsSelectionMode(false);
        setIsConfirmingBatchDelete(false);
        setSelectedNoteIds([]);
      }
    };
    window.addEventListener('keydown', handleEscapeSelection);
    return () => window.removeEventListener('keydown', handleEscapeSelection);
  }, [isSelectionMode, isEditorOpen, isHelpOpen]);

  const toggleSelectNote = (id: string) => {
    setIsSelectionMode(true);
    setIsConfirmingBatchDelete(false);
    setSelectedNoteIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const resetSelection = () => {
    setIsSelectionMode(false);
    setIsConfirmingBatchDelete(false);
    setSelectedNoteIds([]);
  };

  const handleBatchStage = async (nextStatus: NoteStatus) => {
    if (selectedNoteIds.length === 0) return;
    try {
      await Promise.all(selectedNoteIds.map((id) => updateNote(id, { status: nextStatus })));
      resetSelection();
    } catch (err) {
      console.error('Batch stage update failed:', err);
      setStatusNotice({ text: 'Could not update stages for selected notes.', isError: true });
    }
  };

  const handleBatchPin = async () => {
    if (selectedNoteIds.length === 0) return;
    const selectedSet = activeNotes.filter((n) => selectedNoteIds.includes(n.id));
    const shouldPin = selectedSet.some((n) => !n.isPinned);
    try {
      await Promise.all(selectedNoteIds.map((id) => togglePin(id, shouldPin)));
      resetSelection();
    } catch (err) {
      console.error('Batch pin update failed:', err);
      setStatusNotice({ text: 'Could not update pin state for selected notes.', isError: true });
    }
  };

  const handleBatchArchive = async () => {
    if (selectedNoteIds.length === 0) return;
    const chosen = safeNotes.filter((n) => selectedNoteIds.includes(n.id));
    const undoItems = chosen.map((n) => ({ id: n.id, prevTags: Array.isArray(n.tags) ? [...n.tags] : [] }));
    try {
      await Promise.all(
        chosen.map((n) => {
          const nextTags = Array.isArray(n.tags) && n.tags.includes('archive')
            ? n.tags
            : [...(n.tags || []), 'archive'];
          return updateNote(n.id, { tags: nextTags });
        })
      );
      setArchivedUndo({
        label: `${chosen.length} ${chosen.length === 1 ? 'note' : 'notes'}`,
        items: undoItems,
      });
      resetSelection();
    } catch (err) {
      console.error('Batch archive failed:', err);
      setStatusNotice({ text: 'Could not archive selected notes.', isError: true });
    }
  };

  const handleBatchDelete = async () => {
    if (selectedNoteIds.length === 0) return;
    try {
      await Promise.all(selectedNoteIds.map((id) => deleteNote(id)));
      resetSelection();
    } catch (err) {
      console.error('Batch delete failed:', err);
      setStatusNotice({ text: 'Could not delete selected notes.', isError: true });
    }
  };

  const handleToggleArchiveNote = async (target: Note) => {
    const previousTags = Array.isArray(target.tags) ? [...target.tags] : [];
    const isArchived = previousTags.includes('archive');
    const nextTags = isArchived
      ? previousTags.filter((tag) => tag !== 'archive')
      : [...previousTags, 'archive'];
    try {
      await updateNote(target.id, { tags: nextTags });
      if (!isArchived) {
        setArchivedUndo({
          label: target.title || 'Untitled',
          items: [{ id: target.id, prevTags: previousTags }],
        });
      } else {
        setStatusNotice({ text: `Restored "${target.title || 'Untitled'}" from Archive.` });
      }
    } catch (err) {
      console.error('Toggle archive note failed:', err);
      setStatusNotice({ text: 'Could not update archive status. Please try again.', isError: true });
    }
  };

  const handleUndoArchive = async () => {
    if (!archivedUndo) return;
    const { items } = archivedUndo;
    setArchivedUndo(null);
    try {
      await Promise.all(items.map((item) => updateNote(item.id, { tags: item.prevTags })));
    } catch (err) {
      console.error('Undo archive failed:', err);
      setStatusNotice({ text: 'Could not undo archive. Please try again.', isError: true });
    }
  };

  const handleScopedExport = async (format: ExportFormat, scope: ExportScope) => {
    if (scope === 'selected') {
      const chosen = activeNotes.filter((n) => selectedNoteIds.includes(n.id));
      if (chosen.length > 0) {
        downloadExportedNotes(chosen, format, 'selected');
      }
      return;
    }
    if (scope === 'folder' && selectedTag) {
      const folderNotes = safeNotes.filter((n) => Array.isArray(n.tags) && n.tags.includes(selectedTag));
      downloadExportedNotes(folderNotes, format, 'folder', selectedTag);
      return;
    }
    if (format === 'txt') {
      downloadExportedNotes(activeNotes, 'txt', 'all');
      return;
    }
    await exportNotes(format);
  };

  const handleExportSingleNote = (target: Note, format: ExportFormat) => {
    downloadExportedNotes([target], format, 'single', target.title || 'note');
  };

  const renderNotesList = (list: Note[], offset = 0, isPinnedSection = false) => (
    <div className={viewMode === 'stream' ? styles.notesStream : isPinnedSection ? styles.pinnedGrid : styles.notesGrid}>
      {list.map((singleNote: Note, idx: number) => (
        <NoteCard
          key={singleNote.id}
          note={singleNote}
          isFocused={focusedIndex === offset + idx}
          isSelectionMode={isSelectionMode}
          isSelected={selectedNoteIds.includes(singleNote.id)}
          onToggleSelect={toggleSelectNote}
          onExportNote={handleExportSingleNote}
          onArchive={(n) => void handleToggleArchiveNote(n)}
          onChangeStatus={async (target, nextStatus) => {
            if ((target.status ?? null) === nextStatus) return;
            try {
              await updateNote(target.id, { status: nextStatus });
              completeStageMoveFlow('card_menu', 2);
            } catch (err) {
              console.error('Update card stage failed:', err);
              setStatusNotice({ text: 'Could not update note stage. Please try again.', isError: true });
            }
          }}
          onSelect={openEditor}
          onTogglePin={togglePin}
          onDelete={() => triggerSoftDelete(singleNote)}
        />
      ))}
    </div>
  );

  const pageHeadingText = selectedTag
    ? `#${selectedTag}`
    : filterMode === 'pinned'
      ? 'Pinned Notes'
      : 'All Notes';

  const showOfflineNotice = Boolean(isOffline || (pendingOfflineCount ?? 0) > 0);
  const primaryNotice = errorMessage
    ? 'error'
    : statusNotice?.isError
      ? 'status-error'
      : showOfflineNotice
        ? 'offline'
        : statusNotice
          ? 'status'
          : null;

  const handleDashboardQuickCreate = async (payload: NoteInput) => {
    await createNote(payload);
    if (viewMode === 'board' && !payload.status) {
      setStatusNotice({
        text: `Saved "${payload.title || 'Untitled'}" to All Notes.`,
        actionLabel: 'Switch to Grid',
        onAction: () => handleChangeViewMode('grid'),
      });
    }
  };

  return (
    <Layout
      onNewNoteClick={() => openEditor(null)}
      onQuickCreateNote={handleDashboardQuickCreate}
      quickAddRef={quickAddRef}
      folders={safeTags}
      selectedFolder={selectedTag}
      onSelectFolder={handleSelectFolder}
      onOpenHelp={() => setIsHelpOpen(true)}
      hasCustomPalette
      isFocusMode={isFocusMode}
      onToggleFocusMode={toggleFocusMode}
      onAddFolder={(tag) => {
        const created = addCustomFolder(tag);
        if (created) handleSelectFolder(created);
      }}
    >
      <div className={styles.container}>
        <div className={styles.pageHeadingRow}>
          <h1 className={styles.pageHeading}>{pageHeadingText}</h1>
          {isFocusMode ? (
            <button
              ref={exitFocusBtnRef}
              type="button"
              className={styles.exitFocusBtn}
              onClick={() => applyFocusMode(false)}
            >
              <Minimize2 size={14} aria-hidden="true" />
              <span>Exit focus mode</span>
            </button>
          ) : (
            <BentoStatsBar
              totalNotes={activeNotes.length} pinnedCount={pinnedCount} totalTags={safeTags.length}
              activeFilter={filterMode === 'pinned' ? 'pinned' : 'all'}
              onOpenCommandPalette={openCommandPalette}
              onFilterAll={() => handleSelectFolder('')}
              onFilterPinned={() => setFilterMode((prev) => (prev === 'pinned' ? 'all' : 'pinned'))}
            />
          )}
        </div>

        {primaryNotice === 'error' && (
          <div className={styles.errorBanner} role="alert">
            <span>{errorMessage}</span>
            <button type="button" className={styles.retryBtn} onClick={() => fetchNotes()}>
              Retry
            </button>
          </div>
        )}

        {primaryNotice === 'status-error' && statusNotice && (
          <div className={styles.errorBanner} role="alert">
            <span>{statusNotice.text}</span>
            <div className={styles.selectionBarActions}>
              {statusNotice.actionLabel && statusNotice.onAction && (
                <button
                  type="button"
                  className={styles.syncDismissBtn}
                  onClick={() => { statusNotice.onAction?.(); setStatusNotice(null); }}
                >
                  {statusNotice.actionLabel}
                </button>
              )}
              <button
                type="button"
                className={styles.retryBtn}
                onClick={() => setStatusNotice(null)}
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {primaryNotice === 'offline' && (
          <div className={styles.syncNoticeBar} role="status">
            <span>
              {(pendingOfflineCount ?? 0) > 0
                ? `Saved on this device (${pendingOfflineCount} waiting to sync)`
                : 'Offline — new captures are saved on this device'}
            </span>
          </div>
        )}

        {primaryNotice === 'status' && statusNotice && (
          <div className={styles.syncNoticeBar} role="status">
            <span>{statusNotice.text}</span>
            <div className={styles.selectionBarActions}>
              {statusNotice.actionLabel && statusNotice.onAction && (
                <button
                  type="button"
                  className={styles.syncDismissBtn}
                  onClick={() => { statusNotice.onAction?.(); setStatusNotice(null); }}
                >
                  {statusNotice.actionLabel}
                </button>
              )}
              <button
                type="button"
                className={styles.syncDismissBtn}
                onClick={() => setStatusNotice(null)}
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <div className={styles.controlsBar}>
          <SearchBar
            ref={searchInputRef}
            value={searchQuery}
            onChange={setSearchQuery}
            onClear={() => setSearchQuery('')}
            onOpenCommandPalette={openCommandPalette}
          />
          <ViewModeToggle currentMode={viewMode} onChangeMode={handleChangeViewMode} />
          <ExportImportActions
            onExport={handleScopedExport}
            onImportFile={handleImportFileChange}
            onOpenCommandPalette={openCommandPalette}
            selectedCount={selectedNoteIds.length}
            activeFolder={selectedTag}
            folderCount={
              selectedTag
                ? safeNotes.filter((n) => Array.isArray(n.tags) && n.tags.includes(selectedTag)).length
                : 0
            }
            totalCount={activeNotes.length}
            isSelectionMode={isSelectionMode}
            isBoardView={viewMode === 'board'}
            isMenuOpen={isExportMenuOpen}
            onMenuOpenChange={setIsExportMenuOpen}
            isFocusMode={isFocusMode}
            onToggleFocusMode={toggleFocusMode}
            onToggleSelectionMode={() => {
              if (isSelectionMode) resetSelection();
              else setIsSelectionMode(true);
            }}
          />
        </div>

        {!isFocusMode && (
        <div className={styles.mobileFolderStrip} role="region" aria-label="Folders">
          <button
            type="button"
            className={`${styles.tagChip} ${!selectedTag ? styles.tagChipActive : ''}`}
            onClick={() => handleSelectFolder('')}
            aria-label="Filter folder All"
          >
            All
          </button>
          {safeTags.map((tag) => (
            <button
              key={tag}
              type="button"
              className={`${styles.tagChip} ${selectedTag === tag ? styles.tagChipActive : ''}`}
              onClick={() => handleSelectFolder(tag)}
              aria-label={`Filter folder #${tag}`}
            >
              #{tag}
            </button>
          ))}
          <button
            type="button"
            className={styles.tagChip}
            onClick={() => setIsMobileFolderModalOpen(true)}
            aria-label="Add folder"
          >
            <Plus size={13} /> Folder
          </button>
        </div>
        )}

        {isSelectionMode && selectedNoteIds.length > 0 && (
          <div className={styles.selectionBar}>
            <span>{selectedNoteIds.length} selected</span>
            <div className={styles.selectionBarActions}>
              <select
                className={styles.batchStageSelect}
                aria-label="Move selected notes to stage"
                value=""
                onChange={(e) => {
                  const chosen = e.target.value as NoteStatus;
                  if (chosen) void handleBatchStage(chosen);
                }}
              >
                <option value="">Move stage...</option>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
              <button type="button" className={styles.secondaryBtn} onClick={() => void handleBatchPin()}>
                <Pin size={14} />
                <span>Pin</span>
              </button>
              <button type="button" className={styles.secondaryBtn} onClick={() => void handleBatchArchive()}>
                <Archive size={14} />
                <span>Archive</span>
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setIsExportMenuOpen(true)}
              >
                Export
              </button>
              {isConfirmingBatchDelete ? (
                <button type="button" className={styles.retryBtn} onClick={() => void handleBatchDelete()}>
                  Confirm delete ({selectedNoteIds.length})
                </button>
              ) : (
                <button type="button" className={styles.secondaryBtn} onClick={() => setIsConfirmingBatchDelete(true)}>
                  <Trash2 size={14} />
                  <span>Delete</span>
                </button>
              )}
              <button type="button" className={styles.secondaryBtn} onClick={resetSelection}>
                Clear
              </button>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className={styles.skeletonGrid} aria-busy="true" aria-label="Loading notes">
            <div className={styles.skeletonCard} /><div className={styles.skeletonCard} />
          </div>
        ) : viewMode === 'board' ? (
          <KanbanBoard
            notes={displayedNotes}
            searchQuery={searchQuery}
            onOpenNote={openEditor}
            onMoveStatus={async (noteId: string, nextStatus: NoteStatus) => {
              try {
                await updateNote(noteId, { status: nextStatus });
              } catch (err) {
                console.error('Move note stage failed:', err);
                setStatusNotice({ text: 'Could not move card stage. Please try again.', isError: true });
              }
            }}
            onCreateInColumn={(status: NoteStatus) => openEditor({ status, ...(selectedTag ? { tags: [selectedTag] } : {}) })}
          />
        ) : displayedNotes.length === 0 ? (
          <NotesEmptyState
            searchQuery={searchQuery}
            activeFolder={selectedTag}
            isPinnedFilter={filterMode === 'pinned'}
            onCreateNote={() => openEditor(null)}
            onClearSearch={() => setSearchQuery('')}
            onShowAllNotes={() => setFilterMode('all')}
            onQuickFirstSave={async (firstTitle) => {
              await createNote({
                title: firstTitle,
                content: '',
                tags: [],
                color: 'slate',
                isPinned: false,
              });
              completeCaptureFlow('quick_add', 2);
            }}
          />
        ) : (
          <>
            {pinnedNotes.length > 0 && (
              <>
                <div className={styles.sectionHeading}>Pinned</div>
                {renderNotesList(pinnedNotes, 0, true)}
              </>
            )}
            <div className={styles.headerWithAction}>
              <div className={`${styles.sectionHeading} ${styles.sectionHeadingCompact}`}>
                {filterMode === 'pinned' ? 'Pinned notes' : 'Recent notes'}
              </div>
            </div>
            {renderNotesList(regularNotes, pinnedNotes.length)}
          </>
        )}

        <NoteEditor
          note={activeNoteForEdit} isOpen={isEditorOpen}
          availableFolders={safeTags}
          onClose={() => {
            cancelCaptureFlow();
            cancelStageMoveFlow();
            setIsEditorOpen(false);
            setActiveNoteForEdit(null);
          }}
          onSave={async (payload) => {
            if (payload.id) {
              const previousTags =
                activeNoteForEdit && 'tags' in activeNoteForEdit && Array.isArray(activeNoteForEdit.tags)
                  ? activeNoteForEdit.tags
                  : [];
              const nextTags = Array.isArray(payload.tags) ? payload.tags : [];
              const wasArchived = previousTags.includes('archive');
              const isNowArchived = nextTags.includes('archive');
              const previousStatus =
                activeNoteForEdit && 'status' in activeNoteForEdit ? (activeNoteForEdit.status ?? null) : null;
              const nextStatus = payload.status ?? null;
              await updateNote(payload.id, payload);
              if (!wasArchived && isNowArchived) {
                setArchivedUndo({
                  label: payload.title || 'Untitled',
                  items: [{ id: payload.id, prevTags: previousTags }],
                });
              }
              if (previousStatus !== nextStatus) {
                completeStageMoveFlow('editor', 2);
              } else {
                cancelStageMoveFlow();
              }
            } else {
              await createNote(payload);
              completeCaptureFlow('editor', 2);
            }
          }}
        />

        <CommandPalette
          ref={commandPaletteRef}
          notes={activeNotes}
          onSelectNote={openEditor} onCreateNote={() => openEditor(null)}
          onTogglePinnedFilter={() => setFilterMode((prev) => (prev === 'pinned' ? 'all' : 'pinned'))}
          onChangeViewMode={handleChangeViewMode}
          onOpenHelp={() => setIsHelpOpen(true)}
          onExportNotes={exportNotes} onLogout={logout}
        />

        <AddFolderModal
          isOpen={isMobileFolderModalOpen}
          existingFolders={safeTags}
          onClose={() => setIsMobileFolderModalOpen(false)}
          onCreateFolder={(tag) => {
            const created = addCustomFolder(tag);
            if (created) handleSelectFolder(created);
          }}
        />

        {deletedNote && <UndoToast noteTitle={deletedNote.title} onUndo={undoDelete} onDismiss={dismissToast} />}
        {!deletedNote && archivedUndo && (
          <UndoToast
            verb="Archived"
            noteTitle={archivedUndo.label}
            onUndo={() => void handleUndoArchive()}
            onDismiss={() => setArchivedUndo(null)}
          />
        )}
        <KeyboardHelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
      </div>
    </Layout>
  );
}
