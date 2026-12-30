import { axiosClient } from '@/api/axiosClient';
import type { CreditLiability, HistoryFilters, HistoryPage, RenewalSettings, TrialSettingsInput, CreditAccount, CreditAccountList, CostUnitInput, HoldInput, CreditMode, CreditSettings, Dashboard, FinancialInput, Filters, GrantBudgetInput, LimitsInput, LimitsList, OperationsPage, PilotWorkspace, PlanBudgetInput, PlanBudgetList, ModelVerificationList, Preview, TurnDetail, VerifyModelInput, WorkspaceBudget, WorkspaceHit } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);
const BASE = '/admin/ai/credit-settings';

const params = (filters: Filters, extra: Record<string, string | number> = {}): { params: Record<string, string | number> } => {
  const out: Record<string, string | number> = { ...extra };
  for (const [key, value] of Object.entries(filters)) if (value) out[key] = value;
  return { params: out };
};

/** The credit system against `/admin/ai/...` on ormitech-api (super admins only). The API is the authority on every value: nothing here is defaulted. */
export const creditSystemApi = {
  settings: () => unwrap<CreditSettings>(axiosClient.get(BASE)),
  saveFinancial: (input: FinancialInput) => unwrap<CreditSettings>(axiosClient.put(`${BASE}/financial`, input)),
  saveHold: (input: HoldInput) => unwrap<CreditSettings>(axiosClient.put(`${BASE}/hold`, input)),
  saveCostUnit: (input: CostUnitInput) => unwrap<CreditSettings>(axiosClient.put(`${BASE}/cost-unit`, input)),
  preview: (verifiedCostUsd: string, planSlug: string) => unwrap<Preview>(axiosClient.post(`${BASE}/preview`, { verifiedCostUsd, planSlug })),
  setPilotRestriction: (expectedVersion: number, enabled: boolean) => unwrap<CreditSettings>(axiosClient.put(`${BASE}/pilot-restriction`, { expectedVersion, enabled })),

  pilotWorkspaces: () => unwrap<PilotWorkspace[]>(axiosClient.get(`${BASE}/pilot-workspaces`)),
  addPilotWorkspace: (organizationId: string, note: string) => unwrap<PilotWorkspace[]>(axiosClient.post(`${BASE}/pilot-workspaces`, note ? { organizationId, note } : { organizationId })),
  removePilotWorkspace: (organizationId: string) => unwrap<PilotWorkspace[]>(axiosClient.delete(`${BASE}/pilot-workspaces/${organizationId}`)),

  limits: () => unwrap<LimitsList>(axiosClient.get(`${BASE}/workspace-limits`)),
  saveLimits: (organizationId: string, input: LimitsInput) => unwrap<LimitsList>(axiosClient.put(`${BASE}/workspace-limits/${organizationId}`, input)),
  removeLimits: (organizationId: string) => unwrap<{ organizationId: string; cleared: boolean }>(axiosClient.delete(`${BASE}/workspace-limits/${organizationId}`)),

  dashboard: (filters: Filters) => unwrap<Dashboard>(axiosClient.get('/admin/ai/credit-dashboard', params(filters))),
  operations: (filters: Filters, cursor?: string) => unwrap<OperationsPage>(axiosClient.get('/admin/ai/credit-operations', params(filters, cursor ? { cursor, limit: 25 } : { limit: 25 }))),
  turn: (turnId: string) => unwrap<TurnDetail>(axiosClient.get(`/admin/ai/credit-operations/turns/${turnId}`)),

  plans: () => unwrap<PlanBudgetList>(axiosClient.get('/admin/ai/credit-plans')),
  savePlan: (slug: string, input: PlanBudgetInput) => unwrap<PlanBudgetList>(axiosClient.put(`/admin/ai/credit-plans/${slug}`, input)),
  removePlan: (slug: string) => unwrap<PlanBudgetList>(axiosClient.delete(`/admin/ai/credit-plans/${slug}`)),
  searchWorkspaces: (q: string) => unwrap<WorkspaceHit[]>(axiosClient.get('/admin/ai/credit-budget/search', { params: { q } })),
  workspaceBudget: (organizationId: string) => unwrap<WorkspaceBudget>(axiosClient.get(`/admin/organizations/${organizationId}/ai-credit-budget`)),
  grantBudget: (organizationId: string, input: GrantBudgetInput) => unwrap<{ replay: boolean; credits: string }>(axiosClient.post(`/admin/organizations/${organizationId}/ai-credits/budget-grants`, input)),

  accounts: (q: string) => unwrap<CreditAccountList>(axiosClient.get('/admin/ai/credit-accounts', q ? { params: { q } } : undefined)),
  liability: () => unwrap<CreditLiability>(axiosClient.get('/admin/ai/credit-accounts/liability')),
  accountHistory: (userId: string, params: HistoryFilters & { cursor?: string }) => unwrap<HistoryPage>(axiosClient.get(`/admin/ai/credit-accounts/${userId}/history`, { params })),
  account: (userId: string) => unwrap<CreditAccount>(axiosClient.get(`/admin/ai/credit-accounts/${userId}`)),

  /** Adds extra credit worth `usd` (the API refuses more than 50 USD at once). The same key twice adds once. */
  adjustAccountCredits: (userId: string, input: { direction: 'add' | 'remove'; credits: string; reason: string; idempotencyKey: string }) => unwrap<CreditAccount & { changed: string; direction: 'add' | 'remove'; replay: boolean }>(axiosClient.post(`/admin/ai/credit-accounts/${userId}/adjust-credits`, input)),
  topUpAccount: (userId: string, input: { usd: string; reason: string; idempotencyKey: string }) => unwrap<CreditAccount & { credits: string; replay: boolean }>(axiosClient.post(`/admin/ai/credit-accounts/${userId}/top-up`, input)),

  setAccountPeriod: (userId: string, input: { periodEnd?: string | null; interval?: 'monthly' | 'yearly' | null; reason: string }) => unwrap<CreditAccount>(axiosClient.put(`/admin/ai/credit-accounts/${userId}/period`, input)),
  renewalSettings: () => unwrap<RenewalSettings>(axiosClient.get('/admin/ai/credit-accounts/renewal-settings')),
  saveTrialSettings: (input: TrialSettingsInput) => unwrap<RenewalSettings>(axiosClient.put('/admin/ai/credit-accounts/trial-settings', input)),
  saveRenewalSettings: (input: { graceDays: number; reminderDays: number[]; version: number }) => unwrap<RenewalSettings>(axiosClient.put('/admin/ai/credit-accounts/renewal-settings', input)),
  extendAccount: (userId: string, input: { days: number; reason: string }) => unwrap<CreditAccount>(axiosClient.post(`/admin/ai/credit-accounts/${userId}/extend`, input)),
  downgradeAccount: (userId: string, reason: string) => unwrap<CreditAccount>(axiosClient.post(`/admin/ai/credit-accounts/${userId}/downgrade`, { reason })),
  setAccountHold: (userId: string, held: boolean, reason: string) => unwrap<CreditAccount>(axiosClient.put(`/admin/ai/credit-accounts/${userId}/hold`, reason ? { held, reason } : { held })),

  modelVerifications: () => unwrap<ModelVerificationList>(axiosClient.get(`${BASE}/model-verifications`)),
  verifyModel: (input: VerifyModelInput) => unwrap<ModelVerificationList>(axiosClient.post(`${BASE}/model-verifications`, input)),
  revokeModelVerification: (id: string, reason: string) => unwrap<ModelVerificationList>(axiosClient.post(`${BASE}/model-verifications/${id}/revoke`, { reason })),

  /** The mode is the existing credit policy's: the same endpoint, the same audit, the same recovery rule. */
  /** The conversion lives on the same policy row: rate, currency and markup are saved together (the API refuses a part). */
  saveConversion: (input: { creditsPerCostUnit: string; costCurrency: string; markupPercent: string }) => unwrap<unknown>(axiosClient.patch('/admin/ai/credit-policy', input)),
  setMode: (mode: CreditMode) => unwrap<unknown>(axiosClient.patch('/admin/ai/credit-policy', { mode })),
};
