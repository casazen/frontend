import type {
  IdentityEvidenceItem,
  IdentityRegisterAction,
  IdentityEvidenceUploadKind,
  IdentityVerificationMethod,
  VerificationDocument,
} from '@/types/verification.types';
import { parseStayDate, formatStayDate } from '@/lib/stay-dates';

export const UPLOAD_KINDS: readonly IdentityEvidenceUploadKind[] = ['documentFront', 'documentBack', 'selfie', 'other'];

export const MANUAL_METHODS: readonly IdentityVerificationMethod[] = ['online_review', 'in_person', 'chat', 'whatsapp', 'email', 'other'];

export const NOTE_MIN_LENGTH = 3;
export const NOTE_MAX_LENGTH = 2000;
export const MESSAGE_MAX_LENGTH = 1000;
export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
export const ACCEPTED_UPLOAD_TYPES = 'image/jpeg,image/png,image/webp,application/pdf';

export const DOCUMENT_FIELDS = [
  'firstName',
  'lastName',
  'birthDate',
  'nationality',
  'documentType',
  'documentNumber',
  'issuingCountry',
  'issuePlace',
  'expiryDate',
] as const satisfies readonly (keyof VerificationDocument)[];

export type DocumentField = (typeof DOCUMENT_FIELDS)[number];

export const REQUIRED_DOCUMENT_FIELDS: readonly DocumentField[] = ['firstName', 'lastName', 'documentType', 'documentNumber'];

export const DATE_FIELDS: readonly DocumentField[] = ['birthDate', 'expiryDate'];

const FACE_KINDS = new Set(['selfie', 'frame']);
const DOCUMENT_KINDS = new Set(['documentPortrait', 'documentFront', 'documentBack']);

export const isFace = (item: Pick<IdentityEvidenceItem, 'kind'>) => FACE_KINDS.has(item.kind);
export const isDocument = (item: Pick<IdentityEvidenceItem, 'kind'>) => DOCUMENT_KINDS.has(item.kind);
export const isPdf = (item: Pick<IdentityEvidenceItem, 'contentType'>) => item.contentType === 'application/pdf';

export function defaultComparison(items: readonly IdentityEvidenceItem[]): { face?: string; document?: string } {
  const face = items.find((item) => isFace(item) && !isPdf(item));
  const document =
    items.find((item) => item.kind === 'documentPortrait' && !isPdf(item)) ??
    items.find((item) => item.kind === 'documentFront' && !isPdf(item)) ??
    items.find((item) => isDocument(item) && !isPdf(item));
  return { face: face?.id, document: document?.id };
}

export function initialDocument(prefill: VerificationDocument): VerificationDocument {
  const document: VerificationDocument = {};
  for (const field of DOCUMENT_FIELDS) {
    const value = prefill[field];
    if (value) document[field] = DATE_FIELDS.includes(field) ? parseStayDate(value) : value;
  }
  return document;
}

export function missingDocumentFields(document: VerificationDocument): DocumentField[] {
  return REQUIRED_DOCUMENT_FIELDS.filter((field) => !document[field]?.toString().trim());
}

export function isExpired(document: VerificationDocument, today: string): boolean {
  const expiry = document.expiryDate ? parseStayDate(document.expiryDate) : '';
  return !!expiry && expiry < today;
}

export function cleanDocument(document: VerificationDocument): VerificationDocument {
  const clean: VerificationDocument = {};
  for (const field of DOCUMENT_FIELDS) {
    const value = document[field]?.toString().trim();
    if (value) clean[field] = value;
  }
  return clean;
}

export function showDate(value: string | null | undefined, locale: string): string {
  const day = parseStayDate(value);
  return day ? formatStayDate(day, locale) : '';
}

export function showShortDate(value: string | null | undefined, locale: string): string {
  const day = parseStayDate(value);
  return day ? formatStayDate(day, locale, { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
}

export function showStay(checkIn: string, checkOut: string, locale: string): string {
  const [from, to] = [checkIn, checkOut].map((value) => new Date(`${parseStayDate(value)}T00:00:00Z`));
  if ([from, to].some((date) => Number.isNaN(date.getTime()))) return '';
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).formatRange(from, to);
}

export function shortHash(hash: string | null | undefined): string {
  return hash ? `${hash.slice(0, 8)}…${hash.slice(-4)}` : '';
}

const KNOWN_KINDS = new Set(['documentPortrait', 'frame', 'documentFront', 'documentBack', 'selfie', 'other']);
const KNOWN_SOURCES = new Set(['checkin', 'operator', 'whatsapp']);
const KNOWN_CHANNELS = new Set(['email', 'chat', 'portal-chat', 'whatsapp', 'operator-shown']);
// Decisions taken before the CasaZen chat replaced the video call keep their method in the register.
const KNOWN_METHODS = new Set(['automatic', 'video_call', ...MANUAL_METHODS]);

export const REGISTER_ACTIONS: readonly IdentityRegisterAction[] = [
  'approved',
  'auto_approved',
  'rejected',
  'reopened',
  'new_photo_requested',
  'video_call_proposed',
  'guest_messaged',
  'evidence_added',
  'access_code_sent',
  'access_code_shown',
];

export const evidenceLabelKey = (kind: string) => `verification.workbench.kind.${KNOWN_KINDS.has(kind) ? kind : 'other'}`;

export const evidenceSourceKey = (source: string | null | undefined) =>
  `verification.workbench.source.${source && KNOWN_SOURCES.has(source) ? source : 'checkin'}`;

export const channelLabelKey = (channel: string) => `verification.workbench.channel.${KNOWN_CHANNELS.has(channel) ? channel : 'other'}`;

export const methodLabelKey = (method: string) => `verification.workbench.method.${KNOWN_METHODS.has(method) ? method : 'other'}`;

export const registerActionKey = (action: string) =>
  `verification.workbench.register.action.${(REGISTER_ACTIONS as readonly string[]).includes(action) ? action : 'other'}`;

export const workbenchPathOf = (bookingId: string) => `/app/short-rent/verifications?booking=${encodeURIComponent(bookingId)}`;
