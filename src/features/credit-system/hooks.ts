import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { creditSystemApi } from './creditSystemApi';
import type { HistoryFilters, HoldInput, VerifyModelInput, CostUnitInput, CreditMode, Filters, FinancialInput, GrantBudgetInput, LimitsInput, PlanBudgetInput, TrialSettingsInput } from './types';

export const systemKeys = {
  all: ['credit-system'] as const,
  settings: ['credit-system', 'settings'] as const,
  pilot: ['credit-system', 'pilot'] as const,
  limits: ['credit-system', 'limits'] as const,
  plans: ['credit-system', 'plans'] as const,
  verifications: ['credit-system', 'verifications'] as const,
  workspace: (organizationId: string) => ['credit-system', 'workspace', organizationId] as const,
  dashboard: (filters: Filters) => ['credit-system', 'dashboard', filters] as const,
  operations: (filters: Filters) => ['credit-system', 'operations', filters] as const,
  accounts: (q: string) => ['credit-system', 'accounts', q] as const,
  account: (userId: string) => ['credit-system', 'account', userId] as const,
  turn: (turnId: string) => ['credit-system', 'turn', turnId] as const,
};

export const useCreditSettings = () => useQuery({ queryKey: systemKeys.settings, queryFn: creditSystemApi.settings, retry: false });
export const usePilotWorkspaces = () => useQuery({ queryKey: systemKeys.pilot, queryFn: creditSystemApi.pilotWorkspaces, retry: false });
export const useWorkspaceLimits = () => useQuery({ queryKey: systemKeys.limits, queryFn: creditSystemApi.limits, retry: false });
export const useModelVerifications = () => useQuery({ queryKey: systemKeys.verifications, queryFn: creditSystemApi.modelVerifications, retry: false });
export const useVerifyModel = () => useSettingsMutation((input: VerifyModelInput) => creditSystemApi.verifyModel(input));
export const useRevokeModelVerification = () => useSettingsMutation((input: { id: string; reason: string }) => creditSystemApi.revokeModelVerification(input.id, input.reason));
export const usePlanBudgets = () => useQuery({ queryKey: systemKeys.plans, queryFn: creditSystemApi.plans, retry: false });
export const useWorkspaceBudget = (organizationId: string | null) => useQuery({ queryKey: systemKeys.workspace(organizationId ?? ''), queryFn: () => creditSystemApi.workspaceBudget(organizationId!), enabled: Boolean(organizationId), retry: false });
export const useCreditDashboard = (filters: Filters) => useQuery({ queryKey: systemKeys.dashboard(filters), queryFn: () => creditSystemApi.dashboard(filters), retry: false });
export const useTurn = (turnId: string | null) => useQuery({ queryKey: systemKeys.turn(turnId ?? ''), queryFn: () => creditSystemApi.turn(turnId!), enabled: Boolean(turnId), retry: false });

export const useOperations = (filters: Filters) =>
  useInfiniteQuery({
    queryKey: systemKeys.operations(filters),
    queryFn: ({ pageParam }) => creditSystemApi.operations(filters, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false,
  });

/** After any change, everything the page shows is read again from the API, so it shows what the database holds and not what was typed. */
function useSettingsMutation<TInput, TResult>(run: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: systemKeys.all }), queryClient.invalidateQueries({ queryKey: ['ai-credits'] })]),
  });
}

