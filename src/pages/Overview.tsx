import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, BarChart3, CalendarDays } from 'lucide-react';
import { dashboardApi, type DashboardFigure, type DashboardRange } from '@/api/dashboardApi';
import { RecentActivity } from '@/features/audit-logs/components/RecentActivity';
import { StatCard } from '@/components/dashboard/StatCard';
import { AiUsageChart, MessagesVolumeChart, OrganizationsGrowthChart, SubscriptionDistributionChart } from '@/components/dashboard/charts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { apiErrorMessage } from '@/lib/apiError';
import { queryKeys } from '@/lib/queryKeys';
import { useAuthStore } from '@/store/authStore';
import type { DashboardStat } from '@/types/admin';

const COUNT = new Intl.NumberFormat();

const RANGES: { value: DashboardRange; label: string; days: number }[] = [
  { value: '7d', label: 'Last 7 Days', days: 7 },
  { value: '30d', label: 'Last 30 Days', days: 30 },
  { value: '90d', label: 'Last 90 Days', days: 90 },
];

/** A real number. An API that does not send a field (or sends null) gives `undefined`/`null`, and nothing derived from it may reach the screen as "undefined%" or "NaN". */
const isCount = (value: number | null | undefined): value is number => typeof value === 'number' && Number.isFinite(value);

/**
 * One headline card. The percentage is growth of the TOTAL over the range (`+8.7%`: 25 organizations, 2 of them new). The line under it says how many
 * were added, and how many in the range before, so a quiet month after a busy one reads as "2 new, 10 before" and not as a shrinking platform.
 * No percentage when there is nothing from before the range to measure growth against.
 */
function stat(id: string, label: string, figure: DashboardFigure, days: number): DashboardStat {
  const base: DashboardStat = { id, label, value: isCount(figure.value) ? COUNT.format(figure.value) : '—' };
  if (isCount(figure.added) && isCount(figure.previousAdded)) {
    base.detail = `${COUNT.format(figure.added)} new in ${days} days (${COUNT.format(figure.previousAdded)} in the previous ${days})`;
  }
  if (!isCount(figure.totalGrowth)) return base;
  const direction = figure.totalGrowth > 0 ? 'up' : figure.totalGrowth < 0 ? 'down' : 'flat';
  return {
    ...base,
    change: { value: `${figure.totalGrowth > 0 ? '+' : ''}${figure.totalGrowth}%`, direction, label: `Growth of the total over the last ${days} days` },
  };
}

/**
 * The platform overview. Every number and every chart comes from `GET /admin/dashboard/overview`, counted from the tables for the chosen
 * range; a trend appears only when the range before it has something to compare with. Nothing is drawn from fixtures.
 */
export default function Overview() {
  const adminName = useAuthStore((state) => state.admin?.name?.split(' ')[0] ?? 'Admin');
  const [range, setRange] = useState<DashboardRange>('30d');
  const rangeInfo = RANGES.find((item) => item.value === range) ?? { value: '30d', label: 'Last 30 Days', days: 30 };
  const query = useQuery({ queryKey: queryKeys.dashboard.overview(range), queryFn: () => dashboardApi.overview(range), placeholderData: (previous) => previous });
  const data = query.data;

  const stats: DashboardStat[] = data
    ? [
        stat('total-organizations', 'Total Organizations', data.totalOrganizations, rangeInfo.days),
        stat('active-organizations', 'Active Organizations', data.activeOrganizations, rangeInfo.days),
        stat('total-users', 'Total Users', data.totalUsers, rangeInfo.days),
        stat('total-conversations', 'Conversations', data.totalConversations, rangeInfo.days),
        stat('total-customers', 'Customers', data.totalCustomers, rangeInfo.days),
      ]
    : [];

  const messageTotal = data?.messagesByDay.reduce((sum, day) => sum + day.total, 0) ?? 0;
  const aiTotal = data?.messagesByDay.reduce((sum, day) => sum + day.ai, 0) ?? 0;
  const planTotal = data?.planDistribution.reduce((sum, plan) => sum + plan.count, 0) ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="mb-2 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-foreground">
            <span className="size-1.5 rounded-full bg-primary shadow-[0_0_8px_var(--primary)]" aria-hidden />
            Welcome back, {adminName}!
          </span>
          <h2 className="text-3xl font-bold tracking-tight text-foreground">
            Platform <span className="text-primary">Overview</span>
          </h2>
          <p className="text-sm text-muted-foreground">Snapshot across every OrmiTech organization and system.</p>
        </div>
        <Select value={range} onValueChange={(value) => setRange(value as DashboardRange)}>
          <SelectTrigger className="w-44" aria-label="Date range">
            <CalendarDays className="size-4 text-muted-foreground" aria-hidden />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {RANGES.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {query.isError && !data ? (
        <ErrorState title="Couldn't load the platform overview" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-28 w-full" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((item) => (
              <StatCard key={item.id} stat={item} />
            ))}
          </div>
          <p className="-mt-3 text-xs text-muted-foreground">
            The percentage is growth of the total over the {rangeInfo.label.toLowerCase()}. The line under each figure is how many were added in that period and in the {rangeInfo.days} days before it. No percentage is shown until something existed before the period.
          </p>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Organizations growth</CardTitle>
                <CardDescription>New and total organizations, last 8 months.</CardDescription>
              </CardHeader>
              <CardContent>
                <OrganizationsGrowthChart data={data.organizationsGrowth} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Messages volume</CardTitle>
                <CardDescription>
                  {COUNT.format(messageTotal)} messages across all channels, {rangeInfo.label.toLowerCase()}.
                </CardDescription>
              </CardHeader>
              <CardContent>{messageTotal === 0 ? <NoData /> : <MessagesVolumeChart data={data.messagesByDay} />}</CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>AI usage</CardTitle>
                <CardDescription>
                  {COUNT.format(aiTotal)} replies sent by the AI, {rangeInfo.label.toLowerCase()}.
                </CardDescription>
              </CardHeader>
              <CardContent>{aiTotal === 0 ? <NoData /> : <AiUsageChart data={data.messagesByDay} />}</CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Plan distribution</CardTitle>
                <CardDescription>{COUNT.format(planTotal)} organizations by the plan they are on.</CardDescription>
              </CardHeader>
              <CardContent>{planTotal === 0 ? <NoData /> : <SubscriptionDistributionChart data={data.planDistribution} />}</CardContent>
            </Card>
          </div>
        </>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>What administrators did, newest first.</CardDescription>
          </CardHeader>
          <CardContent>
            {/* The audit trail is the one activity the platform records; nothing stores customer-side events. */}
            <RecentActivity />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>System status</CardTitle>
            <CardDescription>Live service health — see System Health for details.</CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState icon={Activity} title="Open System Health" description="Redis, the queues and the job outbox are on the System Health page." />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function NoData() {
  return <EmptyState icon={BarChart3} title="Nothing in this range" description="No records fall inside the chosen range." />;
}
