import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import { guestExtraRequestsApi } from '@/api/guest-extra-requests.api';
import { freezeClock } from '@/test/clock';
import type { GuestExtraRequest, GuestExtraRequestTab } from '@/types/guest-extra-request.types';
import { GuestRequestsPage } from '../guest-requests-page';
import { ANNA, EMMA, NOW, SOPHIE, guestRequest } from './guest-request-fixtures';

vi.mock('@/api/guest-extra-requests.api', () => ({
  guestExtraRequestsApi: { list: vi.fn(), count: vi.fn(), get: vi.fn(), approve: vi.fn(), decline: vi.fn(), withdraw: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const LUKAS = guestRequest();
const BY_TAB: Record<GuestExtraRequestTab, GuestExtraRequest[]> = { todo: [LUKAS, SOPHIE, EMMA], pay: [ANNA], done: [], closed: [] };

function renderPage(path = '/app/short-rent/guest-requests') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <GuestRequestsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const cardOf = (title: string) => screen.getByRole('article', { name: title });

describe('GuestRequestsPage', () => {
  beforeEach(() => {
    freezeClock(NOW);
    vi.mocked(guestExtraRequestsApi.list).mockImplementation(async (tab) => ({
      items: BY_TAB[tab],
      counts: { todo: BY_TAB.todo.length, pay: BY_TAB.pay.length, done: 0, closed: 0 },
    }));
    vi.mocked(guestExtraRequestsApi.count).mockResolvedValue(3);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('render_ToDecide_ShowsACardPerRequestWithWhatTheGuestAskedAndTheDeadline', async () => {
    renderPage();

    expect(await screen.findAllByTestId('guest-request-card')).toHaveLength(3);
    expect(guestExtraRequestsApi.list).toHaveBeenCalledWith('todo', undefined);
    expect(screen.getByTestId('guest-requests-tab-todo')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('guest-requests-tab-todo')).toHaveAccessibleName(/^Da decidere.*3 elementi$/);
    expect(screen.getByTestId('guest-requests-tab-pay')).toHaveAccessibleName(/^Aspettano il pagamento.*1 elemento$/);

    const lukas = cardOf('Early check-in alle 12:00');
    expect(lukas).toHaveTextContent('Lukas Weber');
    expect(lukas).toHaveTextContent('Casa Ortensia, Bellagio · 19–21 dic · 2 ospiti');
    expect(within(lukas).getByRole('link', { name: 'CZ-4907' })).toBeInTheDocument();
    expect(lukas).toHaveTextContent('sab 19 dic, invece delle 15:00');
    expect(lukas).toHaveTextContent('Arriviamo con il treno delle 11:20');
    expect(lukas).toHaveTextContent('Arriva tra 2 giorni: se approvi ora Lukas paga entro ven 18 dic a mezzanotte.');
    expect(within(lukas).getByLabelText('Orario di ingresso')).toHaveValue('12:00');
    expect(within(cardOf('Late check-out alle 14:00')).getByLabelText('Orario di uscita')).toHaveValue('14:00');
    expect(within(cardOf('Cesto della colazione')).queryByLabelText(/Orario/)).not.toBeInTheDocument();
  });

  it('approve_WithTheAgreedTime_SendsItAndTellsWhenTheGuestPays', async () => {
    vi.mocked(guestExtraRequestsApi.approve).mockResolvedValue({
      ...LUKAS,
      status: 'ReadyToPay',
      tab: 'pay',
      agreedTime: '12:30',
      approvedAt: NOW,
      paymentDueAt: '2026-12-18T23:00:00Z',
    });
    renderPage();
    await screen.findAllByTestId('guest-request-card');
    const lukas = cardOf('Early check-in alle 12:00');

    fireEvent.change(within(lukas).getByLabelText('Orario di ingresso'), { target: { value: '12:30' } });
    fireEvent.click(within(lukas).getByTestId('guest-request-approve-req-lukas'));

    await waitFor(() => expect(guestExtraRequestsApi.approve).toHaveBeenCalledWith('req-lukas', '12:30'));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(
      expect.stringMatching(/^Approvata\. Lukas ha ricevuto l'email per pagare 25\s€ entro ven 18 dic a mezzanotte\. Ti avvisiamo quando paga\.$/),
    ));
    await waitFor(() => expect(vi.mocked(guestExtraRequestsApi.list).mock.calls.length).toBeGreaterThan(1));
  });

  it('approve_WithoutATime_IsDisabledAndSaysWhy', async () => {
    renderPage();
    await screen.findAllByTestId('guest-request-card');
    const lukas = cardOf('Early check-in alle 12:00');

    fireEvent.change(within(lukas).getByLabelText('Orario di ingresso'), { target: { value: '' } });

    expect(within(lukas).getByTestId('guest-request-approve-req-lukas')).toBeDisabled();
    expect(lukas).toHaveTextContent("Indica l'orario concordato prima di approvare.");
  });

  it('decline_WithAReasonAndAMessage_SendsBothAndClosesTheDialog', async () => {
    vi.mocked(guestExtraRequestsApi.decline).mockResolvedValue({ ...SOPHIE, status: 'Declined', tab: 'closed', closedReason: 'Declined' });
    renderPage();
    await screen.findAllByTestId('guest-request-card');

    fireEvent.click(screen.getByTestId('guest-request-decline-req-sophie'));
    const dialog = await screen.findByRole('dialog', { name: 'Rifiuti la richiesta di Sophie?' });
    expect(dialog).toHaveTextContent(/Late check-out alle 14:00 · 30\s€\. L'ospite riceve un'email nella sua lingua e non paga nulla\./);
    fireEvent.click(within(dialog).getByRole('radio', { name: "L'alloggio non è pronto in tempo" }));
    fireEvent.change(within(dialog).getByLabelText(/Messaggio per l'ospite/), { target: { value: '  Possiamo alle 12:00.  ' } });
    fireEvent.click(within(dialog).getByTestId('guest-request-decline-confirm'));

    await waitFor(() => expect(guestExtraRequestsApi.decline).toHaveBeenCalledWith('req-sophie', { reason: 'NotReady', message: 'Possiamo alle 12:00.' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(toast.success).toHaveBeenCalledWith("Richiesta rifiutata. Sophie riceve l'email con il motivo.");
  });

  it('withdraw_OnAnApprovedRequest_SendsItBackAndSaysTheGuestWasTold', async () => {
    vi.mocked(guestExtraRequestsApi.withdraw).mockResolvedValue({ ...ANNA, status: 'Requested', tab: 'todo', canWithdraw: false });
    renderPage();
    await screen.findAllByTestId('guest-request-card');

    fireEvent.click(screen.getByTestId('guest-requests-tab-pay'));
    const anna = await screen.findByRole('article', { name: 'Transfer da Malpensa' });
    expect(guestExtraRequestsApi.list).toHaveBeenCalledWith('pay', undefined);
    expect(anna).toHaveTextContent('Approvata · aspetta il pagamento');
    expect(anna).toHaveTextContent('Approvata ieri. Anna paga entro ven 18 dic, 16:00: promemoria inviato.');
    expect(within(anna).getByRole('link', { name: "Scrivi all'ospite" })).toBeInTheDocument();

    fireEvent.click(within(anna).getByTestId('guest-request-withdraw-req-anna'));

    await waitFor(() => expect(guestExtraRequestsApi.withdraw).toHaveBeenCalledWith('req-anna'));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Approvazione ritirata: abbiamo avvisato Anna che il pagamento non serve più.'));
  });

  it('link_OfANotification_OpensTheTabOfTheRequestAndHighlightsIt', async () => {
    vi.mocked(guestExtraRequestsApi.get).mockResolvedValue(ANNA);
    renderPage('/app/short-rent/guest-requests?request=req-anna');

    const anna = await screen.findByRole('article', { name: 'Transfer da Malpensa' });
    expect(screen.getByTestId('guest-requests-tab-pay')).toHaveAttribute('aria-pressed', 'true');
    expect(guestExtraRequestsApi.list).not.toHaveBeenCalledWith('todo', undefined);
    expect(anna).toHaveAttribute('data-highlighted', 'true');
    await waitFor(() => expect(anna).toHaveFocus());
  });

  it('link_WithActionDecline_OpensTheDeclineDialogOfThatRequest', async () => {
    vi.mocked(guestExtraRequestsApi.get).mockResolvedValue(SOPHIE);
    renderPage('/app/short-rent/guest-requests?request=req-sophie&action=decline');

    expect(await screen.findByRole('dialog', { name: 'Rifiuti la richiesta di Sophie?' })).toBeInTheDocument();
  });

  it('link_WithActionApprove_FocusesTheApproveButton', async () => {
    vi.mocked(guestExtraRequestsApi.get).mockResolvedValue(LUKAS);
    renderPage('/app/short-rent/guest-requests?request=req-lukas&action=approve');

    const button = await screen.findByTestId('guest-request-approve-req-lukas');
    await waitFor(() => expect(button).toHaveFocus());
  });

  it('render_EmptyTab_SaysWeLetTheHostKnow', async () => {
    renderPage('/app/short-rent/guest-requests?tab=done');

    expect(await screen.findByTestId('guest-requests-empty')).toHaveTextContent(
      'Nessuna richiesta qui. Ti avvisiamo appena un ospite chiede un extra.',
    );
  });
});
