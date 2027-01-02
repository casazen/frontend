import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { todayInRome } from '@/lib/stay-dates';
import i18n from '@/i18n/config';
import it_ from '@/i18n/locales/it.json';
import en from '@/i18n/locales/en.json';
import { BOOKING_AMOUNT_SOURCES, type BookingChannel, type BookingListItem } from '@/types';
import { useBookingsList } from '../bookings-list';
import { AmountSourceTag, BookingSourceValue, OtaBadge } from '../components/booking-facts';
import { CHANNEL_ICONS, bookingChannelName, bookingChannelText, bookingSourceName, channelOf } from '../lib/ota-stay';

const handlers = { accept: vi.fn(), arrival: vi.fn(), decline: vi.fn(), cancel: vi.fn(), sendLink: vi.fn() };

const item = (overrides: Partial<BookingListItem> = {}): BookingListItem => ({
  id: 'b0c1d2e3-0000-4000-8000-000000000003',
  bookingCode: 'ABCDE-12345',
  propertyId: 'property-1',
  propertyName: 'Casa Mare',
  userId: 'auth0|host',
  checkInDate: '2027-10-01T00:00:00Z',
  checkOutDate: '2027-10-05T00:00:00Z',
  numberOfGuests: 2,
  totalPrice: 462,
  currency: 'EUR',
  status: 'Confirmed',
  source: 'Direct',
  channel: 'Direct',
  paymentState: 'None',
  guest: { firstName: 'Mario', lastName: 'Rossi', email: 'mario@example.com', phone: '', country: 'IT' },
  createdAt: '2027-09-24T08:00:00Z',
  updatedAt: '2027-09-24T08:00:00Z',
  ...overrides,
});

const CHANNELS = Object.keys(CHANNEL_ICONS) as BookingChannel[];

function listDefinition() {
  return renderHook(() => useBookingsList({ canWrite: true, properties: [], handlers })).result.current;
}

function renderChannelCell(row: BookingListItem) {
  const column = listDefinition().columns.find((candidate) => candidate.id === 'channel');
  if (!column) throw new Error('the list has no channel column');
  return render(<>{column.render(row, {} as never)}</>);
}

beforeEach(async () => {
  await i18n.changeLanguage('it');
});

afterEach(() => {
  cleanup();
});

describe('booking list: stay actions and cover', () => {
  const arrive = item({ checkInDate: todayInRome(), checkOutDate: '2099-01-02' });
  const depart = item({ status: 'CheckedIn', checkInDate: '2020-01-01', checkOutDate: todayInRome() });
  const manual = { arrivalMode: 'Manual', departureMode: 'Manual' } as const;

  it('only offers a manual action to writers when that step is due', () => {
    const list = renderHook(() => useBookingsList({ canWrite: true, properties: [], handlers, flow: manual })).result.current;
    list.primaryAction?.(arrive)?.onSelect?.();
    expect(handlers.arrival).toHaveBeenCalledWith(arrive);
    expect(list.primaryAction?.(depart)?.href).toBe(`/app/short-rent/bookings/${depart.id}/checkout`);
    expect(list.primaryAction?.({ ...arrive, checkInDate: '2099-01-01' })).toBeNull();
    expect(list.primaryAction?.({ ...depart, checkOutDate: '2099-01-01' })).toBeNull();
    expect(list.swipe?.(depart)?.left?.href).toBe(list.primaryAction?.(depart)?.href);
  });

  it('never guesses the mode and respects independent modes and read-only access', () => {
    const readOnly = renderHook(() => useBookingsList({ canWrite: false, properties: [], handlers, flow: manual })).result.current;
    const mixed = renderHook(() => useBookingsList({ canWrite: true, properties: [], handlers, flow: { ...manual, arrivalMode: 'Automatic' } })).result.current;
    const auto = renderHook(() => useBookingsList({ canWrite: true, properties: [], handlers, flow: { arrivalMode: 'Automatic', departureMode: 'Automatic' } })).result.current;
    for (const list of [readOnly, listDefinition(), auto]) {
      expect(list.primaryAction?.(arrive)).toBeNull();
      expect(list.swipe?.(depart)).toBeUndefined();
    }
    expect(mixed.primaryAction?.(arrive)).toBeNull();
    expect(mixed.primaryAction?.(depart)?.id).toBe('departure');
  });

  it('allows a late arrival only for a no-show still within the stay and never sends it a check-in link', () => {
    const marked = { ...arrive, noShowAt: '2027-10-04T14:00:00Z' };
    const list = renderHook(() => useBookingsList({ canWrite: true, properties: [], handlers, flow: { arrivalMode: 'Automatic', departureMode: 'Manual' } })).result.current;
    expect(list.primaryAction?.(marked)?.id).toBe('arrival');
    expect(list.menu?.(marked)).not.toContainEqual(expect.objectContaining({ id: 'sendLink' }));
    expect(list.primaryAction?.({ ...marked, checkOutDate: '2000-01-02' })).toBeNull();
    expect(list.primaryAction?.({ ...marked, status: 'Cancelled' })).toBeNull();
    const readOnly = renderHook(() => useBookingsList({ canWrite: false, properties: [], handlers })).result.current;
    expect(readOnly.primaryAction?.(marked)).toBeNull();
  });

  it('shows only an actual property cover in the table and hides it on phones', () => {
    const url = 'https://example.test/cover.jpg';
    const properties = [{ id: arrive.propertyId, name: 'Casa Mare', photoUrls: [url] }];
    const list = renderHook(() => useBookingsList({ canWrite: true, properties, handlers })).result.current;
    const guest = list.columns.find((c) => c.id === 'guest')!;
    const { container } = render(<>{guest.render(arrive, { open: (content) => content })}</>);
    const image = container.querySelector('img')!;
    expect(image).toHaveAttribute('src', url);
    expect(list.card?.(arrive).hideLeadOnPhone).toBe(true);
    fireEvent.error(image);
    expect(container.querySelector('.cz-media-frame')).toBeNull();
  });
});

