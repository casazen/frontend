import { isAxiosError } from 'axios';
import { z, type ZodType } from 'zod';
import type { FieldValues } from 'react-hook-form';
import { stayDateOf } from '@/features/bookings/lib/booking-price';
import { getProblemCode } from '@/lib/api-errors';
import { isStayDate, romeWallClock, romeWallTimeToUtc, todayInRome } from '@/lib/stay-dates';
import type { Booking } from '@/types';
import type { HostSupplierSlot } from '@/types/host-supplier-catalog';
import type { CreateServiceRequestDto, ServiceRequestPayer, ServiceRequestUrgency, WorkProofKind } from '@/types/service-request';
import type { ServiceRequestAssist } from '@/types/service-request-assist';
import { NO_PROPERTY } from '../paths';

export const REQUEST_WIZARD_ID = 'intervention-request';

export type RequestStepId = 'property' | 'channel' | 'service' | 'proposals' | 'partners' | 'details' | 'review';

export type RequestChannel = 'casazen' | 'external';

export const CHANNEL_PARAM = 'channel';

export function channelOf(search: URLSearchParams): RequestChannel {
  return search.get(CHANNEL_PARAM) === 'external' ? 'external' : 'casazen';
}

export const REQUEST_NOTES_MAX = 1000;

export const LOCATION_MAX = 200;

export const withoutProperty = (propertyId: string): boolean => propertyId === NO_PROPERTY;

/** The property the API calls are about: `null` for a request without one (the server answers for the organization), `''` while none is chosen. */
export const propertyScopeOf = (propertyId: string): string | null => (withoutProperty(propertyId) ? null : propertyId);

export const realPropertyId = (propertyId: string): string | undefined => (propertyId === '' || withoutProperty(propertyId) ? undefined : propertyId);

/**
 * Without a property the supplier needs to know where to go: the address or meeting point is required for the work done on a place
 * (`OnSite`), a delivery and a handover, and optional for a service to the guests and an event (the same rule as the server). A kind not
 * known yet asks for it: the server would refuse the request without it.
 */
export function locationRequired(proofKind: WorkProofKind | null | undefined): boolean {
  return proofKind !== 'GuestService' && proofKind !== 'Event';
}

export const DURATIONS = [30, 60, 90, 120, 180, 240, 360] as const;
export const DURATION_OTHER = 'other';
export const MIN_DURATION = 5;
export const MAX_DURATION = 1440;

export const DEFAULT_START_TIME = '10:00';
export const DEFAULT_DURATION = 120;

/**
 * The hours a turnover is advised between, when the property has none of its own (the times of check-out and check-in are a data of the
 * property since SR-07a): the guests leave by 10:00 and the next ones come from 15:00. Said in the page, never hidden.
 */
export const DEFAULT_CHECK_OUT_BY = '10:00';
export const DEFAULT_CHECK_IN_FROM = '15:00';

export const CUSTOM_SERVICE = 'custom';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface RequestValues {
  propertyId: string;
  assistText: string;
  aiCategory: string;
  aiExplanation: string;
  aiSummary: string;
  category: string;
  supplierOrgId: string;
  supplierName: string;
  serviceId: string;
  serviceName: string;
  serviceMinutes: number | null;
  serviceEstimateCents: number | null;
  serviceRequiresQuote: boolean;
  servicePriceFromCents: number | null;
  servicePriceUnit: string;
  day: string;
  startTime: string;
  durationChoice: string;
  durationOther: string;
  urgency: ServiceRequestUrgency;
  notes: string;
  bookingId: string;
  /** The address or meeting point of a request without a property; not sent with a property. */
  location?: string;
  /**
   * SP-BKP: also send the request to up to three backup suppliers, declared as such (the choice of the last step, offered while the server
   * has the rule on). On unless it says `false`; only a «no» is sent, so a request made without the choice follows the org's.
   */
  useBackups?: boolean;
  checklistExtras?: string[];
  payer?: ServiceRequestPayer;
}

export const REQUEST_DRAFT_EXCLUDE: readonly string[] = [
  'notes',
  'assistText',
  'aiCategory',
  'aiExplanation',
  'aiSummary',
  'supplierOrgId',
  'supplierName',
  'serviceId',
  'serviceName',
  'serviceMinutes',
  'serviceEstimateCents',
  'serviceRequiresQuote',
  'servicePriceFromCents',
  'servicePriceUnit',
  'startTime',
  'durationChoice',
  'durationOther',
  'useBackups',
];

