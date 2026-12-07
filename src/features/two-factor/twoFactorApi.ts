import { axiosClient } from '@/api/axiosClient';
import type { EnrollmentSecret, SecondFactorInput, TwoFactorPolicy, TwoFactorStatus } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** The signed-in administrator's own two-factor settings, and (Super Admins only) the platform requirement. */
export const twoFactorApi = {
  status: () => unwrap<TwoFactorStatus>(axiosClient.get('/admin/auth/mfa')),
  start: (currentPassword: string) => unwrap<EnrollmentSecret>(axiosClient.post('/admin/auth/mfa/enroll', { currentPassword })),
  confirm: (code: string) => unwrap<{ recoveryCodes: string[] }>(axiosClient.post('/admin/auth/mfa/confirm', { code })),
  regenerate: (input: SecondFactorInput) => unwrap<{ recoveryCodes: string[] }>(axiosClient.post('/admin/auth/mfa/recovery-codes', input)),
  disable: (input: SecondFactorInput) => unwrap<null>(axiosClient.post('/admin/auth/mfa/disable', input)),
  policy: () => unwrap<TwoFactorPolicy>(axiosClient.get('/admin/security/two-factor')),
  setRequired: (required: boolean, confirm: boolean) => unwrap<TwoFactorPolicy>(axiosClient.put('/admin/security/two-factor', { required, confirm })),
};
