import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@/i18n/config';
import type { HostCalendarGroup, HostCalendarProperty, HostCalendarResponse } from '@/types/host-calendar.types';
import { buildTimelineRows } from '../../lib/host-timeline';
import { HostTimeline } from '../../components/host-timeline';
import { halfDayPlacement, matchesQuick, plannerBookingOrder, plannerSections, quickCounts, type PlannerView } from '../planner-model';
import { neighboursOf } from '../planner-order';
import type { StayTask } from '@/types/stay-journey.types';
import { PlannerBar } from '../planner-bar';

const TODAY = '2026-09-12';
const START = '2026-09-10';
const DAYS = ['2026-09-10', '2026-09-11', '2026-09-12', '2026-09-13', '2026-09-14', '2026-09-15', '2026-09-16'];
const GROUPS: HostCalendarGroup[] = [
  { id: 'g-lake', name: 'Lago', color: '#2f855a', sortOrder: 2, propertyCount: 1 },
  { id: 'g-city', name: 'Centro', color: '#2b6cb0', sortOrder: 1, propertyCount: 1 },
];

const property = (id: string, changes: Partial<HostCalendarProperty> = {}): HostCalendarProperty => ({
  id, name: `Casa ${id}`, city: 'Como', rentalMode: 'Short', status: 'Active', minNights: 1, baseRateCents: 10000, weekendSurchargePercent: 0, cleaningFeeCents: 0, ...changes,
});

function calendar(): HostCalendarResponse {
  return {
    timezone: 'Europe/Rome', utcOffsetMinutes: 120, today: TODAY, from: START, to: '2026-09-16', propertiesTotal: 3,
    properties: [
      property('p1', { groupId: 'g-lake', shortCode: 'LG1', plannerName: 'Lago 1', currency: 'EUR' }),
      property('p2', { groupId: 'g-city', shortCode: 'CT1', currency: 'CHF' }),
      property('p3'),
    ],
    groups: GROUPS,
    items: [
      { type: 'Booking', id: 'b-1', propertyId: 'p1', from: '2026-09-12', to: '2026-09-14', status: 'Confirmed', guestName: 'Giulia Test', channel: 'Direct', numberOfGuests: 2, paymentState: 'Partial', arrivalBlocked: true },
      { type: 'Booking', id: 'b-2', propertyId: 'p2', from: '2026-09-10', to: '2026-09-12', status: 'CheckedIn', guestName: 'Marco Prova', channel: 'Airbnb', numberOfGuests: 1, paymentState: 'Paid' },
      { type: 'Block', id: 'k-1', propertyId: 'p3', from: '2026-09-13', to: '2026-09-15', reason: 'Owner' },
      { type: 'Block', id: 'k-2', propertyId: 'p3', from: '2026-09-10', to: '2026-09-12', reason: 'Maintenance' },
    ],
  };
}

function view(changes: Partial<PlannerView> = {}): PlannerView {
  return { density: 'comfortable', groups: GROUPS, collapsed: new Set(), onToggleGroup: vi.fn(), quick: null, today: TODAY, ...changes };
}

function renderTimeline(planner: PlannerView) {
  return render(
    <MemoryRouter>
      <HostTimeline planner={planner} rows={buildTimelineRows(calendar(), START, 7, TODAY)} days={DAYS} today={TODAY} focusId="" busy={false} onOpen={vi.fn()} />
    </MemoryRouter>,
  );
}

afterEach(cleanup);

describe('planner model', () => {
  it('starts a stay in the afternoon and ends it in the morning, keeping a cut edge on the border', () => {
    const inside = halfDayPlacement({ index: 2, length: 2, clippedStart: false, clippedEnd: false }, 7);
    expect(inside.left).toBeGreaterThan(2.5);
    expect(inside.left + inside.width).toBeLessThan(4.5);
    expect(halfDayPlacement({ index: 0, length: 2, clippedStart: true, clippedEnd: false }, 7).left).toBe(0);
    const cut = halfDayPlacement({ index: 5, length: 2, clippedStart: false, clippedEnd: true }, 7);
    expect(cut.left + cut.width).toBeCloseTo(7);
  });

  it('orders the groups, leaves the properties without a group last and lists their currencies', () => {
    const sections = plannerSections(buildTimelineRows(calendar(), START, 7, TODAY), GROUPS);
    expect(sections.map((section) => section.group?.name ?? null)).toEqual(['Centro', 'Lago', null]);
    expect(sections[0].currencies).toEqual(['CHF']);
  });

  it('names the city a group shares, or its country when the cities differ', () => {
    const data = calendar();
    const [first] = data.properties;
    const alps = (cities: string[], country = 'CH') => ({
      ...data, items: [], properties: cities.map((city, index) => ({ ...first, id: `alp-${index}`, city, country, groupId: 'g-city' })),
    });
    const placeOf = (response: typeof data, language?: string) => plannerSections(buildTimelineRows(response, START, 7, TODAY), GROUPS, language)[0].place;
    expect(placeOf(alps(['Zuoz', 'Zuoz']))).toBe('Zuoz');
    expect(placeOf(alps(['Zuoz', 'Sils']))).toBe('Svizzera');
    expect(placeOf(alps(['Zuoz', 'Sils']), 'en')).toBe('Switzerland');
    expect(placeOf(alps(['Zuoz', 'Sils'], ''))).toBe('');
  });

  it('counts the arrivals and departures of today and dims the rest', () => {
    const items = calendar().items;
    expect(quickCounts(items, TODAY)).toEqual({ arrivals: 1, departures: 1 });
    expect(matchesQuick(items[0], 'arrivals', TODAY)).toBe(true);
    expect(matchesQuick(items[1], 'arrivals', TODAY)).toBe(false);
  });
});

