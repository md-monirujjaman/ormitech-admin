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

/**
 * One headline figure: the count now, how many were added in the range and in the range before it, and two different percentages.
 *  - `totalGrowth`: growth of the total over the range (added on top of what existed before it).
 *  - `change`: the change in how many were ADDED (added against previousAdded). 2 new against 10 new is -80% even while the total grows.
 * `null` = no history to compare (active organizations is a state, not a count of additions).
 */
export interface DashboardFigure {
  value: number;
  /** Optional: an API from before the growth figure does not send these three, and the overview then shows the count alone. */
  added?: number | null;
  previousAdded?: number | null;
  change: number | null;
  totalGrowth?: number | null;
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