describe('booking list: channels', () => {
  describe('the row menu (E08/F03/US02, NF-76)', () => {
    const menuOf = (row: BookingListItem) => (listDefinition().menu?.(row) ?? []).filter((entry) => entry !== 'separator');
    const cancelEntry = (row: BookingListItem) => menuOf(row).find((entry) => typeof entry === 'object' && entry.id === 'cancel');

    it('BookingsList_BookingOfTheHostOrTheSite_OffersCancelWhenTheApiSaysItMayBeCancelled', () => {
      expect(cancelEntry(item({ changeOptions: { canEdit: true, canCancel: true, channel: null } }))).toBeDefined();
    });

    it('BookingsList_AnswerWithNoChangeOptions_OffersCancelByTheStatusAsItAlwaysDid', () => {
      expect(cancelEntry(item({ status: 'Confirmed' }))).toBeDefined();
      expect(cancelEntry(item({ status: 'Cancelled' }))).toBeUndefined();
    });

    it('BookingsList_ChannelClosedForTheCancellation_OffersNoCancel', () => {
      const closed = { canEdit: false, canCancel: false, channel: 'Airbnb', cancelReasonCode: 'ota_booking_cancel_not_allowed', cancelGuidanceKey: 'OtaChannelCancelGuidanceAirbnb' };

      expect(cancelEntry(item({ source: 'Airbnb', channel: 'Airbnb', changeOptions: closed }))).toBeUndefined();
    });

    it('BookingsList_ChannelOpenForTheCancellation_OffersCancel', () => {
      expect(cancelEntry(item({ source: 'Airbnb', channel: 'Airbnb', changeOptions: { canEdit: false, canCancel: true, channel: 'Airbnb' } }))).toBeDefined();
    });
  });

  it('BookingsList_ChannelBooking_ShowsTheLogoOfItsPortalWithTheOtaBadge', () => {
    renderChannelCell(item({ source: 'Expedia', channel: 'Expedia', otaSource: 'Expedia' }));

    const cell = screen.getByTestId('booking-source');
    expect(cell).toHaveTextContent('Expedia');
    expect(screen.getByTestId('booking-ota-badge')).toHaveTextContent('OTA');
    expect(cell.querySelector('[data-brand-logo] img')).toHaveAttribute('src', '/integrations/ota/expedia.svg');
    expect(cell.querySelector('svg')).toBeNull();
  });

  it('BookingsList_PortalLogoThatDoesNotLoad_FallsBackToTheIconAndTheName', () => {
    renderChannelCell(item({ source: 'Airbnb', channel: 'Airbnb', otaSource: 'Airbnb' }));
    const cell = screen.getByTestId('booking-source');

    fireEvent.error(cell.querySelector('[data-brand-logo] img')!);

    expect(cell.querySelector('[data-brand-logo]')).toBeNull();
    expect(cell.querySelector('svg')).not.toBeNull();
    expect(cell.querySelector('span.break-words')).toHaveTextContent('Airbnb');
  });

  it.each([
    ['Direct', 'Sito diretto'],
    ['Manual', 'Manuale'],
  ] as const)('BookingsList_BookingThatIsNotFromAChannel_HasNoOtaBadge (%s)', (channel, label) => {
    renderChannelCell(item({ source: channel, channel, otaSource: null }));

    expect(screen.getByTestId('booking-source')).toHaveTextContent(label);
    expect(screen.queryByTestId('booking-ota-badge')).toBeNull();
  });

  it('BookingsList_RowWithoutOtaSourceInTheAnswer_HasNoOtaBadge', () => {
    renderChannelCell(item({ source: 'Airbnb', channel: 'Airbnb' }));

    expect(screen.getByTestId('booking-source')).toHaveTextContent('Airbnb');
    expect(screen.queryByTestId('booking-ota-badge')).toBeNull();
  });

  it('BookingsList_PortalWithNoChannelOfItsOwn_IsToldByItsNameWithTheOtaBadgeAndNoIcalLine', () => {
    renderChannelCell(item({ source: 'OtherChannel', channel: 'Other', otaSource: 'OtherChannel', channelLabel: 'Portale Mare' }));

    const cell = screen.getByTestId('booking-source');
    expect(cell).toHaveTextContent('Portale Mare');
    expect(cell).not.toHaveTextContent('OtherChannel');
    expect(cell).not.toHaveTextContent('iCal');
    expect(screen.queryByTestId('booking-channel')).toBeNull();
    expect(screen.getByTestId('booking-ota-badge')).toHaveTextContent('OTA');
  });

  it('BookingsList_PortalWithNoChannelOfItsOwnAndNoName_IsAnotherPortalAndNeverTheRawValue', () => {
    renderChannelCell(item({ source: 'OtherChannel', channel: 'Other', otaSource: 'OtherChannel', channelLabel: null }));

    expect(screen.getByTestId('booking-source')).toHaveTextContent('Altro portale');
    expect(screen.getByTestId('booking-source')).not.toHaveTextContent('OtherChannel');
  });

  it('BookingsList_StayMadeFromAnIcalBlock_KeepsItsFeedLineAndIsNotNamedAfterTheFeed', () => {
    renderChannelCell(item({ source: 'OtherChannel', channel: 'Other', icalFeedId: 'feed-1', channelLabel: 'camera 2' }));

    expect(screen.getByTestId('booking-source').querySelector('span.break-words')).toHaveTextContent('Altro portale');
    expect(screen.getByTestId('booking-channel')).toHaveTextContent('iCal · camera 2');
    expect(screen.queryByTestId('booking-ota-badge')).toBeNull();
  });

  it('BookingsList_PortalNamedByTheChannelManagerLikeAnotherBrand_ShowsItsNameAndNoLogo', () => {
    renderChannelCell(item({ source: 'OtherChannel', channel: 'Other', otaSource: 'OtherChannel', channelLabel: 'Hotels' }));

    const cell = screen.getByTestId('booking-source');
    expect(cell.querySelector('[data-brand-logo]')).toBeNull();
    expect(cell.querySelector('span.break-words')).toHaveTextContent('Hotels');
    expect(cell.querySelector('svg')).not.toBeNull();
  });

  it('BookingsList_GuestCellAndCard_KeepNameAndPropertyWithoutInitials', () => {
    const list = listDefinition();
    const column = list.columns.find((candidate) => candidate.id === 'guest');
    if (!column) throw new Error('the list has no guest column');
    const { container } = render(<>{column.render(item(), { open: (content: ReactNode) => <a href="#guest">{content}</a> } as never)}</>);

    expect(container.querySelector('[data-monogram]')).toBeNull();
    expect(screen.getByRole('link', { name: 'Mario Rossi' })).toBeInTheDocument();
    cleanup();

    const card = list.card?.(item());
    expect(card?.lead).toBeUndefined();
    expect(card?.title).toBe('Mario Rossi');
    expect(card?.sub).toBe('Casa Mare');
  });

  it('BookingsList_ChannelFilter_OffersEveryChannelWithItsIconAndName', () => {
    const filter = listDefinition().filters?.find((candidate) => candidate.id === 'channel');
    if (!filter || filter.type !== 'multi' || typeof filter.options === 'function') throw new Error('the channel filter is a list of options');

    expect(filter.options.map((option) => option.value)).toEqual(['Direct', 'Manual', 'Airbnb', 'BookingCom', 'Expedia', 'Vrbo', 'TripAdvisor', 'Agoda', 'Other']);
    expect(filter.options.map((option) => option.label)).toEqual([
      'Sito diretto',
      'Inserita a mano',
      'Airbnb',
      'Booking.com',
      'Expedia',
      'Vrbo',
      'Tripadvisor',
      'Agoda',
      'Altri canali',
    ]);
    for (const option of filter.options) expect(option.icon).toBe(CHANNEL_ICONS[option.value as BookingChannel]);
  });

  it('CHANNEL_ICONS_EveryChannel_HasAnIconOfItsOwn', () => {
    expect(new Set(Object.values(CHANNEL_ICONS)).size).toBe(CHANNELS.length);
    expect(CHANNELS).toEqual(expect.arrayContaining(['Expedia', 'Vrbo', 'TripAdvisor', 'Agoda']));
  });

  it('channelOf_ChannelOrSourceWeDoNotKnow_IsAnotherChannel', () => {
    expect(channelOf('Expedia')).toBe('Expedia');
    expect(channelOf('Local')).toBe('Other');
    expect(channelOf('constructor')).toBe('Other');
    expect(channelOf(null)).toBe('Other');
    expect(channelOf(undefined)).toBe('Other');
  });
});

