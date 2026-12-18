import type { EventStatus, WebhookEventRow } from './types';

export const CHANNEL_LABEL: Record<string, string> = { facebook: 'Messenger', instagram: 'Instagram', whatsapp: 'WhatsApp' };

export const KIND_LABEL: Record<string, string> = { message: 'Message', status: 'Delivery status', read: 'Read receipt', referral: 'Ad referral', comment: 'Comment', account_notice: 'Account notice' };

export const STATUS: Record<EventStatus, { label: string; variant: 'success' | 'warning' | 'destructive' | 'outline' }> = {
  processed: { label: 'Processed', variant: 'success' },
  ignored: { label: 'Ignored', variant: 'warning' },
  failed: { label: 'Failed', variant: 'destructive' },
  accepted: { label: 'Waiting', variant: 'outline' },
};

/**
 * What a reason or failure code means, where it is one the API itself uses. Anything else (a code added later, an error code such as ECONNRESET)
 * is shown as the code it is, so a new reason is never hidden or mislabelled.
 */
export const REASON: Record<string, string> = {
  NO_CONNECTED_CHANNEL: 'No connected channel matches this recipient (the page or number was never connected, or was disconnected)',
  // Account notices (WhatsApp account_update, template and quality events), which are routed by business account rather than by number.
  AMBIGUOUS_WABA: 'More than one workspace has this WhatsApp Business Account connected, so the notice was not applied to any',
  UNHANDLED_EVENT: 'A notice type the platform records but takes no action on',
  SCOPE_NOT_VERIFIED: 'The notice did not prove it was about this platform\'s app and this account, so no channel was changed',
  SCOPE_MISMATCH: 'The notice was about a different app or account than the one connected, so no channel was changed',
  NUMBER_NOT_IDENTIFIED: 'The reconnect notice did not say which number it was about, so no channel was restored',
  NUMBER_NOT_MATCHED: 'No connected channel has the number named in the notice',
  NUMBER_AMBIGUOUS: 'More than one channel has the number named in the notice, so none was restored',
  NOT_IN_ERROR: 'The channel was not in an error state, so there was nothing to restore',
  CREDENTIALS_NOT_VALID: 'The stored credentials could not be verified, so the channel was left in error',
};

export const reasonOf = (code: string | null): string | null => (code ? (Object.hasOwn(REASON, code) ? REASON[code]! : code) : null);

export const formatMs = (ms: number | null): string => (ms === null ? '—' : ms >= 60_000 ? `${Math.round(ms / 60_000)} min` : ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`);

/** The retries line for a row: a processed event that needed retries, or a failed one and how many times it failed. */
export function describeAttempts(row: Pick<WebhookEventRow, 'status' | 'failedAttempts' | 'final'>): string {
  if (row.status === 'processed') return row.failedAttempts > 0 ? `After ${row.failedAttempts} ${row.failedAttempts === 1 ? 'retry' : 'retries'}` : '—';
  if (row.status === 'failed') return row.final ? `Gave up after ${row.failedAttempts} ${row.failedAttempts === 1 ? 'attempt' : 'attempts'}` : `${row.failedAttempts} failed, will retry`;
  return '—';
}
