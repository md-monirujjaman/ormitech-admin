import type { EventStatus, WebhookEventRow } from './types';

export const CHANNEL_LABEL: Record<string, string> = { facebook: 'Messenger', instagram: 'Instagram', whatsapp: 'WhatsApp' };

export const KIND_LABEL: Record<string, string> = { message: 'Message', status: 'Delivery status', read: 'Read receipt', referral: 'Ad referral', comment: 'Comment' };

export const STATUS: Record<EventStatus, { label: string; variant: 'success' | 'warning' | 'destructive' | 'outline' }> = {
  processed: { label: 'Processed', variant: 'success' },
  ignored: { label: 'Ignored', variant: 'warning' },
  failed: { label: 'Failed', variant: 'destructive' },
  accepted: { label: 'Waiting', variant: 'outline' },
};

/** What a failure code means, where it is one the API itself uses. Anything else is shown as the code it is. */
export const REASON: Record<string, string> = {
  NO_CONNECTED_CHANNEL: 'No connected channel matches this recipient (the page or number was never connected, or was disconnected)',
};

export const reasonOf = (code: string | null): string | null => (code ? (REASON[code] ?? code) : null);

export const formatMs = (ms: number | null): string => (ms === null ? '—' : ms >= 60_000 ? `${Math.round(ms / 60_000)} min` : ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`);

/** The retries line for a row: a processed event that needed retries, or a failed one and how many times it failed. */
export function describeAttempts(row: Pick<WebhookEventRow, 'status' | 'failedAttempts' | 'final'>): string {
  if (row.status === 'processed') return row.failedAttempts > 0 ? `After ${row.failedAttempts} ${row.failedAttempts === 1 ? 'retry' : 'retries'}` : '—';
  if (row.status === 'failed') return row.final ? `Gave up after ${row.failedAttempts} ${row.failedAttempts === 1 ? 'attempt' : 'attempts'}` : `${row.failedAttempts} failed, will retry`;
  return '—';
}
