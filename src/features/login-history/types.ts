export type LoginOutcome = 'success' | 'failure' | 'blocked';
export type LoginReason = 'ok' | 'invalid_credentials' | 'account_disabled' | 'locked' | 'mfa_failed' | 'mfa_locked';

export interface LoginHistoryRow {
  id: string;
  at: string;
  outcome: LoginOutcome;
  reason: LoginReason;
  adminId: string | null;
  adminName: string | null;
  adminEmail: string | null;
  emailMasked: string;
  ipAddress: string | null;
  userAgent: string | null;
}

export interface LoginHistory {
  available: boolean;
  last24Hours: { successes: number; failures: number; blocked: number; failingAddresses: number };
  items: LoginHistoryRow[];
  next: string | null;
}
