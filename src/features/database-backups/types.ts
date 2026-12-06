export interface DatabaseFacts {
  name: string;
  version: string;
  sizeBytes: number;
  connections: { inUse: number; max: number };
  tables: Array<{ name: string; estimatedRows: number; sizeBytes: number }>;
  tableCount: number;
}

export interface BackupObject {
  name: string;
  sizeBytes: number;
  lastModified: string;
}

export type BackupHealth = 'ok' | 'stale' | 'unknown';

export type BackupsSection = { health: BackupHealth; staleAfterHours: number; latestAt: string | null; ageHours: number | null } & (
  | { status: 'not_configured'; partial: boolean }
  | { status: 'unreachable'; reason: 'access_denied' | 'not_found' | 'timeout' | 'failed' }
  | { status: 'ok'; objects: BackupObject[]; truncated: boolean }
);

export type RestoreTarget = 'local_throwaway' | 'staging' | 'other';

export interface RestoreCheck {
  id: string;
  backupTakenAt: string;
  backupRef: string | null;
  target: RestoreTarget;
  result: 'success' | 'failed';
  notes: string;
  checkedAt: string;
  checkedByAdminId: string | null;
}

export interface DatabaseOverview {
  database: DatabaseFacts | { error: true };
  backups: BackupsSection;
  restoreChecks: { available: boolean; items: RestoreCheck[]; lastSuccessAt: string | null; lastSuccessDaysAgo: number | null };
}

export interface RestoreCheckInput {
  backupTakenAt: string;
  backupRef?: string;
  target: RestoreTarget;
  result: 'success' | 'failed';
  notes?: string;
}
