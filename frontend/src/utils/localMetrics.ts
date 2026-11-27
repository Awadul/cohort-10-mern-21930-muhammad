export const LOCAL_METRICS_KEY = 'pinnate_local_metrics';
export const MAX_METRIC_SAMPLES = 200;
export const MAX_RECENT_EVENTS = 100;

export type CaptureSource = 'quick_add' | 'editor' | 'scratchpad' | 'board_add';
export type StageMoveSource = 'board_drag' | 'board_menu' | 'card_menu' | 'editor' | 'batch' | 'scratchpad';

export interface LocalMetricsEvent {
  kind: 'first_note' | 'capture' | 'move_stage';
  value: number;
  source?: string;
  recordedAt: string;
}

export interface LocalMetricsStore {
  version: 1;
  timeToFirstNoteMs: number[];
  actionsToCapture: number[];
  actionsToMoveStage: number[];
  recentEvents: LocalMetricsEvent[];
}

export interface LocalMetricsSummary {
  captureCount: number;
  moveCount: number;
  firstNoteCount: number;
  medianActionsToCapture: number | null;
  medianActionsToMove: number | null;
  lastTimeToFirstNoteMs: number | null;
}

export interface LocalMetricsSnapshot extends LocalMetricsStore {
  summary: LocalMetricsSummary;
}

interface ActiveFlow {
  source: string;
  actions: number;
  recordedSteps: Set<string>;
}

const createEmptyStore = (): LocalMetricsStore => ({
  version: 1,
  timeToFirstNoteMs: [],
  actionsToCapture: [],
  actionsToMoveStage: [],
  recentEvents: [],
});

let memoryStore: LocalMetricsStore = createEmptyStore();
let dashboardZeroMountMs: number | null = null;
let activeCaptureFlow: ActiveFlow | null = null;
let activeMoveFlow: ActiveFlow | null = null;

function pushCapped<T>(list: T[], entry: T, maxItems: number): T[] {
  const next = list.length >= maxItems ? list.slice(list.length - maxItems + 1) : [...list];
  next.push(entry);
  return next;
}

function sanitizeNumbers(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const valid = raw.filter((item): item is number => typeof item === 'number' && Number.isFinite(item) && item >= 0);
  return valid.slice(-MAX_METRIC_SAMPLES);
}

function sanitizeEvents(raw: unknown): LocalMetricsEvent[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (entry): entry is LocalMetricsEvent =>
        Boolean(entry) &&
        typeof entry === 'object' &&
        ('kind' in entry) &&
        typeof (entry as LocalMetricsEvent).value === 'number'
    )
    .slice(-MAX_RECENT_EVENTS);
}

function readStore(): LocalMetricsStore {
  if (typeof window === 'undefined' || !window.localStorage) {
    return memoryStore;
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_METRICS_KEY);
    if (!raw) return memoryStore;
    const parsed = JSON.parse(raw) as Partial<LocalMetricsStore>;
    const hydrated: LocalMetricsStore = {
      version: 1,
      timeToFirstNoteMs: sanitizeNumbers(parsed.timeToFirstNoteMs),
      actionsToCapture: sanitizeNumbers(parsed.actionsToCapture),
      actionsToMoveStage: sanitizeNumbers(parsed.actionsToMoveStage),
      recentEvents: sanitizeEvents(parsed.recentEvents),
    };
    memoryStore = hydrated;
    return hydrated;
  } catch (err) {
    console.error('Failed to read local metrics storage:', err);
    return memoryStore;
  }
}

function persistStore(nextStore: LocalMetricsStore): void {
  memoryStore = nextStore;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LOCAL_METRICS_KEY, JSON.stringify(nextStore));
  } catch (err) {
    console.error('Failed to save local metrics storage:', err);
  }
}

function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle];
  return Math.round(((sorted[middle - 1] + sorted[middle]) / 2) * 10) / 10;
}

export function markDashboardMount(existingActiveNoteCount: number): void {
  if (existingActiveNoteCount > 0) {
    dashboardZeroMountMs = null;
    return;
  }
  if (dashboardZeroMountMs === null) {
    dashboardZeroMountMs = performance.now();
  }
}

export function beginCaptureFlow(source: CaptureSource): void {
  activeCaptureFlow = {
    source,
    actions: 1,
    recordedSteps: new Set(),
  };
}

