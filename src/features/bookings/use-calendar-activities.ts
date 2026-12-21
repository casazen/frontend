import { useQuery } from '@tanstack/react-query';
import { useContext, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { ApiClient } from '@/api/client';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { supplierOrderState } from '@/features/guest-portal/guest-supplier-order-copy';
import { interventionPath } from '@/features/service-requests/interventions/paths';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getServiceCategoryLabel, getServiceRequestStatusLabel } from '@/lib/i18n-labels';
import { ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';
import { addDays, romeDateOf } from '@/lib/stay-dates';
import { useDashboardToday } from '@/queries/use-dashboard';
import type { DashboardToday } from '@/types/dashboard.types';
import type { ServiceRequest, ServiceRequestListResponse } from '@/types/service-request';

export interface CalendarActivity {
  id: string;
  kind: 'cleaning' | 'maintenance' | 'guest' | 'identity' | 'payment' | 'alloggiati' | 'approval';
  propertyId: string;
  propertyName: string;
  date: string;
  startTime: string | null;
  endTime: string | null;
  title: string;
  status: string;
  href: string;
  bookingId?: string | null;
  supplierName?: string | null;
  /** The code of the work of the Cruscotto («Su cosa lavorare») the activity stands for. */
  workAction?: string;
}

interface CalendarRange {
  from: string;
  to: string;
  propertyIds?: readonly string[];
  properties?: readonly { id: string; timezone?: string | null; name?: string | null }[];
}

interface GuestOrder {
  id: string;
  bookingId: string;
  propertyId: string;
  propertyName: string;
  supplierName: string;
  serviceName: string;
  requestedFor: string;
  scheduledEndUtc?: string | null;
  state: string;
}

const maintenance = new Set(['maintenance', 'electrical', 'plumbing', 'gardening']);
const booked = new Set(['Accepted', 'Completed', 'Disputed', 'Resolved', 'Released']);

export async function loadCalendarRequests(range: { from: string; to: string }, signal: AbortSignal) {
  const rows = new Map<string, ServiceRequest>();
  for (let page = 1; ; page++) {
    const result = await ApiClient.get<ServiceRequestListResponse>('/service-requests', { ...range, page, pageSize: 100 }, { signal });
    for (const request of result.items) rows.set(request.id, request);
    if (!result.items.length || page * result.pageSize >= result.total) return [...rows.values()];
  }
}

export function calendarActivities(
  range: CalendarRange, requests: readonly ServiceRequest[], orders: readonly GuestOrder[], t: TFunction, language: string,
): CalendarActivity[] {
  const homes = new Map(range.properties?.map(home => [home.id, home]));
  const ids = new Set(range.propertyIds);
  const clocks = new Map<string, Intl.DateTimeFormat>();
  function local(value: string, zone: string) {
    if (!clocks.has(zone)) {
      clocks.set(zone, new Intl.DateTimeFormat('sv-SE', {
        timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
      }));
    }
    return clocks.get(zone)!.format(new Date(value));
  }

  const events: CalendarActivity[] = [];
  function add(row: Omit<CalendarActivity, 'date' | 'startTime' | 'endTime'>, start: string, end?: string | null) {
    const home = homes.get(row.propertyId);
    if ((ids.size && !ids.has(row.propertyId)) || (range.properties && !home) || !Number.isFinite(Date.parse(start))) return;
    const zone = home?.timezone || 'Europe/Rome';
    const [date, startTime] = local(start, zone).split(' ');
    if (date < range.from || date > range.to) return;
    const endTime = end && Date.parse(end) > Date.parse(start) ? local(end, zone).split(' ')[1] : null;
    events.push({ ...row, date, startTime, endTime, propertyName: home?.name || row.propertyName });
  }

  for (const request of requests) {
    // A request without a property has no place in a property's calendar.
    if (!request.scheduledStart || !request.propertyId || request.status === 'Annullato' || request.status === 'Rifiutato') continue;
    if (request.category !== 'cleaning' && !maintenance.has(request.category)) continue;
    add({
      id: request.id, kind: request.category === 'cleaning' ? 'cleaning' : 'maintenance',
      propertyId: request.propertyId, propertyName: request.propertyName ?? '', bookingId: request.bookingId,
      supplierName: request.supplierName, title: request.serviceName?.trim() || getServiceCategoryLabel(request.category, t),
      status: getServiceRequestStatusLabel(request.status, t), href: interventionPath(request.id),
    }, request.scheduledStart, request.scheduledEnd);
  }

  for (const order of orders) {
    if (!booked.has(order.state)) continue;
    const params = new URLSearchParams({ propertyId: order.propertyId, step: 'suppliers' });
    add({
      id: 'guest-' + order.id, kind: 'guest', propertyId: order.propertyId, propertyName: order.propertyName,
      supplierName: order.supplierName, bookingId: order.bookingId, title: order.serviceName,
      status: supplierOrderState(order.state, language),
      href: '/app/short-rent/settings/guest-portal?' + params + '#guest-order-' + encodeURIComponent(order.id),
    }, order.requestedFor, order.scheduledEndUtc);
  }

  return events.sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '').localeCompare(b.startTime ?? '') || a.id.localeCompare(b.id));
}

