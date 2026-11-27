import { useRef } from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import QuickAddBar from '../components/QuickAddBar';
import { useWorkspaceKeyboardNav } from '../hooks/useWorkspaceKeyboardNav';
import { usePaletteShortcut } from '../hooks/usePaletteShortcut';
import {
  SINGLE_KEY_SHORTCUTS_KEY,
  setSingleKeyShortcutsEnabled,
  areSingleKeyShortcutsEnabled,
} from '../utils/shortcutPreferences';

function ShortcutHarness({ onPaletteOpen }: { onPaletteOpen: () => void }) {
  const searchRef = useRef<HTMLInputElement>(null);
  usePaletteShortcut(onPaletteOpen);
  useWorkspaceKeyboardNav({
    notes: [],
    isModalOpen: false,
    onSelectNote: jest.fn(),
    onTogglePin: jest.fn(),
    onDeleteNote: jest.fn(),
    onOpenNewNote: jest.fn(),
    onToggleHelp: jest.fn(),
    onFocusSearch: () => searchRef.current?.focus(),
    onFocusQuickAdd: jest.fn(),
  });

  return (
    <div>
      <input ref={searchRef} aria-label="Search notes harness" />
      <div contentEditable={true} className="ProseMirror" data-testid="tiptap-area" />
      <QuickAddBar activeTag="" onQuickCreate={jest.fn()} />
    </div>
  );
}

describe('Single key shortcuts preference and blocking', () => {
  beforeEach(() => {
    localStorage.clear();
    setSingleKeyShortcutsEnabled(true);
    jest.restoreAllMocks();
  });

  it('defaults to ON, disables Q and slash when OFF, preserves Ctrl+K and Quick add button, and restores when ON', () => {
    const onPaletteOpen = jest.fn();
    render(<ShortcutHarness onPaletteOpen={onPaletteOpen} />);

    expect(areSingleKeyShortcutsEnabled()).toBe(true);

    fireEvent.keyDown(window, { key: '/' });
    expect(document.activeElement).toBe(screen.getByLabelText('Search notes harness'));
    (document.activeElement as HTMLElement)?.blur();

    act(() => {
      setSingleKeyShortcutsEnabled(false);
    });

    fireEvent.keyDown(window, { key: 'q' });
    expect(screen.queryByLabelText('Quick note input')).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: '/' });
    expect(document.activeElement).not.toBe(screen.getByLabelText('Search notes harness'));

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(onPaletteOpen).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Quick add a note/i }));
    expect(document.activeElement).toBe(screen.getByLabelText('Quick note input'));
    fireEvent.click(screen.getByRole('button', { name: 'Collapse quick add' }));

    act(() => {
      setSingleKeyShortcutsEnabled(true);
    });

    fireEvent.keyDown(window, { key: 'q' });
    expect(document.activeElement).toBe(screen.getByLabelText('Quick note input'));
  });

  it('never fires Q or slash inside TipTap ProseMirror or with modifier keys', () => {
    render(<ShortcutHarness onPaletteOpen={jest.fn()} />);

    const tiptap = screen.getByTestId('tiptap-area');
    fireEvent.keyDown(tiptap, { key: 'q', bubbles: true });
    fireEvent.keyDown(tiptap, { key: '/', bubbles: true });
    expect(screen.queryByLabelText('Quick note input')).not.toBeInTheDocument();
    expect(document.activeElement).not.toBe(screen.getByLabelText('Search notes harness'));

    fireEvent.keyDown(window, { key: 'q', ctrlKey: true });
    fireEvent.keyDown(window, { key: '/', metaKey: true });
    expect(screen.queryByLabelText('Quick note input')).not.toBeInTheDocument();
  });

  it('syncs shortcut preference across browser tabs via storage event', () => {
    render(<ShortcutHarness onPaletteOpen={jest.fn()} />);

    localStorage.setItem(SINGLE_KEY_SHORTCUTS_KEY, 'false');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: SINGLE_KEY_SHORTCUTS_KEY, newValue: 'false' }));
    });

    fireEvent.keyDown(window, { key: 'q' });
    expect(screen.queryByLabelText('Quick note input')).not.toBeInTheDocument();

    localStorage.setItem(SINGLE_KEY_SHORTCUTS_KEY, 'true');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: SINGLE_KEY_SHORTCUTS_KEY, newValue: 'true' }));
    });

    fireEvent.keyDown(window, { key: 'q' });
    expect(screen.getByLabelText('Quick note input')).toBeInTheDocument();
  });

  it('falls back safely in memory to ON when localStorage throws', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Blocked storage');
    });
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Blocked storage');
    });

    setSingleKeyShortcutsEnabled(true);
    expect(areSingleKeyShortcutsEnabled()).toBe(true);
    expect(errorSpy).toHaveBeenCalled();
  });
});
