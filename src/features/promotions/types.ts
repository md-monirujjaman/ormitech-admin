export type DiscountType = 'percentage' | 'fixed_amount';
export type CouponStatus = 'disabled' | 'active' | 'archived';

export interface Coupon {
  id: string;
  code: string;
  name: string;
  description: string | null;
  discountType: DiscountType;
  discountValue: string;
  currency: string | null;
  maxDiscountAmount: string | null;
  minPurchaseAmount: string;
  startsAt: string | null;
  endsAt: string | null;
  maxRedemptions: number | null;
  perOrgLimit: number;
  redemptionCount: number;
  status: CouponStatus;
}

export interface CouponList {
  enabled: boolean;
  coupons: Coupon[];
}

export interface CreateCouponInput {
  code: string;
  name: string;
  discountType: DiscountType;
  discountValue: string;
  currency?: string;
  minPurchaseAmount?: string;
  maxRedemptions?: number;
  perOrgLimit?: number;
  startsAt?: string;
  endsAt?: string;
}

export type CouponCheck = { ok: true; discount: string; payable: string } | { ok: false; reason: string };

export interface Affiliate {
  id: string;
  name: string;
  email: string;
  status: 'pending' | 'active' | 'suspended';
  codes: Array<{ code: string; active: boolean }>;
  referrals: number;
  converted: number;
}

export interface CommissionRule {
  id: string;
  name: string;
  commission_type: DiscountType;
  value: string;
  currency: string | null;
  enabled: boolean;
}

export interface Referral {
  id: string;
  code: string;
  status: 'referred' | 'converted' | 'rejected';
  affiliate_name: string;
  organization_name: string | null;
  referred_organization_id: string;
  created_at: string;
}

export interface Commission {
  id: string;
  rule_name: string;
  basis_amount: string;
  currency: string;
  amount: string;
  status: 'pending' | 'approved' | 'rejected';
  affiliate_name: string;
  review_note: string | null;
}

export interface AffiliateOverview {
  enabled: boolean;
  affiliates: Affiliate[];
  rules: CommissionRule[];
  referrals: Referral[];
  commissions: Commission[];
  report: Array<{ status: string; currency: string; n: number; total: string }>;
}
