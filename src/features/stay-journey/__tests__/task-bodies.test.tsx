import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { bookingsApi } from '@/api/bookings.api';
import { TaskBody } from '../task-panel/task-bodies';

const media = vi.hoisted(() => ({ phone: false }));
const clipboard = vi.hoisted(() => ({ copy: vi.fn() }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
vi.mock('@/hooks/use-media-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/use-media-query')>()),
  useMediaQuery: () => media.phone,
}));
vi.mock('@/features/dashboard/components/reminder-status', () => ({ ReminderStatus: () => null }));
vi.mock('@/lib/utils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/utils')>()),
  copyTextToClipboard: clipboard.copy,
}));

function renderCheckIn() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TaskBody type="checkin" bookingId="b1" guestName="Greta Test" refId={null} canDecide text="2 ospiti su 3 senza dati" onDone={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('TaskBody check-in', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    media.phone = false;
    await i18n.changeLanguage('it');
    vi.spyOn(bookingsApi, 'createCheckInLink').mockResolvedValue({ checkInLink: 'https://example.com/checkin/TEST', expiresAt: '2026-12-20T10:00:00Z' } as never);
  });

  it('copies a new check-in link', async () => {
    clipboard.copy.mockResolvedValue(undefined);
    renderCheckIn();
    fireEvent.click(screen.getByRole('button', { name: 'Copia link' }));
    await waitFor(() => expect(clipboard.copy).toHaveBeenCalledWith('https://example.com/checkin/TEST'));
    expect(screen.queryByTestId('task-checkin-link')).not.toBeInTheDocument();
  });

  it('shows the link to copy by hand when the browser refuses the clipboard', async () => {
    clipboard.copy.mockRejectedValue(new Error('denied'));
    renderCheckIn();
    fireEvent.click(screen.getByRole('button', { name: 'Copia link' }));
    expect(await screen.findByTestId('task-checkin-link')).toHaveValue('https://example.com/checkin/TEST');
  });

  it('keeps two actions in view on a phone and moves «Completa a mano» under «…»', () => {
    media.phone = true;
    renderCheckIn();
    expect(screen.getByRole('button', { name: 'Sollecita' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copia link' })).toBeInTheDocument();
    expect(screen.queryByTestId('task-checkin-by-hand')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Altre azioni' })).toBeInTheDocument();
  });
});
