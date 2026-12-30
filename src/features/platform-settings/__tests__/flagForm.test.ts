import { describe, expect, it } from 'vitest';
import { blankFlag, describeRollout, flagProblem, formFromFlag, opensToEveryone, parseWorkspaces, toFlagInput } from '../flagForm';

const ORG = '11111111-1111-4111-8111-111111111111';
const ORG2 = '22222222-2222-4222-8222-222222222222';

describe('flagProblem', () => {
  it('needs a well-formed key when creating, and ignores the key when editing', () => {
    expect(flagProblem(blankFlag(), true)).toMatch(/key/);
    expect(flagProblem({ ...blankFlag(), key: 'New Inbox' }, true)).toMatch(/lower-case/);
    expect(flagProblem({ ...blankFlag(), key: 'new-inbox' }, true)).toBeNull();
    expect(flagProblem({ ...blankFlag(), key: 'x'.repeat(65) }, true)).toMatch(/64/);
    expect(flagProblem(blankFlag(), false)).toBeNull();
  });

  it('accepts an empty percentage and whole numbers from 0 to 100 only', () => {
    const form = { ...blankFlag(), key: 'a1' };
    expect(flagProblem({ ...form, percentage: '' }, true)).toBeNull();
    expect(flagProblem({ ...form, percentage: '0' }, true)).toBeNull();
    expect(flagProblem({ ...form, percentage: '100' }, true)).toBeNull();
    for (const bad of ['101', '-1', '2.5', 'ten']) expect(flagProblem({ ...form, percentage: bad }, true), bad).toMatch(/percentage/);
  });

  it('checks every named workspace is an id and there are not too many', () => {
    const form = { ...blankFlag(), key: 'a1' };
    expect(flagProblem({ ...form, workspaces: `${ORG}\n${ORG2}` }, true)).toBeNull();
    expect(flagProblem({ ...form, workspaces: `${ORG}, not-an-id` }, true)).toMatch(/not-an-id/);
    const many = Array.from({ length: 201 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`).join('\n');
    expect(flagProblem({ ...form, workspaces: many }, true)).toMatch(/200/);
  });
});

describe('toFlagInput', () => {
  it('sends the key only on create, and leaves out empty rules', () => {
    const form = { ...blankFlag(), key: 'new-inbox', description: '  Hi ', enabled: true };
    expect(toFlagInput(form, true)).toEqual({ key: 'new-inbox', description: 'Hi', enabled: true, rollout: {} });
    expect(toFlagInput(form, false)).toEqual({ description: 'Hi', enabled: true, rollout: {} });
  });

  it('builds the rollout, removing duplicate workspaces', () => {
    const form = { ...blankFlag(), key: 'a1', percentage: '25', workspaces: `${ORG} ${ORG}, ${ORG2}` };
    expect(toFlagInput(form, true).rollout).toEqual({ percentage: 25, organizationIds: [ORG, ORG2] });
  });

  it('round-trips through the form', () => {
    const flag = { id: 'x', key: 'k1', description: 'd', enabled: true, rollout: { percentage: 10, organizationIds: [ORG] }, createdAt: '', updatedAt: '' };
    expect(toFlagInput(formFromFlag(flag), false)).toEqual({ description: 'd', enabled: true, rollout: flag.rollout });
  });
});

describe('parseWorkspaces', () => {
  it('splits on lines, commas and spaces', () => {
    expect(parseWorkspaces(` a,b\nc  d `)).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('describeRollout', () => {
  it('says who a flag reaches', () => {
    expect(describeRollout({ key: 'k', enabled: true, rollout: {} })).toBe('Everyone');
    expect(describeRollout({ key: 'k', enabled: false, rollout: {} })).toBe('No one (switched off)');
    expect(describeRollout({ key: 'k', enabled: true, rollout: { percentage: 20 } })).toBe('20% of workspaces');
    expect(describeRollout({ key: 'k', enabled: true, rollout: { organizationIds: [ORG], percentage: 5 } })).toBe('1 named workspace + 5% of workspaces');
    expect(describeRollout({ key: 'k', enabled: false, rollout: { organizationIds: [ORG, ORG2] } })).toBe('2 named workspaces (switched off)');
  });
});

describe('opensToEveryone', () => {
  const editing = { id: 'f', key: 'k', description: '', enabled: true, rollout: { organizationIds: [ORG] }, createdAt: '', updatedAt: '' };

  it('warns only when the last rule is taken off a flag that stays on', () => {
    expect(opensToEveryone({ ...formFromFlag(editing), workspaces: '' }, editing)).toBe(true);
    expect(opensToEveryone(formFromFlag(editing), editing)).toBe(false);
    expect(opensToEveryone({ ...formFromFlag(editing), workspaces: '', percentage: '10' }, editing)).toBe(false);
    expect(opensToEveryone({ ...formFromFlag(editing), workspaces: '', enabled: false }, editing)).toBe(false);
    expect(opensToEveryone({ ...blankFlag(), enabled: true }, null)).toBe(false);
    expect(opensToEveryone({ ...blankFlag(), enabled: true }, { ...editing, rollout: {} })).toBe(false);
  });
});

describe('a flag that only applies to named workspaces', () => {
  const key = 'posts-publish';
  const flag = { id: 'p', key, description: '', enabled: true, rollout: { organizationIds: [ORG] }, createdAt: '', updatedAt: '' };

  it('reads as no one without a named workspace, whatever percentage is stored', () => {
    expect(describeRollout({ key, enabled: true, rollout: {} })).toBe('No one (no workspace named)');
    expect(describeRollout({ key, enabled: true, rollout: { percentage: 100 } })).toBe('No one (no workspace named)');
    expect(describeRollout({ key, enabled: false, rollout: {} })).toBe('No one (switched off)');
    expect(describeRollout({ key, enabled: true, rollout: { organizationIds: [ORG], percentage: 50 } })).toBe('1 named workspace');
  });

  it('never warns that saving opens it to everyone', () => {
    expect(opensToEveryone({ ...formFromFlag(flag), workspaces: '' }, flag)).toBe(false);
  });

  it('neither checks nor sends a percentage', () => {
    const form = { ...formFromFlag(flag), percentage: 'ten' };
    expect(flagProblem(form, false)).toBeNull();
    expect(toFlagInput(form, false).rollout).toEqual({ organizationIds: [ORG] });
    expect(toFlagInput({ ...form, workspaces: '', percentage: '100' }, false).rollout).toEqual({});
  });
});