export function recordCaptureStep(source: CaptureSource, stepKey: string): void {
  if (!activeCaptureFlow || activeCaptureFlow.source !== source) return;
  if (activeCaptureFlow.recordedSteps.has(stepKey)) return;
  activeCaptureFlow.recordedSteps.add(stepKey);
  activeCaptureFlow.actions += 1;
}

export function cancelCaptureFlow(): void {
  activeCaptureFlow = null;
}

export function completeCaptureFlow(source: CaptureSource, fallbackActions = 2): void {
  const actions =
    activeCaptureFlow && activeCaptureFlow.source === source
      ? activeCaptureFlow.actions + 1
      : fallbackActions;
  activeCaptureFlow = null;

  const store = readStore();
  const recordedAt = new Date().toISOString();

  let nextFirstNoteSamples = store.timeToFirstNoteMs;
  let nextEvents = pushCapped(
    store.recentEvents,
    { kind: 'capture', value: actions, source, recordedAt },
    MAX_RECENT_EVENTS
  );

  if (dashboardZeroMountMs !== null) {
    const elapsedMs = Math.max(0, Math.round(performance.now() - dashboardZeroMountMs));
    dashboardZeroMountMs = null;
    nextFirstNoteSamples = pushCapped(nextFirstNoteSamples, elapsedMs, MAX_METRIC_SAMPLES);
    nextEvents = pushCapped(
      nextEvents,
      { kind: 'first_note', value: elapsedMs, source, recordedAt },
      MAX_RECENT_EVENTS
    );
  }

  persistStore({
    version: 1,
    timeToFirstNoteMs: nextFirstNoteSamples,
    actionsToCapture: pushCapped(store.actionsToCapture, actions, MAX_METRIC_SAMPLES),
    actionsToMoveStage: store.actionsToMoveStage,
    recentEvents: nextEvents,
  });
}

export function beginStageMoveFlow(source: StageMoveSource): void {
  activeMoveFlow = {
    source,
    actions: 1,
    recordedSteps: new Set(),
  };
}

export function cancelStageMoveFlow(): void {
  activeMoveFlow = null;
}

export function completeStageMoveFlow(source: StageMoveSource, fallbackActions = 1): void {
  const actions =
    activeMoveFlow && activeMoveFlow.source === source
      ? activeMoveFlow.actions + 1
      : fallbackActions;
  activeMoveFlow = null;

  const store = readStore();
  const recordedAt = new Date().toISOString();

  persistStore({
    ...store,
    actionsToMoveStage: pushCapped(store.actionsToMoveStage, actions, MAX_METRIC_SAMPLES),
    recentEvents: pushCapped(
      store.recentEvents,
      { kind: 'move_stage', value: actions, source, recordedAt },
      MAX_RECENT_EVENTS
    ),
  });
}

export function getLocalMetricsSnapshot(): LocalMetricsSnapshot {
  const store = readStore();
  const lastFirstNote =
    store.timeToFirstNoteMs.length > 0
      ? store.timeToFirstNoteMs[store.timeToFirstNoteMs.length - 1]
      : null;

  return {
    ...store,
    summary: {
      captureCount: store.actionsToCapture.length,
      moveCount: store.actionsToMoveStage.length,
      firstNoteCount: store.timeToFirstNoteMs.length,
      medianActionsToCapture: computeMedian(store.actionsToCapture),
      medianActionsToMove: computeMedian(store.actionsToMoveStage),
      lastTimeToFirstNoteMs: lastFirstNote,
    },
  };
}

export function exportLocalMetricsJson(): string {
  return JSON.stringify(getLocalMetricsSnapshot(), null, 2);
}

export function resetLocalMetrics(): void {
  memoryStore = createEmptyStore();
  dashboardZeroMountMs = null;
  activeCaptureFlow = null;
  activeMoveFlow = null;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(LOCAL_METRICS_KEY);
  } catch (err) {
    console.error('Failed to reset local metrics storage:', err);
  }
}

export interface PinnateMetricsGlobal {
  getSnapshot: typeof getLocalMetricsSnapshot;
  exportJson: typeof exportLocalMetricsJson;
  reset: typeof resetLocalMetrics;
}

declare global {
  interface Window {
    __pinnateMetrics?: PinnateMetricsGlobal;
  }
}

export function installLocalMetricsGlobal(): void {
  if (typeof window === 'undefined') return;
  window.__pinnateMetrics = {
    getSnapshot: getLocalMetricsSnapshot,
    exportJson: exportLocalMetricsJson,
    reset: resetLocalMetrics,
  };
}
