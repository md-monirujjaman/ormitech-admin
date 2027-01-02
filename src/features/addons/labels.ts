/**
 * Plain names for the keys an add-on can point at. They mirror the API's own lists; a key not listed is shown as typed, so a new feature
 * added on the server still shows up (under its key) before this list learns its name.
 */
export const FEATURE_LABELS: Record<string, string> = {
  website_chat: 'Website chat',
  facebook: 'Facebook',
  messenger: 'Messenger inbox',
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
  gmail: 'Gmail',
  ai_bot: 'AI agent',
  advanced_ai: 'Advanced AI (knowledge sources)',
  human_handover: 'Human handover',
  lead_generation: 'Lead generation',
  order_management: 'Order management',
  analytics: 'Analytics',
  api_access: 'API access',
  custom_branding: 'Custom branding',
  service_booking: 'Services and bookings',
  reviews: 'Reviews',
  comments: 'Comments',
};

export const LIMIT_LABELS: Record<string, string> = {
  storage_bytes: 'Storage',
  products: 'Products',
  connected_channels: 'Channels',
  agents: 'Team members',
  fraud_checks: 'Fraud checks a day',
  social_channels: 'Social accounts',
  website_channels: 'Websites',
  workspaces: 'Workspaces',
  couriers: 'Couriers',
  services: 'Services',
  service_bookings: 'Bookings a month',
  service_resources: 'Booking resources',
  service_branches: 'Service branches',
};

export const featureLabel = (key: string) => FEATURE_LABELS[key] ?? key;
export const limitLabel = (key: string) => LIMIT_LABELS[key] ?? key;

/** A storage amount in bytes, said the way people say it. */
function bytes(value: number): string {
  const units = ['bytes', 'KB', 'MB', 'GB', 'TB'];
  let size = value;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${Number.isInteger(size) ? size : size.toFixed(1)} ${units[unit]}`;
}

/** A limit's value in words: "Unlimited", "Not included", "5", "2 GB". */
export function limitText(key: string, limit: { kind: string; value: number | null }): string {
  if (limit.kind === 'unlimited') return 'Unlimited';
  if (limit.kind === 'disabled' || limit.value === null) return 'Not included';
  return key === 'storage_bytes' ? bytes(limit.value) : String(limit.value);
}

/** What one unit of a limit add-on gives, in words ("+5 Products", "+1 GB Storage"). */
export function unitText(targetKey: string, unitAmount: number | null): string {
  if (unitAmount === null) return limitLabel(targetKey);
  return `+${targetKey === 'storage_bytes' ? bytes(unitAmount) : unitAmount} ${limitLabel(targetKey)}`;
}