export const URGENCIES: readonly ServiceRequestUrgency[] = ['Normal', 'High', 'Emergency'];

type StepSchema = ZodType<unknown, FieldValues>;

export const isCatalogService = (serviceId: string): boolean => serviceId !== '' && serviceId !== CUSTOM_SERVICE;

export function timedByHost(values: Pick<RequestValues, 'serviceId' | 'serviceMinutes'>): boolean {
  return values.serviceId === CUSTOM_SERVICE || (isCatalogService(values.serviceId) && values.serviceMinutes === null);
}

export function typedDuration(values: Pick<RequestValues, 'durationChoice' | 'durationOther'>): number | null {
  const text = values.durationChoice === DURATION_OTHER ? values.durationOther.trim() : values.durationChoice;
  if (!/^\d{1,4}$/.test(text)) return null;
  const minutes = Number(text);
  return minutes >= MIN_DURATION && minutes <= MAX_DURATION ? minutes : null;
}

export function startInstant(day: string, time: string): string | null {
  if (!isStayDate(day) || !CLOCK.test(time)) return null;
  return romeWallTimeToUtc(day, time) || null;
}

export function startsInThePast(day: string, time: string, now: Date = new Date()): boolean {
  const instant = startInstant(day, time);
  return instant !== null && Date.parse(instant) < now.getTime();
}

/**
 * The rules of the steps, checked before the next one opens (the messages are i18n keys, as in every form). `clock` is read when a rule
 * is checked, not when the rules are made: a person who leaves the page open is judged by the time it is when they press «Continua».
 * The channel and the partners have none: the channel is always one of two, and a partner is only a link.
 */
export function requestStepSchemas(
  clock: () => Date = () => new Date(),
  lookupStay?: (propertyId: string, bookingId: string) => Pick<Booking, 'checkInDate' | 'checkOutDate' | 'status'> | undefined,
  lookupProofKind?: (category: string) => WorkProofKind | null | undefined,
): {
  property: StepSchema;
  service: StepSchema;
  proposals: StepSchema;
  details: StepSchema;
} {
  return {
    property: z.object({ propertyId: z.string().min(1, 'requestWizard.errors.propertyRequired') }),
    service: z.object({ category: z.string().min(1, 'requestWizard.errors.categoryRequired') }),
    proposals: z.object({ supplierOrgId: z.string().min(1, 'requestWizard.errors.supplierRequired') }),
    details: z
      .object({
        serviceId: z.string().min(1, 'requestWizard.errors.serviceRequired'),
        serviceMinutes: z.number().nullable(),
        propertyId: z.string(),
        category: z.string().optional(),
        location: z.string().max(LOCATION_MAX, 'requestWizard.errors.locationTooLong').optional(),
        bookingId: z.string().optional(),
        day: z
          .string()
          .refine((day) => isStayDate(day), 'requestWizard.errors.dayRequired')
          .refine((day) => !isStayDate(day) || day >= todayInRome(clock()), 'requestWizard.errors.dayPast'),
        startTime: z.string(),
        durationChoice: z.string(),
        durationOther: z.string(),
        urgency: z.enum(URGENCIES, 'requestWizard.errors.urgencyRequired'),
        notes: z.string().max(REQUEST_NOTES_MAX, 'requestWizard.errors.notesTooLong'),
      })
      .superRefine((values, context) => {
        if (withoutProperty(values.propertyId) && (values.location ?? '').trim() === '' && locationRequired(lookupProofKind?.(values.category ?? ''))) {
          context.addIssue({ code: 'custom', path: ['location'], message: 'requestWizard.errors.locationRequired' });
        }
        if (values.bookingId && lookupStay) {
          const stay = lookupStay(values.propertyId, values.bookingId);
          if (!stay || stay.status === 'Cancelled') {
            context.addIssue({ code: 'custom', path: ['bookingId'], message: 'requestWizard.errors.stayMismatch' });
          } else {
            const start = startInstant(values.day, values.startTime);
            const minutes = timedByHost(values) ? typedDuration(values) : values.serviceMinutes;
            const lastDay = start && minutes ? romeWallClock(new Date(Date.parse(start) + minutes * 60_000 - 1))?.date : values.day;
            if (values.day < stayDateOf(stay.checkInDate) || (lastDay && lastDay > stayDateOf(stay.checkOutDate))) {
              context.addIssue({ code: 'custom', path: ['day'], message: 'requestWizard.errors.outsideStay' });
            }
          }
        }
        if (values.serviceId === '') return;
        if (!CLOCK.test(values.startTime)) {
          context.addIssue({ code: 'custom', path: ['startTime'], message: isCatalogService(values.serviceId) && values.serviceMinutes !== null ? 'requestWizard.errors.slotRequired' : 'requestWizard.errors.timeRequired' });
        } else if (startsInThePast(values.day, values.startTime, clock())) {
          context.addIssue({ code: 'custom', path: ['startTime'], message: 'requestWizard.errors.timePast' });
        }
        if (timedByHost(values) && typedDuration(values) === null) {
          context.addIssue({ code: 'custom', path: [values.durationChoice === DURATION_OTHER ? 'durationOther' : 'durationChoice'], message: 'requestWizard.errors.durationInvalid' });
        }
      }),
  };
}

