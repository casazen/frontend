import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { approvalQueueApi } from '@/api/approvalQueue.api';
import { messageHubApi } from '@/api/message-hub.api';
import type { MessageHubPage, MessageHubThread } from '@/types';
import { InboxPage } from '../inbox-page';

const state = vi.hoisted(() => ({ assistant: false, twoColumns: false, properties: [] as Array<{ id: string; name: string }> }));

vi.mock('@/queries/use-assistant-settings', () => ({ useAssistantRules: () => ({ isSuccess: true, data: { enabled: false } }) }));
vi.mock('@/api/approvalQueue.api', () => ({ approvalQueueApi: { getPending: vi.fn() } }));
vi.mock('@/api/message-hub.api', () => ({
  messageHubApi: { getThread: vi.fn(), whatsAppSenders: vi.fn().mockResolvedValue([]), startWhatsApp: vi.fn(), list: vi.fn(), unread: vi.fn(), getContactOptions: vi.fn(), startConversation: vi.fn() },
}));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: { messageAssistant: state.assistant, whatsAppHub: true, inboxTwoColumns: state.twoColumns } }) }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: state.properties }) }));
vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => createElement('div', null, children),
}));

const PROPERTY_A = '6f1c9a52-1111-4222-8333-944455556666';
const PROPERTY_B = '7a2d0b63-2222-4333-8444-a55566667777';
const BOOKING = '0c9d2a10-aaaa-4bbb-8ccc-123456789abc';

function thread(overrides: Partial<MessageHubThread> & { threadKey: string }): MessageHubThread {
  return {
    source: 'Ota',
    channel: 'Airbnb',
    kind: 'Reservation',
    state: 'Open',
    propertyId: PROPERTY_A,
    propertyName: 'Casa Mare',
    unassigned: false,
    bookingId: 'b-1',
    bookingCode: 'ABCDE-12345',
    guestName: 'Sofia Marino',
    checkInDate: '2026-11-20',
    checkOutDate: '2026-11-23',
    lastMessageAt: '2026-11-10T08:00:00Z',
    lastMessageOrigin: 'Guest',
    preview: 'Che ore sono il check-in?',
    unreadCount: 1,
    needsReply: true,
    ...overrides,
  };
}

const PAGE: MessageHubPage = { items: [thread({ threadKey: 'ota:1' })], totalCount: 1, page: 1, pageSize: 20 };
const EMPTY: MessageHubPage = { items: [], totalCount: 0, page: 1, pageSize: 20 };

function renderInbox(address = '/app/short-rent/messages') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        <InboxPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const lastFilters = () => vi.mocked(messageHubApi.list).mock.calls.at(-1)?.[0];

