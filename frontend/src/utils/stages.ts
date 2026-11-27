import type { NoteStatus } from '../types';

export interface StageDefinition {
  status: NoteStatus;
  label: string;
  dotColor: string;
  badgeTextColor: string;
  badgeBgColor: string;
  badgeBorderColor: string;
}

export const BOARD_STAGES: StageDefinition[] = [
  {
    status: 'todo',
    label: 'To Do',
    dotColor: 'var(--text-subtle)',
    badgeTextColor: 'var(--text-muted)',
    badgeBgColor: 'var(--bg-subtle)',
    badgeBorderColor: 'var(--border-subtle)',
  },
  {
    status: 'in_progress',
    label: 'In Progress',
    dotColor: 'var(--accent-blue)',
    badgeTextColor: 'var(--accent-blue-text)',
    badgeBgColor: 'var(--accent-blue-surface)',
    badgeBorderColor: 'var(--accent-blue-border)',
  },
  {
    status: 'done',
    label: 'Done',
    dotColor: 'var(--accent-orange)',
    badgeTextColor: 'var(--accent-orange-text)',
    badgeBgColor: 'var(--accent-orange-surface)',
    badgeBorderColor: 'var(--accent-orange-border)',
  },
];

export const STAGE_LABELS: Record<NoteStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
};

export function getStageLabel(status?: NoteStatus | null): string {
  if (!status) return 'No stage';
  return STAGE_LABELS[status];
}
