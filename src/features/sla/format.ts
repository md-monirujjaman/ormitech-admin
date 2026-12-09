import type { MetricState, Priority, RuleAction, Trigger } from './types';

export const PRIORITIES: Priority[] = ['low', 'normal', 'high', 'urgent'];

export const TRIGGER_LABEL: Record<Trigger, string> = {
  first_response_warning: 'First response nearly due',
  first_response_breach: 'First response overdue',
  resolution_warning: 'Resolution nearly due',
  resolution_breach: 'Resolution overdue',
};

export const ACTION_LABEL: Record<RuleAction, string> = {
  notify_super_admins: 'Email all Super Admins',
  notify_email: 'Email one address',
  assign_moderator: 'Assign an unclaimed request to a moderator',
};

export const STATE_LABEL: Record<MetricState, string> = { ok: 'On track', warning: 'Nearly due', breached: 'Overdue', met: 'Met', missed: 'Missed', none: '—' };
export const STATE_TONE: Record<MetricState, 'success' | 'warning' | 'destructive' | 'outline'> = { ok: 'success', warning: 'warning', breached: 'destructive', met: 'success', missed: 'destructive', none: 'outline' };

export function formatMinutes(minutes: number | null): string {
  if (minutes === null) return '—';
  if (minutes < 90) return `${Math.round(minutes)} min`;
  if (minutes < 60 * 48) return `${Math.round(minutes / 6) / 10} h`;
  return `${Math.round(minutes / 144) / 10} days`;
}

export const label = (value: string): string => value.replace(/_/g, ' ');
