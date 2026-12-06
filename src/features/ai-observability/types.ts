export type UsageKind =
  | 'reply'
  | 'suggestion'
  | 'follow_up'
  | 'image_description'
  | 'link_read'
  | 'tagging'
  | 'catalogue_import'
  | 'intent_routing'
  | 'support_reply'
  | 'support_picture'
  | 'teaching'
  | 'regression_test'
  | 'dashboard_agent';

export interface UsageFilters {
  from: string;
  to: string;
  organizationId?: string;
  provider?: string;
  model?: string;
  kind?: UsageKind;
}

export interface UsageOverview {
  range: { from: string; to: string };
  costUnit: string;
  totals: {
    requests: number;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    cachedPromptTokens: number;
    pendingCostRequests: number;
    failedAttempts: number;
    costs: Array<{ unit: string; amount: string }>;
    creditsCharged: string;
    creditsShadow: string;
  };
  byDay: Array<{ date: string; requests: number; failed: number; tokens: number; cost: string }>;
  byModel: Array<{ provider: string; model: string; requests: number; tokens: number; cost: string; failed: number }>;
  byOrganization: Array<{ organizationId: string; name: string; requests: number; tokens: number; cost: string }>;
  byKind: Array<{ kind: string; requests: number; tokens: number; cost: string }>;
}

export type LogStatus = 'ok' | 'failed' | 'cost_pending';

export interface LogFilters extends UsageFilters {
  status?: LogStatus;
}

export interface AiLogRow {
  id: string;
  at: string;
  status: LogStatus;
  organizationId: string;
  organizationName: string;
  kind: string | null;
  provider: string;
  model: string;
  modelRole: string | null;
  endpoint: string | null;
  promptTokens: number | null;
  completionTokens: number | null;
  cost: string | null;
  costUnit: string | null;
  costReason: string | null;
  durationMs: number | null;
  httpStatus: number | null;
  errorCode: string | null;
  errorType: string | null;
  failureOutcome: 'timeout' | 'network_error' | 'http_error' | null;
  turnId: string | null;
  conversationId: string | null;
  generationId: string | null;
}

export interface AiLogsPage {
  range: { from: string; to: string };
  items: AiLogRow[];
  next: string | null;
}