export interface RequestDefaults {
  values: RequestValues;
  prefilled: boolean;
}

export function requestDefaults(search: URLSearchParams, categories: readonly string[] | undefined, today: string = todayInRome()): RequestDefaults {
  const id = (name: string) => {
    const value = search.get(name)?.trim() ?? '';
    return UUID.test(value) ? value : '';
  };
  const type = search.get('type')?.trim() ?? '';
  const date = search.get('date')?.trim() ?? '';

  const values: RequestValues = {
    propertyId: search.get('propertyId') === NO_PROPERTY ? NO_PROPERTY : id('propertyId'),
    assistText: '',
    aiCategory: '',
    aiExplanation: '',
    aiSummary: '',
    category: categories?.includes(type) ? type : '',
    supplierOrgId: id('supplierOrgId'),
    supplierName: '',
    serviceId: id('serviceId'),
    serviceName: '',
    serviceMinutes: null,
    serviceEstimateCents: null,
    serviceRequiresQuote: false,
    servicePriceFromCents: null,
    servicePriceUnit: '',
    day: isStayDate(date) && date >= today ? date : today,
    startTime: '',
    durationChoice: String(DEFAULT_DURATION),
    durationOther: '',
    urgency: 'Normal',
    notes: '',
    bookingId: id('bookingId'),
    location: '',
    useBackups: true,
    checklistExtras: [],
  };
  const prefilled = ['propertyId', 'bookingId', 'type', 'date', 'supplierOrgId', 'serviceId'].some((name) => search.has(name));
  return { values, prefilled };
}

export function isDirectRequest(search: URLSearchParams): boolean {
  return channelOf(search) === 'casazen' && UUID.test(search.get('supplierOrgId')?.trim() ?? '') && UUID.test(search.get('serviceId')?.trim() ?? '');
}

export function openingStepFor(values: Pick<RequestValues, 'propertyId' | 'category' | 'supplierOrgId'>, channel: RequestChannel): RequestStepId {
  if (values.propertyId === '') return 'property';
  if (values.category === '') return 'channel';
  if (channel === 'external') return 'partners';
  return values.supplierOrgId === '' ? 'proposals' : 'details';
}

export const ASSIST_MIN_TEXT = 8;
export const ASSIST_MAX_TEXT = 600;

export interface AssistOutcome {
  values: Partial<RequestValues>;
  channel: RequestChannel;
  step: 'proposals' | 'partners';
}

export function assistOutcome(
  assist: ServiceRequestAssist,
  current: Pick<RequestValues, 'notes' | 'aiSummary'>,
  categories: readonly string[],
): AssistOutcome | null {
  if (!assist.aiUsed || !assist.category || !assist.channel || !categories.includes(assist.category)) return null;

  const summary = (assist.summary ?? '').trim().slice(0, REQUEST_NOTES_MAX);
  const notes = current.notes.trim();
  const values: Partial<RequestValues> = {
    category: assist.category,
    urgency: assist.urgency ?? 'Normal',
    aiCategory: assist.category,
    aiExplanation: (assist.explanation ?? '').trim(),
    aiSummary: summary,
  };
  if (summary && (notes === '' || notes === current.aiSummary.trim())) values.notes = summary;

  return { values, channel: assist.channel, step: assist.channel === 'casazen' ? 'proposals' : 'partners' };
}

