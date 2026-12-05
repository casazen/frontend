import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import type { Campaign } from '@/types/campaign.types';
import { CampaignCard } from '../campaign-card';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function view(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>{node}</QueryClientProvider>
    </MemoryRouter>,
  );
}

const campaign = (extra: Partial<Campaign> = {}): Campaign => ({
  id: 'first',
  segmentId: 'audience',
  segmentName: 'Ospiti fedeli',
  subject: 'Torna a trovarci',
  body: 'Ciao!\nTi aspettiamo.',
  status: 'Sent',
  scheduledAt: null,
  sentAt: '2026-11-21T10:00:00Z',
  createdAt: '2026-11-20T10:00:00Z',
  sentCount: 0,
  errorCount: 0,
  unsubscribeCount: 0,
  isAiGenerated: false,
  ...extra,
});

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(ApiClient.get).mockResolvedValue({ id: 'first', sentCount: 0, errorCount: 0, bouncedCount: 0, unsubscribeCount: 0, visitCount: null });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('campaign card', () => {
  it('explains why a sent campaign reached nobody and links to the guests', () => {
    view(<CampaignCard campaign={campaign()} />);
    const notice = screen.getByTestId('campaign-none-sent');
    expect(notice).toHaveTextContent("Nessun ospite del gruppo poteva ricevere l'e-mail: servono il consenso marketing e un indirizzo valido.");
    expect(screen.getByRole('link', { name: 'Controlla gli ospiti' })).toHaveAttribute('href', '/app/short-rent/crm/guests');
  });

  it('blames the sending service, not the guests, when every e-mail failed', () => {
    view(<CampaignCard campaign={campaign({ errorCount: 3 })} />);
    expect(screen.getByTestId('campaign-none-sent')).toHaveTextContent("Il servizio di invio non ha consegnato l'e-mail a nessuno dei 3 ospiti raggiungibili.");
    expect(screen.queryByRole('link', { name: 'Controlla gli ospiti' })).toBeNull();
  });

  it('says nothing more when the campaign reached someone or is not sent yet', () => {
    const { unmount } = view(<CampaignCard campaign={campaign({ sentCount: 4 })} />);
    expect(screen.queryByTestId('campaign-none-sent')).toBeNull();
    unmount();
    view(<CampaignCard campaign={campaign({ status: 'Draft', sentAt: null })} />);
    expect(screen.queryByTestId('campaign-none-sent')).toBeNull();
  });

  it('stops a draft or an approved campaign whose group reaches nobody from going on', async () => {
    vi.mocked(ApiClient.get).mockImplementation(async (path: string) => (path === '/campaigns/segments/audience/preview' ? { count: 0 } : {}));
    const { unmount } = view(<CampaignCard campaign={campaign({ status: 'Draft', sentAt: null })} />);
    expect(await screen.findByTestId('campaign-card-unreachable')).toHaveTextContent('Per inviarla serve almeno un ospite raggiungibile.');
    expect(screen.getByRole('button', { name: 'Invia per approvazione' })).toBeDisabled();
    unmount();

    view(<CampaignCard campaign={campaign({ status: 'Approved', sentAt: null })} />);
    expect(await screen.findByTestId('campaign-card-unreachable')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Domani alle 10' }));
    expect(screen.getByRole('button', { name: /Programma/ })).toBeDisabled();
  });

  it('stops a draft whose group nobody could receive even next month', async () => {
    vi.mocked(ApiClient.get).mockImplementation(async (path: string) => (path === '/campaigns/segments/audience/preview' ? { count: 0, eligible: 0, matching: 6 } : {}));
    view(<CampaignCard campaign={campaign({ status: 'Draft', sentAt: null })} />);
    expect(await screen.findByTestId('campaign-card-unreachable')).toHaveTextContent('Per inviarla serve almeno un ospite raggiungibile.');
    expect(screen.queryByTestId('campaign-card-capped')).toBeNull();
    expect(screen.getByRole('button', { name: 'Invia per approvazione' })).toBeDisabled();
  });

  it('only warns when the guests of the group already got all of this month’s e-mails, and lets it be scheduled from next month', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-05T09:00:00Z'));
    vi.mocked(ApiClient.get).mockImplementation(async (path: string) => (path === '/campaigns/segments/audience/preview' ? { count: 0, eligible: 4, matching: 6 } : {}));
    const { unmount } = view(<CampaignCard campaign={campaign({ status: 'Draft', sentAt: null })} />);
    expect(await screen.findByTestId('campaign-card-capped')).toHaveTextContent(
      'Questi ospiti hanno già ricevuto tutte le e-mail di questo mese: se la programmi dal mese prossimo, partirà.',
    );
    expect(screen.queryByTestId('campaign-card-unreachable')).toBeNull();
    expect(screen.getByRole('button', { name: 'Invia per approvazione' })).toBeEnabled();
    unmount();

    view(<CampaignCard campaign={campaign({ status: 'Approved', sentAt: null })} />);
    expect(await screen.findByTestId('campaign-card-capped')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Domani alle 10' }));
    expect(screen.getByRole('button', { name: /Programma/ })).toBeDisabled();
    expect(screen.getByTestId('campaign-schedule-next-month')).toHaveTextContent('Scegli una data dal mese prossimo');
    fireEvent.change(screen.getByLabelText('Programma invio'), { target: { value: '2027-01-10T10:00' } });
    expect(screen.getByRole('button', { name: /Programma$/ })).toBeEnabled();
    expect(screen.queryByTestId('campaign-schedule-next-month')).toBeNull();
  });

  it('stops a draft or an approved campaign while marketing e-mails are paused, without calling its guests capped', async () => {
    vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
      if (path === '/campaigns/segments/audience/preview') return { count: 0, eligible: 4, matching: 6 };
      if (path === '/campaigns/studio/settings') return { monthlyEmailLimit: 0 };
      return {};
    });
    const { unmount } = view(<CampaignCard campaign={campaign({ status: 'Draft', sentAt: null })} />);
    expect(await screen.findByTestId('campaign-card-paused')).toHaveTextContent('Le e-mail di marketing sono in pausa');
    expect(screen.queryByTestId('campaign-card-capped')).toBeNull();
    expect(screen.queryByText(/hanno già ricevuto tutte le e-mail/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Invia per approvazione' })).toBeDisabled();
    unmount();

    view(<CampaignCard campaign={campaign({ status: 'Approved', sentAt: null })} />);
    expect(await screen.findByTestId('campaign-card-paused')).toBeVisible();
    fireEvent.change(screen.getByLabelText('Programma invio'), { target: { value: '2099-01-10T10:00' } });
    expect(screen.getByRole('button', { name: /Programma$/ })).toBeDisabled();
  });

  it('lets a draft go on when its group reaches someone', async () => {
    vi.mocked(ApiClient.get).mockImplementation(async (path: string) => (path === '/campaigns/segments/audience/preview' ? { count: 3 } : {}));
    view(<CampaignCard campaign={campaign({ status: 'Draft', sentAt: null })} />);
    await waitFor(() => expect(vi.mocked(ApiClient.get).mock.calls.some(([path]) => path === '/campaigns/segments/audience/preview')).toBe(true));
    expect(screen.queryByTestId('campaign-card-unreachable')).toBeNull();
    expect(screen.getByRole('button', { name: 'Invia per approvazione' })).toBeEnabled();
  });

  it('shows sent, not delivered and unsubscribed, never an open or click rate, and visits only when the e-mail has the tracked link', async () => {
    vi.mocked(ApiClient.get).mockResolvedValue({ id: 'first', sentCount: 12, errorCount: 0, bouncedCount: 1, unsubscribeCount: 2, visitCount: null });
    const { unmount } = view(<CampaignCard campaign={campaign({ sentCount: 12 })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Vedi testo e risultati' }));

    expect(await screen.findByTestId('campaign-results')).toBeVisible();
    expect(screen.getByTestId('campaign-result-sent')).toHaveTextContent('Inviate12');
    expect(screen.getByTestId('campaign-result-bounced')).toHaveTextContent('Non recapitate1');
    expect(screen.getByTestId('campaign-result-unsubscribed')).toHaveTextContent('Disiscritti2');
    expect(screen.queryByTestId('campaign-result-visits')).toBeNull();
    expect(screen.getByTestId('campaign-results')).not.toHaveTextContent('%');
    expect(screen.getByTestId('campaign-results-note')).toHaveTextContent(i18n.t('marketingHub.campaigns.results.privacy'));
    expect(screen.getByTestId('campaign-results-note')).not.toHaveTextContent(i18n.t('marketingHub.campaigns.results.visitsHint'));
    unmount();

    vi.mocked(ApiClient.get).mockResolvedValue({ id: 'first', sentCount: 12, errorCount: 0, bouncedCount: 1, unsubscribeCount: 2, visitCount: 7 });
    view(<CampaignCard campaign={campaign({ sentCount: 12 })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Vedi testo e risultati' }));

    expect(await screen.findByTestId('campaign-result-visits')).toHaveTextContent('Visite dal link7');
    expect(screen.getByTestId('campaign-results-note')).toHaveTextContent(i18n.t('marketingHub.campaigns.results.visitsHint'));
  });

  it('shows a hand-written text as text, without a frame and its empty page', () => {
    view(<CampaignCard campaign={campaign({ status: 'Draft', sentAt: null })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Vedi il testo' }));
    expect(screen.getByTestId('campaign-body-text')).toHaveTextContent('Ti aspettiamo.');
    expect(screen.queryByTestId('campaign-body-frame')).toBeNull();
  });

  it('sizes the frame of a designed e-mail to its content, within a sane range', () => {
    const { unmount } = view(<CampaignCard campaign={campaign({ status: 'Draft', sentAt: null, body: '<p>Ciao!</p>' })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Vedi il testo' }));
    const short = screen.getByTestId('campaign-body-frame');
    expect(short).toHaveAttribute('sandbox', '');
    expect(short.className).not.toMatch(/h-\[28rem\]/);
    expect(short.style.height).toBe('160px');
    unmount();

    const long = `<h1>Autunno</h1>${'<p>Una lunga giornata tra le vigne e i borghi della collina, con una cena in cantina.</p>'.repeat(12)}<img src="https://img.example/vigna.jpg">`;
    view(<CampaignCard campaign={campaign({ status: 'Draft', sentAt: null, body: long })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Vedi il testo' }));
    expect(screen.getByTestId('campaign-body-frame').style.height).toBe('448px');
  });
});