describe('texts of the channels and of the sources', () => {
  it.each([
    ['it', it_],
    ['en', en],
  ] as const)('locale_%s_EveryChannelAndEverySourceOfAnAmountHasItsName', (_language, locale) => {
    const booking = (locale as { booking: { channels: Record<string, string>; amountSource: Record<string, string> } }).booking;

    expect(Object.keys(booking.channels).sort()).toEqual([...CHANNELS].sort());
    expect(Object.keys(booking.amountSource).sort()).toEqual([...BOOKING_AMOUNT_SOURCES].sort());
    for (const text of [...Object.values(booking.channels), ...Object.values(booking.amountSource)]) expect(text.trim()).not.toBe('');
  });

  it('bookingChannelName_KnownAndUnknownChannel_TranslatesOrKeepsTheValue', () => {
    const t = i18n.getFixedT('it');
    expect(bookingChannelName('TripAdvisor', t)).toBe('Tripadvisor');
    expect(bookingChannelName('Other', t)).toBe('Altri canali');
    expect(bookingChannelName('Kayak', t)).toBe('Kayak');
    expect(bookingChannelName('Direct', i18n.getFixedT('en'))).toBe('Booking site');
  });

  it.each([
    ['it', it_],
    ['en', en],
  ] as const)('locale_%s_ABookingFromAPortalWithNoChannelOfItsOwnHasAName', (_language, locale) => {
    const sources = (locale as { booking: { source: Record<string, string> } }).booking.source;

    expect(sources.OtherChannel.trim()).not.toBe('');
  });

  it('bookingSourceName_PortalWithNoChannelOfItsOwn_IsTheNameTheChannelManagerGaveIt', () => {
    const t = i18n.getFixedT('it');
    expect(bookingSourceName({ source: 'OtherChannel', channelLabel: 'Portale Mare' }, t)).toBe('Portale Mare');
    expect(bookingSourceName({ source: 'OtherChannel', channelLabel: null }, t)).toBe('Altro portale');
    expect(bookingSourceName({ source: 'OtherChannel' }, i18n.getFixedT('en'))).toBe('Another portal');
    expect(bookingSourceName({ source: 'OtherChannel', icalFeedId: 'feed-1', channelLabel: 'camera 2' }, t)).toBe('Altro portale');
    expect(bookingSourceName({ source: 'Airbnb', channelLabel: 'camera 2' }, t)).toBe('Airbnb');
  });

  it('bookingChannelText_OnlyAStayMadeFromAnIcalBlock_HasTheLine', () => {
    const t = i18n.getFixedT('it');
    expect(bookingChannelText({ icalFeedId: 'feed-1', channelLabel: 'camera 2' }, t)).toBe('iCal · camera 2');
    expect(bookingChannelText({ icalFeedId: 'feed-1', channelLabel: null }, t)).toBe('Calendario iCal');
    expect(bookingChannelText({ icalFeedId: null, channelLabel: 'Portale Mare' }, t)).toBeNull();
    expect(bookingChannelText({}, t)).toBeNull();
  });
});

