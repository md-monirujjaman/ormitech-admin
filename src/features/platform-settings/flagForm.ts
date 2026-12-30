import type { FeatureFlag, FeatureFlagInput } from './types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const FLAG_KEY = /^[a-z][a-z0-9]*([._-][a-z0-9]+)*$/;
export const MAX_WORKSPACES = 200;

/**
 * Flags the API only ever applies to workspaces named one by one: with none named they reach no one, and a percentage is ignored.
 * Keep in step with `NAMED_WORKSPACES_ONLY` in the API's feature-flags service.
 */
const NAMED_WORKSPACES_ONLY: ReadonlySet<string> = new Set(['posts-publish']);
export const namedWorkspacesOnly = (key: string): boolean => NAMED_WORKSPACES_ONLY.has(key);

export interface FlagForm {
  key: string;
  description: string;
  enabled: boolean;
  /** Empty means no percentage rule. */
  percentage: string;
  /** One workspace id per line, or separated by commas or spaces. */
  workspaces: string;
}

export const blankFlag = (): FlagForm => ({ key: '', description: '', enabled: false, percentage: '', workspaces: '' });

export const formFromFlag = (flag: FeatureFlag): FlagForm => ({
  key: flag.key,
  description: flag.description,
  enabled: flag.enabled,
  percentage: flag.rollout.percentage === undefined ? '' : String(flag.rollout.percentage),
  workspaces: (flag.rollout.organizationIds ?? []).join('\n'),
});

export const parseWorkspaces = (text: string): string[] => [...new Set(text.split(/[\s,]+/).map((part) => part.trim()).filter(Boolean))];

/** The first thing wrong with the form, or null. The API checks all of it again. */
export function flagProblem(form: FlagForm, isNew: boolean): string | null {
  if (isNew) {
    if (!form.key) return 'Give the flag a key.';
    if (form.key.length > 64) return 'The key can be at most 64 characters.';
    if (!FLAG_KEY.test(form.key)) return 'The key must be lower-case letters and digits, joined by . - or _ (for example new-inbox).';
  }
  if (form.description.length > 300) return 'The description can be at most 300 characters.';
  if (!namedWorkspacesOnly(form.key) && form.percentage.trim() !== '') {
    const value = Number(form.percentage);
    if (!Number.isInteger(value) || value < 0 || value > 100) return 'The percentage must be a whole number from 0 to 100.';
  }
  const workspaces = parseWorkspaces(form.workspaces);
  if (workspaces.length > MAX_WORKSPACES) return `A flag can name at most ${MAX_WORKSPACES} workspaces.`;
  const bad = workspaces.find((id) => !UUID.test(id));
  if (bad) return `“${bad.length > 40 ? `${bad.slice(0, 40)}…` : bad}” is not a workspace id.`;
  return null;
}

export function toFlagInput(form: FlagForm, isNew: boolean): FeatureFlagInput {
  const rollout: NonNullable<FeatureFlagInput['rollout']> = {};
  if (!namedWorkspacesOnly(form.key) && form.percentage.trim() !== '') rollout.percentage = Number(form.percentage);
  const workspaces = parseWorkspaces(form.workspaces);
  if (workspaces.length) rollout.organizationIds = workspaces;
  return { ...(isNew ? { key: form.key } : {}), description: form.description.trim(), enabled: form.enabled, rollout };
}

/** An empty rule list means everyone, so taking the last rule off a flag widens it. True when saving would do that. */
export function opensToEveryone(form: FlagForm, editing: FeatureFlag | null): boolean {
  if (!editing || namedWorkspacesOnly(editing.key) || !form.enabled || form.percentage.trim() !== '' || parseWorkspaces(form.workspaces).length > 0) return false;
  return editing.rollout.percentage !== undefined || (editing.rollout.organizationIds?.length ?? 0) > 0;
}

/** Who a flag reaches, in words, for the list. */
export function describeRollout(flag: Pick<FeatureFlag, 'key' | 'enabled' | 'rollout'>): string {
  const { organizationIds } = flag.rollout;
  const count = organizationIds?.length ?? 0;
  const namedOnly = namedWorkspacesOnly(flag.key);
  const percentage = namedOnly ? undefined : flag.rollout.percentage;
  if (namedOnly && count === 0) return flag.enabled ? 'No one (no workspace named)' : 'No one (switched off)';
  if (percentage === undefined && count === 0) return flag.enabled ? 'Everyone' : 'No one (switched off)';
  const parts: string[] = [];
  if (count) parts.push(`${count} named ${count === 1 ? 'workspace' : 'workspaces'}`);
  if (percentage !== undefined) parts.push(`${percentage}% of workspaces`);
  return flag.enabled ? parts.join(' + ') : `${parts.join(' + ')} (switched off)`;
}
