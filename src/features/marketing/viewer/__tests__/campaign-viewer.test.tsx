import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import type { Campaign, CampaignDetail } from '@/types/campaign.types';
import { CampaignList } from '../campaign-list';
import { CampaignViewerPage } from '../campaign-viewer-page';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const FLAGS = { ...DEFAULT_FEATURE_FLAGS, marketingCampaignViewer: true, marketingContentStudio: true, crmMarketing: true };
const SERVER_HTML = '<!--cz-email:v2--><div style="background:#f4f1ea"><p>Ciao dal server</p></div>';

function view(node: ReactNode, path = '/app/short-rent/crm/campaigns/c1', flags = FLAGS) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <FeatureFlagsContext.Provider value={{ flags, isLoading: false }}>
      <MemoryRouter initialEntries={[path]}>
        <QueryClientProvider client={client}>
          <Routes>
            <Route path="/app/short-rent/crm/campaigns/:campaignId" element={node} />
            <Route path="/app/short-rent/crm/campaigns" element={<p>campaign list</p>} />
            <Route path="*" element={node} />
          </Routes>
        </QueryClientProvider>
      </MemoryRouter>
    </FeatureFlagsContext.Provider>,
  );
}

const detail = (extra: Partial<CampaignDetail> = {}): CampaignDetail => ({
  id: 'c1',
  propertyId: 'p1',
  propertyName: 'Villa Ulivi',
  segmentId: 's1',
  segmentName: 'Ospiti fedeli',
  assetId: 'a1',
  subject: 'Autunno in villa',
  preheader: 'Il camino è acceso',
  coverUrl: null,
  status: 'Draft',
  isAiGenerated: false,
  createdAt: '2026-11-02T10:00:00Z',
  submittedAt: null,
  approvedAt: null,
  approvedByName: null,
  scheduledAt: null,
  sentAt: null,
  sentCount: 0,
  errorCount: 0,
  unsubscribeCount: 0,
  lastError: null,
  pendingItemId: null,
  approvalExpiresAt: null,
  lastDecision: null,
  reachNow: { reachable: 4, eligible: 6, matching: 9 },
  audienceSnapshot: null,
  allowedActions: ['edit', 'submit', 'test', 'duplicate', 'delete'],
  timeline: [{ kind: 'created', at: '2026-11-02T10:00:00Z' }],
  ...extra,
});

function serve(campaign: CampaignDetail) {
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path.endsWith('/detail')) return campaign;
    if (path.endsWith('/preview')) return { subject: campaign.subject, preheader: campaign.preheader, html: SERVER_HTML, fromName: 'Villa Ulivi' };
    if (path.endsWith('/report'))
      return {
        id: campaign.id,
        sentCount: campaign.sentCount,
        errorCount: 0,
        bouncedCount: 1,
        unsubscribeCount: 0,
        visitCount: 7,
        results: { bookings: 2, revenueByCurrency: [{ currency: 'EUR', revenue: 650, count: 2 }], externalDestination: false },
      };
    throw new Error(`unexpected ${path}`);
  });
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
});