export const useSaveFinancial = () => useSettingsMutation((input: FinancialInput) => creditSystemApi.saveFinancial(input));
export const useSaveHold = () => useSettingsMutation((input: HoldInput) => creditSystemApi.saveHold(input));
export const useSaveCostUnit = () => useSettingsMutation((input: CostUnitInput) => creditSystemApi.saveCostUnit(input));
export const useSaveConversion = () => useSettingsMutation((input: { creditsPerCostUnit: string; costCurrency: string; markupPercent: string }) => creditSystemApi.saveConversion(input));
export const useSetMode = () => useSettingsMutation((mode: CreditMode) => creditSystemApi.setMode(mode));
export const useSetPilotRestriction = () => useSettingsMutation((input: { expectedVersion: number; enabled: boolean }) => creditSystemApi.setPilotRestriction(input.expectedVersion, input.enabled));
export const useAddPilotWorkspace = () => useSettingsMutation((input: { organizationId: string; note: string }) => creditSystemApi.addPilotWorkspace(input.organizationId, input.note));
export const useRemovePilotWorkspace = () => useSettingsMutation((organizationId: string) => creditSystemApi.removePilotWorkspace(organizationId));
export const useSaveLimits = () => useSettingsMutation((input: { organizationId: string; limits: LimitsInput }) => creditSystemApi.saveLimits(input.organizationId, input.limits));
export const useRemoveLimits = () => useSettingsMutation((organizationId: string) => creditSystemApi.removeLimits(organizationId));
export const usePreview = () => useMutation({ mutationFn: (input: { verifiedCostUsd: string; planSlug: string }) => creditSystemApi.preview(input.verifiedCostUsd, input.planSlug) });
export const useSavePlanBudget = () => useSettingsMutation((input: { slug: string; plan: PlanBudgetInput }) => creditSystemApi.savePlan(input.slug, input.plan));
export const useRemovePlanBudget = () => useSettingsMutation((slug: string) => creditSystemApi.removePlan(slug));
export const useGrantBudget = () => useSettingsMutation((input: { organizationId: string; grant: GrantBudgetInput }) => creditSystemApi.grantBudget(input.organizationId, input.grant));

export const useCreditAccounts = (q: string) => useQuery({ queryKey: systemKeys.accounts(q), queryFn: () => creditSystemApi.accounts(q), retry: false });
export const useCreditLiability = () => useQuery({ queryKey: [...systemKeys.all, 'liability'], queryFn: creditSystemApi.liability, retry: false });
export const useCreditHistory = (userId: string, filters: HistoryFilters) =>
  useInfiniteQuery({
    queryKey: [...systemKeys.all, 'history', userId, filters],
    queryFn: ({ pageParam }) => creditSystemApi.accountHistory(userId, { ...filters, ...(pageParam ? { cursor: pageParam } : {}) }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false,
  });
export const useCreditAccount = (userId: string | null) => useQuery({ queryKey: systemKeys.account(userId ?? ''), queryFn: () => creditSystemApi.account(userId!), enabled: Boolean(userId), retry: false });
export const useAdjustAccountCredits = () => useSettingsMutation((input: { userId: string; direction: 'add' | 'remove'; credits: string; reason: string; idempotencyKey: string }) => creditSystemApi.adjustAccountCredits(input.userId, { direction: input.direction, credits: input.credits, reason: input.reason, idempotencyKey: input.idempotencyKey }));
export const useTopUpAccount = () => useSettingsMutation((input: { userId: string; usd: string; reason: string; idempotencyKey: string }) => creditSystemApi.topUpAccount(input.userId, { usd: input.usd, reason: input.reason, idempotencyKey: input.idempotencyKey }));
export const useSetAccountHold = () => useSettingsMutation((input: { userId: string; held: boolean; reason: string }) => creditSystemApi.setAccountHold(input.userId, input.held, input.reason));

export const useSetAccountPeriod = () => useSettingsMutation((input: { userId: string; periodEnd?: string | null; interval?: 'monthly' | 'yearly' | null; reason: string }) => creditSystemApi.setAccountPeriod(input.userId, { periodEnd: input.periodEnd, interval: input.interval, reason: input.reason }));

export const useRenewalSettings = () => useQuery({ queryKey: [...systemKeys.all, 'renewal-settings'], queryFn: creditSystemApi.renewalSettings, retry: false });
export const useSaveTrialSettings = () => useSettingsMutation((input: TrialSettingsInput) => creditSystemApi.saveTrialSettings(input));
export const useSaveRenewalSettings = () => useSettingsMutation((input: { graceDays: number; reminderDays: number[]; version: number }) => creditSystemApi.saveRenewalSettings(input));
export const useExtendAccount = () => useSettingsMutation((input: { userId: string; days: number; reason: string }) => creditSystemApi.extendAccount(input.userId, { days: input.days, reason: input.reason }));
export const useDowngradeAccount = () => useSettingsMutation((input: { userId: string; reason: string }) => creditSystemApi.downgradeAccount(input.userId, input.reason));