describe('HostTimeline as a planner', () => {
  it('shows each group with its count, the short code and the planner name', () => {
    renderTimeline(view());
    const lake = screen.getByTestId('planner-group-g-lake');
    expect(lake).toHaveAttribute('aria-expanded', 'true');
    expect(lake).toHaveTextContent('Lago');
    expect(lake).toHaveTextContent('1 unità');
    expect(screen.getByText('Unità (3)')).toBeInTheDocument();
    expect(screen.getAllByTestId('planner-short-code').map((node) => node.textContent)).toEqual(expect.arrayContaining(['LG1', 'CT1']));
    expect(screen.getByText('Lago 1')).toBeInTheDocument();
  });

  it('hides the rows of a collapsed group and toggles it from its header', () => {
    const onToggleGroup = vi.fn();
    renderTimeline(view({ collapsed: new Set(['g-lake']), onToggleGroup }));
    expect(screen.getByTestId('planner-group-g-lake')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Lago 1')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('planner-group-g-lake'));
    expect(onToggleGroup).toHaveBeenCalledWith('g-lake');
  });

  it('marks a blocked arrival with a lock that has a text, and says guests and payment', () => {
    renderTimeline(view());
    expect(screen.getByTestId('planner-bar-lock')).toHaveAccessibleName('Arrivo bloccato');
    const bar = screen.getByRole('button', { name: /Giulia Test/ });
    expect(bar.getAttribute('aria-label')).toMatch(/2 ospiti.*Incassata in parte.*Arrivo bloccato/);
  });

  it('dims the stays that are not arrivals of today when that filter is on', () => {
    const { container } = renderTimeline(view({ quick: 'arrivals' }));
    const dimmed = Array.from(container.querySelectorAll('[data-dimmed]')).filter((node) => within(node as HTMLElement).queryByRole('button', { name: /Marco Prova|Giulia Test/ }));
    expect(dimmed).toHaveLength(1);
    expect(within(dimmed[0] as HTMLElement).getByRole('button')).toHaveAccessibleName(/Marco Prova/);
  });

  it('draws the stay of the owner with the house and a manual block without it', () => {
    const { container } = renderTimeline(view());
    expect(container.querySelector('[data-item-id="k-1"]')).toHaveAttribute('data-owner');
    expect(container.querySelector('[data-item-id="k-1"] svg')).toHaveClass('lucide-house');
    expect(container.querySelector('[data-item-id="k-2"]')).not.toHaveAttribute('data-owner');
    expect(container.querySelector('[data-item-id="k-2"] svg')).not.toHaveClass('lucide-house');
  });

  it('orders the bookings as drawn, leaving out a collapsed group, and finds the neighbours of one', () => {
    const rows = buildTimelineRows(calendar(), START, 7, TODAY);
    expect(plannerBookingOrder(rows, GROUPS, new Set())).toEqual(['b-2', 'b-1']);
    expect(plannerBookingOrder(rows, GROUPS, new Set(['g-city']))).toEqual(['b-1']);
    expect(neighboursOf(['b-2', 'b-1'], 'b-2')).toEqual({ previous: null, next: 'b-1' });
    expect(neighboursOf(['b-2', 'b-1'], 'b-1')).toEqual({ previous: 'b-2', next: null });
    expect(neighboursOf(['b-2'], 'b-9')).toEqual({ previous: null, next: null });
  });
});

function renderBar(changes: Partial<Parameters<typeof PlannerBar>[0]> = {}) {
  const props: Parameters<typeof PlannerBar>[0] = {
    groups: GROUPS, groupId: '', onGroupChange: vi.fn(), propertyCount: 3, quick: null, quickCounts: { arrivals: 1, departures: 2 },
    onQuickChange: vi.fn(), alerts: 4, period: { from: START, to: '2026-09-16' }, density: 'comfortable', onDensityChange: vi.fn(),
    densityChoice: true, fullscreen: false, onToggleFullscreen: vi.fn(), onPickBooking: vi.fn(), ...changes,
  };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter><PlannerBar {...props} /></MemoryRouter>
    </QueryClientProvider>,
  );
  return props;
}

