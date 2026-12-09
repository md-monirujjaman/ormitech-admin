export const isoDay = (date: Date): string => date.toISOString().slice(0, 10);

/** A preset ending today (UTC), `days` days long. */
export const presetRange = (days: number, now = new Date()): { from: string; to: string } => ({ from: isoDay(new Date(now.getTime() - (days - 1) * 86_400_000)), to: isoDay(now) });

export const PRESETS = [
  { label: 'Last 7 days', days: 7 },
  { label: 'Last 30 days', days: 30 },
  { label: 'Last 90 days', days: 90 },
  { label: 'Last 12 months', days: 365 },
] as const;

/** Money as the API sent it (a decimal string), grouped for reading. Never converted between currencies. */
export const formatMoney = (amount: string, currency: string): string => {
  const value = Number(amount);
  return `${Number.isFinite(value) ? value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : amount} ${currency}`;
};

export const formatCount = (value: number): string => value.toLocaleString('en-US');

export const shortDay = (day: string): string => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/** Net revenue per day for one currency, with the days that had none as 0. */
export const revenueSeries = (days: string[], rows: Array<{ day: string; currency: string; net: string }>, currency: string): Array<{ day: string; net: number }> => {
  const byDay = new Map(rows.filter((row) => row.currency === currency).map((row) => [row.day, Number(row.net)]));
  return days.map((day) => ({ day, net: byDay.get(day) ?? 0 }));
};
