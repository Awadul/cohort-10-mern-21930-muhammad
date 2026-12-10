import {
  enqueueOfflineCapture,
  getQueuedCaptures,
  flushOfflineCaptures,
} from '../utils/offlineQueue';

describe('offlineQueue', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('queues captures per user and flushes them in order when online', async () => {
    await enqueueOfflineCapture('user-1', { title: 'First offline note', status: 'todo' });
    await enqueueOfflineCapture('user-1', { title: 'Second offline note', status: null });
    await enqueueOfflineCapture('user-2', { title: 'Other user note' });

    const user1Queue = await getQueuedCaptures('user-1');
    expect(user1Queue).toHaveLength(2);

    const uploadedTitles: string[] = [];
    const result = await flushOfflineCaptures('user-1', async (payload) => {
      uploadedTitles.push(payload.title || '');
    });

    expect(result).toEqual({ synced: 2, remaining: 0 });
    expect(uploadedTitles).toEqual(['First offline note', 'Second offline note']);
    expect(await getQueuedCaptures('user-1')).toHaveLength(0);
    expect(await getQueuedCaptures('user-2')).toHaveLength(1);
  });

  it('stops flushing on upload failure and preserves remaining items', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await enqueueOfflineCapture('user-1', { title: 'Note A' });
    await enqueueOfflineCapture('user-1', { title: 'Note B' });

    let attempts = 0;
    const result = await flushOfflineCaptures('user-1', async () => {
      attempts += 1;
      if (attempts === 2) {
        throw new Error('Temporary network glitch');
      }
    });

    expect(result).toEqual({ synced: 1, remaining: 1 });
    const remaining = await getQueuedCaptures('user-1');
    expect(remaining).toHaveLength(1);
    expect(remaining[0].payload.title).toBe('Note B');
    consoleSpy.mockRestore();
  });
});
