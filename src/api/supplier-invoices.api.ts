import { ApiClient } from './client';
import axios from '@/lib/axios';
import type { SupplierFiscalDocument } from './fiscal-delegation.api';
import type { PlatformDraft } from './platform-issuance.api';

export type SupplierDraft = Pick<PlatformDraft, 'id' | 'date' | 'recipient' | 'lines' | 'creditForId'>;

export interface SupplierPreview {
  xml: string;
  previewHash: string;
  net: number;
  vat: number;
  stamp: number;
  total: number;
  sandbox: boolean;
}

const path = '/supplier/invoicing/documents/free';

export const supplierInvoicesApi = {
  async list(page: number) {
    const { data, headers } = await axios.get<SupplierFiscalDocument[]>(path, { params: { page } });
    return { items: data, hasNext: headers['x-has-next'] === 'true' };
  },
  draft: (id: string) => ApiClient.get<SupplierDraft>(path + '/' + encodeURIComponent(id)),
  preview: (draft: SupplierDraft) => ApiClient.post<SupplierPreview>(path + '/preview', draft),
  issue: (draft: SupplierDraft, previewHash: string) =>
    ApiClient.post<void>(path + '/issue', { draft, previewHash, confirm: true }),
};
