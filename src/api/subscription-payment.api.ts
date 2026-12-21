import { ApiClient } from '@/api/client';

export type SubscriptionPaymentScope = 'workspace' | 'supplier';

export interface PaymentCard {
  type: string;
  brand: string | null;
  last4: string;
  expMonth: number | null;
  expYear: number | null;
}

export interface OpenSubscriptionInvoice {
  id: string;
  number: string | null;
  amountDue: number;
  currency: string;
  createdAt: string;
  dueDate: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  overdue: boolean;
  fromSubscription: boolean;
}

export interface SubscriptionPayment {
  card: PaymentCard | null;
  automaticCharge: boolean;
  openInvoices: OpenSubscriptionInvoice[];
  paidInvoices?: Array<{ number: string; amountPaid: number; currency: string; paidAt: string; pdfUrl: string | null }> | null;
  publishableKey: string;
}

export interface CardSetup {
  setupIntentId: string;
  clientSecret: string;
  publishableKey: string;
}

export interface InvoicePayment {
  outcome: 'paid' | 'processing' | 'requires_action' | 'declined';
  clientSecret: string | null;
  declineCode: string | null;
}

const BASE: Record<SubscriptionPaymentScope, string> = {
  workspace: '/billing/payment',
  supplier: '/supplier/billing/payment',
};

export const SubscriptionPaymentApi = {
  get: (scope: SubscriptionPaymentScope): Promise<SubscriptionPayment> => ApiClient.get<SubscriptionPayment>(BASE[scope]),

  startCardSetup: (scope: SubscriptionPaymentScope): Promise<CardSetup> => ApiClient.post<CardSetup>(`${BASE[scope]}/card-setup`),

  saveCard: (scope: SubscriptionPaymentScope, setupIntentId: string): Promise<SubscriptionPayment> =>
    ApiClient.put<SubscriptionPayment>(`${BASE[scope]}/card`, { setupIntentId }),

  payInvoice: (scope: SubscriptionPaymentScope, invoiceId: string): Promise<InvoicePayment> =>
    ApiClient.post<InvoicePayment>(`${BASE[scope]}/invoices/${encodeURIComponent(invoiceId)}/pay`),
};
