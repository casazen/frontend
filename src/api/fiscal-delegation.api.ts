import { ApiClient } from '@/api/client';
import axios from '@/lib/axios';
import type { PrivateBilling } from '@/lib/supplier-site/private-billing';
import { contentDispositionFileName } from '@/features/document-archive/document-file';
import { saveBlobAs, withJsonErrorBody } from '@/lib/file-download';

export interface FiscalDelegation {
  addonActive: boolean;
  delegated: boolean;
  canSubmit: boolean;
  grantedAt?: string | null;
  revokedAt?: string | null;
}

export type SupplierFiscalProfile = Record<
  'legalName' | 'vatNumber' | 'fiscalCode' | 'addressStreet' | 'addressCivic' | 'postalCode' | 'city'
  | 'province' | 'countryCode' | 'fatturaPaRegimeCode' | 'issuerSdiRecipientCode' | 'issuerPec',
  string | null
> & { virtualStampConfirmed: boolean };

export interface SupplierFiscalDocument {
  id: string;
  requestId: string | null;
  canCorrect?: boolean;
  canDownloadXml?: boolean;
  sandbox?: boolean;
  customer?: string | null;
  creditForId?: string | null;
  canCorrectCustomer: boolean;
  number?: string | null;
  kind: 'invoice' | 'credit';
  amountCents: number;
  status: 'manual' | 'pending' | 'submitted' | 'delivered' | 'preserved' | 'rejected' | 'blocked';
  errorCode?: string | null;
  preservationReceipt?: string | null;
  issuedAt: string;
}

const delegationPath = (supplier: boolean) => supplier ? '/supplier/fiscal/delegation' : '/fiscal/delegation';
const profilePath = '/supplier/fiscal/profile';
const documentsPath = '/supplier/invoicing/documents';

export const fiscalDelegationApi = {
  read: (supplier: boolean) => ApiClient.get<FiscalDelegation>(delegationPath(supplier)),
  save: (supplier: boolean, delegated: boolean) => ApiClient.put<FiscalDelegation>(delegationPath(supplier), { delegated }),
  profile: () => ApiClient.get<SupplierFiscalProfile>(profilePath),
  saveProfile: (data: SupplierFiscalProfile) => ApiClient.put<SupplierFiscalProfile>(profilePath, data),
  async documents(page: number, requestId?: string) {
    const { data, headers } = await axios.get<SupplierFiscalDocument[]>(documentsPath, { params: { page, requestId } });
    return { items: data, hasNext: headers['x-has-next'] === 'true' };
  },
  correctCustomer: (requestId: string, body: { documentId: string; fullName: string; email: string; billing: PrivateBilling }) =>
    ApiClient.put<void>(`/supplier/requests/${encodeURIComponent(requestId)}/customer-billing`, body),
  retry: (id: string) => ApiClient.post<void>(`${documentsPath}/${encodeURIComponent(id)}/retry`),
  async downloadXml(id: string) {
    try {
      const response = await axios.get<Blob>(`${documentsPath}/${encodeURIComponent(id)}/xml`, { responseType: 'blob' });
      if (!response.data.size || !/xml|octet-stream/i.test(response.data.type)) throw new Error('Invalid XML response');
      const name = contentDispositionFileName(response.headers['content-disposition']);
      if (!name || !name.toLowerCase().endsWith('.xml')) throw new Error('Missing SDI filename');
      saveBlobAs(response.data, name);
    } catch (error) {
      throw await withJsonErrorBody(error);
    }
  },
};
