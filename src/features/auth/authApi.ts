import { axiosClient } from '@/api/axiosClient';
import { resolvePermissions } from '@/lib/permissions';
import type {
  AdminApiProfile,
  AdminUser,
  AuthSession,
  ChangePasswordInput,
  ForgotPasswordRequest,
  LoginCredentials,
  RoleName,
} from '@/types/auth';

/**
 * Admin UI → ormitech-api → `platform_admins` → session → Admin UI.
 *
 * Every response comes wrapped in the API's `{ success, data }` envelope, which `unwrap` removes so the rest
 * of the app never sees it.
 */
const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

interface AdminLoginResponse {
  accessToken: string;
  /** Which cookie holds the refresh token. */
  sessionId?: string;
  refreshToken?: string;
  tokenType: 'Bearer';
  /** Access token lifetime in seconds. */
  expiresIn: number;
  admin: AdminApiProfile;
}

/**
 * The API's role names, mapped onto the roles this UI knows how to render.
 *
 * `super_admin` reaches everything. `operator` (migration 0121; what "no role" used to mean) is the UI's `ADMIN`: the day-to-day routes, not the
 * platform controls. `moderator` and `content_admin` are staff roles. An administrator with NO role can only sign in and manage their own account,
 * so they get no UI role and therefore no permissions.
 */
function toUiRoles(roles: string[]): RoleName[] {
  if (roles.length === 0) return [];
  if (roles.includes('super_admin')) return ['SUPER_ADMIN'];
  // A moderator runs Fast Support and nothing else; the API refuses them everywhere else too.
  if (roles.every((role) => role === 'moderator') && roles.length > 0) return ['MODERATOR'];
  // The documentation role sees the documentation screen and little else (its permissions are in lib/permissions.ts).
  if (roles.includes('content_admin')) return ['CONTENT_ADMIN'];
  return ['ADMIN'];
}

export function toAdminUser(profile: AdminApiProfile): AdminUser {
  const roles = toUiRoles(profile.roles);
  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    roles,
    permissions: resolvePermissions(roles),
    createdAt: profile.createdAt,
    lastLoginAt: profile.lastLoginAt ?? undefined,
  };
}

const toSession = (response: AdminLoginResponse): AuthSession => ({
  admin: toAdminUser(response.admin),
  accessToken: response.accessToken,
  sessionId: response.sessionId,
  refreshToken: response.refreshToken,
  expiresAt: new Date(Date.now() + response.expiresIn * 1_000).toISOString(),
});

/** Sign-in either ends in a session, or says a second step is owed first. No session exists in the second case. */
export type LoginOutcome =
  | { kind: 'session'; session: AuthSession }
  | { kind: 'challenge'; method: 'totp' | 'enroll'; mfaToken: string };

interface AdminMfaChallengeResponse {
  mfaRequired: true;
  method: 'totp' | 'enroll';
  mfaToken: string;
}

const toOutcome = (response: AdminLoginResponse | AdminMfaChallengeResponse): LoginOutcome =>
  'mfaRequired' in response
    ? { kind: 'challenge', method: response.method, mfaToken: response.mfaToken }
    : { kind: 'session', session: toSession(response) };

export const authApi = {
  login: (credentials: LoginCredentials) =>
    unwrap<AdminLoginResponse | AdminMfaChallengeResponse>(axiosClient.post('/admin/auth/login', credentials)).then(toOutcome),

  /** The second step: a six-digit code, or one recovery code (each works once). */
  loginMfa: (input: { mfaToken: string; code?: string; recoveryCode?: string }) =>
    unwrap<AdminLoginResponse>(axiosClient.post('/admin/auth/login/mfa', input)).then(toSession),

  /** Required-2FA sign-in for an account with none yet: issue the secret, then confirm it with a code. */
  mfaSetupStart: (mfaToken: string) =>
    unwrap<{ secret: string; otpauthUri: string }>(axiosClient.post('/admin/auth/login/mfa-setup', { mfaToken })),

  mfaSetupConfirm: (mfaToken: string, code: string) =>
    unwrap<AdminLoginResponse & { recoveryCodes: string[] }>(axiosClient.post('/admin/auth/login/mfa-setup/confirm', { mfaToken, code })).then(
      (response) => ({ session: toSession(response), recoveryCodes: response.recoveryCodes }),
    ),

  /** The signed-in administrator, re-read from the API rather than trusted from storage. */
  me: () => unwrap<{ admin: AdminApiProfile }>(axiosClient.get('/admin/auth/me')).then((data) => toAdminUser(data.admin)),

  updateProfile: (input: { name: string }) =>
    unwrap<{ admin: AdminApiProfile }>(axiosClient.patch('/admin/auth/profile', input)).then((data) =>
      toAdminUser(data.admin),
    ),

  /** Ends every other session of this administrator; this one survives. */
  changePassword: (input: ChangePasswordInput) =>
    unwrap<{ sessionsRevoked: number }>(axiosClient.patch('/admin/auth/password', input)),

  /**
   * Not implemented by ormitech-api: there is no password reset for platform administrators, by design — a
   * reset link to an operator's mailbox is a second way into the panel. A super_admin sets a colleague's
   * password instead. The call is kept so the existing screen compiles and fails visibly rather than
   * appearing to send something.
   */
  forgotPassword: (payload: ForgotPasswordRequest) =>
    axiosClient.post<{ message: string }>('/admin/auth/forgot-password', payload).then((res) => res.data),

  logout: (refreshToken: string | null) => axiosClient.post<void>('/admin/auth/logout', refreshToken ? { refreshToken } : {}).then((res) => res.data),
};
