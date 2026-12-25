import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import styles from './DashboardStats.module.css';

export interface DashboardStatsProps {
  totalNotes: number;
  pinnedCount: number;
  totalTags: number;
  activeFilter: 'all' | 'pinned';
  onFilterAll: () => void;
  onFilterPinned: () => void;
}

export default function DashboardStats({
  totalNotes,
  pinnedCount,
  totalTags,
  activeFilter,
  onFilterAll,
  onFilterPinned,
}: DashboardStatsProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [isMenuOpen]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const activeItem = menuListRef.current?.querySelector<HTMLButtonElement>('[role="menuitemradio"][aria-checked="true"]');
    activeItem?.focus();
  }, [isMenuOpen]);

  const closeMenu = (returnFocus = false) => {
    setIsMenuOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  };

  const selectFilter = (next: 'all' | 'pinned') => {
    if (next === 'all') {
      onFilterAll();
    } else if (activeFilter !== 'pinned') {
      onFilterPinned();
    }
    setIsMenuOpen(false);
    triggerRef.current?.focus();
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      closeMenu(true);
      return;
    }
    const items = Array.from(
      menuListRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') || []
    );
    if (items.length === 0) return;
    const currentIdx = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(currentIdx + 1 + items.length) % items.length].focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(currentIdx - 1 + items.length) % items.length].focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      items[0].focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1].focus();
    }
  };

  const filterLabel = activeFilter === 'pinned' ? 'Pinned' : 'All';

  return (
    <div className={styles.statsGrid} role="group" aria-label="Notes overview">
      <article className={styles.card}>
        <div className={styles.topRow}>
          <span className={styles.label}>Total notes</span>
          <div
            className={styles.filterMenu}
            ref={menuRef}
            onKeyDown={handleMenuKeyDown}
          >
            <button
              ref={triggerRef}
              type="button"
              className={styles.pillBtn}
              onClick={() => setIsMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              aria-label={`Note filter: ${filterLabel}`}
            >
              {filterLabel}
              <ChevronDown size={13} aria-hidden="true" />
            </button>

            {isMenuOpen && (
              <div className={styles.menu} role="menu" aria-label="Note filter" ref={menuListRef}>
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={activeFilter === 'all'}
                  className={styles.menuItem}
                  onClick={() => selectFilter('all')}
                >
                  <span>All notes</span>
                  {activeFilter === 'all' && <Check size={13} aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={activeFilter === 'pinned'}
                  className={styles.menuItem}
                  onClick={() => selectFilter('pinned')}
                >
                  <span>Pinned notes</span>
                  {activeFilter === 'pinned' && <Check size={13} aria-hidden="true" />}
                </button>
              </div>
            )}
          </div>
        </div>
        <div className={styles.valueRow}>
          <span className={styles.value}>{totalNotes}</span>
          <span className={styles.unit}>{totalNotes === 1 ? 'note' : 'notes'}</span>
        </div>
      </article>

      <article className={`${styles.card} ${styles.cardPinned}`}>
        <div className={styles.topRow}>
          <span className={styles.label}>Pinned</span>
          <button
            type="button"
            className={`${styles.pillBtn} ${activeFilter === 'pinned' ? styles.pillBtnActive : ''}`}
            onClick={onFilterPinned}
            aria-pressed={activeFilter === 'pinned'}
          >
            Pinned
          </button>
        </div>
        <div className={styles.valueRow}>
          <span className={styles.value}>{pinnedCount}</span>
          <span className={styles.unit}>{pinnedCount === 1 ? 'note' : 'notes'}</span>
        </div>
      </article>

      <article className={`${styles.card} ${styles.cardFolders}`}>
        <div className={styles.topRow}>
          <span className={styles.label}>Total folders</span>
          <span className={styles.pillTag}>Folders</span>
        </div>
        <div className={styles.valueRow}>
          <span className={styles.value}>{totalTags}</span>
          <span className={styles.unit}>{totalTags === 1 ? 'folder' : 'folders'}</span>
        </div>
      </article>
    </div>
  );
}
