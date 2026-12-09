import { useMemo, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiErrorMessage } from '@/lib/apiError';
import { formatCount, formatMoney, PRESETS, presetRange, revenueSeries, shortDay } from '../format';
import { useAnalytics } from '../hooks';
import type { AnalyticsMetric } from '../types';

const INPUT = 'h-9 rounded-md border border-input bg-background px-3 text-sm';
const axisTick = { fill: 'var(--muted-foreground)', fontSize: 12 };
const tooltipStyle = { background: 'var(--glass-bg-strong)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12, color: 'var(--popover-foreground)' };
const METRICS: Array<{ key: AnalyticsMetric; label: string }> = [
  { key: 'organizations', label: 'Workspaces' },
  { key: 'users', label: 'Users' },
  { key: 'conversations', label: 'Conversations' },
  { key: 'leads', label: 'Leads' },
  { key: 'orders', label: 'Orders' },
];

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tracking-tight">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}

function Chart({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="p-4">
      <h2 className="mb-3 text-sm font-medium">{title}</h2>
      {children}
    </Card>
  );
}

/**
 * Platform-wide figures for a date range, counted from the real tables: workspaces, users, conversations, leads, orders, subscriptions, money collected
 * (per currency, never added across currencies) and AI usage. Days are UTC. Read-only; the API audits every view.
 */
export default function AnalyticsPage() {
  const initial = presetRange(30);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [metric, setMetric] = useState<AnalyticsMetric>('conversations');
  const query = useAnalytics(from, to);
  const data = query.data;
  const days = useMemo(() => data?.series.organizations.map((point) => point.day) ?? [], [data]);

  return (
    <div className="space-y-6">
      <PageHeader showMockNotice={false} title="Analytics & Reports" description="Platform-wide figures for the chosen dates, counted from real records. Days are UTC. Money is shown per currency and never converted." />

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Date range">
        {PRESETS.map((preset) => (
          <button
            key={preset.days}
            type="button"
            className="h-9 rounded-md border border-input px-3 text-sm hover:bg-muted"
            onClick={() => {
              const range = presetRange(preset.days);
              setFrom(range.from);
              setTo(range.to);
            }}
          >
            {preset.label}
          </button>
        ))}
        <input aria-label="From" type="date" className={INPUT} value={from} max={to} onChange={(event) => event.target.value && setFrom(event.target.value)} />
        <input aria-label="To" type="date" className={INPUT} value={to} min={from} onChange={(event) => event.target.value && setTo(event.target.value)} />
      </div>

      {query.isError && !data ? (
        <ErrorState title="Couldn't load analytics" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          {query.isError && <p role="alert" className="text-sm text-destructive">{apiErrorMessage(query.error, 'Could not refresh; showing the previous range.')}</p>}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
            {METRICS.map(({ key, label }) => (
              <Stat key={key} label={`${label} (added in range)`} value={formatCount(data.added[key])} hint={`${formatCount(data.totals[key])} in total`} />
            ))}
          </div>

          <Chart title="Daily activity">
            <div className="mb-3 flex flex-wrap gap-2" role="tablist" aria-label="Metric">
              {METRICS.map(({ key, label }) => (
                <button key={key} type="button" role="tab" aria-selected={metric === key} onClick={() => setMetric(key)} className={`h-8 rounded-md border px-3 text-xs ${metric === key ? 'border-primary text-primary' : 'border-input'}`}>
                  {label}
                </button>
              ))}
            </div>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={data.series[metric].map((point) => ({ label: shortDay(point.day), count: point.count }))} margin={{ left: -16, right: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} minTickGap={24} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={40} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area dataKey="count" name={METRICS.find((m) => m.key === metric)!.label} stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.15} />
              </AreaChart>
            </ResponsiveContainer>
          </Chart>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-4">
              <h2 className="mb-3 text-sm font-medium">Revenue collected</h2>
              {data.revenue.byCurrency.length === 0 ? (
                <p className="text-sm text-muted-foreground">No payment was collected in this range.</p>
              ) : (
                <div className="space-y-4">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Currency</TableHead>
                        <TableHead className="text-right">Payments</TableHead>
                        <TableHead className="text-right">Collected</TableHead>
                        <TableHead className="text-right">Refunded</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.revenue.byCurrency.map((row) => (
                        <TableRow key={row.currency}>
                          <TableCell>{row.currency}</TableCell>
                          <TableCell className="text-right">{formatCount(row.payments)}</TableCell>
                          <TableCell className="text-right">{formatMoney(row.collected, row.currency)}</TableCell>
                          <TableCell className="text-right">{formatMoney(row.refunded, row.currency)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {data.revenue.byCurrency.map((row) => (
                    <div key={row.currency}>
                      <p className="mb-1 text-xs text-muted-foreground">Net per day, {row.currency}</p>
                      <ResponsiveContainer width="100%" height={140}>
                        <BarChart data={revenueSeries(days, data.revenue.byDay, row.currency).map((point) => ({ label: shortDay(point.day), net: point.net }))} margin={{ left: -8, right: 8 }}>
                          <CartesianGrid vertical={false} stroke="var(--border)" />
                          <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} minTickGap={24} />
                          <YAxis tick={axisTick} axisLine={false} tickLine={false} width={56} />
                          <Tooltip contentStyle={tooltipStyle} />
                          <Bar dataKey="net" name={`Net ${row.currency}`} fill="var(--primary)" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <div className="space-y-4">
              <Card className="p-4">
                <h2 className="mb-3 text-sm font-medium">Subscriptions</h2>
                <p className="mb-2 text-sm">
                  <span className="font-semibold">{formatCount(data.subscriptions.newInRange)}</span> new in this range. Now:
                </p>
                <ul className="flex flex-wrap gap-2 text-xs">
                  {data.subscriptions.byStatus.map((row) => (
                    <li key={row.status} className="rounded-md border border-input px-2 py-1">
                      {row.status.replace(/_/g, ' ')}: {formatCount(row.count)}
                    </li>
                  ))}
                </ul>
              </Card>
              <Card className="p-4">
                <h2 className="mb-3 text-sm font-medium">Orders placed (cancelled excluded)</h2>
                {data.orders.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No orders in this range.</p>
                ) : (
                  <ul className="space-y-1 text-sm">
                    {data.orders.map((row) => (
                      <li key={row.currency}>
                        {formatCount(row.count)} orders worth {formatMoney(row.total, row.currency)}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>

          <Chart title="AI usage">
            <div className="mb-3 grid grid-cols-3 gap-3">
              <Stat label="Requests" value={formatCount(data.ai.requests)} />
              <Stat label="Tokens" value={formatCount(data.ai.tokens)} />
              <Stat label="Workspaces using AI" value={formatCount(data.ai.workspaces)} />
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={data.ai.byDay.map((point) => ({ label: shortDay(point.day), requests: point.requests }))} margin={{ left: -16, right: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} minTickGap={24} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={40} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="requests" name="AI requests" fill="var(--primary)" />
              </BarChart>
            </ResponsiveContainer>
            {data.ai.byModel.length > 0 && (
              <Table className="mt-3">
                <TableHeader>
                  <TableRow>
                    <TableHead>Model</TableHead>
                    <TableHead className="text-right">Requests</TableHead>
                    <TableHead className="text-right">Tokens</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.ai.byModel.map((row) => (
                    <TableRow key={`${row.provider}/${row.model}`}>
                      <TableCell>{row.provider} / {row.model}</TableCell>
                      <TableCell className="text-right">{formatCount(row.requests)}</TableCell>
                      <TableCell className="text-right">{formatCount(row.tokens)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Chart>
        </>
      )}
    </div>
  );
}
