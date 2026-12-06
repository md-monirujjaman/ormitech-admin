export type SettingValue = string | boolean;

export interface PlatformSetting {
  key: string;
  group: 'general' | 'maintenance';
  type: 'string' | 'boolean';
  label: string;
  description: string;
  value: SettingValue;
  default: SettingValue;
  /** False while the setting has never been saved, so the value shown is the built-in default. */
  isCustom: boolean;
  updatedAt: string | null;
  updatedByAdminId: string | null;
}

export interface MaintenanceState {
  enabled: boolean;
  message: string;
  expectedBackAt: string | null;
  updatedAt: string | null;
  updatedByAdminId: string | null;
}

export interface MaintenanceInput {
  enabled: boolean;
  message?: string;
  /** Empty or null clears it. */
  expectedBackAt?: string | null;
}

export interface FlagRollout {
  organizationIds?: string[];
  percentage?: number;
}

export interface FeatureFlag {
  id: string;
  key: string;
  description: string;
  enabled: boolean;
  rollout: FlagRollout;
  createdAt: string;
  updatedAt: string;
}

export interface FeatureFlagInput {
  key?: string;
  description?: string;
  enabled?: boolean;
  rollout?: FlagRollout;
}

export interface ConfigEntry {
  key: string;
  label: string;
  value: string | number | boolean | null;
}

export interface SystemConfiguration {
  groups: Array<{ title: string; entries: ConfigEntry[] }>;
}
