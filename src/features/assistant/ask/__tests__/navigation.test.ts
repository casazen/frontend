import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bookingsApi } from '@/api/bookings.api';
import { internalActivitiesApi } from '@/api/internal-activities.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import type { CommandContext } from '@/components/shared/command-palette/types';
import { ApiClient } from '@/api/client';
import type { BookingListItem } from '@/types';
import { availableTopics, fiscalPeriod, resolveAsk } from '../navigation';

vi.mock('@/api/bookings.api', () => ({ bookingsApi: { search: vi.fn() } }));
vi.mock('@/api/internal-activities.api', () => ({ internalActivitiesApi: { getPending: vi.fn() } }));
vi.mock('@/api/client', () => ({ ApiClient: { post: vi.fn().mockRejectedValue(new Error('offline')) } }));
vi.mock('@/lib/manual/manual-search', () => ({ searchManual: vi.fn().mockResolvedValue([]) }));

const context = {
  t: ((name: string) => name) as CommandContext['t'],
  activeArea: 'short-rent',
  areas: [],
  hasPermission: () => true,
  flags: { ...DEFAULT_FEATURE_FLAGS, routines: true, fiscalDocumentIssuance: true, guestPortal: true },
  canOpenPath: () => true,
  locale: 'it',
} as CommandContext;
const ask = (query: string, current = context) => resolveAsk(query, current, 'Quokka360', new AbortController().signal);
const booking = (id: string) => ({
  id, bookingCode: 'REF-' + id, propertyName: 'Loft', checkInDate: '2026-10-03', guest: { firstName: 'Giulia', lastName: 'Rossi' },
} as BookingListItem);
const setBookings = (...items: BookingListItem[]) =>
  vi.mocked(bookingsApi.search).mockResolvedValue({ items, totalCount: items.length, page: 1, pageSize: 20 });

