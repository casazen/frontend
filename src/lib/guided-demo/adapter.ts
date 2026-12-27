import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import type { ActivationServicesState, PreparationRow, PropertyConnectionState } from '@/api/property-activation.api';
import type { TrustedSupplier } from '@/api/trusted-suppliers.api';
import { getDemoProfileKey, type ExtendedDemoProfile } from '@/config/demo.config';
import { buildDemoProfile } from '@/lib/demo-profile';
import { addDays, endOfMonth, nightsBetween, startOfMonth, todayInRome } from '@/lib/stay-dates';
import type { AlloggiatiGuestSummaryDto } from '@/types/alloggiati.types';
import type { CheckInSessionStatusDto } from '@/types/public-checkin.types';
import type { Booking, LeaseDetail, LongRentPropertyAggregate } from '@/types';
import type { BookingListItem } from '@/types/booking.types';
import type { HostThread } from '@/types/guest-message.types';
import type { BookingFlowSettings } from '@/types/booking-flow.types';
import type { DashboardOverview } from '@/types/dashboard.types';
import type { PagedResult } from '@/types/users.types';
import { DEMO_ROUTINE_ID, DEMO_ROUTINE_NAME, demoRoutines } from './agents-data';
import { answerDemoAgents, DEMO_AGENT_FLAGS } from './agents-server';
import { demoJobToPay, demoPaymentToDo, demoWorkPhoto, PAYMENT_REQUEST_ID } from './agents-templates';
import { readAgentHealthDemo } from './agent-health-demo';
import { answerDemoRevenueStrategy } from './revenue-strategy-data';
import { sampleBooking, sampleDay, sampleFlat, sampleLease, sampleVilla } from './scenario';
import { ACCEPTED_BOOKING_ID, answerDemoOffer, demoBookings, directBookings, offerAcceptedAt } from './stay-offer-data';

const cleaningId = 'cf000000-0000-4000-8000-000000000009';
const routineId = DEMO_ROUTINE_ID;
const routineName = DEMO_ROUTINE_NAME;

function occupiedNightsOf(booking: Pick<Booking, 'checkInDate' | 'checkOutDate'>, from: string, to: string): number {
  return Math.max(0, nightsBetween(from > booking.checkInDate ? from : booking.checkInDate, to < booking.checkOutDate ? addDays(to, 1) : booking.checkOutDate));
}

