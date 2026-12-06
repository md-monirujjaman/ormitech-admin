export type MonitoringRange = '1h' | '6h' | '24h' | '7d';

export interface Percentile {
  atMostMs: number | null;
  overflow: boolean;
}

export interface StatusSummary {
  total: number;
  classes: { s2xx: number; s3xx: number; s4xx: number; s5xx: number; other: number };
  serverErrorRate: number;
  clientErrorRate: number;
}

export interface SeriesPoint extends StatusSummary {
  at: string;
  p95: Percentile | null;
}

export interface RouteRow extends StatusSummary {
  route: string;
  meanMs: number | null;
  p50: Percentile | null;
  p95: Percentile | null;
  p99: Percentile | null;
}

export interface ApiMetricsReport {
  range: MonitoringRange;
  resolution: '5m' | '1h';
  from: string;
  to: string;
  firstSampleAt: string | null;
  summary: StatusSummary & { meanMs: number | null; p50: Percentile | null; p95: Percentile | null; p99: Percentile | null };
  statusCodes: Array<{ code: number; count: number }>;
  series: SeriesPoint[];
  routes: RouteRow[];
  latencyBoundsMs: number[];
  histogram: number[];
  routesComplete: boolean;
}

export interface ApiMonitoringOverview {
  collecting: boolean;
  report: ApiMetricsReport | null;
  health: { status: string; checks: Array<{ name: string; status: string; responseTimeMs: number | null }> } | null;
  process: { uptimeSeconds: number };
}
