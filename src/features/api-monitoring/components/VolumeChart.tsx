import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { SeriesPoint } from '../types';

const axisTick = { fill: 'var(--muted-foreground)', fontSize: 12 };
const tooltipStyle = { background: 'var(--glass-bg-strong)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12, color: 'var(--popover-foreground)' };

/** Requests per bucket, stacked by outcome. Buckets with no samples are empty: they were not measured or had no traffic. */
export function VolumeChart({ data, resolution }: { data: SeriesPoint[]; resolution: '5m' | '1h' }) {
  const rows = data.map((point) => ({
    label: new Date(point.at).toLocaleString('en-US', resolution === '1h' ? { weekday: 'short', hour: 'numeric' } : { hour: 'numeric', minute: '2-digit' }),
    ok: point.classes.s2xx + point.classes.s3xx + point.classes.other,
    clientErrors: point.classes.s4xx,
    serverErrors: point.classes.s5xx,
  }));
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={rows} margin={{ left: -16, right: 8 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={24} />
        <YAxis tick={axisTick} axisLine={false} tickLine={false} width={40} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12, color: 'var(--muted-foreground)' }} />
        <Bar dataKey="ok" stackId="a" name="Succeeded (2xx, 3xx)" fill="var(--primary)" />
        <Bar dataKey="clientErrors" stackId="a" name="Client errors (4xx)" fill="var(--chart-3)" />
        <Bar dataKey="serverErrors" stackId="a" name="Server errors (5xx)" fill="var(--destructive)" />
      </BarChart>
    </ResponsiveContainer>
  );
}
