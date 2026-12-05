import { afterEach, describe, expect, it, vi } from 'vitest';
import { searchApi, type GlobalSearchHit, type GlobalSearchResponse } from '@/api/search.api';
import { combineRemoteSources } from '../sources/combined';
import { serverItems, serverSearchSource } from '../sources/server';
import type { CommandItem, RemoteCommandSource } from '../types';
import { item, makeContext } from './test-context';

const BOOKING: GlobalSearchHit = {
  type: 'booking',
  id: 'b-1',
  title: 'Paolo Collaudo',
  subtitle: 'QK300-00011 · Casa del Lago',
  destination: 'short-rent.booking',
};
const GUEST: GlobalSearchHit = { type: 'guest', id: 'g-1', title: 'Paolo Collaudo', subtitle: 'p***@example.com', destination: 'short-rent.guest' };
const INVOICE: GlobalSearchHit = {
  type: 'fiscal-document',
  id: 'd-1',
  title: '2026/12',
  subtitle: 'Paolo Collaudo · Casa del Lago',
  destination: 'short-rent.fiscal-document',
};
const LEASE: GlobalSearchHit = { type: 'lease', id: 'l-1', title: 'Marta Neri', subtitle: 'Bilocale Centro', destination: 'long-rent.lease' };
const SUPPLIER: GlobalSearchHit = { type: 'supplier', id: 's-org', title: 'Pulizie Rapide', subtitle: null, destination: 'short-rent.supplier' };

const answer = (...items: GlobalSearchHit[]): GlobalSearchResponse => ({
  groups: items.map((hit) => ({ type: hit.type, hasMore: false, items: [hit] })),
});

const byId = (items: CommandItem[], id: string) => items.find((entry) => entry.id === id);

describe('the server search of the palette (GET /api/search)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('ServerItems_BookingFoundByItsCode_OpensTheBookingWithTheIdOfTheObjectsOfThePages', () => {
    const [booking] = serverItems([BOOKING], makeContext());

    expect(booking).toMatchObject({
      id: 'booking:b-1',
      kind: 'booking',
      label: 'Paolo Collaudo',
      subtitle: 'QK300-00011 · Casa del Lago',
      to: '/app/short-rent/bookings/b-1',
      area: 'short-rent',
    });
  });

  it('ServerItems_Guest_OpensTheGuest', () => {
    expect(serverItems([GUEST], makeContext())[0]).toMatchObject({ id: 'guest:g-1', kind: 'guest', to: '/app/short-rent/guests/g-1' });
  });

  it('ServerItems_Invoice_OpensItsDetailOnThePageOfTheFiscalDocuments', () => {
    const items = serverItems([INVOICE], makeContext({ flags: { fiscalDocumentIssuance: true } }));

    expect(items[0]).toMatchObject({
      id: 'invoice:d-1',
      kind: 'invoice',
      label: '2026/12',
      to: '/app/short-rent/fiscal/documents?document=d-1',
    });
  });

  it('ServerItems_InvoiceWhileThePageOfTheFiscalDocumentsIsOff_IsLeftOut', () => {
    expect(serverItems([INVOICE], makeContext({ flags: { fiscalDocumentIssuance: false, octorateDocumentImport: false } }))).toEqual([]);
  });

  it('ServerItems_InvoiceForWhoCannotReadPayments_IsLeftOut', () => {
    const context = makeContext({
      flags: { fiscalDocumentIssuance: true },
      permissions: () => ['property.read', 'booking.read', 'guest.read'],
    });

    expect(serverItems([INVOICE, BOOKING], context).map((entry) => entry.id)).toEqual(['booking:b-1']);
  });

  it('ServerItems_LeaseWithoutTheLongRentArea_IsLeftOut', () => {
    expect(serverItems([LEASE], makeContext({ areas: ['short-rent'] }))).toEqual([]);
    expect(serverItems([LEASE], makeContext({ areas: ['short-rent', 'long-rent'] }))[0]).toMatchObject({
      id: 'lease:l-1',
      kind: 'lease',
      to: '/app/long-rent/leases/l-1',
      area: 'long-rent',
    });
  });

  it('ServerItems_Supplier_OpensItsPageByTheIdOfItsOrganization', () => {
    expect(serverItems([SUPPLIER], makeContext())[0]).toMatchObject({
      kind: 'supplier',
      to: '/app/short-rent/marketplace/suppliers/s-org',
      subtitle: undefined,
    });
  });

  it('ServerItems_UnknownDestinationOrNoTitle_IsLeftOut', () => {
    const items = serverItems(
      [
        { ...BOOKING, destination: 'somewhere.else' },
        { ...GUEST, title: '  ' },
      ],
      makeContext(),
    );

    expect(items).toEqual([]);
  });

  it('ServerSearchSource_AsksTheServerWithTheTextAndTheSignal', async () => {
    const search = vi.spyOn(searchApi, 'search').mockResolvedValue(answer(BOOKING, GUEST));
    const controller = new AbortController();

    const items = await serverSearchSource.search('QK300-00011', { signal: controller.signal, context: makeContext() });

    expect(search).toHaveBeenCalledWith('QK300-00011', { signal: controller.signal });
    expect(items.map((entry) => entry.id)).toEqual(['booking:b-1', 'guest:g-1']);
    expect(byId(items, 'booking:b-1')?.to).toBe('/app/short-rent/bookings/b-1');
  });

  it('ServerSearchSource_TextLongerThanTheServerTakes_AsksNothing', async () => {
    const search = vi.spyOn(searchApi, 'search');

    const items = await serverSearchSource.search('x'.repeat(65), { signal: new AbortController().signal, context: makeContext() });

    expect(items).toEqual([]);
    expect(search).not.toHaveBeenCalled();
  });

  it('CombineRemoteSources_PutsTheAnswersInTheOrderOfTheSourcesAndSurvivesOneThatFails', async () => {
    const failing: RemoteCommandSource = { search: () => Promise.reject(new Error('429')) };
    const guide: RemoteCommandSource = { debounceMs: 200, search: async () => [item('guide:1', 'Prenotazioni', { kind: 'guide' })] };
    const server: RemoteCommandSource = { search: async () => [item('booking:b-1', 'Paolo Collaudo', { kind: 'booking' })] };

    const combined = combineRemoteSources(server, failing, guide);
    const items = await combined.search('paolo', { signal: new AbortController().signal, context: makeContext() });

    expect(items.map((entry) => entry.id)).toEqual(['booking:b-1', 'guide:1']);
    expect(combined.debounceMs).toBe(250);
  });

  it('CombineRemoteSources_EachSourceIsAskedOnlyOnceItsOwnMinimumIsReached', async () => {
    const short = vi.fn<RemoteCommandSource['search']>(async () => []);
    const long = vi.fn<RemoteCommandSource['search']>(async () => []);
    const combined = combineRemoteSources({ minChars: 2, search: short }, { minChars: 4, search: long });

    await combined.search('pao', { signal: new AbortController().signal, context: makeContext() });

    expect(combined.minChars).toBe(2);
    expect(short).toHaveBeenCalledTimes(1);
    expect(long).not.toHaveBeenCalled();
  });
});