export function dayForStay(checkOutDate: string, today: string = todayInRome()): string {
  const checkOut = stayDateOf(checkOutDate);
  return checkOut >= today ? checkOut : today;
}

const pad = (value: number) => String(value).padStart(2, '0');

export function wallTimeOf(instant: string): { day: string; time: string } | null {
  const clock = romeWallClock(instant);
  return clock ? { day: clock.date, time: `${pad(clock.hour)}:${pad(clock.minute)}` } : null;
}

export interface TurnoverWindow {
  from: string;
  to: string | null;
}

/**
 * The window advised for a turnover on `day`, from the stays of the property: from the hour the guests leave (`checkOutBy`) to the hour
 * the next ones can come (`checkInFrom`) when someone arrives the same day, otherwise open-ended. `null` when no stay leaves that day:
 * there is nothing to advise. The hours are those of the property when it has them, otherwise the declared defaults.
 */
export function turnoverWindow(
  day: string,
  stays: ReadonlyArray<Pick<Booking, 'checkInDate' | 'checkOutDate' | 'status'>>,
  hours: { checkOutBy?: string | null; checkInFrom?: string | null } = {},
): TurnoverWindow | null {
  const live = stays.filter((stay) => stay.status !== 'Cancelled');
  if (!live.some((stay) => stayDateOf(stay.checkOutDate) === day)) return null;
  const arrives = live.some((stay) => stayDateOf(stay.checkInDate) === day);
  const checkOutBy = hours.checkOutBy && CLOCK.test(hours.checkOutBy) ? hours.checkOutBy : DEFAULT_CHECK_OUT_BY;
  const checkInFrom = hours.checkInFrom && CLOCK.test(hours.checkInFrom) ? hours.checkInFrom : DEFAULT_CHECK_IN_FROM;
  return { from: checkOutBy, to: arrives ? checkInFrom : null };
}

export function proposedSchedule(window: TurnoverWindow | null): { startTime: string; durationChoice: string } {
  const startTime = window?.from ?? DEFAULT_START_TIME;
  if (!window?.to) return { startTime, durationChoice: String(DEFAULT_DURATION) };
  const [fromHour, fromMinute] = window.from.split(':').map(Number);
  const [toHour, toMinute] = window.to.split(':').map(Number);
  const room = toHour * 60 + toMinute - (fromHour * 60 + fromMinute);
  const fitting = [...DURATIONS].reverse().find((minutes) => minutes <= Math.min(room, DEFAULT_DURATION));
  return { startTime, durationChoice: String(fitting ?? DURATIONS[0]) };
}

export interface SlotChoice {
  remainingCapacity?: number;
  time: string;
  endTime: string;
  startUtc: string;
  endUtc: string;
}

export function slotsOfDay(slots: readonly HostSupplierSlot[], day: string): SlotChoice[] {
  const choices: SlotChoice[] = [];
  for (const slot of slots) {
    const start = wallTimeOf(slot.startUtc);
    const end = wallTimeOf(slot.endUtc);
    if (slot.remainingCapacity === 0 || !start || !end || start.day !== day) continue;
    choices.push({ remainingCapacity: slot.remainingCapacity, time: start.time, endTime: end.day === start.day ? end.time : '24:00', startUtc: slot.startUtc, endUtc: slot.endUtc });
  }
  return choices.sort((a, b) => a.time.localeCompare(b.time));
}

export function daysWithSlots(slots: readonly HostSupplierSlot[]): string[] {
  const days = new Set<string>();
  for (const slot of slots) {
    const start = wallTimeOf(slot.startUtc);
    if (start && slot.remainingCapacity !== 0) days.add(start.day);
  }
  return [...days].sort();
}

export function slotsInWindow(choices: readonly SlotChoice[], window: TurnoverWindow | null): SlotChoice[] {
  if (!window) return [...choices];
  return choices.filter((choice) => choice.time >= window.from && (window.to === null || choice.endTime <= window.to));
}

// Same rule as the server: spaces collapsed, empty and repeated points dropped (case aside).
export function normalizeChecklistExtras(extras: readonly string[]): string[] {
  const seen = new Set<string>();
  const points: string[] = [];
  for (const extra of extras) {
    const point = extra.replace(/\s+/g, ' ').trim();
    if (point === '' || seen.has(point.toLocaleLowerCase())) continue;
    seen.add(point.toLocaleLowerCase());
    points.push(point);
  }
  return points;
}

