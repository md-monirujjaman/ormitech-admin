export interface TwoFactorStatus {
  enabled: boolean;
  enrolledAt: string | null;
  /** A secret was issued but no code has proved it yet: nothing is enforced for this account. */
  setupPending: boolean;
  recoveryCodesRemaining: number;
  /** The platform requires Super Admins to use two-factor authentication. */
  required: boolean;
  /** This account is a Super Admin, so the requirement applies to it. */
  appliesToYou: boolean;
}

export interface EnrollmentSecret {
  secret: string;
  otpauthUri: string;
}

export interface SecondFactorInput {
  currentPassword: string;
  /** Six digits from the authenticator app. */
  code?: string;
  recoveryCode?: string;
}

export interface SuperAdminReadiness {
  id: string;
  name: string;
  email: string;
  enrolled: boolean;
  recoveryCodesRemaining: number;
  ready: boolean;
}

export interface TwoFactorPolicy {
  required: boolean;
  superAdmins: SuperAdminReadiness[];
  canRequire: boolean;
}
