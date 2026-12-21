import axios from '@/lib/axios';
import type {
  OwnerSettlementCompanies,
  PropertySettlementSettings,
  PropertySettlementPreview,
  SettlementCompany,
  SettlementCompanyCommand,
  SettlementCounters,
  SettlementCountersCommand,
} from '@/types';
import { ApiClient } from './client';
import { fileApi, type DownloadedFile } from './file.api';
import { fileLanguage } from './owner-accounting.api';

const ROOT = '/owner-accounting';
const companyPath = (companyId: string) => `${ROOT}/companies/${encodeURIComponent(companyId)}`;

export const ownerSettlementApi = {
  getPropertySettings: (propertyId: string) => ApiClient.get<PropertySettlementSettings>(`${ROOT}/settlement/properties/${encodeURIComponent(propertyId)}`),

  previewProperty: (propertyId: string, period: string, settings: PropertySettlementSettings) => {
    const [year, month] = period.split('-').map(Number);
    return ApiClient.post<PropertySettlementPreview>(
      `${ROOT}/settlement/properties/${encodeURIComponent(propertyId)}/preview?year=${year}&month=${month}`,
      settings,
    );
  },

  savePropertySettings: (propertyId: string, settings: PropertySettlementSettings) =>
    ApiClient.put<PropertySettlementSettings>(`${ROOT}/settlement/properties/${encodeURIComponent(propertyId)}`, settings),

  listCompanies: () => ApiClient.get<SettlementCompany[]>(`${ROOT}/companies`),

  createCompany: (command: SettlementCompanyCommand) => ApiClient.post<SettlementCompany>(`${ROOT}/companies`, command),

  updateCompany: (companyId: string, command: SettlementCompanyCommand) => ApiClient.put<SettlementCompany>(companyPath(companyId), command),

  deleteCompany: (companyId: string) => ApiClient.delete<void>(companyPath(companyId)),

  uploadLogo: async (companyId: string, file: File): Promise<SettlementCompany> => {
    const data = new FormData();
    data.append('file', file);
    const response = await axios.post<SettlementCompany>(`${companyPath(companyId)}/logo`, data, { headers: { 'Content-Type': 'multipart/form-data' } });
    return response.data;
  },

  getCounters: (companyId: string, year: number) => ApiClient.get<SettlementCounters>(`${companyPath(companyId)}/counters`, { year }),

  setCounters: (companyId: string, command: SettlementCountersCommand) => ApiClient.put<SettlementCounters>(`${companyPath(companyId)}/counters`, command),

  getOwnerCompanies: (ownerId: string) => ApiClient.get<OwnerSettlementCompanies>(`${ROOT}/owners/${encodeURIComponent(ownerId)}/companies`),

  setOwnerCompanies: (ownerId: string, companies: OwnerSettlementCompanies) =>
    ApiClient.put<OwnerSettlementCompanies>(`${ROOT}/owners/${encodeURIComponent(ownerId)}/companies`, companies),

  downloadPayoutSlip: (payoutId: string, language: string): Promise<DownloadedFile> =>
    fileApi.get(`${ROOT}/payouts/${encodeURIComponent(payoutId)}/slip`, fileLanguage(language)),
};
