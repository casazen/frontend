import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import { stubViewportWidth } from '@/test/viewport';
import type { HostCalendarResponse } from '@/types/host-calendar.types';
import { TimelineSection } from '../../components/timeline-section';

const CALENDAR: HostCalendarResponse = {
  timezone: 'Europe/Rome', utcOffsetMinutes: 60, today: '2026-12-16', from: '2026-12-16', to: '2026-12-22', propertiesTotal: 2,
  properties: [
    { id: 'p-sis', name: 'Studio Isola', city: 'Milano', rentalMode: 'Short', status: 'Active', minNights: 1, baseRateCents: 10000, weekendSurchargePercent: 0, cleaningFeeCents: 0, shortCode: 'SIS' },
    { id: 'p-msa', name: 'Mansarda Sarpi', city: 'Milano', rentalMode: 'Short', status: 'Active', minNights: 1, baseRateCents: 10000, weekendSurchargePercent: 0, cleaningFeeCents: 0, shortCode: 'MSA' },
  ],
  groups: [],
  items: [
    { type: 'Booking', id: 'b-direct', propertyId: 'p-sis', from: '2026-12-19', to: '2026-12-22', status: 'Confirmed', guestName: 'Tom Test', channel: 'Direct' },
    { type: 'Booking', id: 'b-airbnb', propertyId: 'p-msa', from: '2026-12-16', to: '2026-12-18', status: 'Confirmed', guestName: 'Ada Test', channel: 'Airbnb' },
  ],
};

vi.mock('@/queries/use-host-calendar', () => ({ useHostCalendar: () => ({ data: CALENDAR, isError: false, error: null, refetch: vi.fn(), isPlaceholderData: false }) }));
vi.mock('@/queries/use-stay-journey', () => ({ useStayTasks: () => ({ data: undefined }) }));
vi.mock('@/components/shared/detail-drawer/use-detail-drawer', () => ({ useDetailDrawer: () => ({ open: () => true }) }));
vi.mock('@/queries/use-booking-messages', () => ({ useUnreadMessagesByBooking: () => ({ data: new Map() }) }));
vi.mock('../../workspace/move-to-unit-dialog', () => ({
  MoveToUnitDialog: ({ stay, targetId }: { stay: { bookingId: string; checkIn: string; checkOut: string }; targetId: string }) => (
    <div data-testid="move-unit-dialog">{`${stay.bookingId} ${stay.checkIn}→${stay.checkOut} to ${targetId}`}</div>
  ),
}));

const WORKSPACE = { hasPermission: () => true } as unknown as WorkspaceContextValue;

function renderPlanner(flags: Partial<typeof DEFAULT_FEATURE_FLAGS>) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <WorkspaceContext.Provider value={WORKSPACE}>
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, plannerCompact: true, ...flags }, isLoading: false }}>
          <MemoryRouter initialEntries={['/app/short-rent/bookings/calendar']}>
            <TimelineSection start="2026-12-16" zoom={7} propertyId="" focusId="" />
          </MemoryRouter>
        </FeatureFlagsContext.Provider>
      </WorkspaceContext.Provider>
    </QueryClientProvider>,
  );
}

function bar(id: string) {
  return screen.getAllByTestId('timeline-bar').find((element) => element.dataset.itemId === id)!;
}

function row(id: string) {
  return screen.getAllByTestId('timeline-row').find((element) => element.dataset.propertyId === id)!;
}

function dataTransfer() {
  const data = new Map<string, string>();
  return { effectAllowed: '', dropEffect: '', setData: (type: string, value: string) => data.set(type, value), getData: (type: string) => data.get(type) ?? '' };
}

describe('planner drag to another unit', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    stubViewportWidth(1440);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('drags a direct stay onto another unit and asks for confirmation', () => {
    renderPlanner({ plannerDragMove: true });
    const transfer = dataTransfer();
    expect(bar('b-direct')).toHaveAttribute('draggable', 'true');
    fireEvent.dragStart(bar('b-direct'), { dataTransfer: transfer });
    expect(bar('b-direct')).toHaveAttribute('data-drag-origin');
    const over = createEvent.dragOver(row('p-msa'), { dataTransfer: transfer });
    fireEvent(row('p-msa'), over);
    expect(over.defaultPrevented).toBe(true);
    expect(row('p-msa')).toHaveAttribute('data-drop-target');
    fireEvent.drop(row('p-msa'), { dataTransfer: transfer });
    expect(screen.getByTestId('move-unit-dialog')).toHaveTextContent('b-direct 2026-12-19→2026-12-22 to p-msa');
  });

  it('does not take a drop on the unit the stay is already in', () => {
    renderPlanner({ plannerDragMove: true });
    const transfer = dataTransfer();
    fireEvent.dragStart(bar('b-direct'), { dataTransfer: transfer });
    const over = createEvent.dragOver(row('p-sis'), { dataTransfer: transfer });
    fireEvent(row('p-sis'), over);
    expect(over.defaultPrevented).toBe(false);
  });

  it('leaves channel stays in place: they move on the channel', () => {
    renderPlanner({ plannerDragMove: true });
    expect(bar('b-airbnb')).not.toHaveAttribute('draggable');
  });

  it('drags nothing with the flag off or on a phone', () => {
    renderPlanner({ plannerDragMove: false });
    expect(bar('b-direct')).not.toHaveAttribute('draggable');
    cleanup();
    stubViewportWidth(390);
    renderPlanner({ plannerDragMove: true });
    expect(bar('b-direct')).not.toHaveAttribute('draggable');
  });
});
