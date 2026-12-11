export type DeletionState = 'scheduled' | 'due' | 'purging' | 'failed' | 'purged';
export type DeletionFilter = 'all' | 'scheduled' | 'failed' | 'purged';

/** One workspace in the 30-day deletion lifecycle. No customer content: ids, dates, counts and a short failure reason. */
export interface WorkspaceDeletion {
  id: string;
  /** Null once purged: the name is erased with the workspace. */
  name: string | null;
  status: string;
  state: DeletionState;
  requestedAt: string | null;
  scheduledAt: string | null;
  daysRemaining: number | null;
  attempts: number;
  lastFailureAt: string | null;
  lastError: string | null;
  lastStep: string | null;
  purgedAt: string | null;
}

export interface DeletionEvent {
  id: string;
  event: string;
  actor: string;
  detail: Record<string, unknown> | null;
  at: string;
}

export interface WorkspaceDeletionDetail extends WorkspaceDeletion {
  events: DeletionEvent[];
}

export interface DeletionList {
  items: WorkspaceDeletion[];
  total: number;
}