describe('campaign viewer', () => {
  it('shows the e-mail the server renders, inside the sandboxed frame', async () => {
    serve(detail());
    view(<CampaignViewerPage />);
    const frame = await screen.findByTestId('email-render-frame', {}, { timeout: 10000 });
    expect(frame.getAttribute('srcdoc')).toContain('Ciao dal server');
    expect(frame).toHaveAttribute('sandbox', '');
    expect(screen.getByTestId('email-inbox-row')).toHaveTextContent('Il camino è acceso');
  });

  it('draws only the buttons the server allows for a draft', async () => {
    serve(detail());
    view(<CampaignViewerPage />);
    const actions = await screen.findByTestId('campaign-actions');
    const labels = within(actions).getAllByRole('button').map((button) => button.textContent);
    expect(labels).toEqual(['Invia per approvazione', 'Modifica', 'Invia una prova a me', 'Duplica', 'Elimina']);
    expect(screen.getByTestId('campaign-reach-now')).toHaveTextContent('Oggi la ricevono 4 dei 9 ospiti del gruppo.');
  });

  it('submits a draft and blocks the submit when nobody can receive it', async () => {
    serve(detail());
    vi.mocked(ApiClient.post).mockResolvedValue(undefined);
    const { unmount } = view(<CampaignViewerPage />);
    fireEvent.click(await screen.findByTestId('campaign-action-submit'));
    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/c1/submit', {}));
    unmount();

    serve(detail({ reachNow: { reachable: 0, eligible: 0, matching: 5 } }));
    view(<CampaignViewerPage />);
    expect(await screen.findByTestId('campaign-action-submit')).toBeDisabled();
    expect(screen.getByTestId('campaign-blocked')).toBeInTheDocument();
  });

  it('explains a sent campaign that reached nobody, with the reasons of the send and a fix', async () => {
    serve(
      detail({
        status: 'Sent',
        sentAt: '2026-11-20T09:00:00Z',
        allowedActions: ['duplicate', 'test'],
        reachNow: null,
        audienceSnapshot: {
          at: '2026-11-20T09:00:00Z',
          matching: 21,
          eligible: 7,
          reachable: 0,
          reasons: { no_basis: 14, test_address: 7 },
          sent: 0,
          failed: 0,
          suppressed: 0,
          skipped: 0,
        },
      }),
    );
    view(<CampaignViewerPage />);
    expect(await screen.findByTestId('campaign-pill')).toHaveAttribute('data-outcome', 'sentNone');
    expect(screen.getByTestId('campaign-sent-none')).toBeInTheDocument();
    expect(screen.getByTestId('campaign-reason-no_basis')).toHaveTextContent('14');
    expect(screen.getByTestId('campaign-reason-test_address')).toHaveTextContent('example.com');
    expect(screen.getByTestId('campaign-fix-contacts')).toHaveAttribute('href', '/app/short-rent/crm/guests?email=unreachable');
    expect(screen.getByTestId('campaign-action-duplicate')).toHaveTextContent('Duplica e riusa');
    expect(await screen.findByTestId('campaign-result-bookings')).toHaveTextContent('2');
  });

  it('shows why a failed campaign did not leave and retries it as a send now', async () => {
    serve(detail({ status: 'Failed', lastError: 'campaign_send_failed', allowedActions: ['retry', 'duplicate', 'test', 'delete'] }));
    vi.mocked(ApiClient.post).mockResolvedValue(undefined);
    view(<CampaignViewerPage />);
    expect(await screen.findByTestId('campaign-failed')).toHaveTextContent('tre tentativi');
    fireEvent.click(screen.getByTestId('campaign-action-retry'));
    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/c1/send-now', {}));
  });

  it('reschedules on Rome time through the server', async () => {
    serve(detail({ status: 'Scheduled', scheduledAt: '2099-07-10T08:00:00Z', allowedActions: ['reschedule', 'unschedule', 'test', 'duplicate'] }));
    vi.mocked(ApiClient.put).mockResolvedValue(undefined);
    view(<CampaignViewerPage />);
    fireEvent.click(await screen.findByTestId('campaign-action-reschedule'));
    const input = await screen.findByTestId('campaign-schedule-input');
    expect(input).toHaveValue('2099-07-10T10:00');
    fireEvent.change(input, { target: { value: '2099-07-11T09:30' } });
    fireEvent.click(screen.getByTestId('campaign-schedule-submit'));
    await waitFor(() => expect(ApiClient.put).toHaveBeenCalledWith('/campaigns/c1/schedule', { scheduledAt: '2099-07-11T07:30:00.000Z' }));
  });

  it('asks before editing an approved campaign, which goes back to draft', async () => {
    serve(detail({ status: 'Approved', assetId: null, allowedActions: ['sendNow', 'schedule', 'edit', 'test', 'duplicate', 'delete'] }));
    vi.mocked(ApiClient.post).mockResolvedValue(undefined);
    view(<CampaignViewerPage />);
    fireEvent.click(await screen.findByTestId('campaign-action-edit'));
    fireEvent.click(await screen.findByRole('button', { name: 'Torna in bozza e modifica' }));
    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/c1/return-to-draft', {}));
  });

  it('says the page is off when the flags are off', () => {
    view(<CampaignViewerPage />, '/app/short-rent/crm/campaigns/c1', { ...FLAGS, marketingCampaignViewer: false });
    expect(screen.getByTestId('campaign-viewer-off')).toBeInTheDocument();
    expect(ApiClient.get).not.toHaveBeenCalled();
  });
});

const row = (extra: Partial<Campaign>): Campaign => ({
  id: 'r1',
  propertyId: null,
  segmentId: 's1',
  segmentName: 'Ospiti fedeli',
  subject: 'Offerta',
  body: '',
  status: 'Draft',
  scheduledAt: null,
  sentAt: null,
  createdAt: '2026-11-02T10:00:00Z',
  sentCount: 0,
  errorCount: 0,
  unsubscribeCount: 0,
  isAiGenerated: false,
  ...extra,
});

describe('campaign list', () => {
  it('links each row to its page, names «Tutte le case» and «Nessuna casa» and never shows a zero send as a success', async () => {
    vi.mocked(ApiClient.get).mockResolvedValue({ count: 3, eligible: 3, matching: 8 });
    view(
      <CampaignList
        campaigns={[
          row({ id: 'r1', status: 'Sent', sentAt: '2026-11-20T09:00:00Z', propertyId: 'p1', propertyName: 'Villa Ulivi' }),
          row({ id: 'r2' }),
          row({ id: 'r3', subjectKind: 'brand' }),
        ]}
      />,
      '/list',
    );
    const rows = screen.getAllByTestId('campaign-row');
    expect(within(rows[2]).getByTestId('campaign-row-property')).toHaveTextContent('Nessuna casa');
    expect(within(rows[0]).getByTestId('campaign-pill')).toHaveTextContent('Non partita');
    expect(within(rows[0]).getByTestId('campaign-row-property')).toHaveTextContent('Villa Ulivi');
    expect(within(rows[1]).getByTestId('campaign-row-property')).toHaveTextContent('Tutte le case');
    expect(within(rows[1]).getByTestId('campaign-row-open')).toHaveAttribute('href', '/app/short-rent/crm/campaigns/r2');
    expect(await within(rows[1]).findByTestId('campaign-row-reach')).toHaveTextContent('3 ospiti raggiungibili su 8');
    expect(ApiClient.get).toHaveBeenCalledWith('/campaigns/segments/s1/preview', undefined);
  });

  it('filters by status', () => {
    view(<CampaignList campaigns={[row({ id: 'r1', status: 'Sent', sentCount: 2, sentAt: '2026-11-20T09:00:00Z' }), row({ id: 'r2' })]} />, '/list');
    fireEvent.click(screen.getByTestId('campaign-filter-drafts'));
    expect(screen.getAllByTestId('campaign-row')).toHaveLength(1);
    fireEvent.click(screen.getByTestId('campaign-filter-scheduled'));
    expect(screen.getByTestId('campaign-list-empty')).toBeInTheDocument();
  });
});
