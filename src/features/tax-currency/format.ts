/** 0.075 -> "7.5%", 0 -> "0%", "0.05" -> "5%". A fraction as a percentage, without floating-point noise. */
export function ratePercent(rate: string): string {
  const number = Number(rate);
  if (!Number.isFinite(number)) return rate;
  return `${Number((number * 100).toFixed(2))}%`;
}

/** The percentage as the fraction an invoice stores: "7.5" -> "0.075". Null when it is not a number from 0 to 50. */
export function percentToRate(text: string): string | null {
  const trimmed = text.trim().replace(/%$/, '').trim();
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(trimmed)) return null;
  const number = Number(trimmed);
  if (number > 50) return null;
  const rate = (number / 100).toFixed(4).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  return rate === '' ? '0' : rate;
}