describe('booking facts: channel and source of a figure', () => {
  it('BookingSourceValue_ChannelBooking_ShowsTheLogoOfItsPortalAndTheOtaBadge', () => {
    render(<BookingSourceValue booking={item({ source: 'Vrbo', otaSource: 'Vrbo' })} />);

    expect(screen.getByTestId('booking-detail-source')).toHaveTextContent('Vrbo');
    expect(screen.getByTestId('booking-detail-source').querySelector('img')).toHaveAttribute('src', '/integrations/ota/vrbo.webp');
    expect(screen.getByTestId('booking-ota-badge')).toHaveTextContent('OTA');
  });

  it('BookingSourceValue_ChannelWithoutALogo_ShowsItsIconAndName', () => {
    render(<BookingSourceValue booking={item({ source: 'Manual', otaSource: null })} />);

    expect(screen.getByTestId('booking-detail-source')).toHaveTextContent('Manuale');
    expect(screen.getByTestId('booking-detail-source').querySelector('svg')).not.toBeNull();
  });

  it('BookingSourceValue_PortalWithNoChannelOfItsOwn_ShowsTheNameTheChannelManagerGaveIt', () => {
    render(<BookingSourceValue booking={item({ source: 'OtherChannel', otaSource: 'OtherChannel', channelLabel: 'Portale Mare' })} />);

    expect(screen.getByTestId('booking-detail-source')).toHaveTextContent('Portale Mare');
    expect(screen.getByTestId('booking-detail-source')).not.toHaveTextContent('OtherChannel');
    expect(screen.getByTestId('booking-ota-badge')).toHaveTextContent('OTA');
  });

  it('BookingSourceValue_BookingOfTheHost_HasNoOtaBadge', () => {
    render(<BookingSourceValue booking={item({ source: 'Manual', otaSource: null })} />);

    expect(screen.getByTestId('booking-detail-source')).toHaveTextContent('Manuale');
    expect(screen.queryByTestId('booking-ota-badge')).toBeNull();
  });

  it('OtaBadge_English_SaysOta', async () => {
    await i18n.changeLanguage('en');
    render(<OtaBadge />);

    expect(screen.getByTestId('booking-ota-badge')).toHaveTextContent('OTA');
  });

  it.each([
    ['ChannelManager', 'Dal tuo channel manager'],
    ['Manual', 'Inserito da te'],
  ])('AmountSourceTag_%s_ShowsAnIconAndTheNameOfTheSource', (source, label) => {
    render(<AmountSourceTag source={source} />);

    const tag = screen.getByTestId('booking-amount-source');
    expect(tag).toHaveAttribute('data-source', source);
    expect(tag).toHaveTextContent(label);
    expect(tag.querySelector('svg')).not.toBeNull();
  });

  it('AmountSourceTag_Stripe_ShowsItsLogoAndNamesItForAScreenReader', () => {
    render(<AmountSourceTag source="Stripe" />);

    const tag = screen.getByTestId('booking-amount-source');
    expect(tag).toHaveAttribute('data-source', 'Stripe');
    expect(tag.querySelector('[data-brand-logo="Stripe"] img')).toHaveAttribute('src', '/integrations/payments/stripe.webp');
    expect(tag).toHaveTextContent('Origine: Stripe');
  });

  it('AmountSourceTag_StripeLogoThatDoesNotLoad_FallsBackToTheIconAndTheWord', () => {
    render(<AmountSourceTag source="Stripe" />);
    const tag = screen.getByTestId('booking-amount-source');

    fireEvent.error(tag.querySelector('[data-brand-logo] img')!);

    expect(tag.querySelector('[data-brand-logo]')).toBeNull();
    expect(tag.querySelector('svg')).not.toBeNull();
    expect(tag).toHaveTextContent('Stripe');
  });

  it.each([[undefined], [null], [''], ['Paypal'], ['constructor']])('AmountSourceTag_SourceThatIsNotOurs_DrawsNothing (%s)', (source) => {
    const { container } = render(<AmountSourceTag source={source} />);

    expect(container).toBeEmptyDOMElement();
  });
});