function shortReads(path: string, day: string, params: Record<string, string>): unknown {
  const direct = directBookings(day);
  const booking = direct.find(({ id }) => path.includes(id)) ?? sampleBooking(day);
  const empty = { count: 0, items: [] };
  const photo = demoWorkPhoto(path);
  if (photo) return photo;
  switch (path) {
    case '/dashboard/today': return sampleDay(day);
    case '/dashboard/overview': {
      const from = params.from || (params.period === 'Last30Days' ? addDays(day, -29) : startOfMonth(day));
      const to = params.to || (params.period === 'Last30Days' ? day : endOfMonth(day));
      const nights = nightsBetween(from, to) + 1;
      const occupiedNights = [booking, ...direct].reduce((sum, stay) => sum + occupiedNightsOf(stay, from, to), 0);
      return {
        period: { kind: params.period || 'Month', from, to, nights }, today: day, propertyCount: 1,
        occupancy: { availableNights: nights, occupiedNights, closedNights: 0, rate: occupiedNights / nights },
        upcoming: { count: direct.length, previousCount: 0, pendingApproval: 0 },
        nextArrivals: direct.map(({ id, propertyId, guest, numberOfGuests, checkInDate, checkOutDate }) => ({
          bookingId: id, propertyId, propertyName: sampleVilla.name, guestName: `${guest.firstName} ${guest.lastName}`, numberOfGuests, checkInDate, checkOutDate, awaitingApproval: false,
        })),
      } satisfies DashboardOverview;
    }
    case '/properties': return [sampleVilla];
    case '/properties/activation-connections': return [{
      propertyId: sampleVilla.id, associationStatus: 'Unlinked', preparationStatus: 'WaitingForLicense',
      preparationReason: 'AccessRefused', lastCheckedAt: `${day}T08:30:00Z`,
    }] satisfies PropertyConnectionState[];
    case `/properties/${sampleVilla.id}/activation-services`: return {
      associationStatus: 'Unlinked', preparationStatus: 'WaitingForLicense', preparationReason: 'AccessRefused',
      lastCheckedAt: `${day}T08:30:00Z`, managedByStaff: true,
      requiredPortals: null, pendingPortals: [], complianceAvailable: false, complianceApplies: true,
      sync: {
        ready: false, messages: null,
        steps: (['structure', 'room', 'calendar', 'bookings'] as const).map(key => ({ key, state: 'pending' as const })),
      },
    } satisfies ActivationServicesState;
    case `/properties/${sampleVilla.id}`: return sampleVilla;
    case '/settings/booking-flow': return {
      arrivalMode: 'Automatic', departureMode: 'Automatic', checkInLinkMode: 'Automatic',
      checkInLinkDaysBefore: 0, maxCheckInLinkDaysBefore: 7, propertyReadyMode: 'Automatic',
      propertyReadyTrigger: 'CleaningDone', isDefault: false,
    } satisfies BookingFlowSettings;
    case '/bookings': return [booking, ...direct];
    case '/bookings/search': return {
      items: demoBookings(day), totalCount: 1 + direct.length, page: 1, pageSize: 25,
    } satisfies PagedResult<BookingListItem>;
    case '/message-templates': return [];
    case '/trusted-suppliers': return ['Anna (TEST)', 'Marco (TEST)'].map((supplierName, index) => ({
      id: `demo-supplier-${index}`, supplierOrgId: `demo-supplier-org-${index}`, supplierName, autoAcceptEnabled: false,
      assignedPropertyIds: [sampleVilla.id], priority: index + 1, visibleInMarketplace: false, createdAt: booking.createdAt,
    } satisfies TrustedSupplier));
    case `/bookings/${booking.id}`: return booking;
    case `/bookings/${booking.id}/guest-portal`: return { url: null, eligible: true };
    case `/bookings/${booking.id}/guest-host-extras`:
    case `/properties/${sampleVilla.id}/guest-host-extras`: return [];
    case `/properties/${sampleVilla.id}/guest-house-guide`: return {};
    case '/guest-portal/auto-reply-settings': return { enabled: false, canManage: true };
    case `/bookings/${booking.id}/messages`: return { state: 'Open', closesAt: null, unreadCount: 0, needsReply: false, messages: [] } satisfies HostThread;
    case `/bookings/${booking.id}/checkin-session`: return {
      sessionId: 'cf000000-0000-4000-8000-000000000005', status: 'InCompilazione',
      sentAt: day + 'T07:00:00Z', expiresAt: booking.checkOutDate + 'T08:00:00Z',
      emailStatus: 'Sent', canIssueLink: false,
    } satisfies CheckInSessionStatusDto;
    case `/alloggiati/${booking.id}/status`: return {
      bookingId: booking.id, status: 'DaInviare', dataComplete: false,
      deadlineAt: addDays(booking.checkInDate, 1) + 'T14:00:00Z', isOverdue: false, isShortStay: false,
    };
    case `/alloggiati/${booking.id}/guest-summary`: return {
      bookingId: booking.id, status: 'DaInviare', arrivalDate: booking.checkInDate, stayDays: nightsBetween(booking.checkInDate, booking.checkOutDate), stayExceedsMaxDays: false,
      declaredGuests: booking.numberOfGuests, dataComplete: false, exportReady: false, missingCodeTables: [], guests: [],
    } satisfies AlloggiatiGuestSummaryDto;
    case '/compliance/summary': return {
      propertiesPending: empty, checkoutsDue: empty,
      guestCheckInsIncomplete: { count: 1, items: [{
        id: booking.id, label: `${booking.guest.firstName} ${booking.guest.lastName}`, action: 'CompleteGuestCheckIn',
        propertyId: booking.propertyId, bookingId: booking.id,
      }] },
      alloggiatiFailures: empty, alloggiatiManualRequired: empty, turnoversPending: empty,
    };
    case '/dashboard/ical-feeds': return [];
    case '/me/activities':
    case '/me/activities/count': {
      const activities = sampleDay(day).todo.items.filter(item => item.action === 'CompleteGuestCheckIn' && item.bookingId)
        .map(item => ({
          id: 'checkin-' + item.bookingId, activityType: 'CheckInPending', action: 'StartCheckIn',
          entityType: 'Booking', entityId: item.bookingId, propertyId: item.propertyId,
          dueAt: item.dueAt, urgency: 'High', reason: null, createdAt: booking.createdAt,
        }));
      // The count is of what is urgent.
      return path.endsWith('/count') ? { count: activities.length } : [...activities, demoPaymentToDo(day)];
    }
    case '/me/notifications':
    case '/me/notifications/unread-count': {
      const items = [
        { id: 'demo-offer', type: 'guest-stay-offer-accepted', entityId: ACCEPTED_BOOKING_ID, createdAt: offerAcceptedAt(day), readAt: null },
        { id: 'demo-booking', type: 'new-booking', entityId: booking.id, createdAt: booking.createdAt, readAt: null },
      ];
      return path.endsWith('/unread-count') ? { count: items.length } : { items, totalCount: items.length, page: 1, pageSize: 20 };
    }
    case '/routines': return demoRoutines();
    case '/routines/actions': return [{ type: 'CreateCleaningRequest', available: true, code: null }];
    case `/routines/${routineId}/executions`: return [{
      id: 'demo-cleaning-run', routineId, eventId: booking.id, orgId: 'demo',
      startedAt: booking.createdAt, completedAt: booking.createdAt, outcome: 'Success',
      resultJson: JSON.stringify({ actions: [{ index: 0, type: 'CreateCleaningRequest', outcome: 'done' }] }),
    }];
    case `/service-requests/${PAYMENT_REQUEST_ID}`: return demoJobToPay(day);
    case '/service-requests':
    case `/service-requests/${cleaningId}`: {
      const request = {
        id: cleaningId, orgId: 'demo', bookingId: booking.id,
        propertyId: booking.propertyId, propertyName: booking.propertyName, category: 'cleaning',
        serviceName: 'Pulizie', supplierName: 'Pulizie Aurora', supplierOrgId: 'demo-supplier',
        createdByCleaningRoutine: true, status: 'PresoInCarico', urgency: 'Normal', chargeToGuest: false,
        scheduledStart: booking.checkOutDate + 'T10:00:00Z', scheduledEnd: booking.checkOutDate + 'T12:00:00Z',
        createdAt: booking.createdAt, takenAt: day + 'T08:00:00Z', updatedAt: day + 'T08:00:00Z',
        history: [
          { status: 'Richiesto', actor: 'System', at: booking.createdAt },
          { status: 'PresoInCarico', actor: 'Supplier', at: day + 'T08:00:00Z' },
        ],
        availableActions: [], paymentMode: 'Manual', rentalContext: 'ShortRent',
      };
      if (path !== '/service-requests') return request;
      const items = params.bookingId === booking.id ? [request] : [];
      return { items, total: items.length, page: 1, pageSize: 50 };
    }
    case `/bookings/${booking.id}/timeline`: {
      const service = {
        serviceRequestId: cleaningId, serviceName: 'Pulizie', supplierName: 'Pulizie Aurora',
        scheduledStartUtc: booking.checkOutDate + 'T10:00:00Z', scheduledEndUtc: booking.checkOutDate + 'T12:00:00Z',
      };
      const taken = [
        { kind: 'Created', at: booking.createdAt, state: 'Done', data: { source: booking.source, actor: booking.source === 'Direct' ? 'Guest' : 'Host' } },
        { kind: 'Confirmed', at: booking.createdAt, state: 'Done', data: { actor: booking.source === 'Direct' ? 'System' : 'Host' } },
      ];
      if (direct.includes(booking)) return { bookingId: booking.id, events: taken };
      return {
        bookingId: booking.id,
        events: [
          ...taken,
          { kind: 'ServiceRequested', at: booking.createdAt, state: 'Done',
            data: { ...service, actor: 'Routine', routineId, routineName } },
          { kind: 'CheckInLinkSent', at: day + 'T07:00:00Z', state: 'Current',
            data: { actor: 'System', linkState: 'InProgress' } },
          { kind: 'ServiceAccepted', at: day + 'T08:00:00Z', state: 'Done', data: { ...service, actor: 'Supplier' } },
        ],
      };
    }
    case '/messages': return { items: [], totalCount: 0, page: 1, pageSize: 20 };
    case '/messages/unread': return { total: 0, byBooking: {} };
  }
}

