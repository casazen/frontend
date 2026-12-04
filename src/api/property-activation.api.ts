import type { OctoratePreparationReason, PropertyPreparationEvidence } from '@/types/octorate.types';
import { ApiClient } from './client';

export type ImportFinding = {
  field: string;
  status: 'missing' | 'confirm' | 'mapping';
  reason: string;
  source: string | null;
};

export type PropertyImportRatePlan = {
  id: string;
  name: string;
  currency: string;
  unit: string;
  amount: number | null;
  occupants: number | null;
  from: string | null;
  to: string | null;
  conditions: string | null;
  payment: string | null;
  restrictions: string | null;
  supplements: string | null;
  derivedFrom: string | null;
  priceKind: 'quote' | 'list' | 'effective';
  prices: { date: string; amount: number }[] | null;
};

export type PropertyImportSnapshot = {
  provider: string;
  sourceId: string;
  sourceUrl: string;
  parentSourceId?: string;
  descriptionIt?: string;
  descriptionEn?: string;
  nightlyRate?: number;
  currency?: string;
  ratePlans: PropertyImportRatePlan[];
  findings: ImportFinding[];
  unmappedFields?: Record<string, string>;
};

export type PropertyImportReview = {
  propertyId: string;
  snapshot: PropertyImportSnapshot;
  openFindings: ImportFinding[];
  checkedAt: string;
};

export const propertyActivationApi = {
  review: (id: string) => ApiClient.get<PropertyImportReview | undefined>(`/properties/${encodeURIComponent(id)}/import-review`),
  recheck: (id: string, confirmedField?: string) =>
    ApiClient.post<PropertyImportReview>(`/properties/${encodeURIComponent(id)}/import-review/recheck`, { confirmedField }),
  record: (orgId: string, propertyId: string, snapshot: PropertyImportSnapshot) =>
    ApiClient.put<PropertyImportReview>(`/admin/property-import-reviews/${encodeURIComponent(orgId)}/${encodeURIComponent(propertyId)}`, snapshot),
};

export type PreparationSelection = { orgId: string; propertyId: string };
export type PreparationCandidate = PreparationSelection & { organizationName: string; propertyName: string; missingFields: string[] };
export type PreparationCandidates = { items: PreparationCandidate[]; hasMore: boolean };
export type PreparationRow = PreparationSelection & PropertyPreparationEvidence & {
  id: string;
  batchId: string;
  organizationName?: string | null;
  canAuthorizeManagedConsent?: boolean;
  propertyName: string;
  status: 'Queued' | 'ReconcileCreation' | 'WaitingForLicense' | 'Ready' | 'NeedsReview';
  accommodationId: string | null;
  supplierReference: string | null;
  errorCode: string | null;
  updatedAt: string;
  lastCheckedAt?: string | null;
  lastFailedOperation?: 'ReadConfiguration' | 'ReadInventory' | 'CreateAccommodation' |
    'RefreshPropertyToken' | 'ReadAccommodation' | 'ReadLicense' | 'ReadRooms' | 'CreateRoom' | null;
  lastUpstreamStatusCode?: number | null;
};
export type PreparationBatch = { id: string; rows: PreparationRow[] };
export type PreparationOptions = {
  address: string;
  city: string;
  items: { id: string; name: string | null; address: string | null; city: string | null }[];
};

const preparationPath = '/admin/octorate-preparation';
export const propertyPreparationApi = {
  recent: () => ApiClient.get<PreparationRow[]>(preparationPath),
  startConsent: (orgId: string) => ApiClient.post<{ authorizationUrl: string }>(
    `${preparationPath}/organizations/${encodeURIComponent(orgId)}/consent/start`, {}),
  completeConsent: (orgId: string, code: string, state: string) => ApiClient.post<{ verifiedCount: number }>(
    `${preparationPath}/organizations/${encodeURIComponent(orgId)}/consent/complete`, { code, state }),
  candidates: (search: string) => ApiClient.get<PreparationCandidates>(`${preparationPath}/candidates?search=${encodeURIComponent(search)}`),
  start: (properties: PreparationSelection[]) => ApiClient.post<PreparationBatch>(preparationPath, { properties }),
  resume: (batchId: string) => ApiClient.post<void>(`${preparationPath}/${batchId}/resume`, {}),
  supplierReference: (batchId: string, reference: string) => ApiClient.put<void>(`${preparationPath}/${batchId}/supplier-reference`, { reference }),
  reconcile: (batchId: string, rowId: string, accommodationId: string) =>
    ApiClient.post<void>(`${preparationPath}/${batchId}/items/${rowId}/reconcile`, { accommodationId }),
  options: (batchId: string, rowId: string) =>
    ApiClient.get<PreparationOptions>(`${preparationPath}/${batchId}/items/${rowId}/options`),
  selectRoom: (batchId: string, rowId: string, roomId: string) =>
    ApiClient.put<void>(`${preparationPath}/${batchId}/items/${rowId}/room`, { roomId }),
};

export type PropertyConnectionState = {
  propertyId: string;
  associationStatus: 'Linked' | 'NeedsRoom' | 'Unlinked';
  preparationStatus: PreparationRow['status'] | null;
  preparationReason: OctoratePreparationReason | null;
  lastCheckedAt: string | null;
  synced?: boolean;
};

export type OctorateSyncStep = {
  key: 'structure' | 'room' | 'calendar' | 'bookings';
  state: 'done' | 'pending' | 'failed';
};

export type OctorateSync = {
  ready: boolean;
  steps: OctorateSyncStep[];
  messages: 'active' | 'pending' | 'chatNotLicensed' | 'failed' | null;
};

export type ActivationServicesState = PropertyPreparationEvidence & {
  requiredPortals: string[] | null;
  pendingPortals: string[];
  complianceAvailable: boolean;
  complianceApplies: boolean;
  preparationStatus: PreparationRow['status'] | null;
  preparationReason?: OctoratePreparationReason | null;
  lastCheckedAt?: string | null;
  associationStatus?: 'Linked' | 'NeedsRoom' | 'Unlinked';
  managedByStaff?: boolean;
  sync?: OctorateSync | null;
};

const servicesPath = (id: string) => `/properties/${encodeURIComponent(id)}/activation-services`;
export const propertyActivationServicesApi = {
  connections: () => ApiClient.get<PropertyConnectionState[]>('/properties/activation-connections'),
  detail: (id: string) => ApiClient.get<ActivationServicesState>(servicesPath(id)),
  savePortals: (id: string, portals: string[]) => ApiClient.put<ActivationServicesState>(`${servicesPath(id)}/portals`, { portals }),
  request: (id: string, service: 'alloggiati' | 'istat') => ApiClient.post<{ id: string }>(`${servicesPath(id)}/compliance`, { service }),
};

export type ActivationAccountInput = {
  service: string;
  username: string;
  password: string;
  webServiceKey?: string;
  properties: { propertyId: string; code?: string }[];
};

export type ActivationAccount = { id: string; service: string; expiresAt: string; propertyIds: string[] };
export type ActivationAccountOutcome = { propertyId: string; activationId: string | null; requestId: string | null; errorCode: string | null };
const accountsPath = '/property-activation-accounts';

export const activationAccountsApi = {
  list: () => ApiClient.get<ActivationAccount[]>(accountsPath),
  store: (input: ActivationAccountInput) => ApiClient.post<ActivationAccount>(accountsPath, input),
  run: (id: string) => ApiClient.post<ActivationAccountOutcome[]>(`${accountsPath}/${id}/run`, {}),
  revoke: (id: string) => ApiClient.delete<void>(`${accountsPath}/${id}`),
};