const WORK_KINDS: Readonly<Record<string, CalendarActivity['kind']>> = {
  CompleteGuestCheckIn: 'identity',
  ReviewFailedPayment: 'payment',
  SendAlloggiati: 'alloggiati',
  ResolveAlloggiatiFailure: 'alloggiati',
  RespondToRequest: 'approval',
};

/**
 * The work of the Cruscotto that belongs to a booking, on the day it is due (what is overdue on the first day shown): the same list
 * «Su cosa lavorare» reads, so the Planner and the week of the Cruscotto show the same icons. Interventions already come as their own activities.
 */
export function workActivities(range: CalendarRange, today: DashboardToday, t: TFunction): CalendarActivity[] {
  const homes = new Map(range.properties?.map(home => [home.id, home]));
  const ids = new Set(range.propertyIds);
  const approvals = new Map(today.approvals.items.map(approval => [approval.bookingId, approval]));
  return today.todo.items.flatMap((item): CalendarActivity[] => {
    const kind = WORK_KINDS[item.action];
    if (!kind || !item.bookingId || !item.propertyId) return [];
    if ((ids.size && !ids.has(item.propertyId)) || (range.properties && !homes.has(item.propertyId))) return [];
    const due = item.action === 'RespondToRequest' ? approvals.get(item.bookingId)?.respondBy ?? item.dueAt : item.dueAt;
    const day = romeDateOf(due) || today.today;
    const date = day < range.from ? range.from : day;
    if (date > range.to) return [];
    return [{
      id: `work-${item.action}-${item.bookingId}`, kind, workAction: item.action, propertyId: item.propertyId,
      propertyName: homes.get(item.propertyId)?.name || item.propertyName || '', date, startTime: null, endTime: null,
      title: t(`dashboard.todo.${item.action}.title`, { label: item.label }), status: t(`calendarAgenda.${kind}`),
      href: `/app/short-rent/bookings/${item.bookingId}`, bookingId: item.bookingId,
    }];
  });
}

export function useCalendarActivities({ from, to, propertyIds, properties }: CalendarRange) {
  const { t, i18n } = useTranslation();
  const workspace = useContext(WorkspaceContext);
  const { flags } = useFeatureFlags();
  // Both list endpoints bound the interval by Rome days. Filter the adjacent days back out on each property's clock.
  const range = { from: addDays(from, -1), to: addDays(to, 1) };
  const enabled = !!(range.from && range.to && from <= to && workspace?.hasPermission('short-rent', 'property.read'));
  const guestEnabled = enabled && flags.guestPortal && flags.guestPortalSupplierServices &&
    ['guestportal.manage', 'property.write', ORG_BILLING_ADMIN_PERMISSION].every(key => workspace?.hasPermission('short-rent', key));
  const workEnabled = enabled && flags.dashboardPlanner && !!workspace?.hasPermission('short-rent', 'booking.read');
  const work = useDashboardToday(workEnabled);
  const requests = useQuery({
    queryKey: ['service-requests', 'calendar', range],
    queryFn: ({ signal }) => loadCalendarRequests(range, signal),
    enabled, retry: false, refetchInterval: 60_000,
  });
  const guests = useQuery({
    queryKey: ['guest-supplier-operations', 'calendar', range],
    queryFn: ({ signal }) => ApiClient.get<GuestOrder[]>('/guest-supplier-orders/calendar', range, { signal }),
    enabled: guestEnabled, retry: false, refetchInterval: 60_000,
  });
  const activities = useMemo(() => {
    const range = { from, to, propertyIds, properties };
    const listed = calendarActivities(range, enabled ? requests.data ?? [] : [], guestEnabled ? guests.data ?? [] : [], t, i18n.language);
    return workEnabled && work.data ? [...listed, ...workActivities(range, work.data, t)] : listed;
  }, [from, to, propertyIds, properties, enabled, requests.data, guestEnabled, guests.data, workEnabled, work.data, t, i18n.language]);
  return {
    activities,
    isLoading: (enabled && requests.isLoading) || (guestEnabled && guests.isLoading),
    isError: (enabled && requests.isError) || (guestEnabled && guests.isError),
    refetch: () => {
      if (enabled) void requests.refetch();
      if (guestEnabled) void guests.refetch();
    },
  };
}
