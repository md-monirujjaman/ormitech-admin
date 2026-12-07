import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { PolicyCard } from '../components/PolicyCard';
import { QrCode } from '../components/QrCode';
import { RecoveryCodes } from '../components/RecoveryCodes';
import TwoFactorPage from '../pages/TwoFactorPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const http = axiosClient as unknown as Record<'get' | 'post' | 'put', Mock>;

const status = (patch: Record<string, unknown> = {}) => ({ enabled: false, enrolledAt: null, setupPending: false, recoveryCodesRemaining: 0, required: false, appliesToYou: false, ...patch });
const admin = (patch: Record<string, unknown> = {}) => ({ id: 'a1', name: 'Ada Admin', email: 'ada@example.test', enrolled: true, recoveryCodesRemaining: 10, ready: true, ...patch });
const policy = (patch: Record<string, unknown> = {}) => ({ required: false, superAdmins: [admin()], canRequire: true, ...patch });

const page = () =>
  renderWithClient(
    <MemoryRouter>
      <TwoFactorPage />
    </MemoryRouter>,
  );

beforeEach(() => vi.resetAllMocks());

describe('QrCode', () => {
  it('draws the setup address as SVG without putting the key in the markup', () => {
    const { container } = renderWithClient(<QrCode value="otpauth://totp/OrmiTech:a@b?secret=JBSWY3DPEHPK3PXP" label="qr" />);
    expect(screen.getByRole('img', { name: 'qr' })).toBeTruthy();
    expect(container.querySelector('path')?.getAttribute('d')?.length).toBeGreaterThan(100);
    expect(container.innerHTML).not.toContain('JBSWY3DPEHPK3PXP');
  });
});

describe('RecoveryCodes', () => {
  it('lists every code and will not continue until the person says they saved them', async () => {
    const onSaved = vi.fn();
    renderWithClient(<RecoveryCodes codes={['AAAAAA-BBBBBB', 'CCCCCC-DDDDDD']} onSaved={onSaved} />);
    expect(screen.getByText('AAAAAA-BBBBBB')).toBeTruthy();
    expect(screen.getByText('CCCCCC-DDDDDD')).toBeTruthy();
    const next = screen.getByRole('button', { name: 'Continue' }) as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    await userEvent.click(screen.getByRole('checkbox'));
    expect(next.disabled).toBe(false);
    await userEvent.click(next);
    expect(onSaved).toHaveBeenCalledOnce();
  });
});

