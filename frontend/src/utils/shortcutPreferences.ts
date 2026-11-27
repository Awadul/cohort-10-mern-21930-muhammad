import { useEffect, useState, useCallback } from 'react';

export const SINGLE_KEY_SHORTCUTS_KEY = 'pinnate_single_key_shortcuts';
const SHORTCUT_PREF_EVENT = 'pinnate:shortcuts-pref-changed';

let inMemorySingleKeyEnabled = true;

export function areSingleKeyShortcutsEnabled(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) {
    return inMemorySingleKeyEnabled;
  }
  try {
    const raw = window.localStorage.getItem(SINGLE_KEY_SHORTCUTS_KEY);
    if (raw === null) return true;
    const parsed = raw !== 'false';
    inMemorySingleKeyEnabled = parsed;
    return parsed;
  } catch (err) {
    console.error('Failed to read single-key shortcut preference:', err);
    return inMemorySingleKeyEnabled;
  }
}

export function setSingleKeyShortcutsEnabled(enabled: boolean): void {
  inMemorySingleKeyEnabled = enabled;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(SINGLE_KEY_SHORTCUTS_KEY, String(enabled));
    } catch (err) {
      console.error('Failed to persist single-key shortcut preference:', err);
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<boolean>(SHORTCUT_PREF_EVENT, { detail: enabled }));
  }
}

export function hasOpenModalOrPalette(): boolean {
  if (typeof document === 'undefined') return false;
  return Boolean(document.querySelector('[role="dialog"], [role="alertdialog"], [aria-modal="true"]'));
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  ) {
    return true;
  }
  if (target instanceof HTMLElement && target.isContentEditable) {
    return true;
  }
  return Boolean(target.closest('[contenteditable="true"], .ProseMirror'));
}

export function shouldIgnoreSingleKeyShortcut(
  event: KeyboardEvent,
  options: { singleKeyEnabled: boolean; isModalOpen?: boolean }
): boolean {
  if (!options.singleKeyEnabled) return true;
  if (options.isModalOpen || hasOpenModalOrPalette()) return true;
  if (event.metaKey || event.ctrlKey || event.altKey) return true;

  const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
  return isEditableElement(activeEl) || isEditableElement(event.target);
}

export function useSingleKeyShortcutsEnabled(): [boolean, (next: boolean) => void] {
  const [isEnabled, setIsEnabled] = useState<boolean>(() => areSingleKeyShortcutsEnabled());

  useEffect(() => {
    const handleCustomSync = (event: Event) => {
      const customEvent = event as CustomEvent<boolean>;
      if (typeof customEvent.detail === 'boolean') {
        setIsEnabled(customEvent.detail);
      } else {
        setIsEnabled(areSingleKeyShortcutsEnabled());
      }
    };

    const handleStorageSync = (event: StorageEvent) => {
      if (event.key === null || event.key === SINGLE_KEY_SHORTCUTS_KEY) {
        setIsEnabled(areSingleKeyShortcutsEnabled());
      }
    };

    window.addEventListener(SHORTCUT_PREF_EVENT, handleCustomSync);
    window.addEventListener('storage', handleStorageSync);
    return () => {
      window.removeEventListener(SHORTCUT_PREF_EVENT, handleCustomSync);
      window.removeEventListener('storage', handleStorageSync);
    };
  }, []);

  const updatePreference = useCallback((next: boolean) => {
    setSingleKeyShortcutsEnabled(next);
  }, []);

  return [isEnabled, updatePreference];
}
