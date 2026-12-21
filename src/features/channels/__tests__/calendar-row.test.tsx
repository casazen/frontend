import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { CalendarOverviewFeed } from '@/types/property-ical';
import { CalendarRowItem } from '../calendar-row';
import type { CalendarRow } from '../lib/calendar-rows';

const NOW = new Date('2026-10-01T10:00:00Z');

const feedRow = (feed: Partial<CalendarOverviewFeed> = {}): CalendarRow => ({
  kind: 'feed',
  key: 'feed-1',
  propertyId: 'p-1',
  propertyName: 'Casa Mare',
  exportUrl: null,
  feed: { feedId: 'feed-1', channel: 'Airbnb', lastImportAt: '2026-10-01T09:30:00Z', lastImportStatus: 'Success', syncing: false, ...feed },
});

function renderRow(row: CalendarRow, photoUrls?: readonly string[]) {
  return render(
    <MemoryRouter>
      <ul>
        <CalendarRowItem row={row} photoUrls={photoUrls} staleAfterMinutes={180} now={NOW} canWrite requested={false} onSync={vi.fn()} />
      </ul>
    </MemoryRouter>,
  );
}

describe('a row of the calendars page', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });
  afterEach(() => cleanup());

  it('CalendarRow_FeedOfAPortal_ShowsItsLogoAndNamesItForAScreenReader', () => {
    renderRow(feedRow({ channel: 'BookingCom' }));

    const channel = screen.getByTestId('channels-channel');
    expect(channel.querySelector('[data-brand-logo="BookingCom"] img')).toHaveAttribute('alt', '');
    expect(channel).toHaveTextContent('Booking.com');
  });

  it('CalendarRow_PortalLogoThatDoesNotLoad_FallsBackToTheIconAndTheName', () => {
    renderRow(feedRow({ channel: 'Airbnb' }));
    const channel = screen.getByTestId('channels-channel');

    fireEvent.error(channel.querySelector('[data-brand-logo] img')!);

    expect(channel.querySelector('[data-brand-logo]')).toBeNull();
    expect(channel.querySelector('svg')).not.toBeNull();
    expect(channel).toHaveTextContent('Airbnb');
  });

  it('CalendarRow_FeedOfAnotherCalendar_KeepsItsIconAndName', () => {
    renderRow(feedRow({ channel: 'Other' }));

    const channel = screen.getByTestId('channels-channel');
    expect(channel.querySelector('[data-brand-logo]')).toBeNull();
    expect(channel.querySelector('svg')).not.toBeNull();
    expect(channel).toHaveTextContent('Altro');
  });

  it('keeps suspended feeds separate from stale or failing imports', () => {
    renderRow(feedRow({ deprecated: true, lastImportStatus: 'Failure' }));
    expect(screen.getByText(i18n.t('channels.paused'))).toBeInTheDocument();
    expect(screen.queryByTestId('channels-check')).not.toBeInTheDocument();
    expect(screen.getByTestId('channels-sync')).toBeEnabled();
  });

  it('links a failed feed to property settings without exposing a private URL', () => {
    renderRow(feedRow({ lastImportStatus: 'Failure', lastError: 'https://private.test/token' }));
    expect(screen.getByTestId('channels-repair')).toHaveAttribute('href', expect.stringContaining('p-1'));
    expect(screen.getByTestId('channels-row')).not.toHaveTextContent('private.test');
  });

  it('CalendarRow_PropertyWithAPhoto_ShowsItsCover', () => {
    renderRow(feedRow(), ['https://cdn.example.com/casa-mare.jpg']);

    expect(screen.getByTestId('channels-row').querySelector('img[src="https://cdn.example.com/casa-mare.jpg"]')).toHaveAttribute('alt', '');
  });

  it('CalendarRow_PropertyWithNoCalendarAndNoPhoto_ShowsTheHouseIcon', () => {
    renderRow({ kind: 'none', key: 'none:p-1', propertyId: 'p-1', propertyName: 'Casa Mare' });

    const row = screen.getByTestId('channels-row');
    expect(row.querySelector('img')).toBeNull();
    expect(row.querySelector('svg')).not.toBeNull();
    expect(row).toHaveTextContent('Casa Mare');
  });
});