function longReads(path: string, day: string): unknown {
  const lease = sampleLease(day);
  switch (path) {
    case '/properties': return [sampleFlat];
    case `/properties/${sampleFlat.id}`: return sampleFlat;
    case '/long-rent/properties': return [{
      ...sampleFlat, unit: null, ape: 'Identified', apeValid: true, apeClass: 'C', cadastralComplete: true,
      status: 'Rented', currentLease: { leaseId: lease.id, stage: 'Active', currentTermEndDate: lease.endDate, noticeOn: null, freeFrom: null },
      preparingLease: null, scheduledModeChange: null,
    } satisfies LongRentPropertyAggregate];
    case `/properties/${sampleFlat.id}/documents`: return [];
    case `/properties/${sampleFlat.id}/mode`: return { propertyId: sampleFlat.id, currentMode: 'Long', scheduledChange: null };
    case '/leases': return [lease];
    case `/leases/${lease.id}`: return {
      ...lease, securityDeposit: 1700, concordatoAssessment: null, hasSignedPdf: false, registration: null, events: [],
      parties: [{ id: 'demo-tenant', role: 'Tenant', firstName: 'Ada', lastName: 'Riva', fiscalCodeMasked: '************000X', contactEmailMasked: 'a***@example.test', isExtraEU: false }],
    } satisfies LeaseDetail;
  }
}

