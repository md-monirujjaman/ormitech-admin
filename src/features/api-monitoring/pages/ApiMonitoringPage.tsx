import { Activity } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { formatWhen } from '@/features/announcements/schedule';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiErrorMessage } from '@/lib/apiError';
import { VolumeChart } from '../components/VolumeChart';
import { formatPercentile, formatRate, RANGE_LABEL, SORTS, sortRoutes, splitRoute, type RouteSort } from '../format';
import { useApiMonitoring } from '../hooks';
import type { MonitoringRange } from '../types';

const SELECT = 'h-9 rounded-md border border-input bg-background px-3 text-sm';

function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: 'bad' }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-xl font-semibold tracking-tight ${tone === 'bad' ? 'text-destructive' : ''}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}

/**
 * How the API itself is behaving, from counts of real requests: volume, status codes, error rates and latency per route. Latency is counted in buckets, so a
 * percentile is shown as "at most" the edge of its bucket, which is exactly what was measured. Method and route pattern only: no path, query, user or
 * workspace is recorded. Health checks are not counted. Whether the databases and queues are healthy is on System Health.
 */
export default function ApiMonitoringPage() {
  const [range, setRange] = useState<MonitoringRange>('24h');
  const [route, setRoute] = useState<string | undefined>(undefined);
  const [sort, setSort] = useState<RouteSort>('busiest');
  const query = useApiMonitoring(range, route);
  const data = query.data;
  const report = data?.report ?? null;
  const measuringLate = report?.firstSampleAt && Date.parse(report.firstSampleAt) > Date.parse(report.from) + (report.resolution === '5m' ? 600_000 : 7_200_000);

  return (
    <div className="space-y-6">
      <PageHeader title="API Monitoring" description="Request volume, status codes, errors and latency for the API, counted from real requests. Database and queue health are on System Health." showMockNotice={false} />

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filters">
        <select aria-label="Time range" className={SELECT} value={range} onChange={(event) => setRange(event.target.value as MonitoringRange)}>
          {Object.entries(RANGE_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select aria-label="Endpoint" className={`${SELECT} max-w-md`} value={route ?? ''} onChange={(event) => setRoute(event.target.value || undefined)}>
          <option value="">All endpoints</option>
          {route && !report?.routes.some((row) => row.route === route) && <option value={route}>{route}</option>}
          {[...(report?.routes ?? [])].sort((a, b) => a.route.localeCompare(b.route)).map((row) => (
            <option key={row.route} value={row.route}>
              {row.route}
            </option>
          ))}
        </select>
        {data?.health && (
          <Badge variant={data.health.status === 'ok' ? 'success' : 'warning'} title={data.health.checks.map((check) => `${check.name}: ${check.status}`).join(', ')}>
            API {data.health.status === 'ok' ? 'healthy' : 'degraded'}
          </Badge>
        )}
      </div>

      {query.isError && !data ? (
        <ErrorState title="Couldn't load API monitoring" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !data ? (
        <Skeleton className="h-96 w-full" />
      ) : !data.collecting || !report ? (
        <EmptyState icon={Activity} title="Requests are not being counted" description="Counting needs Redis, which this API is running without. Nothing is stored, and no figure is shown rather than an invented one." />
      ) : (
        <>
          {data.health && data.health.status !== 'ok' && (
            <div role="alert" className="rounded-lg border border-warning/50 bg-warning/10 p-4 text-sm">
              The health check reports a problem: {data.health.checks.filter((check) => check.status !== 'up').map((check) => check.name).join(', ') || 'see System Health'}.
            </div>
          )}
          {measuringLate && report.firstSampleAt && (
            <p className="text-sm text-muted-foreground">Counting started {formatWhen(report.firstSampleAt)}. Earlier in this range was not measured, which is different from no traffic.</p>
          )}

          {report.summary.total === 0 ? (
            <EmptyState icon={Activity} title="No requests counted in this range" description={route ? 'This endpoint had no traffic here. Try a longer range or All endpoints.' : 'Nothing has been counted yet. Counts appear within about 15 seconds of traffic.'} />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Stat label="Requests" value={report.summary.total.toLocaleString()} hint={`${RANGE_LABEL[report.range]}${route ? ', one endpoint' : ''}`} />
                <Stat label="Server errors (5xx)" value={formatRate(report.summary.serverErrorRate)} hint={`${report.summary.classes.s5xx.toLocaleString()} requests`} tone={report.summary.serverErrorRate >= 0.01 ? 'bad' : undefined} />
                <Stat label="Client errors (4xx)" value={formatRate(report.summary.clientErrorRate)} hint={`${report.summary.classes.s4xx.toLocaleString()} requests, such as bad input or a missing sign-in`} />
                <Stat label="Mean response time" value={report.summary.meanMs === null ? '—' : `${report.summary.meanMs} ms`} />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Stat label="Median (p50)" value={formatPercentile(report.summary.p50)} hint="Half of requests were faster" />
                <Stat label="p95" value={formatPercentile(report.summary.p95)} hint="19 in 20 were faster" />
                <Stat label="p99" value={formatPercentile(report.summary.p99)} hint="99 in 100 were faster" />
              </div>
              <p className="-mt-3 text-xs text-muted-foreground">Latency is counted in buckets (5, 10, 25, 50, 100, 250, 500 ms and 1, 2.5, 5 s), so a percentile is the edge of the bucket it falls in, not an exact figure.</p>

              <Card className="space-y-3 p-5">
                <h3 className="text-sm font-semibold">Requests over time</h3>
                <VolumeChart data={report.series} resolution={report.resolution} />
                <p className="text-xs text-muted-foreground">{report.resolution === '5m' ? 'Five-minute buckets.' : 'Hourly buckets.'} Server time shown in your browser's time zone.</p>
              </Card>

              <div className="grid gap-4 xl:grid-cols-[1fr_2fr]">
                <Card className="space-y-3 p-5">
                  <h3 className="text-sm font-semibold">Status codes</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Requests</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {report.statusCodes.map((item) => (
                        <TableRow key={item.code}>
                          <TableCell>
                            <Badge variant={item.code >= 500 ? 'destructive' : item.code >= 400 ? 'warning' : 'success'}>{item.code}</Badge>
                          </TableCell>
                          <TableCell className="text-right">{item.count.toLocaleString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Card>

                <Card className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">Endpoints</h3>
                    <select aria-label="Sort endpoints" className={SELECT} value={sort} onChange={(event) => setSort(event.target.value as RouteSort)}>
                      {SORTS.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Endpoint</TableHead>
                        <TableHead className="text-right">Requests</TableHead>
                        <TableHead className="text-right">5xx</TableHead>
                        <TableHead className="text-right">4xx</TableHead>
                        <TableHead className="text-right">Mean</TableHead>
                        <TableHead className="text-right">p95</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortRoutes(report.routes, sort).slice(0, 30).map((row) => {
                        const { method, path } = splitRoute(row.route);
                        return (
                          <TableRow key={row.route} className="cursor-pointer" onClick={() => setRoute(row.route)}>
                            <TableCell className="font-mono text-xs">
                              <span className="mr-2 font-semibold">{method}</span>
                              {path}
                            </TableCell>
                            <TableCell className="text-right">{row.total.toLocaleString()}</TableCell>
                            <TableCell className={`text-right ${row.classes.s5xx ? 'text-destructive' : ''}`}>{row.classes.s5xx.toLocaleString()}</TableCell>
                            <TableCell className="text-right">{row.classes.s4xx.toLocaleString()}</TableCell>
                            <TableCell className="text-right">{row.meanMs === null ? '—' : `${row.meanMs} ms`}</TableCell>
                            <TableCell className="text-right">{formatPercentile(row.p95)}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                  <p className="text-xs text-muted-foreground">
                    Click an endpoint to filter the whole page to it. {report.routes.length > 30 ? `The first 30 of ${report.routes.length} are shown. ` : ''}
                    {report.routesComplete ? '' : 'More routes were seen than the counter keeps; the rest are grouped as "other routes".'}
                  </p>
                </Card>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
