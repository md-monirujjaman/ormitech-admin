import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { planLegend } from './planLegend';

/**
 * Recharts accepts raw CSS custom properties as SVG color values, so these read the same `--primary` /
 * `--border` / `--muted-foreground` tokens `index.css` defines — every chart re-colors itself for dark mode
 * automatically, with no separate dark palette to keep in sync.
 */
const axisTick = { fill: 'var(--muted-foreground)', fontSize: 12 };
const tooltipStyle = {
  background: 'var(--glass-bg-strong)',
  backdropFilter: 'blur(16px)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  fontSize: 12,
  color: 'var(--popover-foreground)',
};

const PIE_COLORS = ['var(--primary)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)'];

/** `2026-11` -> `Nov`. */
const monthLabel = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
/** `2026-11-30` -> `30 Nov`; on a 7-day range the weekday is the clearer label. */
const dayLabel = (day: string, weekday: boolean) =>
  new Date(`${day}T00:00:00Z`).toLocaleString('en-US', weekday ? { weekday: 'short', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function OrganizationsGrowthChart({ data }: { data: { month: string; added: number; total: number }[] }) {
  const rows = data.map((row) => ({ ...row, label: monthLabel(row.month) }));
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={rows} margin={{ left: -16, right: 8 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
        <YAxis tick={axisTick} axisLine={false} tickLine={false} width={40} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12, color: 'var(--muted-foreground)' }} />
        <Line type="monotone" dataKey="added" stroke="var(--primary)" strokeWidth={2} dot={{ r: 3 }} name="New organizations" />
        <Line type="monotone" dataKey="total" stroke="var(--chart-3)" strokeWidth={2} dot={{ r: 3 }} name="Total organizations" />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function MessagesVolumeChart({ data }: { data: { day: string; total: number; ai: number }[] }) {
  const rows = data.map((row) => ({ ...row, label: dayLabel(row.day, data.length <= 7) }));
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={rows} margin={{ left: -16, right: 8 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={16} />
        <YAxis tick={axisTick} axisLine={false} tickLine={false} width={48} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--accent)' }} />
        <Bar dataKey="total" fill="var(--primary)" radius={[4, 4, 0, 0]} name="Messages" />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function AiUsageChart({ data }: { data: { day: string; total: number; ai: number }[] }) {
  const rows = data.map((row) => ({ ...row, label: dayLabel(row.day, data.length <= 7) }));
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={rows} margin={{ left: -16, right: 8 }}>
        <defs>
          <linearGradient id="aiUsageFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.3} />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={16} />
        <YAxis tick={axisTick} axisLine={false} tickLine={false} width={40} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Area type="monotone" dataKey="ai" stroke="var(--primary)" strokeWidth={2} fill="url(#aiUsageFill)" name="AI replies" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function SubscriptionDistributionChart({ data }: { data: { plan: string; count: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <PieChart>
        {/* Recharts paints a pie's tooltip line black unless told otherwise, which cannot be read in dark mode. */}
        <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: 'var(--popover-foreground)' }} />
        <Legend
          wrapperStyle={{ fontSize: 12, color: 'var(--muted-foreground)' }}
          formatter={(plan) => <span className="text-foreground">{planLegend(data, String(plan))}</span>}
        />
        <Pie data={data} dataKey="count" nameKey="plan" innerRadius={48} outerRadius={78} paddingAngle={2}>
          {data.map((entry, index) => (
            <Cell key={entry.plan} fill={PIE_COLORS[index % PIE_COLORS.length]} stroke="var(--card)" strokeWidth={2} />
          ))}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  );
}