describe('Ask CasaZen navigation', () => {
  beforeEach(() => vi.clearAllMocks());

  it('opens a single exact booking and offers a choice when homonyms exist', async () => {
    setBookings(booking('one'));
    expect(await ask('Apri la prenotazione di Giulia Rossi')).toMatchObject({ direct: true, links: [{ to: '/app/short-rent/bookings/one' }] });
    setBookings(booking('one'), booking('two'));
    const answer = await ask('Apri la prenotazione di Giulia Rossi');
    expect(answer.direct).toBeUndefined();
    expect(answer.links.slice(0, 2).map(link => link.to)).toEqual(['/app/short-rent/bookings/one', '/app/short-rent/bookings/two']);
  });

  it('suggests similar bookings without opening them and avoids lookup without permission', async () => {
    vi.mocked(bookingsApi.search).mockResolvedValueOnce({ items: [], totalCount: 0, page: 1, pageSize: 20 });
    setBookings(booking('one'));
    expect(await ask('Apri la prenotazione di Giula Rossi')).toMatchObject({ message: 'ask.bookingChoices' });
    expect(vi.mocked(bookingsApi.search).mock.lastCall?.[0].q).toBe('Rossi');
    vi.clearAllMocks();
    expect(await ask('Apri la prenotazione di Giulia Rossi', { ...context, hasPermission: () => false })).toEqual({ links: [], message: 'ask.accessUnavailable' });
    expect(bookingsApi.search).not.toHaveBeenCalled();
  });

  it('routes presets and custom agents, settings and Alloggiati', async () => {
    expect((await ask('Voglio creare una routine per gestire le mail del checkin')).links[0].to).toContain('view=library&preset=arrival');
    expect((await ask('Crea una routine per aggiornare i tag')).links[0]).toMatchObject({ to: '/app/short-rent/automations?view=create', state: { agentObjective: expect.any(String) } });
    expect((await ask('Apri i settings')).links[0].to).toBe('/app/short-rent/settings/organization');
    expect((await ask('Apri il report degli alloggiati')).links[0].to).toBe('/app/short-rent/alloggiati/reports');
  });

  it('leads the routines to «Agenti AI» when the engine is on', async () => {
    const withAgents = { ...context, flags: { ...context.flags, agentEngine: true } } as CommandContext;
    expect((await ask('Voglio creare una routine per gestire le mail del checkin', withAgents)).links[0].to).toBe('/app/short-rent/settings/agents?view=library&preset=arrival');
    expect((await ask('Crea una routine per aggiornare i tag', withAgents)).links[0]).toMatchObject({ to: '/app/short-rent/settings/agents?view=create', state: { agentObjective: expect.any(String) } });
  });

  it('prefills an invitation in the current organization and applies a calendar period', async () => {
    expect(await ask('Invita Marco come collaboratore in Quokka')).toMatchObject({ direct: true, links: [{
      to: '/app/account/people/invite?role=collaborator&area=short-rent', state: { invite: { name: 'Marco', email: '' } },
    }] });
    expect((await ask('Invita Marco come collaboratore in Altra')).links).toEqual([]);
    expect(fiscalPeriod('fammi vedere le fatture di ottobre', '2026-11-18')).toBe('?from=2026-10-01&to=2026-10-31');
    expect((await ask('Fammi vedere le fatture di ottobre 2026')).links[0].to)
      .toBe('/app/short-rent/fiscal/documents?from=2026-10-01&to=2026-10-31&kind=Invoice');
  });

  it('answers a how-to question with its topic, without asking the model, and never with the manual', async () => {
    const { searchManual } = await import('@/lib/manual/manual-search');
    expect(await ask("Come imposto le istruzioni d'arrivo?")).toEqual({ links: [], topic: 'arrival-instructions' });
    expect(await ask('Where do I put the wifi password?')).toEqual({ links: [], topic: 'access-wifi' });
    expect(await ask('Cosa visitare vicino a casa?')).toEqual({ links: [], topic: 'local-tips' });
    expect(ApiClient.post).not.toHaveBeenCalled();
    expect(searchManual).not.toHaveBeenCalled();
  });

  it('refuses a topic whose page the user may not open, and never offers it to the model', async () => {
    const withoutPortal = { ...context, flags: { ...context.flags, guestPortal: false } };
    expect(await ask('Come imposto le istruzioni di arrivo?', withoutPortal)).toEqual({ links: [], message: 'ask.accessUnavailable' });

    await ask('Come faccio a mettere in pausa una casa?', withoutPortal);
    const body = vi.mocked(ApiClient.post).mock.lastCall?.[1] as { topics: { id: string }[] };
    const offered = body.topics.map((topic) => topic.id);
    expect(offered).not.toContain('arrival-instructions');
    expect(offered).not.toContain('guest-extras');
    expect(offered).toContain('house-rules');
  });

  it('withholds a topic whose link needs a permission the role lacks', async () => {
    const reader = { ...context, hasPermission: (_area: string, permission: string) => permission !== 'property.write' };
    expect(await ask('Come scrivo le regole della casa?', reader)).toEqual({ links: [], message: 'ask.accessUnavailable' });
    expect(await ask('Come collego il calendario di Airbnb?', reader)).toEqual({ links: [], topic: 'ical-calendars' });
    // Who may only read the properties still sees their prices: the answer opens the prices of the property instead of the wizard.
    expect(await ask('Dove vedo i prezzi dell’immobile?', reader)).toEqual({ links: [], topic: 'prices' });
    expect(await ask('Qual è il prezzo per notte?', reader)).toEqual({ links: [], topic: 'prices' });
  });

  it('explains the main areas of the app as topics', async () => {
    expect((await ask('Come funziona Alloggiati?')).topic).toBe('alloggiati');
    expect((await ask('Come si calcola la tassa di soggiorno?')).topic).toBe('tourist-tax');
    expect((await ask('Dove inserisco il CIN?')).topic).toBe('cin');
    expect((await ask('Come faccio a far pagare gli ospiti con carta? Uso Stripe')).topic).toBe('online-payments');
    expect((await ask('Come registro il contratto di locazione?')).topic).toBe('lease-contracts');
    expect((await ask('Mi serve un idraulico')).topic).toBe('supplier-interventions');
    expect((await ask('Come scrivo la descrizione dell’annuncio?')).topic).toBe('listing-texts');
    expect((await ask('Dove carico le foto?')).topic).toBe('property-photos');
    expect(ApiClient.post).not.toHaveBeenCalled();
  });

  it('leaves the questions that only share a common word with a topic to the model and the pages', async () => {
    for (const question of [
      'Come cambio la copertina del sito?',
      'Come contatto il supporto tecnico?',
      'Come aggiungo un fornitore fidato?',
      'Come pubblico l’annuncio su Booking?',
      'How do I review the guest documents?',
      'Quanto costa il prezzo dell’abbonamento?',
    ]) {
      expect((await ask(question)).topic, question).toBeUndefined();
    }
    expect(ApiClient.post).toHaveBeenCalledTimes(6);
    expect((await ask('Come cambio il prezzo per notte?')).topic).toBe('prices');
  });

  it('in another area answers by its own pages, not with a topic of the short rents it cannot open', async () => {
    const supplier = {
      ...context,
      activeArea: 'supplier',
      hasPermission: (area: string) => area === 'supplier',
    } as CommandContext;
    for (const question of ['Come sincronizzo il calendario iCal?', 'Come collego Stripe?', 'Dove vedo le richieste di manutenzione?']) {
      const answer = await ask(question, supplier);
      expect(answer.topic, question).toBeUndefined();
      expect(answer.message, question).not.toBe('ask.accessUnavailable');
    }

    const supplierAndHost = { ...supplier, hasPermission: () => true } as CommandContext;
    expect((await ask('Come collego Stripe?', supplierAndHost)).topic).toBeUndefined();
    expect((await ask('Come funziona la tassa di soggiorno?', supplierAndHost)).topic).toBe('tourist-tax');
  });

  it('keeps every topic within the limits the backend accepts', () => {
    const topics = availableTopics(context);
    expect(topics.length).toBeLessThanOrEqual(60);
    expect(new Set(topics.map((topic) => topic.id)).size).toBe(topics.length);
    for (const topic of topics) {
      expect(topic.id).toMatch(/^[a-z][a-z0-9.-]{1,39}$/);
      expect(topic.hint.length).toBeLessThanOrEqual(160);
    }
  });

  it('takes the topic the model recognizes only among the ones it was offered', async () => {
    vi.mocked(ApiClient.post).mockResolvedValueOnce({ kind: 'topic', term: 'departure-instructions' });
    expect(await ask('Cosa dico agli ospiti prima che se ne vadano?')).toEqual({ links: [], topic: 'departure-instructions' });
    const body = vi.mocked(ApiClient.post).mock.lastCall?.[1] as { text: string; topics: { id: string; hint: string }[] };
    expect(body.topics.map((topic) => topic.id)).toContain('departure-instructions');
    expect(body.topics.every((topic) => topic.hint.length > 0 && topic.hint.length <= 160)).toBe(true);

    vi.mocked(ApiClient.post).mockResolvedValueOnce({ kind: 'topic', term: 'invented' });
    expect(await ask('Cosa dico agli ospiti prima che se ne vadano?')).toEqual({ links: [], message: 'ask.notUnderstood', notUnderstood: true });
  });

  it('says it did not understand instead of pointing to the manual', async () => {
    expect(await ask('Qual è il senso della vita?')).toEqual({ links: [], message: 'ask.notUnderstood', notUnderstood: true });
  });

  it('reads the current to-do list with routine reminders excluded', async () => {
    vi.mocked(internalActivitiesApi.getPending).mockResolvedValue([]);
    expect((await ask('Dimmi se ci sono cose da fare')).links[0].to).toBe('/app/short-rent/activities');
    expect(internalActivitiesApi.getPending).toHaveBeenCalledWith(true);
  });
});
