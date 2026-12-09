import { axiosClient } from '@/api/axiosClient';
import type { AffiliateOverview, CouponCheck, CouponList, CouponStatus, CreateCouponInput } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** `/admin/coupons` and `/admin/affiliates` on ormitech-api. Super admins only: the API refuses everyone else. */
export const promotionsApi = {
  coupons: () => unwrap<CouponList>(axiosClient.get('/admin/coupons')),
  couponSwitch: (value: boolean) => unwrap<unknown>(axiosClient.put('/admin/coupons/switch', { value })),
  createCoupon: (input: CreateCouponInput) => unwrap<unknown>(axiosClient.post('/admin/coupons', input)),
  setCouponStatus: (id: string, status: CouponStatus) => unwrap<unknown>(axiosClient.patch(`/admin/coupons/${id}`, { status })),
  checkCoupon: (input: { code: string; organizationId: string; amount: string; currency: string }) => unwrap<CouponCheck>(axiosClient.post('/admin/coupons/check', input)),

  affiliates: () => unwrap<AffiliateOverview>(axiosClient.get('/admin/affiliates')),
  affiliateSwitch: (value: boolean) => unwrap<unknown>(axiosClient.put('/admin/affiliates/switch', { value })),
  createAffiliate: (input: { name: string; email: string }) => unwrap<unknown>(axiosClient.post('/admin/affiliates', input)),
  setAffiliateStatus: (id: string, status: string) => unwrap<unknown>(axiosClient.patch(`/admin/affiliates/${id}`, { status })),
  addCode: (id: string, code: string) => unwrap<unknown>(axiosClient.post(`/admin/affiliates/${id}/codes`, { code })),
  createRule: (input: { name: string; commissionType: string; value: string; currency?: string; enabled: boolean }) => unwrap<unknown>(axiosClient.post('/admin/affiliates/rules', input)),
  setRuleEnabled: (id: string, enabled: boolean) => unwrap<unknown>(axiosClient.patch(`/admin/affiliates/rules/${id}`, { enabled })),
  recordReferral: (input: { code: string; organizationId: string }) => unwrap<unknown>(axiosClient.post('/admin/affiliates/referrals', input)),
  convert: (id: string, input: { basisAmount: string; currency: string }) => unwrap<unknown>(axiosClient.post(`/admin/affiliates/referrals/${id}/convert`, input)),
  reject: (id: string) => unwrap<unknown>(axiosClient.post(`/admin/affiliates/referrals/${id}/reject`)),
  review: (id: string, decision: 'approved' | 'rejected', note?: string) => unwrap<unknown>(axiosClient.post(`/admin/affiliates/commissions/${id}/review`, { decision, ...(note ? { note } : {}) })),
};
