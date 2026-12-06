import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { UsageOverview } from '../types';

const axisTick = { fill: 'var(--muted-foreground)', fontSize: 12 };
const tooltipStyle = { background: 'var(--glass-bg-strong)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12, color: 'var(--popover-foreground)' };
const label = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleString('en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Requests and failed provider calls per day (UTC). */
export function DailyChart({ data }: { data: UsageOverview['byDay'] }) {
  const rows = data.map((row) => ({ ...row, label: label(row.date) }));
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={rows} margin={{ left: -16, right: 8 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
        <YAxis tick={axisTick} axisLine={false} tickLine={false} width={40} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12, color: 'var(--muted-foreground)' }} />
        <Bar dataKey="requests" name="Requests" fill="var(--primary)" radius={[3, 3, 0, 0]} />
        <Bar dataKey="failed" name="Failed provider calls" fill="var(--destructive)" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
