import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import i18n from '@/i18n/config';
import { panelOf } from '../panel-registry';
import { PanelSheet } from '../panel-sheet';

const server = vi.hoisted(() => ({
  routes: new Map<string, unknown>(),
  calls: [] as { method: string; url: string; body: unknown }[],
  roleKey: 'property_owner',
  denied: new Set<string>(),
}));

vi.mock('@/lib/axios', async (importOriginal) => {
  const answer = async (method: string, url: string, body?: unknown) => {
    server.calls.push({ method, url, body });
    const key = `${method} ${url}`;
    if (!server.routes.has(key)) throw Object.assign(new Error(`no route ${key}`), { isAxiosError: true, response: { status: 404, data: {} } });
    const value = server.routes.get(key);
    const data = typeof value === 'function' ? (value as (body: unknown) => unknown)(body) : value;
    if (data instanceof Error) throw data;
    return { data };
  };
  return {
    ...(await importOriginal<object>()),
    default: {
      get: (url: string) => answer('GET', url),
      post: (url: string, body?: unknown) => answer('POST', url, body),
      put: (url: string, body?: unknown) => answer('PUT', url, body),
      delete: (url: string) => answer('DELETE', url),
    },
  };
});
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({ hasPermission: (_: string, permission: string) => !server.denied.has(permission), contexts: [{ contextKey: 'short-rent', roleKey: server.roleKey }] }),
}));

const flags = { ...DEFAULT_FEATURE_FLAGS, agencyTier: true, dashboardTodayCards: true, dashboardCleaningAssign: true, fiscalDocumentIssuance: true, taxReportingExports: true };
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags, isLoading: false }) }));

const access = { can: () => true, flags };
type Row = Partial<WorkItem['row']>;

function activity(action: string, entityType: string, entityId: string, activityType = action, reason: string | null = null): Row {
  return {
    activityType,
    source: { activity: { id: 'activity-1', activityType, action, entityType, entityId, propertyId: null, dueAt: null, urgency: 'High', reason, createdAt: '2026-12-18T08:00:00Z' } },
  };
}

function work(row: Row, extra: Partial<WorkItem> = {}): WorkItem {
  return { row: { id: 'w1', title: 'Lavoro', to: '/app/w1', property: { id: 'p1', name: 'Villa Ulivo' }, ...row }, group: 'today', index: 0, propertyId: 'p1', bookingId: null, ...extra };
}

function open(item: WorkItem) {
  const def = panelOf(item, access);
  if (!def) throw new Error('no panel');
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><PanelSheet item={item} def={def} today="2026-12-18" phone={false} onClose={vi.fn()} onNext={vi.fn()} onDone={vi.fn()} /></MemoryRouter>
    </QueryClientProvider>,
  );
  return def.kind;
}

const writes = () => server.calls.filter((call) => call.method !== 'GET');
const submit = async () => fireEvent.click(await screen.findByTestId('panel-submit'));

beforeEach(async () => {
  await i18n.changeLanguage('it');
  server.routes.clear();
  server.calls.length = 0;
  server.denied.clear();
  server.roleKey = 'property_owner';
});

