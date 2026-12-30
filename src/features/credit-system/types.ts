/**
 * The shapes `ormitech-api` answers with for the credit system's settings, pilot allowlist, workspace limits, dashboard and operations
 * (`/admin/ai/credit-settings`, `/admin/ai/credit-dashboard`, `/admin/ai/credit-operations`). Money and credit amounts are decimal strings and
 * stay strings; a `null` is "Not available" (never zero).
 */
import type { CreditMode } from '@/features/ai-credits/types';

export type { CreditMode };
export type RoundingMode = 'ceil' | 'floor' | 'half_up' | 'half_even';

export interface FinancialValues {
  creditValueUsd: string | null;
  roundingMode: RoundingMode | null;
  decimalPlaces: number | null;
}

export interface ReadinessCheck {
  key: 'financial_settings' | 'hold_decided' | 'model_verified' | 'recovery_confirmed' | 'pilot_restricted';
  required: boolean;
  ok: boolean;
  detail: string;
}

export interface CreditSettings {
  /** Bumped by every save; a save names the version it read. */
  version: number;
  financial: FinancialValues & { complete: boolean; missing: string[] };
  costUnit: { unit: string | null; usdFactor: string | null; verifiedAt: string | null; verifiedBy: string | null; evidence: string | null; verified: boolean };
  /** The fixed credit hold made before every AI call. Null = not decided. */
  hold: { turnHoldCredits: string | null };
  mode: { platform: CreditMode; explanation: Record<CreditMode, string>; recoveryConfirmed: boolean };
  pilot: { restricted: boolean; workspaces: number; max: number };
  enforceReadiness: { ready: boolean; checks: ReadinessCheck[] };
  legacyConversion: {
    decided: boolean;
    creditsPerCostUnit: string | null;
    costCurrency: string | null;
    markupPercent: string | null;
    rounding: string;
    consistency: { status: 'not_comparable' | 'consistent' | 'different'; detail: string };
  };
  observedCostUnits: string[];
  bounds: { markupMax: string; decimalPlaces: { min: number; max: number }; roundingModes: RoundingMode[] };
  updatedAt: string;
  updatedBy: string | null;
}

export interface FinancialInput {
  expectedVersion: number;
  creditValueUsd: string | null;
  roundingMode: RoundingMode | null;
  decimalPlaces: number | null;
}

export interface HoldInput {
  expectedVersion: number;
  turnHoldCredits: string | null;
}

export interface CostUnitInput {
  expectedVersion: number;
  unit: string | null;
  usdFactor: string | null;
  evidence: string | null;
}

export interface Preview {
  verifiedCostUsd: string;
  markedCostUsd: string;
  creditsUnrounded: string;
  credits: string;
  settings: FinancialValues & { markupPercent: string; version: number };
  note: string;
}

export interface PilotWorkspace {
  organizationId: string;
  name: string;
  slug: string;
  addedBy: string;
  addedAt: string;
  note: string | null;
}

export interface WorkspaceLimits {
  organizationId: string;
  name: string;
  slug: string;
  budgetUsd: string | null;
  maxSpendUsd: string | null;
  monthlyLimitUsd: string | null;
  dailyLimitUsd: string | null;
  perTurnLimitUsd: string | null;
  version: number;
  updatedBy: string;
  updatedAt: string;
  /** What the workspace has used in verified USD; null (Not available) until the cost unit is verified. */
  spend: { today: string; month: string; total: string } | null;
}

export interface LimitsList {
  enforced: false;
  note: string;
  spendAvailable: boolean;
  items: WorkspaceLimits[];
}

export type LimitFields = Pick<WorkspaceLimits, 'budgetUsd' | 'maxSpendUsd' | 'monthlyLimitUsd' | 'dailyLimitUsd' | 'perTurnLimitUsd'>;
export interface LimitsInput extends LimitFields {
  expectedVersion: number | null;
}

export type OperationStatus = 'reserved' | 'settled' | 'released' | 'pending_reconciliation' | 'failed' | 'unknown_cost' | 'recorded';

export interface Filters {
  from?: string;
  to?: string;
  organizationId?: string;
  kind?: string;
  model?: string;
  status?: OperationStatus;
}

export interface DashboardBreakdown {
  name: string | null;
  requests: number;
  pendingReconciliation: number;
  failed: number;
  verifiedUsd: string | null;
  unverifiedCost: string | null;
}

