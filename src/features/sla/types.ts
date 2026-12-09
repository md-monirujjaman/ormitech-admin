export type Priority = 'low' | 'normal' | 'high' | 'urgent';
export type Trigger = 'first_response_warning' | 'first_response_breach' | 'resolution_warning' | 'resolution_breach';
export type RuleAction = 'notify_super_admins' | 'notify_email' | 'assign_moderator';
export type MetricState = 'ok' | 'warning' | 'breached' | 'met' | 'missed' | 'none';

export interface Metric {
  state: MetricState;
  elapsedMinutes: number;
  targetMinutes: number;
}

export interface SlaSetting {
  key: string;
  label: string;
  description: string;
  type: 'string' | 'boolean';
  value: string | boolean;
}

export interface SlaPolicyRow {
  priority: Priority;
  configured: boolean;
  firstResponseMinutes: number | null;
  resolutionMinutes: number | null;
  warningPercent: number;
  enabled: boolean;
}

export interface EscalationRule {
  id: string;
  name: string;
  level: number;
  trigger: Trigger;
  priority: Priority | null;
  action: RuleAction;
  target: string | null;
  enabled: boolean;
}

export interface SlaOverview {
  settings: SlaSetting[];
  hoursInEffect: boolean;
  policies: SlaPolicyRow[];
  categories: Array<{ category: string; label: string; priority: Priority | null }>;
  rules: EscalationRule[];
  triggers: Trigger[];
  actions: RuleAction[];
  report: { open: number; atRisk: number; breached: number; last30Days: { measured: number; firstResponseMet: number; firstResponseMissed: number; resolutionMet: number; resolutionMissed: number } };
  openRequests: Array<{ id: string; subject: string; category: string; status: string; assignedModeratorName: string | null; createdAt: string; priority: Priority; firstResponse: Metric | null; resolution: Metric | null }>;
  events: Array<{ id: string; sessionId: string; ruleName: string; level: number; trigger: Trigger; action: RuleAction; result: string; detail: string | null; at: string }>;
}

export interface PolicyInput {
  firstResponseMinutes: number;
  resolutionMinutes: number;
  warningPercent: number;
  enabled: boolean;
}

export interface RuleInput {
  name: string;
  level: number;
  trigger: Trigger;
  priority: Priority | null;
  action: RuleAction;
  target: string | null;
  enabled: boolean;
}