describe('who takes each activity', () => {
  it.each<[string, Row, Partial<WorkItem>?]>([
    ['cleaning-assign', { activityType: 'CleaningDue' }, { bookingId: 'b1' }],
    ['cleaning-move', { activityType: 'CleaningDateChanged' }, { bookingId: 'b1' }],
    ['cleaning-vat', activity('AnswerCleaningVat', 'ServiceRequest', 's1', 'CleaningVatToState')],
    ['collect-balance', { taskType: 'CollectBalance' }, { bookingId: 'b1' }],
    ['failed-payment', { taskType: 'ReviewFailedPayment' }, { bookingId: 'b1' }],
    ['issue-invoice', activity('ReviewFiscalDocument', 'FiscalDocument', 'd1', 'ReviewFiscalDocument', 'fiscal_document_to_issue')],
    ['self-billing', activity('ReviewSelfBilling', 'SelfBillingPeriod:2026-11', 'p1')],
    ['company-tenant', activity('Decide', 'Booking', 'b1', 'CompanyTenantDecision')],
    ['fix-listing', activity('FixListing', 'ListingChannelState', 'l1', 'PublicationError')],
    ['imported-home', activity('ReviewImportedProperty', 'Property', 'p1')],
    ['activate-home', { taskType: 'ActivateProperty' }],
    ['channel-setup', activity('ResumeWizard', 'OnboardingPanelStep', 'x1')],
    ['reconnect-channels', activity('ReconnectChannel', 'OctorateConnection', 'x1')],
    ['match-listing', activity('ConfirmChannelMapping', 'OctorateConnection', 'x1')],
    ['same-nights', { taskType: 'ResolveCalendarConflict' }, { bookingId: 'b1' }],
    ['two-versions', { activityType: 'BookingSyncConflict' }, { bookingId: 'b1' }],
    ['renew-owner-document', activity('RenewOwnerDocument', 'OwnerDocumentVersion', 'v1')],
    ['statement-notice', activity('Open', 'OwnerStatementVersion', 'v1', 'OwnerStatementNoticeFailed')],
    ['owner-stay', activity('ReviewOwnerStay', 'OwnerStayRequest', 'o1')],
    ['owner-issuer', activity('ReviewFiscalDocument', 'PropertyOwner', 'o1')],
  ])('%s', (kind, row, extra) => {
    expect(panelOf(work(row, extra), access)?.kind).toBe(kind);
  });

  it('leaves the card as it was for who may not do the work', () => {
    expect(panelOf(work({ taskType: 'CollectBalance' }, { bookingId: 'b1' }), { ...access, can: () => false })).toBeUndefined();
  });
});

