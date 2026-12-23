import type { InvoiceState, PlatformInvoiceOrigin, SdiStatus } from './admin-billing.api';
import { ApiClient } from './client';

const STAFF = '/admin/platform-fiscal';
const CUSTOMER = '/billing/invoices';

const SUPPLIER = '/supplier/commission-invoices';
const registries = { staff: STAFF, customer: CUSTOMER, supplier: SUPPLIER };
export type PlatformScope = keyof typeof registries;
export type CommissionAddress = Record<
  'street' | 'civic' | 'postalCode' | 'city' | 'province' | 'country' | 'recipientCode' | 'pec' | 'fiscalCode',
  string | null
>;

export interface PlatformBill {
  id: string;
  kind: string;
  pilotListAmount?: number | null;
  party: string;
  origin: string | null;
  /** What the invoice is for; `origin` is the reference of the movement. */
  source?: PlatformInvoiceOrigin | null;
  number: string | null;
  issueDate: string | null;
  createdAt: string;
  currency: string | null;
  net: number;
  vat: number;
  total: number;
  commissionAmount: number | null;
  status: string;
  problem: string | null;
  assigned: boolean;
  automated: boolean;
  hasDraft?: boolean;
  creditForId?: string | null;
  dispatchState?: string | null;
  hasReceipt?: boolean;
  approvedSandbox?: boolean | null;
  sdiPreservedAt?: string | null;
  sdiPreservationReceipt?: string | null;
}

export interface RegisterQuery {
  origin?: PlatformInvoiceOrigin;
  state?: InvoiceState;
  status?: SdiStatus;
}

interface Attempt {
  id: string;
  revision: number;
  status: string;
  transmissionId: string | null;
  errorCode: string | null;
  createdAt: string;
  submittedAt: string | null;
  outcomeAt: string | null;
}

interface Movement {
  source: string;
  reference: string;
  date: string;
  commissionCents: number;
  currency: string;
}

interface Detail {
  invoice: PlatformBill;
  attempts: Attempt[];
  movements: Movement[];
  assignedToMe: boolean;
}

export const platformFiscalApi = {
  address: () => ApiClient.get<CommissionAddress>(SUPPLIER + '/address'),
  saveAddress: (data: CommissionAddress) => ApiClient.put<void>(SUPPLIER + '/address', data),
  list(scope: PlatformScope, page: number, query: RegisterQuery = {}) {
    return ApiClient.get<{ items: PlatformBill[]; total: number }>(registries[scope], {
      page,
      ...query,
    });
  },
  detail: (id: string) => ApiClient.get<Detail>(STAFF + '/' + encodeURIComponent(id)),
  action: (
    id: string,
    operation: 'claim' | 'retry' | 'correct',
    recipientCode?: string,
    vatNumber?: string,
    fiscalCode?: string,
  ) =>
    ApiClient.post<void>(STAFF + '/' + encodeURIComponent(id) + '/actions/' + operation, {
      recipientCode,
      vatNumber,
      fiscalCode,
    }),
  closeMonth: (month: string) =>
    ApiClient.post<{ created: number }>(STAFF + '/months/' + encodeURIComponent(month) + '/close'),
  xml: (scope: PlatformScope, id: string, revision?: number) =>
    ApiClient.getBlob(
      (registries[scope]) +
        '/' +
        encodeURIComponent(id) +
        '/xml' +
        (revision ? '?revision=' + revision : ''),
    ),
};
