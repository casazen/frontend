import { ApiClient } from '@/api/client';

export interface PlatformSettings {
  version: string
  legalName: string
  vatNumber: string
  fiscalCode: string
  regime: string
  street: string
  civic: string
  postal: string
  city: string
  province: string
  series: string
  lastNumber: number
  commissionVatPercent: number | null
  commissionIncludesVat: boolean | null
  enabled: boolean
  preservation: 'none' | 'openapi' | 'external'
}

export interface PlatformSetup {
  settings: PlatformSettings
  sandbox: boolean
  hasToken: boolean
  issuerReady: boolean
  channelReady: boolean
  preservationReady: boolean
  storagePaidUntil: string | null
  storageCheck: string | null
  problems: string[]
  /** When the token in force was saved; null for a token saved before the date was recorded. */
  tokenSetAt?: string | null
  updatedAt?: string | null
  updatedByName?: string | null
}

export interface PlatformSettingsUpdate {
  settings: PlatformSettings
  token?: string
  clearToken?: boolean
}

export interface PlatformConnection { ok: boolean; code: string }

export interface PlatformRecipient {
  name: string
  vat: string
  fiscalCode: string
  street: string
  civic: string
  postal: string
  city: string
  province: string
  country: string
  code: string
  pec: string
}

export interface PlatformDraftLine {
  description: string
  quantity: number
  unitPrice: number
  vatRate: number
  nature: string
}

export interface PlatformDraft {
  id: string
  version: string
  orgId: string
  creditForId: string | null
  date: string
  recipient: PlatformRecipient
  lines: PlatformDraftLine[]
  stamp: number
  taxReviewNote: string
  reconciled: boolean
}

export interface PlatformDraftView {
  draft: PlatformDraft
  kind: 'manual' | 'subscription' | 'commission' | 'credit'
  origin: string | null
  taxReviewReason: string | null
  requiresReconciliation: boolean
  currency: string
  net: number
  vat: number
  total: number
  expectedTotal: number | null
  errors: string[]
  previewXml: string | null
  previewHash: string | null
  canIssue: boolean
  sandbox: boolean
  fiscalNumber: string | null
  orgName: string
}

export interface PlatformIssue { id: string; version: string; previewHash: string; confirm: boolean }

const base = '/admin/platform-issuance';
const timeout = 60_000;

export const PlatformIssuanceApi = {
  setup: () => ApiClient.get<PlatformSetup>(base + '/settings'),
  saveSettings: (payload: PlatformSettingsUpdate) => ApiClient.put<PlatformSetup>(base + '/settings', payload),
  testConnection: () => ApiClient.post<PlatformConnection>(base + '/settings/test', undefined, { timeout }),
  activate: (payload: { email: string; version: string; confirm: boolean }) =>
    ApiClient.post<PlatformConnection>(base + '/settings/activate', payload, { timeout }),
  testStorage: (payload: { version: string }) =>
    ApiClient.post<PlatformConnection>(base + '/settings/storage/test', payload, { timeout }),
  activateStorage: (payload: { email: string; version: string; confirm: true }) =>
    ApiClient.post<PlatformConnection>(base + '/settings/storage/activate', payload, { timeout }),
  draft: (params: { id?: string; creditForId?: string; orgId?: string }) =>
    ApiClient.get<PlatformDraftView>(base + '/draft', params),
  preview: (draft: PlatformDraft) => ApiClient.post<PlatformDraftView>(base + '/preview', draft),
  save: (draft: PlatformDraft) => ApiClient.put<PlatformDraftView>(base + '/draft', draft),
  issue: (request: PlatformIssue) => ApiClient.post<void>(base + '/issue', request, { timeout }),
  receipt: (id: string) => ApiClient.getBlob(base + '/' + encodeURIComponent(id) + '/receipt'),
  refresh: (id: string) => ApiClient.post<void>(base + '/' + encodeURIComponent(id) + '/refresh', undefined, { timeout }),
  recordPreservation: (id: string, reference: string) =>
    ApiClient.post<void>(base + '/' + encodeURIComponent(id) + '/preservation', { reference }),
  retry: (id: string) => ApiClient.post<void>(base + '/' + encodeURIComponent(id) + '/retry', undefined, { timeout }),
};
