export type EventStatus = 'accepted' | 'processed' | 'ignored' | 'failed';

export interface WebhookEventRow {
  id: string;
  channel: string;
  kind: string;
  receivedAt: string;
  status: EventStatus;
  deliveries: number;
  failedAttempts: number;
  final: boolean;
  organizationId: string | null;
  organizationName: string | null;
  processedAt: string | null;
  durationMs: number | null;
  totalMs: number | null;
  failureCode: string | null;
}

export interface WebhookDay {
  day: string;
  deliveries: number;
  events: number;
  duplicates: number;
  rejectedSignature: number;
  unsupportedObject: number;
  queueFailed: number;
  processed: number;
  ignored: number;
  failed: number;
  byChannel: Record<string, number>;
}

export interface WebhookMonitoringOverview {
  collecting: boolean;
  retentionDays: number;
  summary: { windowHours: number; total: number; accepted: number; processed: number; ignored: number; failed: number; redelivered: number; byChannel: Record<string, number>; complete: boolean };
  days: WebhookDay[];
  events: WebhookEventRow[];
}

export interface WebhookFilters {
  channel?: 'facebook' | 'instagram' | 'whatsapp';
  status?: EventStatus;
  kind?: 'message' | 'status' | 'read' | 'referral' | 'comment' | 'account_notice';
}
