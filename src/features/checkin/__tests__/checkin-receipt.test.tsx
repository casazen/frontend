import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRef } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { publicCheckinApi } from '@/api/checkin.api';
import type { useGuestTouristTax } from '@/queries/use-checkin';
import { CheckInReceipt } from '../components/checkin-receipt';
import type { CheckInFrameInfo } from '../components/checkin-redesign-frame';

vi.mock('@/api/checkin.api', () => ({ publicCheckinApi: { revealAccessCode: vi.fn() } }));

const TOKEN = 'tok-receipt';
const PORTAL_TOKEN = `stay_${'A'.repeat(32)}`;
const frame: CheckInFrameInfo = { hostName: 'Villa Glicine', backHref: '?', wifi: 'Rete: Glicine · Password: lago2027' };
const taxRead = { refetch: vi.fn(), isFetching: false } as unknown as ReturnType<typeof useGuestTouristTax>;

function notFound(): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError('Not found', AxiosError.ERR_BAD_REQUEST, config, {}, { status: 404, data: {}, statusText: '', headers: {}, config });
}

function renderReceipt({ accessCode = null as string | null, withFrame = false, token = TOKEN } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <CheckInReceipt accessCode={accessCode} submitted receiptHeading={createRef<HTMLHeadingElement>()} context={{ completed: true, status: 'Completo' }}
          next={{ href: '/s/abc?page=guide', label: 'Apri la guida' }} taxView={null} taxRead={taxRead} token={token} frame={withFrame ? frame : undefined} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('CheckInReceipt door code', () => {
  const writeText = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('CodeReturnedBySubmit_IsShownWithCopy_AndNotAskedAgain', async () => {
    renderReceipt({ accessCode: '4821#', withFrame: true });

    const door = screen.getByTestId('checkin-completed-door');
    expect(within(door).getByTestId('checkin-completed-access-code')).toHaveTextContent('4821#');
    fireEvent.click(within(door).getByRole('button', { name: 'Copia' }));
    expect(writeText).toHaveBeenCalledWith('4821#');
    expect(await within(door).findByRole('button', { name: 'Copiato' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Wi-Fi' })).toHaveTextContent('lago2027');
    expect(publicCheckinApi.revealAccessCode).not.toHaveBeenCalled();
  });

  it('CodeNotInTheSubmitAnswer_IsFetchedWithTheLinkAndShownInPlace', async () => {
    vi.mocked(publicCheckinApi.revealAccessCode).mockResolvedValue({ code: '7391', held: null });

    renderReceipt();

    expect(await screen.findByTestId('checkin-completed-access-code')).toHaveTextContent('7391');
    expect(publicCheckinApi.revealAccessCode).toHaveBeenCalledWith(TOKEN);
    expect(within(screen.getByTestId('checkin-completed-door')).getByRole('button', { name: 'Copia' })).toBeInTheDocument();
    expect(screen.getByTestId('checkin-success-next')).toHaveAttribute('href', '/s/abc?page=guide');
  });

  it('CodeNotYetAvailableInThePortal_SaysWhenItWillAppearInsteadOfPointingToTheGuide', async () => {
    vi.mocked(publicCheckinApi.revealAccessCode).mockResolvedValue({ code: null, held: null });

    renderReceipt({ withFrame: true, token: PORTAL_TOKEN });

    expect(await screen.findByTestId('checkin-completed-code-waiting')).toHaveTextContent(
      'Il codice porta non è ancora disponibile. Comparirà qui appena l’host lo renderà disponibile',
    );
    expect(publicCheckinApi.revealAccessCode).toHaveBeenCalledWith(PORTAL_TOKEN);
    expect(screen.queryByTestId('checkin-completed-access-code')).not.toBeInTheDocument();
  });

  it('CodeNotYetAvailableOnACheckInLink_SaysItComesAfterTheVerificationOrByMessage', async () => {
    vi.mocked(publicCheckinApi.revealAccessCode).mockResolvedValue({ code: null, held: null });

    renderReceipt();

    expect(await screen.findByTestId('checkin-completed-code-waiting')).toHaveTextContent(
      'Comparirà qui dopo la verifica dell’identità; se l’host lo invia il giorno dell’arrivo, ti arriva per e-mail o in chat.',
    );
  });

  it('CodeHeldForTheTouristTax_SaysItAppearsAfterThePayment', async () => {
    vi.mocked(publicCheckinApi.revealAccessCode).mockResolvedValue({ code: null, held: 'tourist_tax_due' });

    renderReceipt();

    expect(await screen.findByTestId('checkin-completed-code-waiting')).toHaveTextContent(
      'Il codice porta comparirà qui dopo il pagamento della tassa di soggiorno.',
    );
  });

  it('LinkThatReachesNoCode_ShowsNoDoorSection', async () => {
    vi.mocked(publicCheckinApi.revealAccessCode).mockRejectedValue(notFound());

    renderReceipt();

    await vi.waitFor(() => expect(publicCheckinApi.revealAccessCode).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByTestId('checkin-completed-door')).not.toBeInTheDocument();
  });

  it('FailureToLoad_OffersToTryAgain', async () => {
    vi.mocked(publicCheckinApi.revealAccessCode).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ code: '7391', held: null });

    renderReceipt();

    fireEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    expect(await screen.findByTestId('checkin-completed-access-code')).toHaveTextContent('7391');
  });
});