describe('PlannerBar', () => {
  it('filters arrivals and departures of today and links the alerts of the period shown', () => {
    const props = renderBar();
    fireEvent.click(screen.getByTestId('planner-quick-arrivals'));
    expect(props.onQuickChange).toHaveBeenCalledWith('arrivals');
    expect(screen.getByTestId('planner-quick-departures')).toHaveTextContent('Partenze oggi2');
    expect(screen.getByTestId('planner-alerts')).toHaveTextContent('Avvisi 4');
    expect(screen.getByTestId('planner-alerts')).toHaveAttribute('href', '/app/short-rent/activities?from=2026-09-10&to=2026-09-16');
    fireEvent.click(screen.getByTestId('planner-filters-open'));
    expect(screen.getByTestId('planner-group-filter')).toHaveDisplayValue('Tutti i gruppi (3)');
  });

  it('lists the alerts in a panel, each opening its task in Da fare, with the whole period below', async () => {
    const task = (changes: Partial<StayTask>): StayTask => ({
      id: 't-1', type: 'identity', bookingId: 'b-1', bookingCode: 'CZ-TEST-1', guestName: 'Giulia Test', propertyId: 'p1', propertyName: 'Casa Lago',
      propertyShortCode: 'LG1', arrival: TODAY, dueAt: null, actor: 'Host', arrivalBlocked: true, text: 'identità da verificare', refId: null, canDecide: false, ...changes,
    });
    renderBar({ alertTasks: [task({}), task({ id: 't-2', type: 'conflict', bookingId: 'b-2', guestName: 'Marco Prova', propertyShortCode: null, arrivalBlocked: false, text: 'due prenotazioni sulla stessa notte' })] });
    expect(screen.queryByTestId('planner-alerts-panel')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('planner-alerts'));
    const panel = await screen.findByTestId('planner-alerts-panel');
    expect(panel).toHaveTextContent('Avvisi · 4 da gestire');
    const items = within(panel).getAllByTestId('planner-alert-item');
    expect(items[0]).toHaveTextContent('Arrivo bloccato · Giulia Test');
    expect(items[0]).toHaveTextContent('Casa Lago [LG1] · identità da verificare');
    expect(items[0]).toHaveAttribute('href', '/app/short-rent/activities?from=2026-09-10&to=2026-09-16&task=identity&booking=b-1');
    expect(items[1]).toHaveTextContent('Conflitto · Casa Lago');
    expect(items[1]).toHaveAttribute('href', '/app/short-rent/activities?from=2026-09-10&to=2026-09-16');
    expect(within(panel).getByTestId('planner-alerts-all')).toHaveTextContent('Apri Da fare e avvisi sul periodo visibile');
    expect(within(panel).getByTestId('planner-alerts-all')).toHaveAttribute('href', '/app/short-rent/activities?from=2026-09-10&to=2026-09-16');
    fireEvent.click(within(panel).getByRole('button', { name: 'Chiudi avvisi' }));
    expect(screen.queryByTestId('planner-alerts-panel')).not.toBeInTheDocument();
  });

  it('tells the changes the channel manager has not received and opens their list', async () => {
    const onOpenChannelAlerts = vi.fn();
    renderBar({
      onOpenChannelAlerts,
      channelAlerts: [{ kind: 'waiting', count: 1, change: 'DayRules', propertyName: 'Pontile 5', from: '2026-12-20', to: '2026-12-20' }],
    });
    fireEvent.click(screen.getByTestId('planner-alerts'));
    const alert = await screen.findByTestId('planner-channel-alert');
    expect(alert).toHaveTextContent('Channel manager · 1 modifica non ricevuta');
    expect(alert).toHaveTextContent('Pontile 5: prezzo e regole del 20 dic in attesa di conferma');
    fireEvent.click(alert);
    expect(onOpenChannelAlerts).toHaveBeenCalledOnce();
  });

  it('searches a booking with the planner wording', () => {
    renderBar();
    expect(screen.getByTestId('planner-search-input')).toHaveAttribute('placeholder', 'Cerca prenotazione');
  });

  it('turns an active quick filter off and changes the group', () => {
    const props = renderBar({ quick: 'departures' });
    fireEvent.click(screen.getByTestId('planner-quick-departures'));
    expect(props.onQuickChange).toHaveBeenCalledWith(null);
    fireEvent.click(screen.getByTestId('planner-filters-open'));
    fireEvent.change(screen.getByTestId('planner-group-filter'), { target: { value: 'g-city' } });
    expect(props.onGroupChange).toHaveBeenCalledWith('g-city');
  });

  it('goes full screen with F, but not while typing in the search', () => {
    const props = renderBar();
    fireEvent.keyDown(window, { key: 'f' });
    expect(props.onToggleFullscreen).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(screen.getByTestId('planner-search-input'), { key: 'f' });
    expect(props.onToggleFullscreen).toHaveBeenCalledTimes(1);
  });

  it('offers the compact density only with a precise pointer', () => {
    const props = renderBar();
    fireEvent.click(screen.getByTestId('planner-filters-open'));
    fireEvent.click(screen.getByTestId('planner-density-compact'));
    expect(props.onDensityChange).toHaveBeenCalledWith('compact');
    cleanup();
    renderBar({ densityChoice: false });
    fireEvent.click(screen.getByTestId('planner-filters-open'));
    expect(screen.getByTestId('planner-group-filter')).toBeInTheDocument();
    expect(screen.queryByTestId('planner-density')).not.toBeInTheDocument();
  });
});
