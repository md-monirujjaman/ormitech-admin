import type { PlatformSetting } from '@/features/platform-settings/types';

export type BillingSetting = PlatformSetting;

export interface BillingDefaults {
  currency: string;
  /** A fraction, 0.05 is 5%. "0" means none. */
  taxRate: string;
  taxLabel: string;
}

export interface CurrencyRow {
  code: string;
  name: string;
  minorUnits: number;
  enabled: boolean;
  plans: number;
  invoices: number;
  payments: number;
}

export interface TaxCurrencyOverview {
  currencies: CurrencyRow[];
  unlisted: Array<{ code: string; plans: number; invoices: number; payments: number }>;
  taxRatesInUse: Array<{ rate: string; invoices: number; issued: number; lastIssuedAt: string | null }>;
}
