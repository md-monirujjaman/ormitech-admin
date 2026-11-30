import { axiosClient } from './axiosClient';

/** Platform-wide counts from ormitech-api's `GET /admin/dashboard/stats`, counted across every tenant. */
export interface DashboardStats {
  totalOrganizations: number;
  activeOrganizations: number;
  totalUsers: number;
  totalConversations: number;
  totalCustomers: number;
}

export type DashboardRange = '7d' | '30d' | '90d';

/** One headline figure: the count now, and how many were added in the range against the range before (percent; null = no history to compare). */
export interface DashboardFigure {
  value: number;
  change: number | null;
}

/** Everything the platform overview draws, from `GET /admin/dashboard/overview`. Every number is counted from the database. */
export interface DashboardOverview {
  range: DashboardRange;
  totalOrganizations: DashboardFigure;
  activeOrganizations: DashboardFigure;
  totalUsers: DashboardFigure;
  totalConversations: DashboardFigure;
  totalCustomers: DashboardFigure;
  organizationsGrowth: { month: string; added: number; total: number }[];
  messagesByDay: { day: string; total: number; ai: number }[];
  planDistribution: { plan: string; count: number }[];
}

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

export const dashboardApi = {
  stats: () => unwrap<DashboardStats>(axiosClient.get('/admin/dashboard/stats')),
  overview: (range: DashboardRange) => unwrap<DashboardOverview>(axiosClient.get('/admin/dashboard/overview', { params: { range } })),
};
