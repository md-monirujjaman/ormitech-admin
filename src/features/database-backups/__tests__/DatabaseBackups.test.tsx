import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { formatAge, formatBytes } from '../format';
import DatabaseBackupsPage from '../pages/DatabaseBackupsPage';
import { blank, restoreCheckProblem } from '../restoreForm';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const granted = vi.hoisted(() => ({ list: ['settings.read', 'settings.write'] as string[] }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ can: (permission?: string) => !permission || granted.list.includes(permission) }) }));
const http = axiosClient as unknown as Record<'get' | 'post', Mock>;
const page = () =>
  renderWithClient(
    <MemoryRouter>
      <DatabaseBackupsPage />
    </MemoryRouter>,
  );

const database = { name: 'postgres', version: 'PostgreSQL 18.7', sizeBytes: 22_000_000, connections: { inUse: 4, max: 100 }, tableCount: 126, tables: [{ name: 'messages', estimatedRows: 1796, sizeBytes: 3_000_000 }] };
const overview = (patch: Record<string, unknown> = {}) => ({
  database,
  backups: { status: 'not_configured', partial: false, health: 'unknown', staleAfterHours: 36, latestAt: null, ageHours: null },
  restoreChecks: { available: true, items: [], lastSuccessAt: null, lastSuccessDaysAgo: null },
  ...patch,
});
const okBackups = (health: 'ok' | 'stale', ageHours: number) => ({
  status: 'ok',
  truncated: false,
  objects: [{ name: 'pg-dump-2026-12-05.dmp', sizeBytes: 2_910_000, lastModified: '2026-12-05T20:00:11.000Z' }],
  health,
  staleAfterHours: 36,
  latestAt: '2026-12-05T20:00:11.000Z',
  ageHours,
});

beforeEach(() => {
  // Radix measures dialogs and switches with ResizeObserver, which jsdom does not have.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.clearAllMocks();
  granted.list = ['settings.read', 'settings.write'];
});

describe('format helpers', () => {
  it('formats sizes and ages', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(2_910_000)).toBe('2.8 MB');
    expect(formatBytes(22_000_000)).toBe('21 MB');
    expect(formatAge(0.2)).toBe('less than an hour ago');
    expect(formatAge(16)).toBe('16 hours ago');
    expect(formatAge(72)).toBe('3 days ago');
  });
});

describe('restoreCheckProblem', () => {
  const now = Date.parse('2026-12-06T12:00:00Z');
  it('wants a backup date that is not in the future, and an explanation for a failure', () => {
    expect(restoreCheckProblem(blank(), now)).toMatch(/when the backup/);
    expect(restoreCheckProblem({ ...blank(), takenAt: '2027-01-01T10:00' }, now)).toMatch(/future/);
    expect(restoreCheckProblem({ ...blank(), takenAt: '2026-12-05T10:00', result: 'failed' }, now)).toMatch(/what went wrong/);
    expect(restoreCheckProblem({ ...blank(), takenAt: '2026-12-05T10:00', result: 'failed', notes: 'role missing' }, now)).toBeNull();
    expect(restoreCheckProblem({ ...blank(), takenAt: '2026-12-05T10:00' }, now)).toBeNull();
  });
});

