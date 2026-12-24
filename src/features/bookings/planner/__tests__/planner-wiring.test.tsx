import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import type { Booking } from '@/types';
import type { HostCalendarResponse } from '@/types/host-calendar.types';
import { TimelineSection } from '../../components/timeline-section';
import { BookingDrawerContent } from '../../booking-drawer';
import { PlannerDrawerPhoneActions, PlannerDrawerSteps } from '../planner-drawer';
import { setPlannerOrder, usePlannerOrder } from '../planner-order';
import { stubViewportWidth } from '@/test/viewport';

const CALENDAR: HostCalendarResponse = {
  timezone: 'Europe/Rome', utcOffsetMinutes: 120, today: '2026-09-12', from: '2026-09-10', to: '2026-09-16', propertiesTotal: 2,
  properties: [
    { id: 'p1', name: 'Casa Lago', city: 'Como', rentalMode: 'Short', status: 'Active', minNights: 1, baseRateCents: 10000, weekendSurchargePercent: 0, cleaningFeeCents: 0, groupId: 'g1', shortCode: 'LG1' },
    { id: 'p2', name: 'Casa Centro', city: 'Como', rentalMode: 'Short', status: 'Active', minNights: 1, baseRateCents: 10000, weekendSurchargePercent: 0, cleaningFeeCents: 0 },
  ],
  groups: [{ id: 'g1', name: 'Lago', color: '#2f855a', sortOrder: 1, propertyCount: 1 }],
  items: [{ type: 'Booking', id: 'b-1', propertyId: 'p1', from: '2026-09-12', to: '2026-09-14', status: 'Confirmed', guestName: 'Giulia Test', channel: 'Direct' }],
};

const BOOKING = {
  id: 'b-1', bookingCode: 'CZ-TEST-1', propertyId: 'p1', propertyName: 'Casa Lago', propertyShortCode: 'LG1', checkInDate: '2026-09-12', checkOutDate: '2026-09-14',
  numberOfGuests: 2, status: 'Confirmed', source: 'Airbnb', origin: 'Portal', originChannel: 'Airbnb', externalCode: 'HMTEST123', paymentState: 'Partial',
  guest: { firstName: 'Giulia', lastName: 'Test', email: 'giulia@example.com' },
  canEdit: { allowed: true }, changeOptions: { canChangeDates: true },
} as unknown as Booking;

vi.mock('@/queries/use-host-calendar', () => ({ useHostCalendar: () => ({ data: CALENDAR, isError: false, error: null, refetch: vi.fn(), isPlaceholderData: false }) }));
const JOURNEY = vi.hoisted(() => ({ value: undefined as unknown }));
vi.mock('@/queries/use-stay-journey', () => ({
  useStayTasks: () => ({ data: { counts: { all: 3 } } }),
  useStayJourney: () => ({ data: JOURNEY.value }),
}));
const OPEN_DETAIL = vi.hoisted(() => ({ spy: null as null | ((kind: string, id: string) => boolean) }));
vi.mock('@/components/shared/detail-drawer/use-detail-drawer', () => ({ useDetailDrawer: () => ({ open: (kind: string, id: string) => OPEN_DETAIL.spy?.(kind, id) ?? true }) }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
const BOOKING_OVERRIDE = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/queries/use-bookings', () => ({ useBooking: () => ({ data: { ...BOOKING, ...BOOKING_OVERRIDE.value }, isLoading: false, isError: false }) }));
vi.mock('@/queries/use-properties', () => ({
  useProperties: () => ({ data: [] }),
  useProperty: () => ({ data: { id: 'p1', checkInFrom: '15:00:00', checkOutBy: '10:00:00' } }),
}));
const MONEY = vi.hoisted(() => ({ currency: 'EUR', total: 500, collected: 200, toCollect: 300, toCollectFromGuest: 100, toCollectFromChannel: 200, collector: 'Host', channelCommission: null, expectedPayout: { amount: 450, expectedOn: null, source: 'Channel' }, lines: [] }));
const MONEY_OVERRIDE = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/queries/use-booking-workspace', () => ({
  useBookingMoney: () => ({ data: { ...MONEY, ...MONEY_OVERRIDE.value } }),
}));
vi.mock('@/queries/use-booking-messages', () => ({ useUnreadMessagesByBooking: () => ({ data: new Map([['b-1', 2]]) }) }));
vi.mock('../../workspace/move-booking-dialog', () => ({ MoveBookingDialog: ({ open }: { open: boolean }) => (open ? <div data-testid="move-dialog" /> : null) }));