export function toCreateRequest(values: RequestValues): CreateServiceRequestDto {
  const scheduledStartUtc = startInstant(values.day, values.startTime) ?? undefined;
  const none = withoutProperty(values.propertyId);
  const request: CreateServiceRequestDto = {
    ...(none ? {} : { propertyId: values.propertyId }),
    supplierOrgId: values.supplierOrgId,
    category: values.category,
    urgency: values.urgency,
    notes: values.notes.trim() || undefined,
    bookingId: none ? undefined : values.bookingId || undefined,
    scheduledStartUtc,
  };
  const location = (values.location ?? '').trim();
  if (none && location) request.location = location;
  if (isCatalogService(values.serviceId)) request.serviceListingId = values.serviceId;
  if (timedByHost(values)) request.durationMinutes = typedDuration(values) ?? undefined;
  if (values.useBackups === false) request.useBackupSuppliers = false;
  const extras = normalizeChecklistExtras(values.checklistExtras ?? []);
  if (extras.length > 0) request.checklistExtras = extras;
  if (values.payer) request.payer = values.payer;
  return request;
}

export type RequestProblemKind =
  | 'slotTaken'
  | 'commitmentConflict'
  | 'supplierInactive'
  | 'supplierOutsideComune'
  | 'serviceUnavailable'
  | 'timeInvalid'
  | 'outsideStay'
  | 'stayMismatch'
  | 'checklistExtras'
  | 'locationRequired'
  | 'bookingRequiresProperty'
  | 'payerGuestNeedsBooking'
  | 'payerOwnerMissing';

export interface RequestProblem {
  kind: RequestProblemKind;
  step: 'property' | 'proposals' | 'details' | 'review';
}

const PROBLEMS: Readonly<Record<string, RequestProblem>> = {
  supplier_slot_unavailable: { kind: 'slotTaken', step: 'details' },
  supplier_commitment_conflict: { kind: 'commitmentConflict', step: 'details' },
  service_request_supplier_inactive: { kind: 'supplierInactive', step: 'proposals' },
  service_request_supplier_outside_comune: { kind: 'supplierOutsideComune', step: 'proposals' },
  supplier_not_found: { kind: 'supplierInactive', step: 'proposals' },
  service_request_service_unavailable: { kind: 'serviceUnavailable', step: 'details' },
  supplier_service_not_found: { kind: 'serviceUnavailable', step: 'details' },
  service_request_service_category_mismatch: { kind: 'serviceUnavailable', step: 'details' },
  service_request_time_invalid: { kind: 'timeInvalid', step: 'details' },
  service_request_outside_stay: { kind: 'outsideStay', step: 'details' },
  service_request_booking_mismatch: { kind: 'stayMismatch', step: 'details' },
  service_request_booking_not_allowed: { kind: 'stayMismatch', step: 'details' },
  service_request_checklist_extras_invalid: { kind: 'checklistExtras', step: 'details' },
  service_request_location_required: { kind: 'locationRequired', step: 'details' },
  service_request_booking_requires_property: { kind: 'bookingRequiresProperty', step: 'property' },
  service_request_payer_guest_needs_booking: { kind: 'payerGuestNeedsBooking', step: 'review' },
  service_request_payer_owner_missing: { kind: 'payerOwnerMissing', step: 'review' },
};

export function requestProblemOf(error: unknown): RequestProblem | null {
  if (!isAxiosError(error)) return null;
  const code = getProblemCode(error.response?.data);
  return code && Object.prototype.hasOwnProperty.call(PROBLEMS, code) ? PROBLEMS[code] : null;
}

/**
 * What the supplier sees of the request (decision D9), as the keys of the sentences the summary shows: before it takes the request it
 * knows the category, the urgency, the comune and postal code of the property, the day and time, the price and the name of the host's
 * organization; once it took it, also the name and address of the property, the notes and the contact of the host. Never a guest.
 */
export const SUPPLIER_SEES = {
  before: ['requestWizard.review.sees.before.what', 'requestWizard.review.sees.before.where', 'requestWizard.review.sees.before.when', 'requestWizard.review.sees.before.who'],
  after: ['requestWizard.review.sees.after.where', 'requestWizard.review.sees.after.notes', 'requestWizard.review.sees.after.contact'],
  never: 'requestWizard.review.sees.never',
} as const;
