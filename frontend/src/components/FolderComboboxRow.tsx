import { useState, useRef, useEffect, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { Folder, Plus, X } from 'lucide-react';
import styles from './NoteEditor.module.css';

export interface FolderComboboxRowProps {
  tags: string[];
  availableFolders?: string[];
  onAddFolder: (folder: string) => void;
  onRemoveFolder: (folder: string) => void;
}

export default function FolderComboboxRow({
  tags,
  availableFolders = [],
  onAddFolder,
  onRemoveFolder,
}: FolderComboboxRowProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [errorText, setErrorText] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const visibleFolders = tags.filter((t) => t !== 'archive');
  const shownChips = visibleFolders.slice(0, 2);
  const overflowCount = Math.max(0, visibleFolders.length - 2);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setErrorText('');
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  const openCombobox = () => {
    flushSync(() => {
      setQuery('');
      setErrorText('');
      setIsOpen(true);
    });
    inputRef.current?.focus();
  };

  const commitFolder = (rawName: string) => {
    const normalized = rawName.trim().toLowerCase().replace(/^#+/, '').replace(/\s+/g, '-');
    if (!normalized) return;
    if (normalized === 'archive') {
      setErrorText('Use Archive in the More menu instead.');
      return;
    }
    if (!visibleFolders.includes(normalized)) {
      onAddFolder(normalized);
    }
    setQuery('');
    setErrorText('');
    setIsOpen(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      setIsOpen(false);
      setErrorText('');
      return;
    }
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commitFolder(query);
    }
  };

  const normalizedQuery = query.trim().toLowerCase().replace(/^#+/, '');
  const suggestions = availableFolders
    .filter((f) => f !== 'archive' && !visibleFolders.includes(f))
    .filter((f) => !normalizedQuery || f.toLowerCase().includes(normalizedQuery))
    .slice(0, 5);

  return (
    <div className={styles.folderRow} ref={wrapRef}>
      {shownChips.map((folder) => (
        <span key={folder} className={styles.folderChip}>
          <Folder size={12} aria-hidden="true" />
          <span>#{folder}</span>
          <button
            type="button"
            className={styles.removeTagBtn}
            onClick={() => onRemoveFolder(folder)}
            aria-label={`Remove folder ${folder}`}
          >
            <X size={12} />
          </button>
        </span>
      ))}
      {overflowCount > 0 && (
        <span className={styles.folderOverflowBadge} aria-label={`${overflowCount} more folders`}>
          +{overflowCount}
        </span>
      )}

      <div className={styles.folderPickerWrap}>
        <button
          type="button"
          className={styles.addFolderBtn}
          onClick={() => (isOpen ? setIsOpen(false) : openCombobox())}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
        >
          <Plus size={12} aria-hidden="true" />
          <span>{visibleFolders.length === 0 ? 'Add folder' : 'Folder'}</span>
        </button>

        {isOpen && (
          <div className={styles.folderPopover} role="listbox" aria-label="Folders">
            <input
              ref={inputRef}
              type="text"
              className={styles.folderComboInput}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (errorText) setErrorText('');
              }}
              onKeyDown={handleKeyDown}
              placeholder="Pick or type folder..."
              aria-label="Folder name"
            />
            {errorText && (
              <span className={styles.tagErrorText} role="alert">
                {errorText}
              </span>
            )}
            {suggestions.map((folder) => (
              <button
                key={folder}
                type="button"
                role="option"
                aria-selected={false}
                className={styles.folderOptionBtn}
                onClick={() => commitFolder(folder)}
              >
                <Folder size={12} aria-hidden="true" />
                <span>#{folder}</span>
              </button>
            ))}
            {normalizedQuery &&
              normalizedQuery !== 'archive' &&
              !visibleFolders.includes(normalizedQuery) &&
              !suggestions.includes(normalizedQuery) && (
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  className={styles.folderOptionBtn}
                  onClick={() => commitFolder(normalizedQuery)}
                >
                  <Plus size={12} aria-hidden="true" />
                  <span>Create #{normalizedQuery}</span>
                </button>
              )}
          </div>
        )}
      </div>
    </div>
  );
}