describe('TwoFactorPage', () => {
  it('offers setup when it is off, and never asks an ordinary admin for the platform requirement', async () => {
    http.get.mockResolvedValue(ok(status()));
    page();
    expect(await screen.findByRole('button', { name: /Set up two-factor/ })).toBeTruthy();
    expect(screen.queryByText(/Require two-factor for Super Admins/)).toBeNull();
    expect(http.get).not.toHaveBeenCalledWith('/admin/security/two-factor');
  });

  it('enrols: password, then the key and QR, then a code, then the recovery codes once', async () => {
    http.get.mockResolvedValue(ok(status()));
    http.post.mockImplementation(async (url: string) => {
      if (url === '/admin/auth/mfa/enroll') return ok({ secret: 'JBSWY3DPEHPK3PXP', otpauthUri: 'otpauth://totp/OrmiTech:a@b?secret=JBSWY3DPEHPK3PXP' });
      if (url === '/admin/auth/mfa/confirm') return ok({ recoveryCodes: ['AAAAAA-BBBBBB'] });
      throw new Error(url);
    });
    page();
    await userEvent.click(await screen.findByRole('button', { name: /Set up two-factor/ }));
    await userEvent.type(screen.getByLabelText(/Confirm your password/), 'Correct-Horse-9');
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect((await screen.findByTestId('setup-key')).textContent).toBe('JBSW Y3DP EHPK 3PXP');
    expect(http.post).toHaveBeenCalledWith('/admin/auth/mfa/enroll', { currentPassword: 'Correct-Horse-9' });
    // Nothing is on yet: the button stays off until six digits are typed.
    const submit = screen.getByRole('button', { name: /Turn on two-factor/ }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    await userEvent.type(screen.getByLabelText('Code from the app'), '123 456');
    await userEvent.click(submit);
    expect(http.post).toHaveBeenCalledWith('/admin/auth/mfa/confirm', { code: '123456' });
    expect(await screen.findByText('AAAAAA-BBBBBB')).toBeTruthy();
    expect(screen.getByText(/shown only this one time/)).toBeTruthy();
  });

  it('says so when the code is wrong and stays on the setup step', async () => {
    http.get.mockResolvedValue(ok(status({ setupPending: true })));
    http.post.mockImplementation(async (url: string) => {
      if (url === '/admin/auth/mfa/enroll') return ok({ secret: 'JBSWY3DPEHPK3PXP', otpauthUri: 'otpauth://x' });
      throw apiFailure(401, 'That code is not right.');
    });
    page();
    await userEvent.click(await screen.findByRole('button', { name: /Restart setup/ }));
    await userEvent.type(screen.getByLabelText(/Confirm your password/), 'pw');
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await userEvent.type(await screen.findByLabelText('Code from the app'), '000000');
    await userEvent.click(screen.getByRole('button', { name: /Turn on two-factor/ }));
    expect((await screen.findByRole('alert')).textContent).toContain('That code is not right.');
    expect(screen.queryByText(/shown only this one time/)).toBeNull();
  });

  it('shows what is left when on, and does not offer a required Super Admin a way to turn it off', async () => {
    http.get.mockImplementation(async (url: string) => (url === '/admin/auth/mfa' ? ok(status({ enabled: true, enrolledAt: '2026-12-01T00:00:00.000Z', recoveryCodesRemaining: 7, required: true, appliesToYou: true })) : ok(policy({ required: true }))));
    page();
    expect(await screen.findByText(/7 recovery codes left/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Replace recovery codes' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Turn off' })).toBeNull();
  });

  it('turns off only with the password and a code', async () => {
    http.get.mockResolvedValue(ok(status({ enabled: true, enrolledAt: '2026-12-01T00:00:00.000Z', recoveryCodesRemaining: 3 })));
    http.post.mockResolvedValue(ok(null));
    page();
    await userEvent.click(await screen.findByRole('button', { name: 'Turn off' }));
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Turn off' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    await userEvent.type(within(dialog).getByLabelText('Current password'), 'pw');
    expect(confirm.disabled).toBe(true);
    await userEvent.type(within(dialog).getByLabelText('Authenticator code'), '654321');
    await userEvent.click(confirm);
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/admin/auth/mfa/disable', { currentPassword: 'pw', code: '654321' }));
  });

  it('accepts a recovery code in place of the app code', async () => {
    http.get.mockResolvedValue(ok(status({ enabled: true, enrolledAt: '2026-12-01T00:00:00.000Z', recoveryCodesRemaining: 3 })));
    http.post.mockResolvedValue(ok({ recoveryCodes: ['NEWNEW-CODECO'] }));
    page();
    await userEvent.click(await screen.findByRole('button', { name: 'Replace recovery codes' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use a recovery code instead' }));
    await userEvent.type(within(dialog).getByLabelText('Current password'), 'pw');
    await userEvent.type(within(dialog).getByLabelText('Recovery code'), 'ABCDEF-GHJKLM');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Replace codes' }));
    expect(await screen.findByText('NEWNEW-CODECO')).toBeTruthy();
    expect(http.post).toHaveBeenCalledWith('/admin/auth/mfa/recovery-codes', { currentPassword: 'pw', recoveryCode: 'ABCDEF-GHJKLM' });
  });
});

describe('PolicyCard', () => {
  it('cannot be switched on while a Super Admin is not ready, and says who', async () => {
    http.get.mockResolvedValue(ok(policy({ canRequire: false, superAdmins: [admin(), admin({ id: 'a2', name: 'Bob', email: 'bob@example.test', enrolled: false, recoveryCodesRemaining: 0, ready: false })] })));
    renderWithClient(<PolicyCard />);
    expect(await screen.findByText('Not enrolled')).toBeTruthy();
    const toggle = screen.getByRole('switch', { name: /Require two-factor/ }) as HTMLButtonElement;
    expect(toggle.disabled).toBe(true);
    expect(screen.getByText('Off')).toBeTruthy();
  });

  it('asks for explicit confirmation with the lockout warning before it sends anything', async () => {
    http.get.mockResolvedValue(ok(policy()));
    http.put.mockResolvedValue(ok(policy({ required: true })));
    renderWithClient(<PolicyCard />);
    await userEvent.click(await screen.findByRole('switch', { name: /Require two-factor/ }));
    expect(http.put).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/locked out/)).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, require it' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/admin/security/two-factor', { required: true, confirm: true }));
    expect(await screen.findByText(/now required/)).toBeTruthy();
  });

  it('shows the API refusal and leaves the setting as it was', async () => {
    http.get.mockResolvedValue(ok(policy()));
    http.put.mockRejectedValue(apiFailure(409, 'Every Super Admin must set up two-factor authentication.'));
    renderWithClient(<PolicyCard />);
    await userEvent.click(await screen.findByRole('switch', { name: /Require two-factor/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Yes, require it' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Every Super Admin must set up');
    expect(screen.getByText('Off')).toBeTruthy();
  });

  it('switches off without a confirmation dialog, so a lockout can be undone quickly', async () => {
    http.get.mockResolvedValue(ok(policy({ required: true })));
    http.put.mockResolvedValue(ok(policy()));
    renderWithClient(<PolicyCard />);
    await userEvent.click(await screen.findByRole('switch', { name: /Require two-factor/ }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/admin/security/two-factor', { required: false, confirm: false }));
  });
});

