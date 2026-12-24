import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { scheduledMessagesApi } from '@/api/scheduled-messages.api';
import type { Booking, ScheduledMessage } from '@/types';
import { BookingMessagesWorkspace } from '../workspace/booking-messages-workspace';

const media = vi.hoisted(() => ({ desktop: true }));

vi.mock('@/api/scheduled-messages.api', () => ({ scheduledMessagesApi: { list: vi.fn() } }));
vi.mock('@/hooks/use-media-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/use-media-query')>()),
  useMediaQuery: () => media.desktop,
}));
vi.mock('../workspace/booking-conversation', () => ({ BookingConversation: ({ aside }: { aside?: ReactNode }) => <div data-testid="conversation">{aside}</div> }));
vi.mock('../components/booking-scheduled-messages', () => ({ BookingScheduledMessages: () => <div data-testid="scheduled-list" /> }));

const BOOKING = { id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' } as Booking;

function renderWorkspace(search = '') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/${search}`]}>
        <BookingMessagesWorkspace booking={BOOKING} canWrite withScheduled />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});

afterEach(() => {
  vi.clearAllMocks();
  cleanup();
});

describe('BookingMessagesWorkspace: the scheduled messages beside the conversation', () => {
  it('desktop_ShowsTheScheduledMessagesInAColumnBesideTheConversation', () => {
    media.desktop = true;
    renderWorkspace();

    expect(screen.getByTestId('conversation')).toBeInTheDocument();
    expect(screen.getByTestId('booking-scheduled-aside')).toContainElement(screen.getByTestId('scheduled-list'));
    expect(screen.queryByTestId('booking-scheduled-open')).not.toBeInTheDocument();
  });

  it('smallerScreen_CountsTheScheduledMessagesAndOpensThemInAPanelFromTheBottom', async () => {
    media.desktop = false;
    vi.mocked(scheduledMessagesApi.list).mockResolvedValue([{ id: 'm-1' }, { id: 'm-2' }] as ScheduledMessage[]);
    renderWorkspace();

    expect(screen.queryByTestId('booking-scheduled-aside')).not.toBeInTheDocument();
    const open = await screen.findByRole('button', { name: 'Programmati 2' });
    expect(screen.queryByTestId('scheduled-list')).not.toBeInTheDocument();
    fireEvent.click(open);

    expect(await screen.findByTestId('booking-scheduled-sheet')).toContainElement(screen.getByTestId('scheduled-list'));
  });
  it('smallerScreen_ScheduledMessagesAskedByTheAddress_AreAlreadyOpen', async () => {
    media.desktop = false;
    vi.mocked(scheduledMessagesApi.list).mockResolvedValue([{ id: 'm-1' }] as ScheduledMessage[]);
    renderWorkspace('?tab=messages&focus=scheduled');

    expect(await screen.findByTestId('booking-scheduled-sheet')).toContainElement(screen.getByTestId('scheduled-list'));
  });
});
