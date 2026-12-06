import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { platformSettingsApi } from './platformSettingsApi';
import type { FeatureFlagInput, MaintenanceInput, SettingValue } from './types';

const KEYS = {
  settings: ['platform-settings', 'general'] as const,
  maintenance: ['platform-settings', 'maintenance'] as const,
  configuration: ['platform-settings', 'configuration'] as const,
  flags: ['platform-settings', 'flags'] as const,
};

export const useGeneralSettings = () => useQuery({ queryKey: KEYS.settings, queryFn: platformSettingsApi.settings });
export const useMaintenance = () => useQuery({ queryKey: KEYS.maintenance, queryFn: platformSettingsApi.maintenance });
export const useSystemConfiguration = () => useQuery({ queryKey: KEYS.configuration, queryFn: platformSettingsApi.configuration });
export const useFeatureFlags = () => useQuery({ queryKey: KEYS.flags, queryFn: platformSettingsApi.flags });

function useInvalidating<TInput, TResult>(fn: (input: TInput) => Promise<TResult>, key: readonly string[]) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => queryClient.invalidateQueries({ queryKey: key }) });
}

export const useSaveSetting = () => useInvalidating(({ key, value }: { key: string; value: SettingValue }) => platformSettingsApi.saveSetting(key, value), KEYS.settings);
export const useSetMaintenance = () => useInvalidating((input: MaintenanceInput) => platformSettingsApi.setMaintenance(input), KEYS.maintenance);
export const useCreateFlag = () => useInvalidating((input: FeatureFlagInput) => platformSettingsApi.createFlag(input), KEYS.flags);
export const useUpdateFlag = () => useInvalidating(({ id, input }: { id: string; input: FeatureFlagInput }) => platformSettingsApi.updateFlag(id, input), KEYS.flags);
export const useRemoveFlag = () => useInvalidating((id: string) => platformSettingsApi.removeFlag(id), KEYS.flags);