it('links both dates to the full booking without opening the drawer', () => {
  const dates = listDefinition().columns.find(column => column.id === 'dates')!;
  render(<MemoryRouter>{dates.render(item(), {} as never)}</MemoryRouter>);
  const link = screen.getByRole('link', { name: /Mario Rossi/ });
  expect(link).toHaveAttribute('href', '/app/short-rent/bookings/' + item().id);
  expect(link.querySelectorAll('time')).toHaveLength(2);
});

describe('booking list with the booking workspace', () => {
  const columnsOf = (workspace: boolean) => renderHook(() => useBookingsList({ canWrite: true, properties: [], handlers, workspace })).result.current.columns;
  const cell = (workspace: boolean, id: string, row: BookingListItem) => {
    const column = columnsOf(workspace).find((candidate) => candidate.id === id);
    if (!column) throw new Error(`no column ${id}`);
    return render(<MemoryRouter>{column.render(row, { open: (node: ReactNode) => node } as never)}</MemoryRouter>);
  };

  it('shows the payment as a sixth column by default, before the total, and offers check-in, check-out and guests', () => {
    const columns = columnsOf(true);
    const ids = columns.map((column) => column.id);
    expect(columns.filter((column) => column.default || column.always).map((column) => column.id)).toEqual(['guest', 'dates', 'channel', 'status', 'payment', 'total']);
    expect(columns.find((column) => column.id === 'payment')?.always).toBeFalsy();
    expect(ids).toEqual(expect.arrayContaining(['checkIn', 'checkOut', 'guests']));
    expect(columns.filter((column) => ['checkIn', 'checkOut', 'guests'].includes(column.id)).every((column) => !column.default)).toBe(true);
  });

  it('puts the short code and the booking code under the guest, and nights with guests under the dates', () => {
    const row = item({ propertyShortCode: 'TST', paymentState: 'Partial' });
    cell(true, 'guest', row);
    expect(screen.getByTestId('booking-row-codes')).toHaveTextContent('TSTCasa Mare· ABCDE-12345');
    cleanup();
    cell(true, 'dates', row);
    expect(screen.getByTestId('booking-row-stay')).toHaveTextContent('4 notti · 2 ospiti');
    cleanup();
    cell(true, 'payment', row);
    expect(screen.getByTestId('booking-row-payment')).toHaveTextContent('Incassato in parte');
    cleanup();
    cell(true, 'total', row);
    expect(screen.queryByText('Incassato in parte')).not.toBeInTheDocument();
  });

  it.each([
    ['2026-12-20', '1 ott 2027'],
    ['2027-01-02', '1 ott'],
  ])('shows the arrival year only for a different year on %s', (today, expected) => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(today + 'T12:00:00Z') });
    try {
      cell(true, 'checkIn', item({}));
      expect(screen.getByText(expected)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the phone cards as they are: they do not follow the columns', () => {
    const definitionOf = (workspace: boolean) => renderHook(() => useBookingsList({ canWrite: true, properties: [], handlers, workspace })).result.current;
    const row = item({ propertyShortCode: 'TST' });
    const cardOf = (workspace: boolean) => {
      const content = definitionOf(workspace).card?.(row, []);
      return { title: content?.title, sub: content?.sub, meta: content?.meta?.map((entry) => entry.label) };
    };
    expect(cardOf(true)).toEqual(cardOf(false));
    expect(definitionOf(true).cardsUntil).toBe('xl');
  });

  it('keeps the list as today without the flag', () => {
    const columns = columnsOf(false);
    const ids = columns.map((column) => column.id);
    expect(ids).not.toContain('checkIn');
    expect(columns.filter((column) => column.default || column.always)).toHaveLength(5);
    expect(columns.find((column) => column.id === 'payment')?.default).toBe(false);
    const row = item({ paymentState: 'Partial' });
    cell(false, 'guest', row);
    expect(screen.queryByTestId('booking-row-codes')).not.toBeInTheDocument();
    expect(screen.getByText(/2 ospiti/)).toBeInTheDocument();
    cleanup();
    cell(false, 'total', row);
    expect(screen.getByText('Incassato in parte')).toBeInTheDocument();
  });
});
