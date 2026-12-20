import { isDecimal, isZero, places, toUnits } from './decimal';

/** Credits per one unit of cost for a credit worth `creditValueUsd`: 1 ÷ value, to 8 places, in whole-number arithmetic (no floats). */
export function rateFromCreditValue(creditValueUsd: string): string | null {
  if (!isDecimal(creditValueUsd) || isZero(creditValueUsd)) return null;
  const units = toUnits(creditValueUsd, 12);
  const scaled = (10n ** 20n + units / 2n) / units; // 10^-8 units, half up
  const whole = scaled / 10n ** 8n;
  const fraction = String(scaled % 10n ** 8n).padStart(8, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : String(whole);
}

/** rate × (1 + markup ÷ 100), exactly, shown to at most 4 places. */
export function effectiveCredits(rate: string, markup: string): string | null {
  if (!isDecimal(rate) || !isDecimal(markup) || places(rate) > 8 || places(markup) > 4) return null;
  // rate (1e-8 units) × (100 + markup) (1e-4 units) is credits × 1e14; keep four decimals of credits, half up.
  const exact = toUnits(rate, 8) * (100n * 10n ** 4n + toUnits(markup, 4));
  const hundredths = (exact + 5n * 10n ** 9n) / 10n ** 10n;
  const whole = hundredths / 10_000n;
  const fraction = String(hundredths % 10_000n).padStart(4, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : String(whole);
}
