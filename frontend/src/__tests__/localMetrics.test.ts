import {
  LOCAL_METRICS_KEY,
  MAX_METRIC_SAMPLES,
  MAX_RECENT_EVENTS,
  beginCaptureFlow,
  recordCaptureStep,
  cancelCaptureFlow,
  completeCaptureFlow,
  beginStageMoveFlow,
  cancelStageMoveFlow,
  completeStageMoveFlow,
  markDashboardMount,
  getLocalMetricsSnapshot,
  exportLocalMetricsJson,
  resetLocalMetrics,
  installLocalMetricsGlobal,
} from '../utils/localMetrics';

describe('localMetrics utility', () => {
  beforeEach(() => {
    localStorage.clear();
    resetLocalMetrics();
    jest.restoreAllMocks();
  });

  it('records 2 actions for an open-and-submit capture flow and avoids counting extra duplicate steps', () => {
    beginCaptureFlow('quick_add');
    recordCaptureStep('quick_add', 'typing_ignored');
    recordCaptureStep('quick_add', 'typing_ignored');
    completeCaptureFlow('quick_add');

    const snapshot = getLocalMetricsSnapshot();
    expect(snapshot.actionsToCapture).toEqual([3]);
    expect(snapshot.summary.captureCount).toBe(1);
  });

  it('records 2 actions cleanly for trigger plus submit and clears cancelled flows', () => {
    beginCaptureFlow('quick_add');
    recordCaptureStep('quick_add', 'toggle_board');
    cancelCaptureFlow();

    beginCaptureFlow('quick_add');
    completeCaptureFlow('quick_add');

    const snapshot = getLocalMetricsSnapshot();
    expect(snapshot.actionsToCapture).toEqual([2]);
    expect(snapshot.summary.medianActionsToCapture).toBe(2);
  });

  it('records timeToFirstNoteMs once when dashboard mounts with zero notes and clears when notes already exist', () => {
    const perfSpy = jest.spyOn(performance, 'now');
    perfSpy.mockReturnValueOnce(1000).mockReturnValueOnce(2450);

    markDashboardMount(0);
    beginCaptureFlow('quick_add');
    completeCaptureFlow('quick_add');

    beginCaptureFlow('quick_add');
    completeCaptureFlow('quick_add');

    const firstSnapshot = getLocalMetricsSnapshot();
    expect(firstSnapshot.timeToFirstNoteMs).toEqual([1450]);
    expect(firstSnapshot.summary.lastTimeToFirstNoteMs).toBe(1450);

    markDashboardMount(2);
    beginCaptureFlow('editor');
    completeCaptureFlow('editor');
    expect(getLocalMetricsSnapshot().timeToFirstNoteMs).toEqual([1450]);
  });

  it('records stage move action counts for drag (1 action) and menu (2 actions)', () => {
    completeStageMoveFlow('board_drag');
    beginStageMoveFlow('board_menu');
    completeStageMoveFlow('board_menu');
    beginStageMoveFlow('board_menu');
    cancelStageMoveFlow();

    const snapshot = getLocalMetricsSnapshot();
    expect(snapshot.actionsToMoveStage).toEqual([1, 2]);
    expect(snapshot.summary.medianActionsToMove).toBe(1.5);
  });

  it('caps stored samples and recent events to prevent unbounded localStorage growth', () => {
    for (let idx = 0; idx < MAX_METRIC_SAMPLES + 35; idx += 1) {
      beginCaptureFlow('quick_add');
      completeCaptureFlow('quick_add');
    }

    const snapshot = getLocalMetricsSnapshot();
    expect(snapshot.actionsToCapture).toHaveLength(MAX_METRIC_SAMPLES);
    expect(snapshot.recentEvents).toHaveLength(MAX_RECENT_EVENTS);
  });

  it('resets stored localStorage metrics and in-memory active state cleanly', () => {
    markDashboardMount(0);
    beginCaptureFlow('quick_add');
    completeCaptureFlow('quick_add');
    completeStageMoveFlow('board_drag');
    expect(localStorage.getItem(LOCAL_METRICS_KEY)).not.toBeNull();

    resetLocalMetrics();
    const afterReset = getLocalMetricsSnapshot();
    expect(localStorage.getItem(LOCAL_METRICS_KEY)).toBeNull();
    expect(afterReset.actionsToCapture).toEqual([]);
    expect(afterReset.actionsToMoveStage).toEqual([]);
    expect(afterReset.timeToFirstNoteMs).toEqual([]);
    expect(afterReset.recentEvents).toEqual([]);
  });

  it('falls back to in-memory metrics when localStorage throws', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Blocked storage');
    });
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    beginCaptureFlow('quick_add');
    completeCaptureFlow('quick_add');

    expect(getLocalMetricsSnapshot().actionsToCapture).toEqual([2]);
    expect(errorSpy).toHaveBeenCalled();
  });

  it('exposes reset and export helpers on window.__pinnateMetrics without sending network calls', () => {
    const fetchMock = jest.fn();
    (globalThis as Record<string, unknown>).fetch = fetchMock;

    installLocalMetricsGlobal();
    beginCaptureFlow('scratchpad');
    completeCaptureFlow('scratchpad');

    const json = window.__pinnateMetrics?.exportJson();
    expect(json).toBe(exportLocalMetricsJson());
    expect(JSON.parse(json || '{}').summary.captureCount).toBe(1);

    window.__pinnateMetrics?.reset();
    expect(window.__pinnateMetrics?.getSnapshot().summary.captureCount).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
