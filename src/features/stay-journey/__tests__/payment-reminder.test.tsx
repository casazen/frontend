import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { bookingWorkspaceApi } from '@/api/booking-workspace.api';
import { PaymentReminder } from '../task-panel/payment-reminder';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/booking-workspace.api', () => ({ bookingWorkspaceApi: { remindPayment: vi.fn() } }));

function renderReminder() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><PaymentReminder bookingId="b-1" /></QueryClientProvider>);
}

describe('PaymentReminder', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('sends the reminder, says when and waits for the next one', async () => {
    const remindedAt = new Date().toISOString();
    const nextAllowedAt = new Date(Date.now() + 12 * 3600_000).toISOString();
    vi.mocked(bookingWorkspaceApi.remindPayment).mockResolvedValue({
      remindedAt, nextAllowedAt, link: { bookingId: 'b-1', paymentLinkUrl: 'https://pay.example.com/TEST', amount: 15, currency: 'EUR', sentAt: remindedAt, emailSent: true },
    });
    renderReminder();
    fireEvent.click(screen.getByTestId('task-payment-remind'));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Abbiamo inviato di nuovo il link di pagamento all'ospite."));
    expect(screen.getByTestId('task-payment-reminded-at')).toHaveTextContent(/Sollecitato .*: puoi sollecitare di nuovo da/);
    expect(screen.getByTestId('task-payment-remind')).toBeDisabled();
  });

  it('says it is too soon when the server refuses with 429', async () => {
    vi.mocked(bookingWorkspaceApi.remindPayment).mockRejectedValue(new AxiosError('x', 'ERR_BAD_REQUEST', undefined, undefined,
      { status: 429, data: { code: 'payment_reminder_too_soon' }, statusText: '', headers: {}, config: { headers: new AxiosHeaders() } }));
    renderReminder();
    fireEvent.click(screen.getByTestId('task-payment-remind'));
    expect(await screen.findByTestId('task-payment-too-soon')).toHaveTextContent("Hai già inviato il link di pagamento all'ospite da poco");
    expect(screen.getByTestId('task-payment-remind')).toBeDisabled();
    expect(toast.error).not.toHaveBeenCalled();
  });
});