describe('the cleaning', () => {
  const cleaning = { serviceRequestId: 's1', status: 'Accepted', supplierOrgId: 'sup1', supplierName: 'Pulito TEST' };
  const schedule = {
    bookingId: 'b1', propertyId: 'p1', cleaning, currentStart: '2026-12-20T11:00:00', suggestedStart: '2026-12-21T10:30:00',
    checkInDate: '2026-12-18', checkOutDate: '2026-12-21', durationMinutes: 120, canMove: true, supplierFree: true,
  };

  it('is assigned with one tap when the usual supplier is known', async () => {
    server.routes.set('GET /bookings/b1/cleaning', {
      bookingId: 'b1', propertyId: 'p1', checkOutDate: '2026-12-21', cleaning: null, suggestedStart: '2026-12-21T10:30:00', durationMinutes: 120, currency: 'EUR',
      candidates: [{ supplierOrgId: 'sup1', name: 'Pulito TEST', own: true, isDefault: true, agreedPriceCents: 6000, free: true }],
    });
    server.routes.set('PUT /bookings/b1/cleaning', { outcome: 'created', cleaning });
    open(work({ activityType: 'CleaningDue' }, { bookingId: 'b1' }));
    await submit();
    expect(await screen.findByTestId('panel-done')).toHaveTextContent('Richiesta inviata a Pulito TEST');
    expect(writes()).toEqual([{ method: 'PUT', url: '/bookings/b1/cleaning', body: { supplierOrgId: 'sup1', start: '2026-12-21T10:30' } }]);
  });

  it('moves to the day the stay now ends, and tells the supplier', async () => {
    server.routes.set('GET /bookings/b1/cleaning/schedule', schedule);
    server.routes.set('PUT /bookings/b1/cleaning/schedule', { outcome: 'moved', cleaning, start: '2026-12-21T10:30:00' });
    open(work({ activityType: 'CleaningDateChanged' }, { bookingId: 'b1' }));
    await submit();
    expect(await screen.findByTestId('panel-done')).toHaveTextContent('Abbiamo avvisato Pulito TEST.');
    expect(writes()[0].body).toEqual({ start: '2026-12-21T10:30' });
  });

  it('is cancelled only with a reason', async () => {
    server.routes.set('GET /bookings/b1/cleaning/schedule', schedule);
    server.routes.set('POST /bookings/b1/cleaning/cancel', { outcome: 'cancelled' });
    open(work({ activityType: 'CleaningDateChanged' }, { bookingId: 'b1' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Annulla la pulizia' }));
    await submit();
    expect(writes()).toHaveLength(0);
    fireEvent.change(screen.getByLabelText(/Perché la annulli/), { target: { value: 'Pulisco io' } });
    await submit();
    expect(await screen.findByTestId('panel-done')).toHaveTextContent('Pulizia annullata');
    expect(writes()).toEqual([{ method: 'POST', url: '/bookings/b1/cleaning/cancel', body: { reason: 'Pulisco io' } }]);
  });
});

describe('the calendar that stopped', () => {
  const feed = { feedId: 'f1', propertyId: 'p1', propertyName: 'Torretta', channel: 'Vrbo', label: null, lastError: null, lastErrorCode: null, lastImportAt: null };
  const stuck = () => work({ source: { feed } } as unknown as Row);

  it('takes only an https address, and replaces it without disconnecting', async () => {
    server.routes.set('PUT /properties/p1/ical/feeds/f1/url', { id: 'f1' });
    expect(open(stuck())).toBe('stuck-calendar');
    const address = await screen.findByLabelText(/Nuovo indirizzo del calendario/);
    await waitFor(() => expect(address).toHaveFocus());
    fireEvent.change(address, { target: { value: 'http://calendar.example.com/a.ics' } });
    await submit();
    expect(await screen.findByTestId('panel-error')).toHaveTextContent('https://');
    expect(writes()).toHaveLength(0);
    fireEvent.change(address, { target: { value: ' https://calendar.example.com/a.ics ' } });
    await submit();
    expect(await screen.findByTestId('panel-done')).toHaveTextContent('Indirizzo sostituito');
    expect(writes()).toEqual([{ method: 'PUT', url: '/properties/p1/ical/feeds/f1/url', body: { importUrl: 'https://calendar.example.com/a.ics' } }]);
  });
});

describe('the listing a channel refused', () => {
  it('shows the text without the phone number before it is published', async () => {
    server.routes.set('GET /properties/p1/channel-status', { channels: [{ channel: 'Airbnb', status: 'ToFix', missing: [], reason: 'Numero di telefono nel testo' }] });
    server.routes.set('GET /properties/p1', { id: 'p1', name: 'Casa Glicine', description: 'Vicino al lago. Chiama il +39 000 000 0000.', currency: 'EUR' });
    server.routes.set('GET /properties/p1/site-profile', { translations: { en: { description: 'Near the lake.' } } });
    server.routes.set('PUT /properties/p1', null);
    open(work(activity('FixListing', 'ListingChannelState', 'l1', 'PublicationError')));
    const text = await screen.findByLabelText(/Descrizione in italiano/);
    expect(screen.queryByLabelText(/Descrizione in inglese/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Toglilo per me' }));
    expect(text).toHaveValue('Vicino al lago.');
    expect(writes()).toHaveLength(0);
    await submit();
    await waitFor(() => expect(writes()[0]).toEqual({ method: 'PUT', url: '/properties/p1', body: { description: 'Vicino al lago.' } }));
  });
});

describe('the document of an owner', () => {
  const version = (id: string, versionNumber: number) => ({ id, versionNumber });
  const shared = {
    ownerName: 'Renzo TEST', visible: true, downloads: 0,
    document: { id: 'doc1', propertyOwnerId: 'o1', propertyId: 'p1', propertyName: 'Casa Glicine', title: 'Assicurazione', expiresOn: '2026-12-23', expiryState: 'expiring', versions: [version('v1', 1)], updatedAt: '2026-01-01T00:00:00Z' },
  };
  const renewal = () => work(activity('RenewOwnerDocument', 'OwnerDocumentVersion', 'v1'));
  const pdf = new File(['x'], 'polizza.pdf', { type: 'application/pdf' });
  const drop = () => fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [pdf] } });

  beforeEach(() => server.routes.set('GET /owner-collaboration/documents', [shared]));

  it('is renewed from the day after the old one ends', async () => {
    server.routes.set('POST /owner-collaboration/documents/doc1/versions', shared);
    open(renewal());
    expect(await screen.findByLabelText(/Valido dal/)).toHaveValue('2026-12-24');
    await submit();
    expect(writes()).toHaveLength(0);
    drop();
    fireEvent.change(screen.getByLabelText(/Scade il/), { target: { value: '2027-12-23' } });
    await submit();
    expect(await screen.findByTestId('panel-done')).toHaveTextContent('Nuovo documento salvato');
    const body = writes()[0].body as FormData;
    expect([body.get('effectiveFrom'), body.get('expiresOn'), (body.get('file') as File).name]).toEqual(['2026-12-24', '2027-12-23', 'polizza.pdf']);
  });

  it('is not saved when it ends before it starts', async () => {
    open(renewal());
    fireEvent.change(await screen.findByLabelText(/Scade il/), { target: { value: '2026-12-20' } });
    drop();
    await submit();
    expect(await screen.findByTestId('panel-error')).toHaveTextContent('La scadenza viene prima');
    expect(writes()).toHaveLength(0);
  });

  it('is asked for with words the person reads first, and not twice in a day', async () => {
    server.routes.set('POST /owner-collaboration/ask', { alreadyAsked: true, emailsQueued: 0, conversation: {} });
    open(renewal());
    fireEvent.click(await screen.findByRole('button', { name: 'Chiedilo a Renzo TEST' }));
    expect(screen.getByLabelText(/Messaggio a Renzo/)).toHaveValue('Ciao, il documento «Assicurazione» vale fino al 23 dicembre 2026. Ci mandi quello nuovo in risposta a questo messaggio?');
    expect(writes()).toHaveLength(0);
    await submit();
    expect(await screen.findByTestId('panel-error')).toHaveTextContent('nelle ultime 24 ore');
    expect(screen.queryByTestId('panel-done')).not.toBeInTheDocument();
    expect(writes()[0].body).toMatchObject({ ownerId: 'o1', topic: 'document', documentId: 'doc1' });
  });

  it('is withdrawn after what happens has been said', async () => {
    server.routes.set('POST /owner-collaboration/documents/doc1/revoke', shared);
    open(renewal());
    fireEvent.click(await screen.findByRole('button', { name: /ritira il documento/ }));
    expect(screen.getByText(/non lo vede più nel suo portale/)).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
    await submit();
    expect(await screen.findByTestId('panel-done')).toHaveTextContent('Documento ritirato');
  });

  it('is for the administrator only', async () => {
    server.roleKey = 'collaborator';
    open(renewal());
    expect(await screen.findByText('Questo lavoro è di chi amministra l\'organizzazione.')).toBeInTheDocument();
    expect(server.calls).toHaveLength(0);
  });
});

describe('the owner who wants the house', () => {
  const request = {
    ownerName: 'Ada TEST',
    stay: { id: 'st1', propertyOwnerId: 'o1', propertyId: 'p1', propertyName: 'Villa Ulivo', startDate: '2027-01-10', endDate: '2027-01-15', nights: 5, state: 'requested' },
  };

  it('gets the answer and then the words, and a lost message never undoes the decision', async () => {
    server.routes.set('GET /owner-stays', [request]);
    server.routes.set('POST /owner-stays/st1/approve', request);
    server.routes.set('POST /owner-collaboration/ask', new Error('down'));
    open(work(activity('ReviewOwnerStay', 'OwnerStayRequest', 'st1')));
    fireEvent.change(await screen.findByLabelText(/Messaggio a Ada/), { target: { value: 'Ti aspettiamo' } });
    await submit();
    expect(await screen.findByTestId('panel-done')).toHaveTextContent('il messaggio a Ada TEST non è partito');
    expect(writes().map((call) => call.url)).toEqual(['/owner-stays/st1/approve', '/owner-collaboration/ask']);
  });
});

describe('the invoice to issue', () => {
  const document = {
    id: 'd1', source: 'CasaZen', kind: 'Invoice', status: 'Draft', paymentState: 'paid', sdiStatus: 'not_sent', number: null, currency: 'EUR', total: 320, taxableBase: 290.91, vatAmount: 29.09, stampDuty: 0,
    recipientName: 'Omar TEST', replacesDocumentId: null, lines: [{ lineNumber: 1, description: 'Soggiorno', quantity: 1, unitPrice: 290.91, vatRatePercent: 10, totalPrice: 290.91 }],
  };

  it('is issued once, only after the data have been checked, and with the consequence on screen', async () => {
    server.routes.set('GET /fiscal/documents/d1', document);
    server.routes.set('POST /fiscal/documents/d1/issue', { ...document, status: 'Issued', number: 'TEST/2026/113' });
    open(work(activity('ReviewFiscalDocument', 'FiscalDocument', 'd1', 'ReviewFiscalDocument', 'fiscal_document_to_issue')));
    const checked = await screen.findByTestId('invoice-checked');
    expect(within(screen.getByTestId('today-panel')).getByText(i18n.t('fiscalDocuments.issue.consequence'))).toBeInTheDocument();
    await submit();
    expect(writes()).toHaveLength(0);
    fireEvent.click(checked.matches('input') ? checked : checked.querySelector('input')!);
    await submit();
    await submit();
    expect(await screen.findByTestId('panel-done')).toBeInTheDocument();
    expect(writes()).toHaveLength(1);
  });
});
