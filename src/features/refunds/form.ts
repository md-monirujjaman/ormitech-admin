import type { RecordRefundInput, RefundablePayment } from './types';

const AMOUNT = /^\d{1,10}(\.\d{1,2})?$/;

export interface RefundForm {
  amount: string;
  refundedAt: string;
  externalReference: string;
  reason: string;
  notes: string;
  confirmed: boolean;
}

export const blankForm = (): RefundForm => ({ amount: '', refundedAt: '', externalReference: '', reason: '', notes: '', confirmed: false });

/** Whole minor units, so amounts are compared without floating point. */
const cents = (value: string): bigint => {
  const [whole = '0', fraction = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
};

/** The first thing wrong with the form, or null. The API checks all of it again. */
export function refundProblem(form: RefundForm, payment: RefundablePayment | null, now = Date.now()): string | null {
  if (!payment) return 'Choose the payment the money was returned for.';
  if (!AMOUNT.test(form.amount) || cents(form.amount) <= 0n) return 'Enter the amount returned: more than zero, with up to two decimals.';
  if (cents(form.amount) > cents(payment.refundable)) return `Only ${payment.refundable} ${payment.currency} can still be refunded on this payment.`;
  if (!form.refundedAt) return 'Enter when the money was returned.';
  const when = new Date(form.refundedAt).getTime();
  if (Number.isNaN(when)) return 'Enter when the money was returned.';
  if (when > now + 60_000) return 'The money cannot have been returned in the future.';
  if (payment.paidAt && when < new Date(payment.paidAt).getTime() - 60_000) return 'The money cannot have been returned before the payment was received.';
  const reference = form.externalReference.trim();
  if (reference.length < 3) return 'Enter the transfer’s own reference (a bank reference or wallet transaction id): at least 3 characters.';
  if (reference.length > 120) return 'The reference can be at most 120 characters.';
  if (form.reason.trim().length < 3) return 'Say why the money was returned.';
  if (form.reason.length > 500) return 'The reason can be at most 500 characters.';
  if (form.notes.length > 2000) return 'Notes can be at most 2000 characters.';
  if (!form.confirmed) return 'Confirm that the money has already been returned outside OrmiTech.';
  return null;
}

export function toInput(form: RefundForm, payment: RefundablePayment): RecordRefundInput {
  return {
    paymentId: payment.paymentId,
    amount: form.amount,
    refundedAt: new Date(form.refundedAt).toISOString(),
    externalReference: form.externalReference.trim(),
    reason: form.reason.trim(),
    ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
    confirmedReturnedOutsideOrmiTech: true,
  };
}

/** "40.00 USD" with the thousands separated. */
export function money(amount: string, currency: string): string {
  const [whole = '0', fraction = '00'] = amount.split('.');
  return `${Number(whole).toLocaleString('en-US')}.${fraction.padEnd(2, '0')} ${currency}`;
}