function preparationExamples(day: string): PreparationRow[] {
  const common = { orgId: 'DEMO-TEST-AGENCY', organizationName: 'Agenzia Demo', canAuthorizeManagedConsent: false, updatedAt: `${day}T08:30:00Z` };
  return [
    { ...common, id: 'TEST-1', batchId: 'TEST-A', propertyId: 'TEST-P1', propertyName: 'TEST — Appartamento Olmo',
      status: 'WaitingForLicense', accommodationId: 'TEST-ACC-1', supplierReference: null, errorCode: null },
    { ...common, id: 'TEST-2', batchId: 'TEST-B', propertyId: 'TEST-P2', propertyName: 'TEST — Appartamento Pino',
      status: 'WaitingForLicense', accommodationId: 'TEST-ACC-2', supplierReference: 'TEST-TICKET-01', errorCode: 'octorate_auth_failed',
      lastCheckedAt: `${day}T08:30:00Z`, lastFailedOperation: 'ReadAccommodation', lastUpstreamStatusCode: 403 },
    { ...common, id: 'TEST-3', batchId: 'TEST-B', propertyId: 'TEST-P3', propertyName: 'TEST — Appartamento Acero',
      status: 'WaitingForLicense', accommodationId: 'TEST-ACC-3', supplierReference: 'TEST-TICKET-01',
      errorCode: 'octorate_preparation_license_inactive', lastCheckedAt: `${day}T08:30:00Z`,
      accommodationVerifiedAt: `${day}T08:30:00Z`, verifiedLicenseTier: 'FREE', verifiedRoomsLimit: 0,
      inventoryRoomCount: 0, licenseBlockReason: 'FreeTier' },
    { ...common, id: 'TEST-4', batchId: 'TEST-B', propertyId: 'TEST-P4', propertyName: 'TEST — Appartamento Faggio',
      status: 'Ready', accommodationId: 'TEST-ACC-4', supplierReference: 'TEST-TICKET-01', errorCode: null },
  ];
}

export function readGuidedFixture(path: string, persona: ExtendedDemoProfile, day: string, params: Record<string, string> = {}): unknown {
  const staff = persona === 'admin' || persona === 'triple';
  if (path === '/public/features') {
    return {
      ...(persona === 'short-stay' || persona === 'dual' ? { routines: true, bookingFlowAgreedTimes: true, guestPortal: true, ...DEMO_AGENT_FLAGS } : {}),
      ...(staff ? { agentObservability: true } : {}),
    };
  }
  if (path === '/users/me') return buildDemoProfile(persona);
  if (path === '/onboarding/status') return { activated: true, roleChosen: true, orgProvisioned: true, consentsAccepted: true,
    propertyCreated: true, sitePublished: true, firstBookingTaken: true, steps: [] };
  if (staff && path === '/admin/octorate-preparation') return preparationExamples(day);
  if (staff && path.startsWith('/admin/agents/')) return readAgentHealthDemo(path, day, params);
  if (persona === 'dual' && path === '/properties') {
    if (params.mode === 'long') return [sampleFlat];
    if (params.mode === 'short') return [sampleVilla];
    return [sampleVilla, sampleFlat];
  }
  if (persona === 'short-stay' || persona === 'dual') {
    const data = shortReads(path, day, params);
    if (data !== undefined) return data;
  }
  if (persona === 'long-term' || persona === 'dual') return longReads(path, day);
}

function bodyOf(data: unknown): Record<string, unknown> {
  if (typeof data !== 'string') return {};
  try {
    const body: unknown = JSON.parse(data);
    return typeof body === 'object' && body !== null ? body as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

/** The jobs of the agents, the limits they keep to and the offer to a guest can be tried from the words to the result: only there the demo takes a write, and keeps it in the page. */
function answerInThePage(config: InternalAxiosRequestConfig, method: string, path: string) {
  const persona = getDemoProfileKey();
  if (persona !== 'short-stay' && persona !== 'dual') return null;
  const request = { method, path, params: config.params ?? {}, body: bodyOf(config.data) };
  return answerDemoAgents(request, todayInRome()) ?? answerDemoRevenueStrategy(request) ?? answerDemoOffer(request, todayInRome());
}

export const guidedDemoAdapter: AxiosAdapter = async (config) => {
  const method = config.method?.toLowerCase() ?? 'get';
  const read = method === 'get';
  const path = (config.url ?? '').split('?')[0];
  const kept = answerInThePage(config, method, path);
  const data = kept ? kept.data : read ? readGuidedFixture(path, getDemoProfileKey(), todayInRome(), config.params) : undefined;
  const status = kept?.status ?? (data !== undefined ? 200 : read ? 404 : 405);
  if (status >= 400) {
    throw new AxiosError('Unavailable in the guided demo', 'ERR_BAD_REQUEST', config, undefined, {
      status, statusText: 'Unavailable in the guided demo', headers: {}, data: data ?? {}, config,
    });
  }
  return { data, status, statusText: 'OK', headers: {}, config };
};