export interface Dashboard {
  period: { from: string; to: string };
  filters: { organizationId: string | null; kind: string | null; model: string | null; status: OperationStatus | null };
  statusDefinitions: Record<OperationStatus, string>;
  costUnit: { verified: boolean; unit: string | null; usdFactor: string | null };
  requests: { total: number; failed: number; turns: number; byStatus: Record<OperationStatus, number> };
  cost: {
    verifiedUsd: string | null;
    settledUsd: string | null;
    verifiedRequests: number | null;
    unverified: Array<{ unit: string | null; cost: string | null; requests: number }>;
    pendingReconciliation: number;
    failedRequests: number;
    unknown: number;
  };
  wallet: {
    issued: string;
    adjustmentsNet: string;
    expired: string;
    consumed: string;
    debits: number;
    outstandingBalance: string;
    reservedNow: string;
    reservedNowCount: number;
    reservations: { byStatus: Record<string, { count: number; estimated: string; charged: string }>; settledCredits: string; releasedCredits: string };
  };
  workspaces: {
    truncated: boolean;
    items: Array<{
      organizationId: string;
      name: string;
      slug: string;
      requests: number;
      turns: number;
      failed: number;
      pendingReconciliation: number;
      unknownCost: number;
      verifiedUsd: string | null;
      unverifiedCost: string | null;
      creditsConsumed: string;
      balance: string;
      reserved: string;
    }>;
  };
  byKind: DashboardBreakdown[];
  byModel: DashboardBreakdown[];
  notes: { walletFilters: string; outstandingIsNow: string };
}

export interface Operation {
  id: string;
  source: 'usage' | 'failure';
  organizationId: string;
  organizationName: string | null;
  turnId: string | null;
  attemptId: string | null;
  generationId: string | null;
  kind: string | null;
  model: string | null;
  modelRole: string | null;
  status: OperationStatus;
  costVerification: 'verified_usd' | 'unit_unverified' | 'pending_reconciliation' | 'unknown';
  providerCost: string | null;
  providerCostUnit: string | null;
  costReason: string | null;
  verifiedUsd: string | null;
  reservationId: string | null;
  reservationStatus: string | null;
  reservedCredits: string | null;
  settledCredits: string | null;
  releasedCredits: string | null;
  createdAt: string;
}

export interface OperationsPage {
  costUnit: { verified: boolean; unit: string | null };
  items: Operation[];
  nextCursor: string | null;
}

export interface TurnDetail {
  turnId: string;
  organizationId: string | null;
  attempts: number;
  failedAttempts: number;
  verifiedAttempts: number;
  unresolvedAttempts: number;
  verifiedUsd: string | null;
  items: Operation[];
}

/** A plan's API budget in USD and its markup (Plan Configuration is the one source of the markup). Credits are derived by the API, never typed. */
export interface PlanBudget {
  slug: string;
  name: string;
  status: string;
  planVersion: number;
  usdBudget: string | null;
  markupPercent: string | null;
  credits: string | null;
  missing: string[];
  version: number | null;
  updatedAt: string | null;
}

export interface PlanBudgetList {
  conversion: { ready: boolean; missing: string[]; creditValueUsd?: string; roundingMode?: RoundingMode; decimalPlaces?: number; settingsVersion?: number };
  items: PlanBudget[];
}

export interface PlanBudgetInput {
  expectedVersion: number | null;
  usdBudget: string | null;
  markupPercent: string | null;
}

export interface WorkspaceHit {
  id: string;
  name: string;
  slug: string;
  plan: string;
}

export interface WorkspaceBudget {
  organizationId: string;
  name: string;
  plan: { slug: string; name: string | null; usdBudget: string | null; markupPercent: string | null };
  workspaceBudgetUsd: string | null;
  effective: { budgetUsd: string | null; source: 'plan' | 'workspace' | null; markupPercent: string | null; credits: string | null; missing: string[] };
  wallet: { available: string; reserved: string };
  grants: Array<{ id: string; source: 'plan' | 'workspace'; usdBudget: string; markupPercent: string; creditValueUsd: string; settingsVersion: number; credits: string; grantedBy: string; reason: string; createdAt: string }>;
}