describe('InboxPage (NF-61)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    state.assistant = false;
    state.twoColumns = false;
    vi.mocked(approvalQueueApi.getPending).mockResolvedValue([]);
    state.properties = [];
    vi.mocked(messageHubApi.list).mockResolvedValue(PAGE);
    vi.mocked(messageHubApi.unread).mockResolvedValue({ items: [] });
    await i18n.changeLanguage('it');
  });
  afterEach(() => cleanup());

  it('keeps the most recent conversation on top, even when an older one waits for a reply, without reading drafts when the assistant is off', async () => {
    vi.mocked(messageHubApi.list).mockResolvedValue({
      ...PAGE, totalCount: 2, items: [thread({ threadKey: 'ota:2', needsReply: false }), ...PAGE.items],
    });
    renderInbox();
    const rows = await screen.findAllByTestId('message-thread-row');
    expect(rows.map((row) => row.getAttribute('data-thread-key'))).toEqual(['ota:2', 'ota:1']);
    expect(approvalQueueApi.getPending).not.toHaveBeenCalled();
  });

  it('offers assistant settings for five pending replies and lets the admin dismiss the suggestion', async () => {
    state.assistant = true;
    vi.mocked(messageHubApi.list).mockImplementation(async (filters) => filters?.needsReply ? { ...PAGE, totalCount: 5 } : PAGE);
    renderInbox();
    const link = await screen.findByRole('link', { name: 'Configura l’assistente' }, { timeout: 8000 });
    expect(link).toHaveAttribute('href', '/app/short-rent/settings/assistant?tab=situations');
    fireEvent.click(screen.getByRole('button', { name: 'Più tardi' }));
    expect(link).not.toBeInTheDocument();
  });

  it('reads the conversations to answer from the counts of the list, without asking the server again', async () => {
    state.assistant = true;
    state.twoColumns = true;
    vi.mocked(messageHubApi.list).mockResolvedValue({ ...PAGE, counts: { unread: 1, toRespond: 6, reviews: 0, suppliers: 0 } });
    renderInbox();
    expect(await screen.findByText(/6 conversazioni in attesa di risposta/, undefined, { timeout: 8000 })).toBeInTheDocument();
    expect(vi.mocked(messageHubApi.list).mock.calls.some(([filters]) => filters?.pageSize === 1)).toBe(false);
  });

  it('asks how many wait for an answer when the server sends no counts', async () => {
    state.assistant = true;
    state.twoColumns = true;
    vi.mocked(messageHubApi.list).mockImplementation(async (filters) => filters?.pageSize === 1 ? { ...PAGE, totalCount: 7 } : PAGE);
    renderInbox();
    expect(await screen.findByText(/7 conversazioni in attesa di risposta/, undefined, { timeout: 8000 })).toBeInTheDocument();
  });

  it('InboxPage_Opens_OnAllChatsAndAsksTheListWithTheOtaConversationsIncluded', async () => {
    renderInbox();

    expect(await screen.findByTestId('message-thread-row')).toBeInTheDocument();
    expect(messageHubApi.list).toHaveBeenCalledWith({ page: 1, pageSize: 20 });
    expect(screen.getByTestId('messages-view-all')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Messaggi');
  });

  it('starts a conversation from one of the agency numbers and leaves the inbox unfiltered', async () => {
    vi.mocked(messageHubApi.whatsAppSenders).mockResolvedValueOnce([
      { id: '123', displayNumber: '+390001', openingText: 'Benvenuto' },
      { id: '456', displayNumber: '+390002', openingText: 'Come possiamo aiutarti?' },
    ]);
    vi.mocked(messageHubApi.startWhatsApp).mockResolvedValue({ channel: 'WhatsApp', state: 'Sent', replayed: false, threadKey: 'wa:1' });
    renderInbox();
    fireEvent.click(await screen.findByRole('button', { name: 'Nuova chat WhatsApp' }));
    fireEvent.change(screen.getByLabelText('Numero mittente'), { target: { value: '456' } });
    expect(screen.getByText('Come possiamo aiutarti?')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Numero del contatto/), { target: { value: '333' } });
    fireEvent.click(screen.getByRole('button', { name: 'Invia messaggio' }));
    expect(screen.getByLabelText(/Numero del contatto/)).toHaveAttribute('aria-invalid', 'true');
    expect(messageHubApi.startWhatsApp).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Numero del contatto/), { target: { value: '0039 333 000 0001' } });
    fireEvent.click(screen.getByRole('button', { name: 'Invia messaggio' }));
    await waitFor(() => expect(messageHubApi.startWhatsApp).toHaveBeenCalledWith('456', '+393330000001', expect.any(String)));
    expect(lastFilters()).toEqual({ page: 1, pageSize: 20 });
  });

  it('InboxPage_Tutte_AsksForEveryConversation', async () => {
    renderInbox();
    await screen.findByTestId('message-thread-row');

    fireEvent.click(screen.getByTestId('messages-view-all'));

    await waitFor(() => expect(lastFilters()).toEqual({ page: 1, pageSize: 20 }));
    expect(screen.getByTestId('messages-view-all')).toHaveAttribute('aria-pressed', 'true');
  });

  it('InboxPage_NonLette_AsksForTheConversationsWithUnreadMessages', async () => {
    renderInbox();
    await screen.findByTestId('message-thread-row');

    fireEvent.click(screen.getByTestId('messages-view-unread'));

    await waitFor(() => expect(lastFilters()).toEqual({ unread: true, page: 1, pageSize: 20 }));
  });

  it('InboxPage_ChipRecensioni_ListsTheReviewsOfTheGuestsAndTurnsTheViewsOffAndTheDefaultViewHasNone', async () => {
    renderInbox();
    await screen.findByTestId('message-thread-row');
    expect(lastFilters()).toEqual({ page: 1, pageSize: 20 });
    expect(screen.getByTestId('messages-view-reviews')).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByTestId('messages-view-reviews'));

    await waitFor(() => expect(lastFilters()).toEqual({ kind: 'Review', page: 1, pageSize: 20 }));
    expect(screen.getByTestId('messages-view-reviews')).toHaveAttribute('aria-pressed', 'true');
    for (const view of ['toRespond', 'all', 'unread']) expect(screen.getByTestId(`messages-view-${view}`), view).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByTestId('messages-view-reviews'));
    await waitFor(() => expect(screen.getByTestId('messages-view-all')).toHaveAttribute('aria-pressed', 'true'));
    expect(screen.getByTestId('messages-view-reviews')).toHaveAttribute('aria-pressed', 'false');
  });

  it('InboxPage_ReviewsAddress_StartsOnTheReviewsAndAViewPressedLeavesThem', async () => {
    renderInbox('/app/short-rent/messages?view=reviews');
    await screen.findByTestId('message-thread-row');
    expect(lastFilters()).toEqual({ kind: 'Review', page: 1, pageSize: 20 });

    fireEvent.click(screen.getByTestId('messages-view-all'));

    await waitFor(() => expect(lastFilters()).toEqual({ page: 1, pageSize: 20 }));
    expect(screen.getByTestId('messages-view-reviews')).toHaveAttribute('aria-pressed', 'false');
  });

  it('InboxPage_Channel_NarrowsTheList', async () => {
    renderInbox();
    await screen.findByTestId('message-thread-row');

    const filterToggle = screen.getByRole('button', { name: 'Filtri' });
    expect(filterToggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(filterToggle);
    fireEvent.change(screen.getByTestId('messages-channel-filter'), { target: { value: 'Booking' } });

    await waitFor(() => expect(lastFilters()).toEqual({ channel: 'Booking', page: 1, pageSize: 20 }));
  });

  it('InboxPage_Property_IsOfferedOnlyToWhoHasMoreThanOne', async () => {
    renderInbox();
    await screen.findByTestId('message-thread-row');
    expect(screen.queryByTestId('messages-property-filter')).not.toBeInTheDocument();
    cleanup();

    state.properties = [
      { id: PROPERTY_A, name: 'Casa Mare' },
      { id: PROPERTY_B, name: 'Casa Monti' },
    ];
    renderInbox();
    await screen.findByTestId('message-thread-row');
    fireEvent.click(screen.getByRole('button', { name: 'Filtri' }));
    fireEvent.change(screen.getByTestId('messages-property-filter'), { target: { value: PROPERTY_B } });

    await waitFor(() => expect(lastFilters()).toEqual({ propertyId: PROPERTY_B, page: 1, pageSize: 20 }));
  });

  it('InboxPage_Search_IsAppliedAfterTheLastKeyNotOnEveryOne', async () => {
    renderInbox();
    await screen.findByTestId('message-thread-row');
    vi.mocked(messageHubApi.list).mockClear();

    const box = screen.getByTestId('messages-search');
    fireEvent.change(box, { target: { value: 'ro' } });
    fireEvent.change(box, { target: { value: 'rossi' } });
    expect(messageHubApi.list).not.toHaveBeenCalled();

    await waitFor(() => expect(lastFilters()).toEqual({ q: 'rossi', page: 1, pageSize: 20 }));
    // One request for the whole word, not one for each key.
    expect(vi.mocked(messageHubApi.list).mock.calls.filter(([filters]) => filters?.q === 'ro')).toHaveLength(0);
  });

  it('InboxPage_AddressWithTheFilters_IsTheListAsItWasLeft', async () => {
    renderInbox(`/app/short-rent/messages?view=unread&channel=Vrbo&property=${PROPERTY_A}&q=rossi&page=2`);

    await screen.findByTestId('message-thread-row');
    expect(messageHubApi.list).toHaveBeenCalledWith({ unread: true, channel: 'Vrbo', propertyId: PROPERTY_A, q: 'rossi', page: 2, pageSize: 20 });
    expect(screen.getByTestId('messages-search')).toHaveValue('rossi');
    expect(screen.getByTestId('messages-channel-filter')).toHaveValue('Vrbo');
  });

  it('InboxPage_ClearFilters_GoesBackToTheWholeViewAndEmptiesTheSearchBox', async () => {
    renderInbox('/app/short-rent/messages?view=all&channel=Vrbo&q=rossi');
    await screen.findByTestId('message-thread-row');

    fireEvent.click(screen.getByTestId('messages-clear-filters'));

    await waitFor(() => expect(lastFilters()).toEqual({ page: 1, pageSize: 20 }));
    expect(screen.getByTestId('messages-search')).toHaveValue('');
  });

  it('InboxPage_BookingWithNoConversation_SaysHowTheGuestCanBeReachedInsteadOfAnEmptyList', async () => {
    vi.mocked(messageHubApi.list).mockResolvedValue(EMPTY);
    vi.mocked(messageHubApi.getContactOptions).mockResolvedValue({ channel: 'Email', emailAvailable: true, phoneAvailable: false });
    renderInbox(`/app/short-rent/messages?view=all&booking=${BOOKING}`);

    expect(await screen.findByTestId('contact-email-form')).toBeInTheDocument();
    expect(messageHubApi.getContactOptions).toHaveBeenCalledWith(BOOKING);
    expect(screen.getByTestId('messages-booking-filter')).toHaveTextContent('Solo una prenotazione');
  });

  it('InboxPage_BookingThatHasConversations_ListsThemAndDoesNotAskHowToReachTheGuest', async () => {
    renderInbox(`/app/short-rent/messages?view=all&booking=${BOOKING}`);

    await screen.findByTestId('message-thread-row');
    expect(messageHubApi.getContactOptions).not.toHaveBeenCalled();
  });

  it('InboxPage_NeverNamesTheChannelManager', async () => {
    renderInbox();
    await screen.findByTestId('message-thread-row');

    expect(document.body.textContent).not.toMatch(/octorate/i);
  });
});
