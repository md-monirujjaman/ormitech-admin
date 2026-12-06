import { fromLocalInput } from '@/features/announcements/schedule';
import type { RestoreTarget } from './types';

export interface Form {
  takenAt: string;
  ref: string;
  target: RestoreTarget;
  result: 'success' | 'failed';
  notes: string;
}

export const blank = (): Form => ({ takenAt: '', ref: '', target: 'local_throwaway', result: 'success', notes: '' });

/** The first thing wrong with the form, or null. The API checks it again. */
export function restoreCheckProblem(form: Form, now = Date.now()): string | null {
  const taken = fromLocalInput(form.takenAt);
  if (!taken) return 'Enter when the backup you restored was taken.';
  if (Date.parse(taken) > now + 60_000) return 'A backup cannot have been taken in the future.';
  if (form.result === 'failed' && form.notes.trim().length === 0) return 'Say what went wrong. A failed test with no explanation is not useful.';
  if (form.notes.length > 2000) return 'Notes can be at most 2000 characters.';
  return null;
}

