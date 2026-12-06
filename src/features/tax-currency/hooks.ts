import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SettingValue } from '@/features/platform-settings/types';
import { taxCurrencyApi } from './taxCurrencyApi';
import type { BillingDefaults, BillingSetting } from './types';

const KEYS = { settings: ['tax-currency', 'settings'] as const, overview: ['tax-currency', 'overview'] as const };

export const useBillingSettings = (enabled = true) => useQuery({ queryKey: KEYS.settings, queryFn: taxCurrencyApi.settings, enabled });
export const useTaxCurrencyOverview = () => useQuery({ queryKey: KEYS.overview, queryFn: taxCurrencyApi.overview });

export function useSaveBillingSetting() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: ({ key, value }: { key: string; value: SettingValue }) => taxCurrencyApi.save(key, value), onSuccess: () => queryClient.invalidateQueries({ queryKey: KEYS.settings }) });
}

/** The three billing defaults as one object, for a form that pre-fills from them. Undefined until they are loaded. */
export function toDefaults(settings: BillingSetting[] | undefined): BillingDefaults | undefined {
  if (!settings) return undefined;
  const value = (key: string, fallback: string) => String(settings.find((setting) => setting.key === key)?.value ?? fallback);
  return { currency: value('billing.default_currency', ''), taxRate: value('billing.default_tax_rate', '0'), taxLabel: value('billing.tax_label', 'Tax') };
}

/** Only asked for when the person can make invoices; a failure leaves the form blank, as it always was. */
export const useBillingDefaults = (enabled: boolean): BillingDefaults | undefined => toDefaults(useBillingSettings(enabled).data);
