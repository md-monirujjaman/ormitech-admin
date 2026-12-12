import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { MfaStep } from '@/features/auth/components/MfaStep';
import { useAuthStore } from '@/store/authStore';

vi.mock('@/api/axiosClient', () => ({ setUnauthorizedHandler: vi.fn(), setRefreshHandlers: vi.fn(), setAccessToken: vi.fn(), axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const http = axiosClient as unknown as Record<'post', Mock>;

const session = {
  accessToken: 'at',
  refreshToken: 'rt',
  tokenType: 'Bearer',
  expiresIn: 900,
  admin: { id: 'a1', name: 'Ada', email: 'ada@example.test', roles: ['super_admin'], createdAt: '2026-01-01T00:00:00.000Z', lastLoginAt: null },
};

const step = (method: 'totp' | 'enroll', onDone = vi.fn()) =>
  renderWithClient(
    <MemoryRouter>
      <MfaStep method={method} mfaToken="tok" onDone={onDone} onBack={vi.fn()} />
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.resetAllMocks();
  useAuthStore.getState().logout();
});

describe('MfaStep: code', () => {
  it('opens a session only after the second step succeeds', async () => {
    http.post.mockResolvedValue(ok(session));
    const done = vi.fn();
    step('totp', done);
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    await userEvent.type(screen.getByLabelText('Authenticator code'), '123456');
    await userEvent.click(screen.getByRole('button', { name: /Verify and sign in/ }));
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(http.post).toHaveBeenCalledWith('/admin/auth/login/mfa', { mfaToken: 'tok', code: '123456' });
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('stays signed out and shows the reason when the code is refused', async () => {
    http.post.mockRejectedValue(apiFailure(429, 'Too many wrong codes. Try again in 15 minutes.'));
    const done = vi.fn();
    step('totp', done);
    await userEvent.type(screen.getByLabelText('Authenticator code'), '000000');
    await userEvent.click(screen.getByRole('button', { name: /Verify and sign in/ }));
    expect((await screen.findByRole('alert')).textContent).toContain('Too many wrong codes');
    expect(done).not.toHaveBeenCalled();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('sends a recovery code as one when that is chosen', async () => {
    http.post.mockResolvedValue(ok(session));
    step('totp');
    await userEvent.click(screen.getByRole('button', { name: 'Use a recovery code' }));
    await userEvent.type(screen.getByLabelText('Recovery code'), 'ABCDEF-GHJKLM');
    await userEvent.click(screen.getByRole('button', { name: /Verify and sign in/ }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/admin/auth/login/mfa', { mfaToken: 'tok', recoveryCode: 'ABCDEF-GHJKLM' }));
  });
});

describe('MfaStep: required setup at sign-in', () => {
  it('holds the session back until the recovery codes are saved', async () => {
    http.post.mockImplementation(async (url: string) => {
      if (url === '/admin/auth/login/mfa-setup') return ok({ secret: 'JBSWY3DPEHPK3PXP', otpauthUri: 'otpauth://x' });
      if (url === '/admin/auth/login/mfa-setup/confirm') return ok({ ...session, recoveryCodes: ['AAAAAA-BBBBBB'] });
      throw new Error(url);
    });
    const done = vi.fn();
    step('enroll', done);
    await userEvent.type(await screen.findByLabelText('Code from the app'), '123456');
    await userEvent.click(screen.getByRole('button', { name: /Turn on two-factor/ }));
    expect(await screen.findByText('AAAAAA-BBBBBB')).toBeTruthy();
    // Codes are on screen, the account is confirmed, but no session has been written yet.
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(done).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(done).toHaveBeenCalled();
  });
});
