import type { NoteInput } from '../types';

const DB_NAME = 'pinnate_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'pending_captures';
const FALLBACK_KEY = 'pinnate_offline_queue_fallback';
const FLUSH_LOCK_KEY = 'pinnate_offline_flush_lock';
const LOCK_TTL_MS = 15000;

export interface QueuedCapture {
  clientId: string;
  userId: string;
  payload: NoteInput;
  queuedAt: string;
}

function generateClientId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `offline_${crypto.randomUUID()}`;
  }
  return `offline_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openQueueDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'clientId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function readFallbackQueue(): QueuedCapture[] {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedCapture[]) : [];
  } catch {
    return [];
  }
}

function writeFallbackQueue(items: QueuedCapture[]): void {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export async function enqueueOfflineCapture(
  userId: string,
  payload: NoteInput
): Promise<QueuedCapture> {
  const entry: QueuedCapture = {
    clientId: generateClientId(),
    userId,
    payload,
    queuedAt: new Date().toISOString(),
  };

  if (!hasIndexedDb()) {
    const current = readFallbackQueue();
    writeFallbackQueue([...current, entry]);
    return entry;
  }

  const db = await openQueueDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
  return entry;
}

export async function getQueuedCaptures(userId: string): Promise<QueuedCapture[]> {
  if (!hasIndexedDb()) {
    return readFallbackQueue().filter((item) => item.userId === userId);
  }

  const db = await openQueueDb();
  try {
    const all = await new Promise<QueuedCapture[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve((request.result as QueuedCapture[]) || []);
      request.onerror = () => reject(request.error);
    });
    return all
      .filter((item) => item.userId === userId)
      .sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
  } finally {
    db.close();
  }
}

export async function removeQueuedCapture(clientId: string): Promise<void> {
  if (!hasIndexedDb()) {
    writeFallbackQueue(readFallbackQueue().filter((item) => item.clientId !== clientId));
    return;
  }

  const db = await openQueueDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(clientId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

function acquireFlushLock(): boolean {
  try {
    const now = Date.now();
    const existingRaw = localStorage.getItem(FLUSH_LOCK_KEY);
    if (existingRaw) {
      const existingTs = Number(existingRaw);
      if (Number.isFinite(existingTs) && now - existingTs < LOCK_TTL_MS) {
        return false;
      }
    }
    localStorage.setItem(FLUSH_LOCK_KEY, String(now));
    return true;
  } catch {
    return true;
  }
}

function releaseFlushLock(): void {
  try {
    localStorage.removeItem(FLUSH_LOCK_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function flushOfflineCaptures(
  userId: string,
  uploadNote: (payload: NoteInput) => Promise<void>
): Promise<{ synced: number; remaining: number }> {
  if (!userId || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    const pending = userId ? await getQueuedCaptures(userId) : [];
    return { synced: 0, remaining: pending.length };
  }

  if (!acquireFlushLock()) {
    const pending = await getQueuedCaptures(userId);
    return { synced: 0, remaining: pending.length };
  }

  let synced = 0;
  try {
    const queued = await getQueuedCaptures(userId);
    for (const item of queued) {
      try {
        await uploadNote(item.payload);
        await removeQueuedCapture(item.clientId);
        synced += 1;
      } catch (err) {
        console.error('Failed to sync offline capture:', err);
        break;
      }
    }
    const remaining = (await getQueuedCaptures(userId)).length;
    return { synced, remaining };
  } finally {
    releaseFlushLock();
  }
}
