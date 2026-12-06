const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];

/** 2_910_000 -> "2.8 MB". */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${unit === 0 ? value : value.toFixed(value >= 10 ? 0 : 1)} ${UNITS[unit]}`;
}

/** 16 -> "16 hours ago", 50 -> "2 days ago". */
export function formatAge(hours: number): string {
  if (hours < 1) return 'less than an hour ago';
  if (hours < 48) return `${Math.round(hours)} ${Math.round(hours) === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  return `${days} days ago`;
}

export const TARGET_LABEL: Record<string, string> = {
  local_throwaway: 'A throwaway local database',
  staging: 'A staging database',
  other: 'Somewhere else (not live)',
};

export const REASON_LABEL: Record<string, string> = {
  access_denied: 'The credentials were refused. Check that the token can list this bucket.',
  not_found: 'The bucket or endpoint was not found.',
  timeout: 'The bucket did not answer in time.',
  failed: 'The bucket could not be read.',
};
