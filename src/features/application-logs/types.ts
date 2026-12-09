export type LogLevel = 'warn' | 'error' | 'fatal';

export interface LogEntry {
  id: number;
  at: string;
  level: LogLevel;
  source: string;
  message: string;
  requestId: string | null;
}

export interface LogsResponse {
  items: LogEntry[];
  matched: number;
  total: number;
  byLevel: Record<LogLevel, number>;
  sources: string[];
  keeps: string;
  startedAt: string;
}

export interface LogFilters {
  level?: LogLevel;
  source?: string;
  q?: string;
  requestId?: string;
}