export interface GrantBudgetInput {
  expectedCredits: string;
  reason: string;
  idempotencyKey: string;
}

export interface ModelVerification {
  id: string;
  modelId: string;
  costUnit: string;
  usdFactor: string | null;
  evidence: string;
  generationIds: string[];
  verifiedBy: string;
  verifiedAt: string;
  status: 'verified' | 'revoked';
  revokedAt: string | null;
  revokedBy: string | null;
  revokeReason: string | null;
}

export interface ModelVerificationList {
  models: Array<{ modelId: string; displayName: string; verification: ModelVerification | null }>;
  history: ModelVerification[];
}

export interface VerifyModelInput {
  modelId: string;
  costUnit: string;
  usdFactor: string;
  evidence: string;
  generationIds: string[];
}

/** A user who owns workspaces, with the figures of the user's main wallet (shared by every workspace the user owns). */
/** A paid plan's period, as the API works it out: the end, the 7-day grace after it, and what state that puts the plan in. */
export interface PlanPeriod {
  /** The grace the owner set, in days. */
  graceDays: number;
  planSlug: string;
  renewPlanSlug: string | null;
  interval: 'monthly' | 'yearly' | null;
  periodStart: string | null;
  periodEnd: string | null;
  graceEndsAt: string | null;
  /** none: no end date; active; expiring: under 7 days left; grace: ended, still working; lapsed: back on Free. */
  state: 'none' | 'active' | 'expiring' | 'grace' | 'lapsed';
  daysLeft: number | null;
}

/** Budget, used and left for one user's wallet. The USD figures are null while the rate is not decided. */
export interface WalletFigures {
  budgetCredits: string;
  usedCredits: string;
  remainingCredits: string;
  budgetUsd: string | null;
  usedUsd: string | null;
  remainingUsd: string | null;
  creditsPerUsd: string | null;
}

export interface CreditLiability {
  outstandingCredits: string;
  outstandingUsd: string;
  creditsWithoutRate: string;
}

export type HistoryType = 'hold' | 'release' | 'charge';

export interface HistoryRow {
  id: string;
  type: HistoryType;
  createdAt: string;
  credits: string;
  workspaceId: string;
  workspaceName: string | null;
  kind: string | null;
  channel: string | null;
  model: string | null;
  providerCostUsd: string | null;
}

export interface HistoryPage {
  items: HistoryRow[];
  chargedCredits: string;
  nextCursor: string | null;
}

export interface HistoryFilters {
  workspaceId?: string;
  from?: string;
  to?: string;
  type?: HistoryType;
}

export interface CreditAccountRow {
  figures?: WalletFigures;
  userId: string;
  email: string;
  name: string;
  planSlug: string;
  period: PlanPeriod;
  onHold: boolean;
  workspaces: number;
  allocatedUsd: string;
  allocatedCredits: string;
  availableCredits: string;
  usedCredits: string;
}

export interface CreditAccountList {
  items: CreditAccountRow[];
  limit: number;
}

export interface CreditAccount {
  user: { userId: string; email: string; name: string };
  plan: { slug: string; period: PlanPeriod; updatedAt: string | null };
  hold: { active: boolean; reason: string | null; since: string | null };
  wallet: { figures?: WalletFigures; organizationId: string; allocatedUsd: string; allocatedCredits: string; availableCredits: string; heldCredits: string; usedCredits: string };
  workspaces: { organizationId: string; name: string; slug: string; usedCredits: string; uses: number }[];
  allocations: { id: string; source: string; planSlug: string; usdGranted: string; usdTotalAfter: string; markupPercent: string; credits: string; createdAt: string }[];
  recentUse: { id: string; workspaceId: string; workspaceName: string | null; credits: string; reason: string | null; createdAt: string }[];
}

/** The renewal timing the owner controls: grace after a period ends, and the days before the end on which a reminder is sent. */
export interface RenewalSettings {
  graceDays: number;
  reminderDays: number[];
  /** The free trial. Missing from an API that does not have it yet. */
  trialDays?: number;
  trialCredits?: number;
  /** When the Free plan becomes a trial. Null: not decided, and nothing about Free changes. */
  trialLiveAt?: string | null;
  version: number;
  updatedAt: string | null;
}

export interface TrialSettingsInput {
  trialDays: number;
  trialCredits: number;
  trialLiveAt: string | null;
  version: number;
}
