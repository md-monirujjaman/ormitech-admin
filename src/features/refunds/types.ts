export type RefundStatus = 'recorded' | 'reversed';

export interface RefundRow {
  id: string;
  status: RefundStatus;
  organizationId: string;
  organizationName: string;
  paymentId: string;
  paymentReference: string | null;
  invoiceId: string | null;
  invoiceNumber: string | null;
  amount: string;
  currency: string;
  refundedAt: string;
  externalReference: string;
  reason: string;
  notes: string;
  recordedAt: string;
  recordedByName: string | null;
  reversedAt: string | null;
  reversedByName: string | null;
  reverseReason: string | null;
}

export interface RefundsPage {
  available: boolean;
  items: RefundRow[];
  next: string | null;
  totals: Array<{ currency: string; recorded: string; count: number }>;
  reversedCount: number;
}

export interface RefundablePayment {
  paymentId: string;
  organizationId: string;
  organizationName: string;
  reference: string | null;
  invoiceNumber: string | null;
  amount: string;
  currency: string;
  paidAt: string | null;
  refunded: string;
  refundable: string;
}

export interface RecordRefundInput {
  paymentId: string;
  amount: string;
  refundedAt: string;
  externalReference: string;
  reason: string;
  notes?: string;
  confirmedReturnedOutsideOrmiTech: true;
}
