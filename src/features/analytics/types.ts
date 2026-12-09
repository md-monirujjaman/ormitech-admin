export interface DayCount {
  day: string;
  count: number;
}
export type AnalyticsMetric = 'organizations' | 'users' | 'conversations' | 'leads' | 'orders';

export interface AnalyticsReport {
  range: { from: string; to: string; days: number };
  totals: Record<AnalyticsMetric, number>;
  added: Record<AnalyticsMetric, number>;
  series: Record<AnalyticsMetric, DayCount[]>;
  orders: Array<{ currency: string; count: number; total: string }>;
  subscriptions: { newInRange: number; byStatus: Array<{ status: string; count: number }> };
  revenue: {
    byCurrency: Array<{ currency: string; payments: number; collected: string; refunded: string }>;
    byDay: Array<{ day: string; currency: string; net: string }>;
  };
  ai: {
    requests: number;
    tokens: number;
    workspaces: number;
    byDay: Array<{ day: string; requests: number; tokens: number }>;
    byModel: Array<{ provider: string; model: string; requests: number; tokens: number }>;
  };
}
