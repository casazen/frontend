import { describe, expect, it } from 'vitest';
import { messagesOfBookingPath } from '@/lib/message-hub-routes';
import { INBOX_PAGE_SIZE, inboxFilters, parseInboxState, withInboxState } from '../lib/inbox-state';

const PROPERTY = '6f1c9a52-1111-4222-8333-944455556666';
const BOOKING = '0c9d2a10-aaaa-4bbb-8ccc-123456789abc';

describe('the state of the list of the messages (NF-61)', () => {
  it('parseInboxState_PlainAddress_IsTheAllChatsOnTheFirstPage', () => {
    expect(parseInboxState(new URLSearchParams(''))).toEqual({ view: 'all', channel: null, propertyId: null, bookingId: null, q: '', page: 1 });
  });

  it('parseInboxState_ValuesThatAreNotValid_AreIgnoredSoAStaleLinkNeverBreaksThePage', () => {
    const state = parseInboxState(new URLSearchParams(`view=everything&channel=Agoda&property=not-an-id&booking=${PROPERTY.slice(1)}&page=-3`));
    expect(state).toEqual({ view: 'all', channel: null, propertyId: null, bookingId: null, q: '', page: 1 });
  });

  it('parseInboxState_EveryFilter_ReadsItFromTheAddress', () => {
    const state = parseInboxState(new URLSearchParams(`view=unread&channel=Airbnb&property=${PROPERTY}&booking=${BOOKING}&q=%20rossi%20&page=3`));
    expect(state).toEqual({ view: 'unread', channel: 'Airbnb', propertyId: PROPERTY, bookingId: BOOKING, q: 'rossi', page: 3 });
  });

  it('parseInboxState_LongSearch_IsCutAtWhatTheServerCounts', () => {
    expect(parseInboxState(new URLSearchParams(`q=${'a'.repeat(200)}`)).q).toHaveLength(64);
  });

  it('withInboxState_ChangeOfView_GoesBackToTheFirstPageAndWritesNothingForTheDefault', () => {
    const start = new URLSearchParams('view=all&page=4&tab=other');

    expect(withInboxState(start, { view: 'all' }).toString()).toBe('tab=other');
    expect(withInboxState(start, { view: 'unread' }).toString()).toBe('view=unread&tab=other');
  });

  it('withInboxState_ChangeOfPage_KeepsTheFiltersAndTakesTheFirstPageOutOfTheAddress', () => {
    const start = new URLSearchParams('channel=Vrbo&page=2');

    expect(withInboxState(start, { page: 3 }).toString()).toBe('channel=Vrbo&page=3');
    expect(withInboxState(start, { page: 1 }).toString()).toBe('channel=Vrbo');
  });

  it('withInboxState_EmptyValues_TakeTheFilterOutOfTheAddress', () => {
    const start = new URLSearchParams(`channel=Vrbo&property=${PROPERTY}&q=rossi&booking=${BOOKING}`);

    expect(withInboxState(start, { channel: null, propertyId: null, bookingId: null, q: '  ' }).toString()).toBe('');
  });

  it('inboxFilters_ToRespond_AsksForTheConversationsThatWaitForAnAnswer', () => {
    expect(inboxFilters(parseInboxState(new URLSearchParams('view=toRespond')))).toEqual({ needsReply: true, page: 1, pageSize: INBOX_PAGE_SIZE });
  });

  it('inboxFilters_All_AsksForNoViewFilterAndNeverSendsAnEmptySearch', () => {
    expect(inboxFilters(parseInboxState(new URLSearchParams('view=all')))).toEqual({ page: 1, pageSize: INBOX_PAGE_SIZE });
  });

  it('messagesOfBookingPath_AddressOfABooking_IsReadBackByTheInboxAsAllTheConversationsOfThatBooking', () => {
    const [path, query] = messagesOfBookingPath(BOOKING).split('?');

    expect(path).toBe('/app/short-rent/messages');
    expect(parseInboxState(new URLSearchParams(query))).toEqual({ view: 'all', channel: null, propertyId: null, bookingId: BOOKING, q: '', page: 1 });
    expect(inboxFilters(parseInboxState(new URLSearchParams(query)))).toEqual({ bookingId: BOOKING, page: 1, pageSize: INBOX_PAGE_SIZE });
  });

  it('inboxFilters_Reviews_AsksForTheReviewsOfTheGuestsAndNothingElseWhileEveryOtherViewNeverAsksForOne', () => {
    expect(inboxFilters(parseInboxState(new URLSearchParams('view=reviews')))).toEqual({ kind: 'Review', page: 1, pageSize: INBOX_PAGE_SIZE });
    expect(inboxFilters(parseInboxState(new URLSearchParams('view=reviews&channel=Airbnb&q=rossi&page=2')))).toEqual({
      kind: 'Review',
      channel: 'Airbnb',
      q: 'rossi',
      page: 2,
      pageSize: INBOX_PAGE_SIZE,
    });
    for (const search of ['', 'view=all', 'view=unread']) {
      expect(inboxFilters(parseInboxState(new URLSearchParams(search))), search).not.toHaveProperty('kind');
    }
  });

  it('withInboxState_Reviews_IsWrittenInTheAddressAndTheDefaultViewTakesItOut', () => {
    expect(withInboxState(new URLSearchParams(''), { view: 'reviews' }).toString()).toBe('view=reviews');
    expect(parseInboxState(withInboxState(new URLSearchParams('page=3'), { view: 'reviews' })).view).toBe('reviews');
    expect(withInboxState(new URLSearchParams('view=reviews'), { view: 'all' }).toString()).toBe('');
  });

  it('inboxFilters_UnreadWithChannelPropertyBookingAndSearch_CombinesThemAll', () => {
    const state = parseInboxState(new URLSearchParams(`view=unread&channel=Booking&property=${PROPERTY}&booking=${BOOKING}&q=rossi&page=2`));

    expect(inboxFilters(state)).toEqual({ unread: true, channel: 'Booking', propertyId: PROPERTY, bookingId: BOOKING, q: 'rossi', page: 2, pageSize: INBOX_PAGE_SIZE });
  });

  it('inboxFilters_Suppliers_AsksForTheWhatsAppChatsLinkedToASupplierAndKeepsTheSearch', () => {
    expect(inboxFilters(parseInboxState(new URLSearchParams('view=suppliers&q=idraulica')))).toEqual({
      suppliers: true,
      q: 'idraulica',
      page: 1,
      pageSize: INBOX_PAGE_SIZE,
    });
    expect(withInboxState(new URLSearchParams(''), { view: 'suppliers' }).toString()).toBe('view=suppliers');
    for (const search of ['', 'view=all', 'view=reviews']) {
      expect(inboxFilters(parseInboxState(new URLSearchParams(search))), search).not.toHaveProperty('suppliers');
    }
  });
});