describe('DatabaseBackupsPage', () => {
  it('shows the live database facts', async () => {
    http.get.mockResolvedValue(ok(overview()));
    page();
    expect(await screen.findByText('21 MB')).toBeTruthy();
    expect(screen.getByText('126')).toBeTruthy();
    expect(screen.getByText('4 / 100')).toBeTruthy();
    expect(screen.getByText('messages')).toBeTruthy();
  });

  it('says the bucket is not connected and names the settings, without pretending to know a backup time', async () => {
    http.get.mockResolvedValue(ok(overview()));
    page();
    expect(await screen.findByText('The backup bucket is not connected')).toBeTruthy();
    expect(screen.getByText(/BACKUP_R2_ENDPOINT/)).toBeTruthy();
    expect(screen.queryByText(/Newest:/)).toBeNull();
  });

  it('warns that no restore was ever proven', async () => {
    http.get.mockResolvedValue(ok(overview()));
    page();
    expect(await screen.findByText(/No restore has ever been proven/)).toBeTruthy();
    expect(screen.getByText('Never')).toBeTruthy();
  });

  it('lists recent backups with their size, and flags an overdue one', async () => {
    http.get.mockResolvedValue(ok(overview({ backups: okBackups('stale', 60) })));
    page();
    expect(await screen.findByText('pg-dump-2026-12-05.dmp')).toBeTruthy();
    expect(screen.getByText('2.8 MB')).toBeTruthy();
    expect(screen.getByText('Overdue')).toBeTruthy();
    expect(screen.getAllByRole('alert').some((alert) => /past the 36-hour limit/.test(alert.textContent ?? ''))).toBe(true);
  });

  it('shows a recent backup as fine', async () => {
    http.get.mockResolvedValue(ok(overview({ backups: okBackups('ok', 16) })));
    page();
    expect(await screen.findByText('Recent')).toBeTruthy();
  });

  it('shows a coded reason when the bucket cannot be read', async () => {
    http.get.mockResolvedValue(ok(overview({ backups: { status: 'unreachable', reason: 'access_denied', health: 'unknown', staleAfterHours: 36, latestAt: null, ageHours: null } })));
    page();
    expect(await screen.findByText(/credentials were refused/)).toBeTruthy();
  });

  it('shows the restore log and no warning after a recent success', async () => {
    http.get.mockResolvedValue(
      ok(
        overview({
          restoreChecks: {
            available: true,
            lastSuccessAt: '2026-12-05T21:00:00.000Z',
            lastSuccessDaysAgo: 1,
            items: [{ id: 'c1', backupTakenAt: '2026-12-05T20:00:00.000Z', backupRef: 'pg-dump.dmp', target: 'local_throwaway', result: 'success', notes: 'Row counts match', checkedAt: '2026-12-05T21:00:00.000Z', checkedByAdminId: null }],
          },
        }),
      ),
    );
    page();
    expect(await screen.findByText('Row counts match')).toBeTruthy();
    expect(screen.getByText('Worked')).toBeTruthy();
    expect(screen.queryByText(/No restore has ever been proven/)).toBeNull();
  });

  it('records a restore test from the dialog, suggesting the newest backup', async () => {
    http.get.mockResolvedValue(ok(overview({ backups: okBackups('ok', 16) })));
    http.post.mockResolvedValue(ok({ id: 'c2' }));
    page();
    await userEvent.click(await screen.findByRole('button', { name: 'Record a restore test' }));
    const dialog = await screen.findByRole('dialog');
    expect((within(dialog).getByLabelText('Backup file (optional)') as HTMLInputElement).value).toBe('pg-dump-2026-12-05.dmp');
    await userEvent.type(within(dialog).getByLabelText(/What you checked/), 'Row counts match');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Record test' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    const [path, body] = http.post.mock.calls[0] as [string, Record<string, unknown>];
    expect(path).toBe('/admin/database/restore-checks');
    expect(body).toMatchObject({ backupRef: 'pg-dump-2026-12-05.dmp', target: 'local_throwaway', result: 'success', notes: 'Row counts match' });
  });

  it('does not offer to record a test without write access', async () => {
    granted.list = ['settings.read'];
    http.get.mockResolvedValue(ok(overview()));
    page();
    await screen.findByText('The backup bucket is not connected');
    expect(screen.queryByRole('button', { name: 'Record a restore test' })).toBeNull();
  });

  it('says the restore log is not set up when the migration is missing, and offers no button', async () => {
    http.get.mockResolvedValue(ok(overview({ restoreChecks: { available: false, items: [], lastSuccessAt: null, lastSuccessDaysAgo: null } })));
    page();
    expect(await screen.findByText(/migration 0117 has not been applied/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Record a restore test' })).toBeNull();
  });

  it('shows an error state when the overview cannot load', async () => {
    http.get.mockRejectedValue(apiFailure(403, 'Forbidden'));
    page();
    expect(await screen.findByText("Couldn't load the database overview")).toBeTruthy();
  });
});
