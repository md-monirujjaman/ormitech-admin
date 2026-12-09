/** WCAG contrast of a #rrggbb colour against white and against black, so a brand colour that makes text unreadable is flagged before it is used. */
const channel = (value: number): number => {
  const v = value / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export const isHexColor = (value: string): boolean => /^#[0-9a-fA-F]{6}$/.test(value.trim());

export function contrast(hex: string): { onWhite: number; onBlack: number } {
  const l = luminance(hex);
  return { onWhite: Math.round((1.05 / (l + 0.05)) * 100) / 100, onBlack: Math.round(((l + 0.05) / 0.05) * 100) / 100 };
}