function OrderProbe({ onOrder }: { onOrder: (ids: readonly string[]) => void }) {
  onOrder(usePlannerOrder());
  return null;
}

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.search}</output>;
}

function wrap(children: ReactNode, flags: Partial<typeof DEFAULT_FEATURE_FLAGS>, search = '') {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={[`/app/short-rent/calendar${search}`]}>
          {children}
          <Where />
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('it');
});
afterEach(() => {
  cleanup();
  BOOKING_OVERRIDE.value = {};
  MONEY_OVERRIDE.value = {};
  JOURNEY.value = undefined;
});

function wideScreen() {
  const shared = window.matchMedia;
  window.matchMedia = ((query: string) => ({ matches: true, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
  return () => { window.matchMedia = shared; };
}

describe('TimelineSection with PlannerCompact', () => {
  let restore: (() => void) | null = null;
  afterEach(() => {
    restore?.();
    restore = null;
  });

  it('keeps the calendar as today with the flag off', () => {
    wrap(<TimelineSection start="2026-09-10" zoom={7} propertyId="" focusId="" />, {});
    expect(screen.queryByTestId('planner-bar')).not.toBeInTheDocument();
    expect(screen.getByTestId('host-timeline')).not.toHaveAttribute('data-planner');
  });

  it('draws the bar and the groups, and keeps the quick filter and the group in the address', () => {
    restore = wideScreen();
    wrap(<TimelineSection start="2026-09-10" zoom={7} propertyId="" focusId="" />, { plannerCompact: true, stayJourney: true });
    expect(screen.getByTestId('host-timeline')).toHaveAttribute('data-planner');
    expect(screen.getByTestId('planner-alerts')).toHaveTextContent('Avvisi 3');
    expect(screen.getByTestId('planner-quick-arrivals')).toHaveTextContent('Arrivi oggi1');
    fireEvent.click(screen.getByTestId('planner-quick-arrivals'));
    expect(screen.getByTestId('where')).toHaveTextContent('quick=arrivals');
    fireEvent.click(screen.getByTestId('planner-filters-open'));
    fireEvent.change(screen.getByTestId('planner-group-filter'), { target: { value: 'g1' } });
    expect(screen.getByTestId('where')).toHaveTextContent('group=g1');
    expect(screen.queryByText('Casa Centro')).not.toBeInTheDocument();
  });

  it('names payments as collections and explains them, with cleaning and the cut edge, in the legend', () => {
    restore = wideScreen();
    wrap(<TimelineSection start="2026-09-10" zoom={7} propertyId="" focusId="" />, { plannerCompact: true });
    const legend = screen.getByTestId('calendar-legend-list');
    for (const text of ['Confermata', 'Blocco manuale / Proprietario', 'Pagata', 'Incassata in parte', 'Da incassare', 'Pulizie', 'Continua fuori dalla finestra']) {
      expect(legend).toHaveTextContent(text);
    }
  });

  it('keeps the old legend with the flag off', () => {
    wrap(<TimelineSection start="2026-09-10" zoom={7} propertyId="" focusId="" />, {});
    expect(screen.getByTestId('calendar-legend-list')).toHaveTextContent('Prenotazione confermata');
    expect(screen.getByTestId('calendar-legend-list')).not.toHaveTextContent('Incassata in parte');
  });

  it('keeps the states in one row on a phone, with the rest in a sheet from the bottom', async () => {
    wrap(<TimelineSection start="2026-09-10" zoom={7} propertyId="" focusId="" />, { plannerCompact: true, stayJourney: true });
    const bar = screen.getByTestId('planner-bar');
    for (const pill of ['planner-quick-arrivals', 'planner-quick-departures', 'planner-alerts', 'planner-filters-open']) expect(within(bar).getByTestId(pill)).toBeInTheDocument();
    expect(within(bar).queryByTestId('planner-search')).not.toBeInTheDocument();
    expect(screen.queryByTestId('planner-fullscreen')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('planner-filters-open'));
    fireEvent.click(within(await screen.findByTestId('planner-filters-sheet')).getByTestId('planner-quick-arrivals'));
    expect(screen.getByTestId('where')).toHaveTextContent('quick=arrivals');
    fireEvent.click(screen.getByTestId('planner-filters-reset'));
    expect(screen.getByTestId('where')).not.toHaveTextContent('quick=');
  });

  it('shares the order of the bookings it draws with the panel', () => {
    restore = wideScreen();
    const seen: string[][] = [];
    OPEN_DETAIL.spy = null;
    wrap(<><TimelineSection start="2026-09-10" zoom={7} propertyId="" focusId="" /><OrderProbe onOrder={(ids) => seen.push([...ids])} /></>, { plannerCompact: true });
    expect(seen.at(-1)).toEqual(['b-1']);
    cleanup();
    render(<OrderProbe onOrder={(ids) => seen.push([...ids])} />);
    expect(seen.at(-1)).toEqual([]);
  });

  it('hides the alerts without the stay journey', () => {
    wrap(<TimelineSection start="2026-09-10" zoom={7} propertyId="" focusId="" />, { plannerCompact: true });
    expect(screen.queryByTestId('planner-alerts')).not.toBeInTheDocument();
  });
});

describe('Booking drawer with PlannerCompact', () => {
  it('shows one amount to collect split between guest and channel, and moves only after the dialog', () => {
    const restore = wideScreen();
    wrap(<BookingDrawerContent id="b-1" />, { plannerCompact: true });
    const money = screen.getByTestId('planner-drawer-money');
    expect(money).toHaveTextContent('Da incassare');
    expect(money).toHaveTextContent(/Totale dovuto\s*500,00\s€/);
    expect(money).toHaveTextContent(/Incassato\s*200,00\s€/);
    expect(money).toHaveTextContent(/dall'ospite\s*100,00\s€/);
    expect(money).toHaveTextContent(/dal canale · Airbnb\s*200,00\s€/);
    expect(screen.getByTestId('planner-drawer-payout')).toHaveTextContent('Accredito atteso dal canale 450,00 €.');
    expect(screen.getByText('HMTEST123')).toBeInTheDocument();
    expect(screen.getByTestId('planner-drawer-copy-code')).toHaveAccessibleName(/codice/i);
    // The way to the page is in the head of the panel, and the amounts are only in the balance.
    expect(screen.queryByRole('link', { name: /apri.*scheda/i })).not.toBeInTheDocument();
    expect(screen.getAllByText(/Da incassare/)).toHaveLength(1);
    expect(screen.queryByTestId('move-dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('planner-drawer-move'));
    expect(screen.getByTestId('move-dialog')).toBeInTheDocument();
    restore();
  });

  it('says what is left to collect: the tourist tax on arrival and the channel after check-out, and the language of the guest', () => {
    const restore = wideScreen();
    BOOKING_OVERRIDE.value = { checkInDate: '2099-09-12', checkOutDate: '2099-09-14', guestLanguage: { language: 'en', source: 'CheckIn' }, guest: { firstName: 'Giulia', lastName: 'Test', country: 'SE' } };
    MONEY_OVERRIDE.value = {
      toCollectFromGuest: 15, lines: [{ kind: 'TouristTax', label: 'Tassa', amount: 15, payer: 'Guest' }], expectedPayout: { amount: 450, expectedOn: '2099-09-15', source: 'Channel' },
    };
    wrap(<BookingDrawerContent id="b-1" />, { plannerCompact: true });
    expect(screen.getByTestId('planner-drawer-money')).toHaveTextContent(/dall'ospite · tassa di soggiorno all'arrivo\s*15,00\s€/);
    expect(screen.getByTestId('planner-drawer-money')).toHaveTextContent(/dal canale · Airbnb dopo il check-out\s*200,00\s€/);
    expect(screen.getByTestId('planner-drawer-guest')).toHaveTextContent('Svezia·lingua EN');
    restore();
  });

  it('puts «Sposta» in the «…» menu on a phone when the stay moves to another unit', () => {
    stubViewportWidth(390);
    try {
      wrap(<PlannerDrawerPhoneActions id="b-1" />, { plannerCompact: true, plannerDragMove: true });
      expect(screen.queryByRole('button', { name: 'Sposta' })).not.toBeInTheDocument();
      expect(screen.getByTestId('planner-drawer-more')).toHaveAccessibleName('Altre azioni');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps the contacts of the guest, the initials and the unread messages', () => {
    const restore = wideScreen();
    wrap(<BookingDrawerContent id="b-1" />, { plannerCompact: true });
    const drawer = screen.getByTestId('planner-booking-drawer');
    expect(drawer.querySelector('[data-monogram]')).toHaveTextContent('GT');
    expect(screen.getByRole('link', { name: 'giulia@example.com' })).toHaveAttribute('href', 'mailto:giulia@example.com');
    expect(screen.getByTestId('planner-drawer-unread')).toHaveTextContent('2');
    restore();
  });

  it('tells the stay: times of arrival and departure and, with the stay journey, check-in, Alloggiati and cleaning', () => {
    BOOKING_OVERRIDE.value = { expectedArrivalTime: '17:30', guest: { firstName: 'Giulia', lastName: 'Test', email: 'giulia@example.com', country: 'SE' } };
    JOURNEY.value = {
      bookingId: 'b-1', arrivalBlocked: false, blockedReason: null, blockedThresholdHours: 48, nextAction: null, pendingDecisions: 0,
      steps: [
        { key: 'checkin', label: 'Check-in online', state: 'GuestTurn', actor: 'Guest', dueAt: null, text: '1 di 2 ospiti registrati', task: 'checkin' },
        { key: 'alloggiati', label: 'Alloggiati', state: 'YourTurn', actor: 'Host', dueAt: null, text: 'da inviare', task: 'alloggiati' },
        { key: 'cleaning', label: 'Pulizie', state: 'NotRequired', actor: null, dueAt: null, text: '', task: null },
      ],
    };
    wrap(<BookingDrawerContent id="b-1" />, { plannerCompact: true, stayJourney: true });
    expect(screen.getByTestId('planner-drawer-arrival')).toHaveTextContent('dalle 15:00 · previsto 17:30');
    expect(screen.getByTestId('planner-drawer-departure')).toHaveTextContent('entro le 10:00');
    expect(screen.getByTestId('planner-drawer-step-checkin')).toHaveTextContent("Check-in online: 1 di 2 ospiti registrati");
    expect(screen.getByTestId('planner-drawer-step-alloggiati')).toHaveTextContent('tocca a te');
    expect(screen.queryByTestId('planner-drawer-step-cleaning')).not.toBeInTheDocument();
    expect(screen.getByTestId('planner-drawer-guest')).toHaveTextContent('Svezia');
  });

  it('keeps the request that waits for the host as the next step', () => {
    BOOKING_OVERRIDE.value = { status: 'Pending', onSiteRequestState: 'AwaitingHostApproval' };
    wrap(<BookingDrawerContent id="b-1" />, { plannerCompact: true });
    expect(screen.getByTestId('booking-drawer-next')).toHaveTextContent('Rispondi alla richiesta');
  });

  it('goes to the booking before or after, and shows no arrows when the planner has drawn none', () => {
    const open = vi.fn(() => true);
    OPEN_DETAIL.spy = open;
    setPlannerOrder(['b-0', 'b-1', 'b-2']);
    wrap(<PlannerDrawerSteps id="b-1" />, { plannerCompact: true });
    fireEvent.click(screen.getByTestId('planner-drawer-next'));
    expect(open).toHaveBeenLastCalledWith('booking', 'b-2');
    fireEvent.click(screen.getByTestId('planner-drawer-previous'));
    expect(open).toHaveBeenLastCalledWith('booking', 'b-0');
    cleanup();
    setPlannerOrder(['b-1', 'b-2']);
    wrap(<PlannerDrawerSteps id="b-1" />, { plannerCompact: true });
    expect(screen.getByTestId('planner-drawer-previous')).toBeDisabled();
    cleanup();
    setPlannerOrder([]);
    wrap(<PlannerDrawerSteps id="b-1" />, { plannerCompact: true });
    expect(screen.queryByTestId('planner-drawer-steps')).not.toBeInTheDocument();
    OPEN_DETAIL.spy = null;
  });

  it('keeps the old drawer with the flag off', () => {
    wrap(<BookingDrawerContent id="b-1" />, {});
    expect(screen.getByTestId('booking-drawer')).toBeInTheDocument();
    expect(screen.queryByTestId('planner-booking-drawer')).not.toBeInTheDocument();
  });
});
